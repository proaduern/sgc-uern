import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { montarSnapshotExecucaoContrato } from '@/lib/pca-integration-client';

export const dynamic = 'force-dynamic';

function validarServiceKey(request: NextRequest): boolean {
  const authHeader = request.headers.get('authorization');
  const serviceKey =
    process.env.PROAD_SERVICE_KEY || 'proad_interop_internal_service_key_2026_uern';
  return authHeader === `Bearer ${serviceKey}`;
}

export async function POST(request: NextRequest) {
  try {
    if (!validarServiceKey(request)) {
      return NextResponse.json({ error: 'Chave de integração PROAD inválida.' }, { status: 401 });
    }

    const body = await request.json();
    const {
      contratoId,
      consolidacaoId,
      pcaAno,
      codigoPncp,
      valorPlanejadoPca,
      intencaoProrrogacaoMeses,
    } = body;

    if (!contratoId || !consolidacaoId || !pcaAno) {
      return NextResponse.json(
        { error: 'contratoId, consolidacaoId e pcaAno são obrigatórios.' },
        { status: 400 },
      );
    }

    const contrato = await prisma.contrato.findUnique({
      where: { id: String(contratoId) },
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

    if (!contrato) {
      return NextResponse.json(
        { error: 'Contrato não encontrado no SGC. Cadastre o contrato no SGC antes de confirmar a renovação.' },
        { status: 404 },
      );
    }

    // TRAVA T3: apenas contratos ATIVOS podem ser vinculados como renovação vigente
    if (contrato.status !== 'ATIVO') {
      return NextResponse.json(
        {
          error: `O contrato ${contrato.numeroContrato || contrato.processoSeiMae} está com status "${contrato.status}" no SGC e não pode ser confirmado como renovação contratual.`,
        },
        { status: 409 },
      );
    }

    // TRAVA T4: unicidade de vínculo no mesmo ano do PCA
    if (
      contrato.origemPcaConsolidacaoId &&
      contrato.origemPcaConsolidacaoId !== String(consolidacaoId) &&
      contrato.pcaAnoVinculado === Number(pcaAno)
    ) {
      return NextResponse.json(
        {
          error: `Este contrato do SGC (${contrato.numeroContrato || contrato.processoSeiMae}) já está vinculado a outra demanda do PCA ${pcaAno} (Consolidação ${contrato.origemPcaConsolidacaoId}). Desvincule primeiro antes de reatribuir.`,
        },
        { status: 409 },
      );
    }

    const atualizado = await prisma.contrato.update({
      where: { id: contrato.id },
      data: {
        origemPcaConsolidacaoId: String(consolidacaoId),
        pcaAnoVinculado: Number(pcaAno),
        pcaCodigoPncp: codigoPncp ? String(codigoPncp) : contrato.pcaCodigoPncp,
        pcaValorPlanejado:
          valorPlanejadoPca != null ? Number(valorPlanejadoPca) : contrato.pcaValorPlanejado,
        pcaIntencaoProrrogacaoMeses:
          intencaoProrrogacaoMeses != null
            ? Number(intencaoProrrogacaoMeses)
            : contrato.pcaIntencaoProrrogacaoMeses,
      },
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

    const snapshot = montarSnapshotExecucaoContrato(atualizado, Number(pcaAno));

    return NextResponse.json({
      ok: true,
      snapshot,
    });
  } catch (error: any) {
    console.error('Erro ao vincular renovação PCA no SGC:', error);
    return NextResponse.json(
      { error: error?.message || 'Erro ao vincular contrato no SGC.' },
      { status: 500 },
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    if (!validarServiceKey(request)) {
      return NextResponse.json({ error: 'Chave de integração PROAD inválida.' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const contratoId = searchParams.get('contratoId');
    const consolidacaoId = searchParams.get('consolidacaoId');

    if (!contratoId) {
      return NextResponse.json({ error: 'contratoId é obrigatório.' }, { status: 400 });
    }

    const contrato = await prisma.contrato.findUnique({
      where: { id: contratoId },
      select: { id: true, origemPcaConsolidacaoId: true },
    });

    if (contrato && (!consolidacaoId || contrato.origemPcaConsolidacaoId === consolidacaoId)) {
      await prisma.contrato.update({
        where: { id: contrato.id },
        data: {
          origemPcaConsolidacaoId: null,
          pcaAnoVinculado: null,
          pcaCodigoPncp: null,
          pcaValorPlanejado: null,
          pcaIntencaoProrrogacaoMeses: null,
        },
      });
    }

    return NextResponse.json({ ok: true });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || 'Erro ao desvincular contrato.' }, { status: 500 });
  }
}
