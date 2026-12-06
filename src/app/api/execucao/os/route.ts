import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { isAdminRole, canIssueOrder, getUserDesignatedContext } from '@/lib/rbac';
import { reservarProximoSequencial } from '@/lib/sequencial-documento';
import { notificarPcaExecucao, notificarPcaExecucaoConsolidada } from '@/lib/pca-integration-client';
import crypto from 'crypto';

export async function GET(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const contratoId = searchParams.get('contratoId');

    const whereClause: any = {};

    const isEquipeBensPatrimonioAlmox = Boolean(
      (session.unidadeSigla &&
        (session.unidadeSigla.toUpperCase().includes('PATRIMONIO') ||
          session.unidadeSigla.toUpperCase().includes('ALMOX'))) ||
        session.role === 'FISCAL_TECNICO'
    );

    if (!isAdminRole(session.role)) {
      const { contractIds } = await getUserDesignatedContext(session.id);
      if (contratoId) {
        if (!contractIds.includes(contratoId)) {
          if (isEquipeBensPatrimonioAlmox) {
            const cAq = await prisma.contrato.findFirst({
              where: {
                id: contratoId,
                tipoContrato: { in: ['FORNECIMENTO_SIMPLES', 'FORNECIMENTO_CONTINUADO'] },
              },
            });
            if (!cAq) return NextResponse.json({ ordens: [] });
            whereClause.contratoId = contratoId;
          } else {
            return NextResponse.json({ ordens: [] });
          }
        } else {
          whereClause.contratoId = contratoId;
        }
      } else {
        if (isEquipeBensPatrimonioAlmox) {
          whereClause.OR = [
            { contratoId: { in: contractIds } },
            { tipoOrdem: 'ORDEM_COMPRA' },
            { contrato: { tipoContrato: { in: ['FORNECIMENTO_SIMPLES', 'FORNECIMENTO_CONTINUADO'] } } },
          ];
        } else {
          whereClause.contratoId = { in: contractIds };
        }
      }
    } else if (contratoId) {
      whereClause.contratoId = contratoId;
    }

    const ordens = await prisma.ordemServico.findMany({
      where: whereClause,
      include: {
        contrato: {
          select: {
            id: true,
            numeroContrato: true,
            numeroEmpenho: true,
            objeto: true,
            processoSeiMae: true,
            tipoContrato: true,
            fornecedor: true,
          },
        },
        fiscalAdm: {
          select: { id: true, nome: true, email: true, matricula: true, role: true },
        },
        fiscalTecnicoEnvio: {
          select: { id: true, nome: true, email: true, matricula: true, role: true },
        },
        medicoes: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({ ordens });
  } catch (error: any) {
    return NextResponse.json({ error: 'Erro ao buscar ordens de serviço' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });

    const body = await request.json();
    const {
      contratoId,
      numeroOs,
      ano,
      processoSeiDespesa,
      descricaoServico,
      valorEstimado,
      tipoOrdem,
      referenciaMedicao,
      processoSeiMae,
      codigoVerificadorSei,
      codigoCrcSei,
      origemContratacao,
      numeroAtaRegistroPreco,
      dataContratacao,
      itensSolicitadosJson,
      prazoDiasEntrega,
      localEntrega,
      responsavelRecebimento,
    } = body;

    if (!contratoId || !numeroOs || !processoSeiDespesa || !descricaoServico || !valorEstimado) {
      return NextResponse.json(
        { error: 'Contrato, Número do documento, Processo SEI, Descrição e Valor Estimado são obrigatórios.' },
        { status: 400 }
      );
    }

    // Buscar contrato e validar tipo (Bens vs Serviços/Obras)
    const contrato = await prisma.contrato.findUnique({
      where: { id: contratoId },
      select: {
        id: true,
        tipoContrato: true,
        numeroContrato: true,
        numeroEmpenho: true,
        processoSeiMae: true,
        fornecedor: true,
      },
    });

    if (!contrato) {
      return NextResponse.json({ error: 'Contrato não encontrado.' }, { status: 404 });
    }

    const isAquisicao =
      contrato.tipoContrato === 'FORNECIMENTO_SIMPLES' ||
      contrato.tipoContrato === 'FORNECIMENTO_CONTINUADO';

    if (tipoOrdem === 'ORDEM_COMPRA' && !isAquisicao) {
      return NextResponse.json(
        {
          error:
            'Apenas contratos de aquisição de bens/materiais (fornecimento) podem receber Ordem de Compra (OC). Para serviços e obras, emita uma Ordem de Serviço (OS).',
        },
        { status: 400 }
      );
    }

    if (tipoOrdem === 'ORDEM_SERVICO' && isAquisicao) {
      return NextResponse.json(
        {
          error:
            'Contratos de aquisição de bens/materiais devem receber Ordem de Compra (OC), não Ordem de Serviço (OS).',
        },
        { status: 400 }
      );
    }

    // Verificar se usuário tem permissão para emitir OS/OC e se está vinculado ao contrato
    if (!isAdminRole(session.role)) {
      const resp = await prisma.contratoResponsavel.findFirst({
        where: {
          contratoId,
          userId: session.id,
          ativo: true,
        },
      });

      if (!resp) {
        return NextResponse.json(
          { error: 'Apenas Gestores, Suplentes ou Fiscais vinculados a este contrato podem emitir Ordem de Serviço/Compra.' },
          { status: 403 }
        );
      }

      if (
        resp.tipoAtuacao &&
        !['GESTOR', 'SUPLENTE', 'FISCAL_ADMINISTRATIVO'].includes(resp.tipoAtuacao)
      ) {
        return NextResponse.json(
          { error: 'Apenas o Gestor, Suplente ou Fiscal Administrativo deste contrato possui competência para emitir Ordens de Serviço ou Compra.' },
          { status: 403 }
        );
      }
    }

    const prefixoDoc = tipoOrdem === 'ORDEM_COMPRA' ? 'UERN-OC' : 'UERN-OS';
    const tipoDoc = tipoOrdem === 'ORDEM_COMPRA' ? 'ORDEM_COMPRA' : 'ORDEM_SERVICO';
    const anoDoc = ano ? parseInt(String(ano), 10) : new Date().getFullYear();

    // Transação atômica com lock de contrato, verificação de saldo de itens e reserva de sequencial
    let erroSaldoItem: string | null = null;
    const ordem = await prisma.$transaction(
      async (tx) => {
        // Lock de linha no contrato para serializar emissões concorrentes sobre o mesmo contrato
        await tx.$queryRaw`SELECT id FROM "contratos" WHERE id = ${contratoId} FOR UPDATE`;

        // Validação atômica de saldo de itens em Ordens de Compra
        if (Array.isArray(itensSolicitadosJson) && itensSolicitadosJson.length > 0) {
          const itensContrato = await tx.contratoItem.findMany({
            where: { contratoId },
          });
          const ordensAtivas = await tx.ordemServico.findMany({
            where: {
              contratoId,
              status: { notIn: ['CANCELADA', 'RECUSADA'] },
            },
            select: { itensSolicitadosJson: true },
          });

          const consumoPorItem = new Map<string, number>();
          for (const ord of ordensAtivas) {
            if (Array.isArray(ord.itensSolicitadosJson)) {
              for (const it of ord.itensSolicitadosJson as any[]) {
                const key = String(it.itemId || it.numeroItem || '');
                const qtd = Number(it.quantidadeSolicitada || it.quantidade || 0);
                if (key && qtd > 0) {
                  consumoPorItem.set(key, (consumoPorItem.get(key) || 0) + qtd);
                }
              }
            }
          }

          for (const reqItem of itensSolicitadosJson as any[]) {
            const key = String(reqItem.itemId || reqItem.numeroItem || '');
            const qtdSol = Number(reqItem.quantidadeSolicitada || reqItem.quantidade || 0);
            if (!key || qtdSol <= 0) continue;

            const itemDb = itensContrato.find(
              (ic) => ic.id === key || String(ic.numeroItem) === key
            );
            const qtdContratada = Number(itemDb?.quantidadeAtual ?? itemDb?.quantidadeOriginal ?? 0);
            if (itemDb && qtdContratada > 0) {
              const jaConsumido =
                (consumoPorItem.get(itemDb.id) || 0) +
                (itemDb.id !== String(itemDb.numeroItem)
                  ? consumoPorItem.get(String(itemDb.numeroItem)) || 0
                  : 0);
              const saldoDisponivel = qtdContratada - jaConsumido;
              if (qtdSol > saldoDisponivel + 0.0001) {
                erroSaldoItem = `Quantidade solicitada (${qtdSol}) para o item "${itemDb.descricao}" excede o saldo contratual disponível (${saldoDisponivel}).`;
                throw new Error(erroSaldoItem);
              }
            }
          }
        }

        let numFinal = (numeroOs || '').trim();
        const matchNumero = numFinal.match(/^(\d+)$/);
        if (matchNumero) {
          const seq = await reservarProximoSequencial(
            tipoDoc,
            anoDoc,
            parseInt(matchNumero[1], 10),
            tx
          );
          numFinal = seq.numeroFormatado;
        } else if (!numFinal) {
          const seq = await reservarProximoSequencial(tipoDoc, anoDoc, undefined, tx);
          numFinal = seq.numeroFormatado;
        }

        const timestamp = new Date().toISOString();
        const hashData = `${contratoId}:${numFinal}:${processoSeiDespesa}:${session.id}:${timestamp}`;
        const hashAssinatura = crypto
          .createHash('sha256')
          .update(hashData)
          .digest('hex')
          .slice(0, 32)
          .toUpperCase();

        const codVerificador =
          codigoVerificadorSei || Math.floor(10000000 + Math.random() * 90000000).toString();
        const codCrc =
          codigoCrcSei || Math.random().toString(36).substring(2, 10).toUpperCase();

        return await tx.ordemServico.create({
          data: {
            contratoId,
            numeroOs: numFinal,
            ano: anoDoc,
            tipoOrdem: tipoDoc,
            fiscalAdmId: session.id,
            processoSeiDespesa,
            descricaoServico,
            valorEstimado: parseFloat(valorEstimado),
            referenciaMedicao: referenciaMedicao || null,
            processoSeiMae: processoSeiMae || contrato.processoSeiMae || null,
            codigoVerificadorSei: codVerificador,
            codigoCrcSei: codCrc,
            origemContratacao: origemContratacao || null,
            numeroAtaRegistroPreco: numeroAtaRegistroPreco || null,
            dataContratacao: dataContratacao ? new Date(dataContratacao) : null,
            itensSolicitadosJson: itensSolicitadosJson ? itensSolicitadosJson : null,
            prazoDiasEntrega: prazoDiasEntrega
              ? parseInt(String(prazoDiasEntrega), 10)
              : tipoDoc === 'ORDEM_COMPRA'
              ? 30
              : null,
            localEntrega: localEntrega || null,
            responsavelRecebimento: responsavelRecebimento || null,
            hashAssinaturaEletronica: `${prefixoDoc}-${hashAssinatura}`,
            status: 'EMITIDA',
          },
          include: {
            contrato: true,
            fiscalAdm: true,
          },
        });
      },
      { timeout: 15000 }
    );

    // Retroalimentação em tempo real para a timeline do PCA (Interoperabilidade SGC -> PCA)
    try {
      const contratoCompleto = await prisma.contrato.findUnique({
        where: { id: contratoId },
        include: { itens: true, fornecedor: true },
      });
      if (
        contratoCompleto &&
        (contratoCompleto.origemPcaConsolidacaoId || contratoCompleto.itens.some((i) => i.origemPcaItemId))
      ) {
        // Se for ORDEM_COMPRA, o status inicial é ORDEM_EMITIDA (aguardando envio ao fornecedor pelo FT)
        // Se for ORDEM_SERVICO, já vai como EM_EXECUCAO diretamente
        const statusExecParaPca = tipoDoc === 'ORDEM_COMPRA' ? 'ORDEM_EMITIDA' : 'EM_EXECUCAO';
        await notificarPcaExecucao({
          contratoId: contratoCompleto.id,
          numeroContrato: contratoCompleto.numeroContrato || (contratoCompleto.numeroEmpenho ? `NE ${contratoCompleto.numeroEmpenho}` : undefined),
          fornecedorNome: contratoCompleto.fornecedor?.razaoSocial,
          fornecedorCnpj: contratoCompleto.fornecedor?.cnpj,
          origemPcaConsolidacaoId: contratoCompleto.origemPcaConsolidacaoId,
          itensOrigemPcaIds: contratoCompleto.itens.map((i) => i.origemPcaItemId),
          statusExecucao: statusExecParaPca,
          numeroOrdem: ordem.numeroOs,
          tipoOrdem: tipoDoc,
          referencia: referenciaMedicao || undefined,
          prazoDiasEntrega: prazoDiasEntrega ? parseInt(String(prazoDiasEntrega), 10) : 30,
        });
      }
    } catch (e) {
      console.warn('Aviso ao notificar PCA sobre emissão da Ordem:', e);
    }

    return NextResponse.json({ success: true, ordem }, { status: 201 });
  } catch (error: any) {
    console.error('Erro ao emitir OS/OC:', error);
    return NextResponse.json({ error: error.message || 'Erro ao emitir ordem' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });

    if (!isAdminRole(session.role)) {
      return NextResponse.json(
        { error: 'Apenas administradores da PROAD podem editar Ordens emitidas.' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { id, numeroOs, ano, processoSeiDespesa, descricaoServico, valorEstimado, status } = body;

    if (!id) {
      return NextResponse.json({ error: 'ID da Ordem é obrigatório.' }, { status: 400 });
    }

    const existing = await prisma.ordemServico.findUnique({
      where: { id },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Ordem não encontrada.' }, { status: 404 });
    }

    const updated = await prisma.ordemServico.update({
      where: { id },
      data: {
        ...(numeroOs && { numeroOs }),
        ...(ano && { ano: parseInt(ano) }),
        ...(processoSeiDespesa && { processoSeiDespesa }),
        ...(descricaoServico && { descricaoServico }),
        ...(valorEstimado !== undefined && { valorEstimado: parseFloat(valorEstimado) }),
        ...(status && { status }),
      },
      include: {
        contrato: true,
        fiscalAdm: true,
      },
    });

    if (updated.contratoId) {
      notificarPcaExecucaoConsolidada(updated.contratoId).catch((e) =>
        console.warn('Aviso ao sincronizar OS/OC concluída com PCA:', e),
      );
    }

    return NextResponse.json({ success: true, ordem: updated });
  } catch (error: any) {
    console.error('Erro ao atualizar OS/OC:', error);
    return NextResponse.json({ error: error.message || 'Erro ao atualizar ordem' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session || !isAdminRole(session.role)) {
      return NextResponse.json(
        { error: 'Apenas administradores podem excluir Ordens de Serviço ou Compra.' },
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
      return NextResponse.json({ error: 'ID da Ordem é obrigatório.' }, { status: 400 });
    }

    const existing = await prisma.ordemServico.findUnique({
      where: { id },
      include: {
        medicoes: true,
      },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Ordem de serviço/compra não encontrada.' }, { status: 404 });
    }

    // Regra: Bloquear se houver medições com ateste definitivo ou liquidação
    const temMedicaoAtestada = existing.medicoes?.some(
      (m) => m.dataRecebimentoDefinitivo !== null || m.status === 'LIQUIDADO_PAGO'
    );

    if (temMedicaoAtestada) {
      return NextResponse.json(
        {
          error:
            'Não é permitido excluir ordens que já possuem medições/faturas atestadas definitivamente ou liquidadas.',
        },
        { status: 400 }
      );
    }

    // Se houver medições vinculadas ainda não atestadas, desvincular da OS
    await prisma.$transaction(async (tx) => {
      await tx.medicaoDespesa.updateMany({
        where: { ordemServicoId: id },
        data: { ordemServicoId: null },
      });
      await tx.ordemServico.delete({ where: { id } });
    });

    return NextResponse.json({ success: true, message: 'Ordem excluída com sucesso.' });
  } catch (error: any) {
    console.error('Erro ao excluir OS/OC:', error);
    return NextResponse.json({ error: error.message || 'Erro ao excluir ordem' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });

    const body = await request.json();
    const { action, ordemId, dataEnvioFornecedor, comprovanteEnvioSei, observacoesEnvio } = body;

    if (action === 'registrar_remessa') {
      if (!ordemId) {
        return NextResponse.json({ error: 'ID da ordem é obrigatório.' }, { status: 400 });
      }

      const ordem = await prisma.ordemServico.findUnique({
        where: { id: ordemId },
        include: {
          contrato: {
            include: { itens: true, fornecedor: true },
          },
        },
      });

      if (!ordem) {
        return NextResponse.json({ error: 'Ordem não encontrada.' }, { status: 404 });
      }

      // Validar se usuário tem permissão para registrar remessa (Fiscal Técnico, Equipe de Bens Patrimônio/Almoxarifado, Gestor ou Admin)
      if (!isAdminRole(session.role)) {
        const resp = await prisma.contratoResponsavel.findFirst({
          where: {
            contratoId: ordem.contratoId,
            userId: session.id,
            ativo: true,
          },
        });

        const isEquipeBens = Boolean(
          (session.unidadeSigla &&
            (session.unidadeSigla.toUpperCase().includes('PATRIMONIO') ||
              session.unidadeSigla.toUpperCase().includes('ALMOX'))) ||
            session.role === 'FISCAL_TECNICO'
        );

        if (!resp && !isEquipeBens) {
          return NextResponse.json(
            { error: 'Apenas Gestores ou Fiscais vinculados a este contrato (ou equipe técnica de bens) podem registrar a remessa ao fornecedor.' },
            { status: 403 }
          );
        }
      }

      const dtEnvio = dataEnvioFornecedor ? new Date(dataEnvioFornecedor) : new Date();
      const prazoDias = ordem.prazoDiasEntrega || 30;
      const dtLimite = new Date(dtEnvio.getTime() + prazoDias * 24 * 60 * 60 * 1000);

      const ordemAtualizada = await prisma.ordemServico.update({
        where: { id: ordemId },
        data: {
          status: 'ENVIADA_FORNECEDOR',
          dataEnvioFornecedor: dtEnvio,
          dataLimiteEntrega: dtLimite,
          fiscalTecnicoEnvioId: session.id,
          comprovanteEnvioSei: comprovanteEnvioSei || null,
          observacoesEnvio: observacoesEnvio || null,
        },
        include: {
          contrato: true,
          fiscalAdm: true,
          fiscalTecnicoEnvio: true,
        },
      });

      // Notificar PCA em tempo real sobre a remessa formal ao fornecedor (início do prazo de entrega)
      try {
        const c = ordem.contrato;
        if (c && (c.origemPcaConsolidacaoId || c.itens.some((i) => i.origemPcaItemId))) {
          await notificarPcaExecucao({
            contratoId: c.id,
            numeroContrato: c.numeroContrato || (c.numeroEmpenho ? `NE ${c.numeroEmpenho}` : undefined),
            fornecedorNome: c.fornecedor?.razaoSocial,
            fornecedorCnpj: c.fornecedor?.cnpj,
            origemPcaConsolidacaoId: c.origemPcaConsolidacaoId,
            itensOrigemPcaIds: c.itens.map((i) => i.origemPcaItemId),
            statusExecucao: 'EM_EXECUCAO',
            numeroOrdem: ordem.numeroOs,
            tipoOrdem: ordem.tipoOrdem,
            referencia: ordem.referenciaMedicao || undefined,
            dataEnvioFornecedor: dtEnvio,
            prazoDiasEntrega: prazoDias,
            dataLimiteEntrega: dtLimite,
            comprovanteEnvioSei: comprovanteEnvioSei || undefined,
          });
        }
      } catch (e) {
        console.warn('Aviso ao notificar PCA sobre remessa da ordem:', e);
      }

      return NextResponse.json({ success: true, ordem: ordemAtualizada });
    }

    return NextResponse.json({ error: 'Ação não suportada.' }, { status: 400 });
  } catch (error: any) {
    console.error('Erro ao atualizar remessa da ordem:', error);
    return NextResponse.json({ error: error.message || 'Erro ao processar remessa' }, { status: 500 });
  }
}


