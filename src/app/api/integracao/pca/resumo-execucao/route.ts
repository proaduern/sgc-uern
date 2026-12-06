import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { montarSnapshotExecucaoContrato } from '@/lib/pca-integration-client';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization');
    const serviceKey =
      process.env.PROAD_SERVICE_KEY || 'proad_interop_internal_service_key_2026_uern';

    if (authHeader !== `Bearer ${serviceKey}`) {
      return NextResponse.json({ error: 'Chave de integração PROAD inválida.' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const anoParam = searchParams.get('ano');
    const ano = anoParam ? parseInt(anoParam, 10) : new Date().getFullYear();
    const contratoIdsParam = searchParams.get('contratoIds');
    const contratoIds = contratoIdsParam
      ? contratoIdsParam
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : [];

    const whereClause =
      contratoIds.length > 0
        ? {
            OR: [
              { id: { in: contratoIds } },
              { origemPcaConsolidacaoId: { not: null } },
            ],
          }
        : {
            OR: [
              { origemPcaConsolidacaoId: { not: null } },
              { pcaAnoVinculado: ano },
            ],
          };

    const contratos = await prisma.contrato.findMany({
      where: whereClause,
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
      orderBy: { updatedAt: 'desc' },
    });

    const snapshots = contratos.map((c) => montarSnapshotExecucaoContrato(c, ano));

    return NextResponse.json({
      ok: true,
      ano,
      total: snapshots.length,
      snapshots,
    });
  } catch (error: any) {
    console.error('Erro ao gerar resumo de execução SGC -> PCA:', error);
    return NextResponse.json(
      { error: error?.message || 'Erro ao gerar resumo de execução.' },
      { status: 500 },
    );
  }
}
