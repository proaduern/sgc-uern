import prisma from '@/lib/prisma';

/**
 * Cliente de Integração SGC -> PCA (Retroalimentação em Tempo Real)
 * Permite que eventos da fase de Gestão de Contratos (Formalização, Aditivos,
 * Encerramento/Rescisão, Medições/NFs, Atestos, Pagamentos e Entregas de OS/OC)
 * retroalimentem automaticamente as consolidações e itens correspondentes no PCA.
 */

interface NotificarPcaParams {
  contratoId?: string;
  numeroContrato?: string;
  ataId?: string;
  numeroAta?: string;
  fornecedorNome?: string;
  fornecedorCnpj?: string;
  origemPcaConsolidacaoId?: string | null;
  itensOrigemPcaIds?: (string | null)[];
  statusExecucao:
    | 'CONTRATADO'
    | 'ORDEM_EMITIDA'
    | 'EM_EXECUCAO'
    | 'RECEBIDO_PROVISORIO'
    | 'RECEBIDO_DEFINITIVO'
    | 'PAGO'
    | 'REMETIDO_DEMANDANTE';
  dataRecebimentoProv?: Date | string | null;
  dataRecebimentoDef?: Date | string | null;
  dataAtesto?: Date | string | null;
  numeroNotaFiscal?: string | null;
  numeroOrdem?: string | null;
  tipoOrdem?: string | null;
  referencia?: string | null;
  dataEnvioFornecedor?: Date | string | null;
  prazoDiasEntrega?: number | null;
  dataLimiteEntrega?: Date | string | null;
  comprovanteEnvioSei?: string | null;
}

export const STATUS_MEDICAO_ATESTADO_DEFINITIVO = new Set<string>([
  'ATESTE_DEFINITIVO_GESTOR',
  'RECEBIMENTO_DEFINITIVO_GESTOR',
  'ENVIADO_PAGAMENTO_PROPLAN',
  'LIQUIDADO_PAGO',
]);

export const STATUS_MEDICAO_EM_ATESTE = new Set<string>([
  'AGUARDANDO_ENVIO_NF',
  'EM_CONFERENCIA_ADM',
  'ATESTE_PROVISORIO_TECNICO',
  'RECEBIMENTO_PROVISORIO_TECNICO',
  'RECEBIMENTO_PROVISORIO_ADMINISTRATIVO',
]);

export interface SnapshotExecucaoPca {
  contratoId: string;
  origemPcaConsolidacaoId: string | null;
  pcaAno: number;
  numeroContrato: string;
  processoSeiMae: string;
  fornecedorNome: string;
  fornecedorCnpj: string;
  statusContrato: string;
  vigenciaInicio: string;
  vigenciaFim: string;
  anosVigenciaAcumulados: number;
  valorGlobal: number;
  valorAtualizado: number;
  valorAnualizado: number;
  valorEmpenhado: number;
  valorEmAteste: number;
  valorAtestado: number;
  valorPago: number;
  qtdMedicoesAtestadas: number;
  qtdEntregasConcluidas: number;
  ultimaNotaFiscal: string | null;
  atualizadoEm: string;
}

function extrairAnoReferencia(
  referenciaMesAno?: string | null,
  dataRef?: Date | null,
  fallback?: Date | null,
): number | null {
  if (referenciaMesAno) {
    const m = referenciaMesAno.match(/(20\d{2})/);
    if (m) return parseInt(m[1], 10);
  }
  if (dataRef && !Number.isNaN(dataRef.getTime())) return dataRef.getUTCFullYear();
  if (fallback && !Number.isNaN(fallback.getTime())) return fallback.getUTCFullYear();
  return null;
}

export function montarSnapshotExecucaoContrato(
  contrato: {
    id: string;
    numeroContrato: string | null;
    numeroEmpenho: string | null;
    processoSeiMae: string;
    status: string;
    vigenciaInicio: Date;
    vigenciaFim: Date;
    anosVigencia: number | null;
    valorGlobal: number;
    valorAtualizado: number;
    valorEmpenhado: number | null;
    origemPcaConsolidacaoId: string | null;
    pcaAnoVinculado: number | null;
    fornecedor: { razaoSocial: string; cnpj: string };
    medicoes: Array<{
      referenciaMesAno: string;
      numeroNotaFiscal: string | null;
      dataEmissaoNf: Date | null;
      valorNotaFiscal: number | null;
      valorGlosa: number;
      valorAtestadoFinal: number | null;
      status: string;
      createdAt: Date;
    }>;
    ordensServico: Array<{
      referenciaMedicao: string | null;
      valorEstimado: number;
      status: string;
      dataEmissao: Date;
    }>;
  },
  anoAlvo?: number,
): SnapshotExecucaoPca {
  const anoPca = anoAlvo || contrato.pcaAnoVinculado || new Date().getFullYear();

  const diffMs = contrato.vigenciaFim.getTime() - contrato.vigenciaInicio.getTime();
  const diffAnos = Math.max(1, Math.round(diffMs / (1000 * 60 * 60 * 24 * 365)));
  const anosBase =
    contrato.anosVigencia && contrato.anosVigencia > 0 ? contrato.anosVigencia : diffAnos;
  const valorAtual = contrato.valorAtualizado || contrato.valorGlobal || 0;
  const valorAnualizado =
    anosBase > 0 ? Math.round((valorAtual / anosBase) * 100) / 100 : valorAtual;

  // Filtra medições do exercício do PCA (ou todas se nenhuma tiver ano explícito compatível e contrato for de 1 ano no mesmo exercício)
  const medicoesDoAno = contrato.medicoes.filter((m) => {
    const anoMed = extrairAnoReferencia(m.referenciaMesAno, m.dataEmissaoNf, m.createdAt);
    return anoMed === anoPca;
  });

  let valorEmAteste = 0;
  let valorAtestado = 0;
  let valorPago = 0;
  let qtdMedicoesAtestadas = 0;
  let ultimaNotaFiscal: string | null = null;

  const medicoesOrdenadas = [...medicoesDoAno].sort(
    (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
  );
  for (const m of medicoesOrdenadas) {
    if (!ultimaNotaFiscal && m.numeroNotaFiscal) {
      ultimaNotaFiscal = m.numeroNotaFiscal;
    }
    const valorLiquido =
      m.valorAtestadoFinal != null
        ? m.valorAtestadoFinal
        : Math.max(0, (m.valorNotaFiscal || 0) - (m.valorGlosa || 0));

    if (STATUS_MEDICAO_ATESTADO_DEFINITIVO.has(m.status)) {
      valorAtestado += valorLiquido;
      qtdMedicoesAtestadas++;
      if (m.status === 'LIQUIDADO_PAGO') {
        valorPago += valorLiquido;
      }
    } else if (STATUS_MEDICAO_EM_ATESTE.has(m.status)) {
      valorEmAteste += valorLiquido;
    }
  }

  // Entregas de bens / OS concluídas no exercício (para bens/materiais ou quando não houver medição de fatura)
  const osConcluidasDoAno = contrato.ordensServico.filter((os) => {
    if (os.status !== 'CONCLUIDA') return false;
    const anoOs = extrairAnoReferencia(os.referenciaMedicao, os.dataEmissao, os.dataEmissao);
    return anoOs === anoPca;
  });
  const qtdEntregasConcluidas = osConcluidasDoAno.length;
  if (valorAtestado === 0 && qtdEntregasConcluidas > 0) {
    valorAtestado = osConcluidasDoAno.reduce((s, os) => s + (os.valorEstimado || 0), 0);
  }

  return {
    contratoId: contrato.id,
    origemPcaConsolidacaoId: contrato.origemPcaConsolidacaoId,
    pcaAno: anoPca,
    numeroContrato:
      contrato.numeroContrato ||
      (contrato.numeroEmpenho
        ? `NE ${contrato.numeroEmpenho}`
        : `Contrato s/n (${contrato.processoSeiMae})`),
    processoSeiMae: contrato.processoSeiMae,
    fornecedorNome: contrato.fornecedor.razaoSocial,
    fornecedorCnpj: contrato.fornecedor.cnpj,
    statusContrato: contrato.status,
    vigenciaInicio: contrato.vigenciaInicio.toISOString(),
    vigenciaFim: contrato.vigenciaFim.toISOString(),
    anosVigenciaAcumulados: diffAnos,
    valorGlobal: contrato.valorGlobal,
    valorAtualizado: valorAtual,
    valorAnualizado,
    valorEmpenhado: contrato.valorEmpenhado || 0,
    valorEmAteste: Math.round(valorEmAteste * 100) / 100,
    valorAtestado: Math.round(valorAtestado * 100) / 100,
    valorPago: Math.round(valorPago * 100) / 100,
    qtdMedicoesAtestadas,
    qtdEntregasConcluidas,
    ultimaNotaFiscal,
    atualizadoEm: new Date().toISOString(),
  };
}

export async function notificarPcaExecucaoConsolidada(
  contratoId: string,
  anoAlvo?: number,
): Promise<{ sucesso: boolean; error?: string }> {
  try {
    const contrato = await prisma.contrato.findUnique({
      where: { id: contratoId },
      include: {
        fornecedor: { select: { razaoSocial: true, cnpj: true } },
        medicoes: {
          select: {
            referenciaMesAno: true,
            numeroNotaFiscal: true,
            dataEmissaoNf: true,
            valorNotaFiscal: true,
            valorGlosa: true,
            valorAtestadoFinal: true,
            status: true,
            createdAt: true,
          },
        },
        ordensServico: {
          select: {
            referenciaMedicao: true,
            valorEstimado: true,
            status: true,
            dataEmissao: true,
          },
        },
      },
    });

    if (!contrato) return { sucesso: false, error: 'Contrato não encontrado.' };

    const snapshot = montarSnapshotExecucaoContrato(contrato, anoAlvo);
    const pcaBaseUrl =
      process.env.PCA_API_URL || process.env.NEXT_PUBLIC_PCA_URL || 'https://pca-uern.vercel.app';
    const serviceKey =
      process.env.PROAD_SERVICE_KEY || 'proad_interop_internal_service_key_2026_uern';

    const response = await fetch(`${pcaBaseUrl}/api/integracao/sgc/sincronizar-execucao-pca`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${serviceKey}`,
      },
      body: JSON.stringify(snapshot),
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      console.warn('[Interop SGC -> PCA Consolidado] Falha:', errData);
      return { sucesso: false, error: errData.error || response.statusText };
    }

    return { sucesso: true };
  } catch (err: any) {
    console.warn('[Interop SGC -> PCA Consolidado] Aviso:', err?.message || err);
    return { sucesso: false, error: err?.message || 'Erro de rede' };
  }
}

export async function notificarPcaExecucao(
  params: NotificarPcaParams,
): Promise<{ sucesso: boolean; error?: string }> {
  try {
    const pcaBaseUrl =
      process.env.PCA_API_URL || process.env.NEXT_PUBLIC_PCA_URL || 'https://pca-uern.vercel.app';
    const serviceKey =
      process.env.PROAD_SERVICE_KEY || 'proad_interop_internal_service_key_2026_uern';

    const payload = {
      ...params,
      itensOrigemPcaIds: params.itensOrigemPcaIds?.filter(Boolean),
    };

    const response = await fetch(`${pcaBaseUrl}/api/integracao/sgc/atualizar-execucao-item`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${serviceKey}`,
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      console.warn('[Interop SGC -> PCA] Falha ao notificar PCA:', errData);
      return { sucesso: false, error: errData.error || response.statusText };
    }

    return { sucesso: true };
  } catch (err: any) {
    console.warn('[Interop SGC -> PCA] Aviso: Não foi possível contatar o serviço do PCA:', err.message);
    return { sucesso: false, error: err.message };
  }
}

/**
 * Notifica o PCA (módulo Demandas Recorrentes) quando um contrato vinculado
 * é efetivado a partir de um rascunho, atualizado, aditivado, repactuado ou encerrado.
 */
export async function notificarPcaRecorrente(
  contratoId: string,
  opcoes?: { rascunhoPromovidoId?: string | null },
): Promise<{ sucesso: boolean; error?: string }> {
  try {
    const contrato = await prisma.contrato.findUnique({
      where: { id: contratoId },
      include: {
        fornecedor: { select: { razaoSocial: true, cnpj: true } },
      },
    });
    if (!contrato) return { sucesso: false, error: 'Contrato não encontrado.' };
    if (!contrato.pcaRecorrenteId && !opcoes?.rascunhoPromovidoId) {
      return { sucesso: true };
    }

    const diffMs = contrato.vigenciaFim.getTime() - contrato.vigenciaInicio.getTime();
    const diffAnos = Math.max(1, Math.round(diffMs / (1000 * 60 * 60 * 24 * 365)));
    const anosBase =
      contrato.anosVigencia && contrato.anosVigencia > 0 ? contrato.anosVigencia : diffAnos;
    const valorAtual = contrato.valorAtualizado || contrato.valorGlobal || 0;
    const valorAnualizado =
      anosBase > 0 ? Math.round((valorAtual / anosBase) * 100) / 100 : valorAtual;

    const pcaBaseUrl = (
      process.env.PCA_API_URL ||
      process.env.NEXT_PUBLIC_PCA_URL ||
      'https://pca-uern.vercel.app'
    ).replace(/\/$/, '');
    const serviceKey =
      process.env.PROAD_SERVICE_KEY || 'proad_interop_internal_service_key_2026_uern';

    const response = await fetch(`${pcaBaseUrl}/api/integracao/sgc/sincronizar-recorrente`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${serviceKey}`,
      },
      body: JSON.stringify({
        contratoId: contrato.id,
        rascunhoPromovidoId: opcoes?.rascunhoPromovidoId || null,
        pcaRecorrenteId: contrato.pcaRecorrenteId || null,
        numeroContrato:
          contrato.numeroContrato ||
          (contrato.numeroEmpenho
            ? `NE ${contrato.numeroEmpenho}`
            : `Contrato s/n (${contrato.processoSeiMae})`),
        processoSeiMae: contrato.processoSeiMae,
        fornecedorNome: contrato.fornecedor.razaoSocial,
        fornecedorCnpj: contrato.fornecedor.cnpj,
        statusContrato: contrato.status,
        vigenciaInicio: contrato.vigenciaInicio.toISOString(),
        vigenciaFim: contrato.vigenciaFim.toISOString(),
        valorGlobal: contrato.valorGlobal,
        valorAtualizado: valorAtual,
        valorAnualizado,
        anosVigenciaAcumulados: diffAnos,
        atingiraLimiteDecenal: diffAnos >= 10,
        atualizadoEm: new Date().toISOString(),
      }),
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      console.warn('[Interop SGC -> PCA Recorrente] Falha:', errData);
      return { sucesso: false, error: errData.error || response.statusText };
    }

    return { sucesso: true };
  } catch (err: any) {
    console.warn('[Interop SGC -> PCA Recorrente] Aviso:', err?.message || err);
    return { sucesso: false, error: err?.message || 'Erro de rede' };
  }
}
