import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';

export const dynamic = 'force-dynamic';

/**
 * Proxy autenticado (Trava T6):
 * Permite que a tela de cadastro de contratos do SGC (/contratos/novo) consulte
 * as demandas planejadas no PCA para vincular o contrato ao PCA no ato do cadastro.
 */
export async function GET(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const ano = searchParams.get('ano') || '2027';

    const pcaApiUrl = (process.env.PCA_API_URL || 'https://pca-uern.vercel.app').replace(/\/$/, '');
    const serviceKey =
      process.env.PROAD_SERVICE_KEY || 'proad_interop_internal_service_key_2026_uern';

    const res = await fetch(
      `${pcaApiUrl}/api/integracao/pca/demandas-abertas?ano=${encodeURIComponent(ano)}`,
      {
        headers: {
          Authorization: `Bearer ${serviceKey}`,
          'Content-Type': 'application/json',
        },
        cache: 'no-store',
        signal: AbortSignal.timeout(10000),
      }
    );

    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      return NextResponse.json(
        {
          pcaConectado: false,
          demandas: [],
          aviso: `PCA indisponível no momento (HTTP ${res.status}): ${txt.slice(0, 120)}`,
        },
        { status: 200 }
      );
    }

    const data = await res.json();
    return NextResponse.json({
      pcaConectado: true,
      pcaAno: data.pcaAno,
      total: data.total ?? (data.demandas?.length || 0),
      demandas: Array.isArray(data.demandas) ? data.demandas : [],
    });
  } catch (err: any) {
    console.error('[SGC→PCA] Erro ao consultar demandas do PCA:', err?.message || err);
    return NextResponse.json(
      {
        pcaConectado: false,
        demandas: [],
        aviso: 'Não foi possível consultar o PCA agora. Você pode informar uma justificativa excepcional ou vincular depois.',
      },
      { status: 200 }
    );
  }
}
