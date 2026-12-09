import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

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
      alvoTipo, // 'CONTRATO' | 'RASCUNHO'
      alvoId,
      pcaRecorrenteId,
      pcaRecorrenteTitulo,
      pcaRecorrenteCategoria,
      pcaRecorrenteUnidade,
    } = body;

    if (!alvoId || !pcaRecorrenteId || !['CONTRATO', 'RASCUNHO'].includes(alvoTipo)) {
      return NextResponse.json(
        { error: 'alvoTipo (CONTRATO|RASCUNHO), alvoId e pcaRecorrenteId são obrigatórios.' },
        { status: 400 },
      );
    }

    if (alvoTipo === 'CONTRATO') {
      const contrato = await prisma.contrato.findUnique({
        where: { id: String(alvoId) },
        include: { fornecedor: { select: { razaoSocial: true, cnpj: true } } },
      });
      if (!contrato) {
        return NextResponse.json({ error: 'Contrato não encontrado no SGC.' }, { status: 404 });
      }

      const atualizado = await prisma.contrato.update({
        where: { id: contrato.id },
        data: {
          pcaRecorrenteId: String(pcaRecorrenteId),
          pcaRecorrenteTitulo: pcaRecorrenteTitulo ? String(pcaRecorrenteTitulo) : null,
          pcaRecorrenteCategoria: pcaRecorrenteCategoria ? String(pcaRecorrenteCategoria) : null,
          pcaRecorrenteUnidade: pcaRecorrenteUnidade ? String(pcaRecorrenteUnidade) : null,
        },
        include: { fornecedor: { select: { razaoSocial: true, cnpj: true } } },
      });

      const diffMs = atualizado.vigenciaFim.getTime() - atualizado.vigenciaInicio.getTime();
      const diffAnos = Math.max(1, Math.round(diffMs / (1000 * 60 * 60 * 24 * 365)));
      const anosBase =
        atualizado.anosVigencia && atualizado.anosVigencia > 0 ? atualizado.anosVigencia : diffAnos;
      const valorAtual = atualizado.valorAtualizado || atualizado.valorGlobal || 0;
      const valorAnualizado =
        anosBase > 0 ? Math.round((valorAtual / anosBase) * 100) / 100 : valorAtual;

      return NextResponse.json({
        ok: true,
        snapshot: {
          origem: 'CONTRATO',
          contratoId: atualizado.id,
          rascunhoId: null,
          numeroContrato:
            atualizado.numeroContrato || `Contrato s/n (${atualizado.processoSeiMae})`,
          processoSeiMae: atualizado.processoSeiMae,
          fornecedorNome: atualizado.fornecedor.razaoSocial,
          fornecedorCnpj: atualizado.fornecedor.cnpj,
          statusContrato: atualizado.status,
          vigenciaInicio: atualizado.vigenciaInicio.toISOString(),
          vigenciaFim: atualizado.vigenciaFim.toISOString(),
          valorGlobal: atualizado.valorGlobal,
          valorAtualizado: valorAtual,
          valorAnualizado,
          anosVigenciaAcumulados: diffAnos,
        },
      });
    }

    // Alvo = RASCUNHO
    const rascunho = await prisma.contratoRascunho.findUnique({
      where: { id: String(alvoId) },
    });
    if (!rascunho) {
      return NextResponse.json({ error: 'Rascunho não encontrado no SGC.' }, { status: 404 });
    }

    const dadosAtuais: any =
      rascunho.dados && typeof rascunho.dados === 'object' ? { ...(rascunho.dados as any) } : {};

    dadosAtuais.pcaRecorrenteId = String(pcaRecorrenteId);
    dadosAtuais.pcaRecorrenteTitulo = pcaRecorrenteTitulo ? String(pcaRecorrenteTitulo) : null;
    dadosAtuais.pcaRecorrenteCategoria = pcaRecorrenteCategoria
      ? String(pcaRecorrenteCategoria)
      : null;
    dadosAtuais.pcaRecorrenteUnidade = pcaRecorrenteUnidade ? String(pcaRecorrenteUnidade) : null;

    await prisma.contratoRascunho.update({
      where: { id: rascunho.id },
      data: { dados: dadosAtuais },
    });

    const vGlobal = Number(dadosAtuais.valorGlobal) || 0;
    const anos = Number(dadosAtuais.anosVigencia) > 0 ? Number(dadosAtuais.anosVigencia) : 1;
    const valorAnualizado =
      dadosAtuais.valorAnual != null && Number(dadosAtuais.valorAnual) >= 0
        ? Number(dadosAtuais.valorAnual)
        : anos > 0
          ? Math.round((vGlobal / anos) * 100) / 100
          : vGlobal;

    return NextResponse.json({
      ok: true,
      snapshot: {
        origem: 'RASCUNHO',
        contratoId: null,
        rascunhoId: rascunho.id,
        numeroContrato: rascunho.numeroContrato || dadosAtuais.numeroContrato || 'S/N (Rascunho)',
        processoSeiMae: rascunho.processoSei || dadosAtuais.processoSeiMae || '',
        fornecedorNome:
          dadosAtuais.fornecedorNovo?.razaoSocial ||
          dadosAtuais.fornecedorNome ||
          rascunho.tituloIdentificador ||
          'Fornecedor em rascunho',
        fornecedorCnpj: dadosAtuais.fornecedorNovo?.cnpj || dadosAtuais.fornecedorCnpj || '',
        statusContrato: 'RASCUNHO',
        vigenciaInicio: dadosAtuais.vigenciaInicio || null,
        vigenciaFim: dadosAtuais.vigenciaFim || null,
        valorGlobal: vGlobal,
        valorAtualizado: vGlobal,
        valorAnualizado,
        anosVigenciaAcumulados: anos,
      },
    });
  } catch (error: any) {
    console.error('Erro ao vincular demanda recorrente PCA no SGC:', error);
    return NextResponse.json(
      { error: error?.message || 'Erro ao vincular demanda recorrente no SGC.' },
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
    const alvoTipo = searchParams.get('alvoTipo') || 'CONTRATO';
    const alvoId = searchParams.get('alvoId');
    const pcaRecorrenteId = searchParams.get('pcaRecorrenteId');

    if (!alvoId) {
      return NextResponse.json({ error: 'alvoId é obrigatório.' }, { status: 400 });
    }

    if (alvoTipo === 'RASCUNHO') {
      const rascunho = await prisma.contratoRascunho.findUnique({ where: { id: alvoId } });
      if (rascunho) {
        const dados: any =
          rascunho.dados && typeof rascunho.dados === 'object' ? { ...(rascunho.dados as any) } : {};
        if (!pcaRecorrenteId || dados.pcaRecorrenteId === pcaRecorrenteId) {
          delete dados.pcaRecorrenteId;
          delete dados.pcaRecorrenteTitulo;
          delete dados.pcaRecorrenteCategoria;
          delete dados.pcaRecorrenteUnidade;
          await prisma.contratoRascunho.update({ where: { id: alvoId }, data: { dados } });
        }
      }
      return NextResponse.json({ ok: true });
    }

    const contrato = await prisma.contrato.findUnique({
      where: { id: alvoId },
      select: { id: true, pcaRecorrenteId: true },
    });
    if (contrato && (!pcaRecorrenteId || contrato.pcaRecorrenteId === pcaRecorrenteId)) {
      await prisma.contrato.update({
        where: { id: contrato.id },
        data: {
          pcaRecorrenteId: null,
          pcaRecorrenteTitulo: null,
          pcaRecorrenteCategoria: null,
          pcaRecorrenteUnidade: null,
        },
      });
    }

    return NextResponse.json({ ok: true });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || 'Erro ao desvincular demanda recorrente no SGC.' },
      { status: 500 },
    );
  }
}
