import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import {
  isAdminRole,
  canPerformDefinitiveAttest,
  canPerformProvisionalAttest,
  canPerformAdministrativeReceipt,
  getUserDesignatedContext,
} from '@/lib/rbac';
import { registrarAuditoria } from '@/lib/auditClient';
import { notificarPcaExecucao, notificarPcaExecucaoConsolidada } from '@/lib/pca-integration-client';
import { notificarPatrimonioEstoque } from '@/lib/patrimonio-integration-client';

export async function GET(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const contratoId = searchParams.get('contratoId');

    const whereClause: any = {};

    if (!isAdminRole(session.role)) {
      const { contractIds } = await getUserDesignatedContext(session.id);
      if (contratoId) {
        if (!contractIds.includes(contratoId)) {
          return NextResponse.json({ medicoes: [] });
        }
        whereClause.contratoId = contratoId;
      } else {
        whereClause.contratoId = { in: contractIds };
      }
    } else if (contratoId) {
      whereClause.contratoId = contratoId;
    }

    const medicoes = await prisma.medicaoDespesa.findMany({
      where: whereClause,
      include: {
        contrato: {
          select: {
            id: true,
            numeroContrato: true,
            numeroEmpenho: true,
            objeto: true,
            processoSeiMae: true,
            valorGlobal: true,
            valorAtualizado: true,
            fornecedor: true,
          },
        },
        ordemServico: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({ medicoes });
  } catch (error: any) {
    return NextResponse.json({ error: 'Erro ao buscar medições' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });

    const body = await request.json();
    const {
      contratoId,
      ordemServicoId,
      referenciaMesAno,
      processoSeiDespesa,
      numeroNotaFiscal,
      dataEmissaoNf,
      valorNotaFiscal,
      valorGlosa,
      motivoGlosa,
    } = body;

    if (!contratoId || !ordemServicoId || !referenciaMesAno || !processoSeiDespesa || !valorNotaFiscal) {
      return NextResponse.json(
        {
          error:
            'Contrato/Empenho, Ordem de Serviço (OS) ou Ordem de Compra (OC) prévia vinculada, Referência, Processo SEI e Valor da NF são obrigatórios. Não é permitido lançar medição sem emissão prévia da Ordem.',
        },
        { status: 400 }
      );
    }

    // Validação estrita no banco: a Ordem de Serviço (OS) ou Ordem de Compra (OC) deve existir, pertencer ao Contrato/Empenho e estar ativa
    const ordemVinculada = await prisma.ordemServico.findUnique({
      where: { id: String(ordemServicoId) },
    });

    if (!ordemVinculada || ordemVinculada.contratoId !== contratoId) {
      return NextResponse.json(
        {
          error:
            'A Ordem de Serviço (OS) ou Ordem de Compra (OC) informada não existe ou não pertence a este Contrato/Nota de Empenho. Emita previamente a Ordem correspondente antes de lançar a medição.',
        },
        { status: 400 }
      );
    }

    if (['CANCELADA', 'RECUSADA'].includes(String(ordemVinculada.status || ''))) {
      return NextResponse.json(
        {
          error: `A Ordem nº ${ordemVinculada.numeroOs}/${ordemVinculada.ano} encontra-se ${ordemVinculada.status} e não pode ser utilizada para lançamento de medição.`,
        },
        { status: 400 }
      );
    }

    if (!isAdminRole(session.role)) {
      const { contractIds } = await getUserDesignatedContext(session.id);
      if (!contractIds.includes(contratoId)) {
        return NextResponse.json(
          { error: 'Você só pode lançar medições em contratos dos quais seja gestor ou fiscal designado.' },
          { status: 403 }
        );
      }
    }

    const valorNfFloat = parseFloat(valorNotaFiscal);
    let valorGlosaFloat = valorGlosa ? parseFloat(valorGlosa) : 0.0;
    let motivoGlosaFinal = motivoGlosa || null;

    // Se não foi informada glosa manual, verifica se há IMR concluído para esta competência
    if (valorGlosaFloat === 0 && contratoId && referenciaMesAno) {
      const imrDaCompetencia = await prisma.imrAvaliacao.findFirst({
        where: {
          contratoId,
          mesCompetencia: referenciaMesAno,
          percentualGlosa: { gt: 0 }
        },
        orderBy: { createdAt: 'desc' }
      });

      if (imrDaCompetencia) {
        valorGlosaFloat = Number(((valorNfFloat * imrDaCompetencia.percentualGlosa) / 100).toFixed(2));
        motivoGlosaFinal = `Glosa automática apurada pelo IMR (${imrDaCompetencia.percentualGlosa}% da fatura - ${imrDaCompetencia.totalPontos} pontos)`;
      }
    }

    const valorAtestadoFinal = Math.max(0, valorNfFloat - valorGlosaFloat);

    const medicao = await prisma.medicaoDespesa.create({
      data: {
        contratoId,
        ordemServicoId: ordemServicoId || null,
        referenciaMesAno,
        processoSeiDespesa,
        numeroNotaFiscal: numeroNotaFiscal || null,
        dataEmissaoNf: dataEmissaoNf ? new Date(dataEmissaoNf) : null,
        valorNotaFiscal: valorNfFloat,
        valorGlosa: valorGlosaFloat,
        motivoGlosa: motivoGlosaFinal,
        valorAtestadoFinal,
        status: 'EM_CONFERENCIA_ADM',
      },
      include: {
        contrato: true,
      },
    });

    registrarAuditoria({
      sistema: 'SGC',
      acao: 'MEDICAO',
      entidade: 'MedicaoDespesa',
      entidadeId: medicao.id,
      entidadeNome: `Medição ${medicao.referenciaMesAno} - NF ${medicao.numeroNotaFiscal || 'S/N'} (${medicao.contrato.numeroContrato || 'Contrato'})`,
      descricao: `Lançamento de medição/fatura ref. ${medicao.referenciaMesAno} no valor de R$ ${medicao.valorNotaFiscal}`,
      usuario: {
        id: session.id,
        nome: session.nome,
        email: session.email,
        role: session.role,
      },
      dadosNovos: {
        contratoId: medicao.contratoId,
        referenciaMesAno: medicao.referenciaMesAno,
        processoSeiDespesa: medicao.processoSeiDespesa,
        numeroNotaFiscal: medicao.numeroNotaFiscal,
        valorNotaFiscal: medicao.valorNotaFiscal,
        valorGlosa: medicao.valorGlosa,
        valorAtestadoFinal: medicao.valorAtestadoFinal,
        status: medicao.status,
      },
      rota: '/api/execucao/medicoes',
    });

    notificarPcaExecucaoConsolidada(medicao.contratoId).catch((e) =>
      console.warn('Aviso ao sincronizar medição com PCA:', e),
    );

    return NextResponse.json({ success: true, medicao }, { status: 201 });
  } catch (error: any) {
    console.error('Erro ao cadastrar medição:', error);
    return NextResponse.json({ error: error.message || 'Erro ao registrar medição' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });

    const body = await request.json();
    const { medicaoId, acao, motivoGlosa, valorGlosa } = body;

    if (!medicaoId || !acao) {
      return NextResponse.json({ error: 'ID da medição e ação são obrigatórios.' }, { status: 400 });
    }

    const medicao = await prisma.medicaoDespesa.findUnique({
      where: { id: medicaoId },
      include: { contrato: { include: { responsaveis: true } } },
    });

    if (!medicao) {
      return NextResponse.json({ error: 'Medição não encontrada.' }, { status: 404 });
    }

    let contractRoles: string[] = [];
    if (!isAdminRole(session.role)) {
      const userDesignacoes = await prisma.contratoResponsavel.findMany({
        where: { contratoId: medicao.contratoId, userId: session.id, ativo: true },
        select: { tipoAtuacao: true },
      });
      contractRoles = userDesignacoes.map((d) => d.tipoAtuacao.toString());

      if (contractRoles.length === 0) {
        return NextResponse.json(
          { error: 'Você não possui designação formal para atuar neste contrato.' },
          { status: 403 }
        );
      }
    }

    // Ações segundo a Lei 14.133/2021 e IN 01/2026 UERN:
    // 1. RECEBIMENTO_PROVISORIO_TECNICO (Fiscal Técnico)
    // 2. RECEBIMENTO_PROVISORIO_ADMINISTRATIVO (Fiscal Administrativo - certidões, encargos, regularidade)
    // 3. RECEBIMENTO_DEFINITIVO (Gestor do Contrato / Suplente)
    // 4. ENVIAR_PAGAMENTO / LIQUIDAR (PROAD ou Gestor)
    const updateData: any = {};

    if (acao === 'RECEBIMENTO_PROVISORIO_TECNICO' || acao === 'ATESTE_PROVISORIO') {
      if (!canPerformProvisionalAttest(session.role, contractRoles)) {
        return NextResponse.json(
          { error: 'Apenas o Fiscal Técnico (ou Fiscal Setorial/PROAD) pode emitir o Recebimento Provisório Técnico.' },
          { status: 403 }
        );
      }
      updateData.dataRecebimentoProvisorio = new Date();
      updateData.status = 'RECEBIMENTO_PROVISORIO_TECNICO';
      if (valorGlosa !== undefined) {
        const glosa = parseFloat(valorGlosa) || 0;
        updateData.valorGlosa = glosa;
        updateData.motivoGlosa = motivoGlosa || null;
        updateData.valorAtestadoFinal = Math.max(0, (medicao.valorNotaFiscal || 0) - glosa);
      }
    } else if (acao === 'RECEBIMENTO_PROVISORIO_ADMINISTRATIVO' || acao === 'CONFERENCIA_ADMINISTRATIVA') {
      if (!canPerformAdministrativeReceipt(session.role, contractRoles)) {
        return NextResponse.json(
          { error: 'Apenas o Fiscal Administrativo do contrato (ou PROAD) pode emitir o Recebimento Provisório Administrativo Complementar.' },
          { status: 403 }
        );
      }
      updateData.status = 'RECEBIMENTO_PROVISORIO_ADMINISTRATIVO';
    } else if (acao === 'RECEBIMENTO_DEFINITIVO' || acao === 'ATESTE_DEFINITIVO') {
      if (!canPerformDefinitiveAttest(session.role, contractRoles)) {
        return NextResponse.json(
          { error: 'O Recebimento Definitivo é privativo do Gestor do Contrato / Suplente (ou PROAD).' },
          { status: 403 }
        );
      }
      updateData.dataRecebimentoDefinitivo = new Date();
      updateData.status = 'RECEBIMENTO_DEFINITIVO_GESTOR';
    } else if (acao === 'ENVIAR_PAGAMENTO' || acao === 'LIQUIDAR') {
      const isGestorContrato = contractRoles.includes('GESTOR') || contractRoles.includes('SUPLENTE');
      if (!isAdminRole(session.role) && !isGestorContrato && session.role !== 'GESTOR') {
        return NextResponse.json(
          { error: 'Apenas a PROAD ou o Gestor do Contrato podem encaminhar para liquidação e pagamento.' },
          { status: 403 }
        );
      }
      if (acao === 'ENVIAR_PAGAMENTO') updateData.status = 'ENVIADO_PAGAMENTO_PROPLAN';
      if (acao === 'LIQUIDAR') updateData.status = 'LIQUIDADO_PAGO';
    }

    const updated = await prisma.medicaoDespesa.update({
      where: { id: medicaoId },
      data: updateData,
    });

    // Retroalimentação em tempo real para o PCA (interoperabilidade sistêmica)
    try {
      const contrato = await prisma.contrato.findUnique({
        where: { id: medicao.contratoId },
        include: { itens: true, fornecedor: true },
      });
      if (contrato && (contrato.origemPcaConsolidacaoId || contrato.itens.some((i) => i.origemPcaItemId))) {
        let statusExecucao: "RECEBIDO_PROVISORIO" | "RECEBIDO_DEFINITIVO" | "PAGO" | "EM_EXECUCAO" = "EM_EXECUCAO";
        if (acao === "ATESTE_PROVISORIO" || acao === "RECEBIMENTO_PROVISORIO_TECNICO") statusExecucao = "RECEBIDO_PROVISORIO";
        else if (acao === "ATESTE_DEFINITIVO" || acao === "RECEBIMENTO_DEFINITIVO") statusExecucao = "RECEBIDO_DEFINITIVO";
        else if (acao === "LIQUIDAR" || acao === "ENVIAR_PAGAMENTO") statusExecucao = "PAGO";

        notificarPcaExecucao({
          contratoId: contrato.id,
          numeroContrato: contrato.numeroContrato || (contrato.numeroEmpenho ? `NE ${contrato.numeroEmpenho}` : undefined),
          fornecedorNome: contrato.fornecedor.razaoSocial,
          fornecedorCnpj: contrato.fornecedor.cnpj,
          origemPcaConsolidacaoId: contrato.origemPcaConsolidacaoId,
          itensOrigemPcaIds: contrato.itens.map((i) => i.origemPcaItemId),
          statusExecucao,
          dataRecebimentoProv: updated.dataRecebimentoProvisorio,
          dataRecebimentoDef: updated.dataRecebimentoDefinitivo,
          dataAtesto: updated.dataRecebimentoDefinitivo || updated.dataRecebimentoProvisorio,
          numeroNotaFiscal: updated.numeroNotaFiscal,
        }).catch((e) => console.warn("Aviso ao notificar PCA:", e));

        // Atualiza a barrinha de percentual de execução no PCA consolidado
        notificarPcaExecucaoConsolidada(contrato.id).catch((e) =>
          console.warn("Aviso ao sincronizar % de execução no PCA:", e),
        );

        // Retroalimentação automática para o Controle de Estoque e Entregas (Patrimônio - DMP)
        if (acao === "ATESTE_PROVISORIO" || acao === "RECEBIMENTO_PROVISORIO_TECNICO") {
          notificarPatrimonioEstoque({
            tipoEvento: 'RECEBIMENTO_PROVISORIO_TRP',
            processoSei: contrato.processoSeiMae || updated.numeroNotaFiscal || '-',
            itemDescricao: contrato.objeto || `Bens do Contrato ${contrato.numeroContrato || ''}`,
            quantidade: 1,
            destino: '11.01.70 - PROAD - SPAT - SETOR DE PATRIMÔNIO (Quarentena/Conferência)',
            termoNumero: updated.numeroNotaFiscal || undefined,
          }).catch((e) => console.warn("Aviso ao notificar Patrimônio:", e));
        } else if (acao === "ATESTE_DEFINITIVO" || acao === "RECEBIMENTO_DEFINITIVO") {
          notificarPatrimonioEstoque({
            tipoEvento: 'RECEBIMENTO_DEFINITIVO_TRD',
            processoSei: contrato.processoSeiMae || updated.numeroNotaFiscal || '-',
            itemDescricao: contrato.objeto || `Bens do Contrato ${contrato.numeroContrato || ''}`,
            quantidade: 1,
            destino: '11.01 - PROAD - Almoxarifado Central (Incorporado/Disponível)',
            termoNumero: updated.numeroNotaFiscal || undefined,
          }).catch((e) => console.warn("Aviso ao notificar Patrimônio:", e));
        }
      }
    } catch (e) {
      console.warn("Falha silenciosa ao sincronizar execução com o PCA / Patrimônio:", e);
    }

    return NextResponse.json({ success: true, medicao: updated });
  } catch (error: any) {
    console.error('Erro ao atualizar medição:', error);
    return NextResponse.json({ error: error.message || 'Erro ao processar ateste' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });

    if (!isAdminRole(session.role)) {
      return NextResponse.json(
        { error: 'Apenas administradores da PROAD podem editar medições já registradas.' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const {
      id,
      referenciaMesAno,
      processoSeiDespesa,
      numeroNotaFiscal,
      dataEmissaoNf,
      valorNotaFiscal,
      valorGlosa,
      motivoGlosa,
      status,
    } = body;

    if (!id) {
      return NextResponse.json({ error: 'ID da medição é obrigatório.' }, { status: 400 });
    }

    const existing = await prisma.medicaoDespesa.findUnique({
      where: { id },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Medição não encontrada.' }, { status: 404 });
    }

    const vNf = valorNotaFiscal !== undefined ? parseFloat(valorNotaFiscal) : (existing.valorNotaFiscal || 0);
    const vGlosa = valorGlosa !== undefined ? parseFloat(valorGlosa) : (existing.valorGlosa || 0);
    const vAtestado = Math.max(0, vNf - vGlosa);

    const updated = await prisma.medicaoDespesa.update({
      where: { id },
      data: {
        ...(referenciaMesAno && { referenciaMesAno }),
        ...(processoSeiDespesa && { processoSeiDespesa }),
        ...(numeroNotaFiscal !== undefined && { numeroNotaFiscal }),
        ...(dataEmissaoNf !== undefined && {
          dataEmissaoNf: dataEmissaoNf ? new Date(dataEmissaoNf) : null,
        }),
        valorNotaFiscal: vNf,
        valorGlosa: vGlosa,
        ...(motivoGlosa !== undefined && { motivoGlosa }),
        valorAtestadoFinal: vAtestado,
        ...(status && { status }),
      },
      include: {
        contrato: {
          select: {
            id: true,
            numeroContrato: true,
            numeroEmpenho: true,
            objeto: true,
            processoSeiMae: true,
            valorGlobal: true,
            valorAtualizado: true,
            fornecedor: true,
          },
        },
        ordemServico: true,
      },
    });

    return NextResponse.json({ success: true, medicao: updated });
  } catch (error: any) {
    console.error('Erro ao editar medição:', error);
    return NextResponse.json({ error: error.message || 'Erro ao editar medição' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session || !isAdminRole(session.role)) {
      return NextResponse.json(
        { error: 'Apenas administradores podem excluir medições/faturas.' },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    let id = searchParams.get('id');

    if (!id) {
      try {
        const body = await request.json();
        id = body?.id;
      } catch (e) {
        // body may be empty if called with query param
      }
    }

    if (!id) {
      return NextResponse.json({ error: 'ID da medição é obrigatório.' }, { status: 400 });
    }

    const existing = await prisma.medicaoDespesa.findUnique({
      where: { id },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Medição não encontrada.' }, { status: 404 });
    }

    // O Administrador tem permissão irrestrita para exclusão de medições/faturas (inclusive atestadas ou liquidadas)
    await prisma.medicaoDespesa.delete({ where: { id } });

    registrarAuditoria({
      sistema: 'SGC',
      acao: 'EXCLUSAO',
      entidade: 'MedicaoDespesa',
      entidadeId: id,
      entidadeNome: `Medição ${existing.referenciaMesAno} - NF ${existing.numeroNotaFiscal || 'S/N'}`,
      descricao: `Exclusão de medição/fatura ref. ${existing.referenciaMesAno}`,
      usuario: {
        id: session.id,
        nome: session.nome,
        email: session.email,
        role: session.role,
      },
      dadosAnteriores: {
        id: existing.id,
        contratoId: existing.contratoId,
        referenciaMesAno: existing.referenciaMesAno,
        valorNotaFiscal: existing.valorNotaFiscal,
        status: existing.status,
      },
      rota: '/api/execucao/medicoes',
    });

    return NextResponse.json({ success: true, message: 'Medição/fatura excluída com sucesso.' });
  } catch (error: any) {
    console.error('Erro ao excluir medição:', error);
    return NextResponse.json({ error: error.message || 'Erro ao excluir medição' }, { status: 500 });
  }
}


