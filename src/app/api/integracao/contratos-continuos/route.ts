import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const anoPcaParam = searchParams.get('anoPca');
    const anoPca = anoPcaParam ? parseInt(anoPcaParam, 10) : new Date().getFullYear();
    const incluirTodosAtivos = searchParams.get('incluirTodosAtivos') === '1';
    const incluirRascunhos = searchParams.get('incluirRascunhos') === '1';

    const authHeader = request.headers.get('authorization');
    const serviceKey = process.env.PROAD_SERVICE_KEY || 'proad_interop_internal_service_key_2026_uern';

    // Verificação de autorização de serviço
    if (authHeader && authHeader !== `Bearer ${serviceKey}`) {
      return NextResponse.json({ error: 'Chave de integração PROAD inválida.' }, { status: 401 });
    }

    // Busca contratos ativos (quando incluirTodosAtivos=1, inclui serviços e fornecimentos ativos para vínculo direto no PCA)
    const contratos = await prisma.contrato.findMany({
      where: incluirTodosAtivos
        ? { status: 'ATIVO' }
        : {
            status: 'ATIVO',
            OR: [
              { tipoVigencia: 'CONTINUADO' },
              { tipoContrato: 'FORNECIMENTO_CONTINUADO' },
              { tipoContrato: 'SERVICO_COM_DEDICACAO_TERCEIRIZACAO' },
              { tipoContrato: 'LOCACAO_IMOVEL' },
            ],
          },
      include: {
        fornecedor: {
          select: {
            id: true,
            razaoSocial: true,
            nomeFantasia: true,
            cnpj: true,
          },
        },
        responsaveis: {
          include: {
            user: {
              select: {
                nome: true,
                email: true,
                role: true,
              },
            },
          },
        },
      },
      orderBy: { vigenciaFim: 'asc' },
    });

    // Mapeia e calcula projeções para o ano de planejamento do PCA
    const contratosProjetados = contratos.map((c) => {
      const dataFim = new Date(c.vigenciaFim);
      const dataInicio = new Date(c.vigenciaInicio);
      const anoFim = dataFim.getFullYear();
      const mesFim = dataFim.getMonth() + 1;

      // Anos totais decorridos desde o primeiro termo do contrato
      const diffAnos = Math.max(1, Math.round((dataFim.getTime() - dataInicio.getTime()) / (1000 * 60 * 60 * 24 * 365)));
      const anosVigencia = c.anosVigencia && c.anosVigencia > 0 ? c.anosVigencia : diffAnos;

      // Valor anualizado estimado
      const valorAnualizado = c.valorAtualizado && anosVigencia > 0 ? c.valorAtualizado / anosVigencia : c.valorGlobal;

      // Regra Lei 14.133/2021: Limite máximo decenal (10 anos) para contínuos
      const atingiraLimiteDecenal = diffAnos >= 10;
      const tipoDemandaSugerida = atingiraLimiteDecenal ? 'NOVA' : 'RENOVACAO';

      // Relevância para o ano selecionado do PCA
      const venceNoAnoPca = anoFim === anoPca;
      const vigenciaAdentraAnoPca = anoFim >= anoPca;

      return {
        id: c.id,
        numeroContrato: c.numeroContrato || `Contrato s/n (${c.processoSeiMae})`,
        processoSeiMae: c.processoSeiMae,
        objeto: c.objeto,
        tipoContrato: c.tipoContrato,
        tipoVigencia: c.tipoVigencia,
        status: c.status,
        vigenciaInicio: c.vigenciaInicio.toISOString(),
        vigenciaFim: c.vigenciaFim.toISOString(),
        anoTerminoVigencia: anoFim,
        mesTerminoVigencia: mesFim,
        anosVigenciaAcumulados: diffAnos,
        atingiraLimiteDecenal,
        valorGlobal: c.valorGlobal,
        valorAtualizado: c.valorAtualizado,
        valorAnualizadoEstimado: Math.round(valorAnualizado * 100) / 100,
        tipoDemandaSugerida,
        venceNoAnoPca,
        vigenciaAdentraAnoPca,
        origemPcaConsolidacaoId: c.origemPcaConsolidacaoId,
        pcaAnoVinculado: c.pcaAnoVinculado,
        pcaCodigoPncp: c.pcaCodigoPncp,
        pcaValorPlanejado: c.pcaValorPlanejado,
        pcaIntencaoProrrogacaoMeses: c.pcaIntencaoProrrogacaoMeses,
        pcaRecorrenteId: c.pcaRecorrenteId,
        pcaRecorrenteTitulo: c.pcaRecorrenteTitulo,
        pcaRecorrenteCategoria: c.pcaRecorrenteCategoria,
        pcaRecorrenteUnidade: c.pcaRecorrenteUnidade,
        sugestaoDfd: {
          descricaoSumaria: `${tipoDemandaSugerida === 'RENOVACAO' ? 'Renovação' : 'Nova Contratação'} - ${c.objeto}`,
          justificativa: `Continuidade da prestação de serviços vinculados ao ${c.numeroContrato || 'Contrato'} (Processo SEI ${c.processoSeiMae}). Fornecedor: ${c.fornecedor.razaoSocial} (CNPJ ${c.fornecedor.cnpj}). Vencimento atual da vigência em ${dataFim.toLocaleDateString('pt-BR')}.`,
          tipoDemanda: tipoDemandaSugerida,
          dataPretendida: c.vigenciaFim.toISOString().split('T')[0],
          valorEstimado: Math.round(valorAnualizado * 100) / 100,
        },
        fornecedor: {
          id: c.fornecedor.id,
          razaoSocial: c.fornecedor.razaoSocial,
          nomeFantasia: c.fornecedor.nomeFantasia,
          cnpj: c.fornecedor.cnpj,
        },
        responsaveis: c.responsaveis.map((r) => ({
          tipoFiscalizacao: r.tipoAtuacao,
          nome: r.user.nome,
          email: r.user.email,
        })),
      };
    });

    // Filtra preferencialmente os que impactam o exercício do PCA solicitado
    const contratosRelevantes = contratosProjetados.filter((c) => c.vigenciaAdentraAnoPca);

    // Busca processos recebidos da Homologação/PCA ou na Esteira Pós-Homologação no SGC
    const processosPosHomologacao = await prisma.contrato.findMany({
      where: {
        OR: [
          { origemPcaConsolidacaoId: { not: null } },
          {
            etapaFluxoPosHomologacao: {
              in: [
                'AGUARDANDO_EMPENHO',
                'AGUARDANDO_DESIGNACAO_PROAD',
                'AGUARDANDO_UCI',
                'AGUARDANDO_ELABORACAO_CONTRATO',
                'EXECUCAO_DIRETA_EMPENHO',
              ],
            },
          },
        ],
      },
      include: {
        fornecedor: true,
        itens: { orderBy: { numeroItem: 'asc' } },
        responsaveis: {
          include: {
            user: {
              select: { id: true, nome: true, email: true, matricula: true, role: true },
            },
          },
        },
      },
      orderBy: { updatedAt: 'desc' },
    });

    const servidoresDisponiveis = await prisma.user.findMany({
      where: { ativo: true },
      select: { id: true, nome: true, email: true, matricula: true, role: true },
      orderBy: { nome: 'asc' },
    });

    let rascunhosDisponiveis: Array<{
      id: string;
      origem: 'RASCUNHO';
      tituloIdentificador: string;
      numeroContrato: string;
      processoSeiMae: string;
      objeto: string;
      fornecedorNome: string;
      fornecedorCnpj: string;
      vigenciaInicio: string | null;
      vigenciaFim: string | null;
      anosVigencia: number;
      valorGlobal: number;
      valorAnualizadoEstimado: number;
      status: 'RASCUNHO';
      pcaRecorrenteId: string | null;
      pcaRecorrenteTitulo: string | null;
      pcaRecorrenteCategoria: string | null;
      pcaRecorrenteUnidade: string | null;
    }> = [];

    if (incluirRascunhos) {
      const rascunhosRaw = await prisma.contratoRascunho.findMany({
        orderBy: { updatedAt: 'desc' },
      });
      rascunhosDisponiveis = rascunhosRaw.map((r) => {
        const d: any = (r.dados && typeof r.dados === 'object') ? r.dados : {};
        const vGlobal = Number(d.valorGlobal) || 0;
        const anos = Number(d.anosVigencia) > 0 ? Number(d.anosVigencia) : 1;
        const vAnual =
          d.valorAnual != null && Number(d.valorAnual) >= 0
            ? Number(d.valorAnual)
            : anos > 0
              ? Math.round((vGlobal / anos) * 100) / 100
              : vGlobal;
        const fornNome =
          d.fornecedorNovo?.razaoSocial ||
          d.fornecedorNome ||
          r.tituloIdentificador ||
          'Fornecedor em rascunho';
        const fornCnpj = d.fornecedorNovo?.cnpj || d.fornecedorCnpj || '';
        return {
          id: r.id,
          origem: 'RASCUNHO',
          tituloIdentificador: r.tituloIdentificador || r.numeroContrato || 'Rascunho sem título',
          numeroContrato: r.numeroContrato || d.numeroContrato || 'S/N (Rascunho)',
          processoSeiMae: r.processoSei || d.processoSeiMae || '',
          objeto: r.objeto || d.objeto || '',
          fornecedorNome: String(fornNome),
          fornecedorCnpj: String(fornCnpj),
          vigenciaInicio: d.vigenciaInicio ? String(d.vigenciaInicio) : null,
          vigenciaFim: d.vigenciaFim ? String(d.vigenciaFim) : null,
          anosVigencia: anos,
          valorGlobal: vGlobal,
          valorAnualizadoEstimado: vAnual,
          status: 'RASCUNHO',
          pcaRecorrenteId: d.pcaRecorrenteId || null,
          pcaRecorrenteTitulo: d.pcaRecorrenteTitulo || null,
          pcaRecorrenteCategoria: d.pcaRecorrenteCategoria || null,
          pcaRecorrenteUnidade: d.pcaRecorrenteUnidade || null,
        };
      });
    }

    return NextResponse.json({
      timestamp: new Date().toISOString(),
      anoPcaReferencia: anoPca,
      totalContratosContinuadosAtivos: contratos.length,
      totalImpactamAnoPca: contratosRelevantes.length,
      contratos: contratosRelevantes,
      todosContratosContinuados: contratosProjetados,
      rascunhosDisponiveis,
      processosPosHomologacao,
      servidoresDisponiveis,
    });
  } catch (err: any) {
    console.error('Erro ao consultar contratos contínuos para PCA:', err);
    return NextResponse.json({ error: err.message || 'Erro ao consultar contratos.' }, { status: 500 });
  }
}
