'use client';

import React, { useState, useEffect, useMemo, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import * as XLSX from 'xlsx';
import {
  FileText,
  Building2,
  Calendar,
  DollarSign,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  Upload,
  Layers,
  HelpCircle,
  Info,
  FileSpreadsheet,
  Download,
  UploadCloud,
  X,
  Check,
  RefreshCw,
  Sparkles,
  Search,
  ArrowRight,
  Save,
  Briefcase,
  Bookmark,
  Clock,
  Calculator,
  Landmark,
  ShieldCheck,
  Users,
  Repeat
} from 'lucide-react';
import UploadInteligenteContratoModal from '@/components/contratos/UploadInteligenteContratoModal';

function parseBrazilianNumber(val: any): number {
  if (typeof val === 'number') return val;
  if (!val) return 0;
  let str = String(val).trim();
  str = str.replace(/R\$\s?/gi, '').trim();
  if (str.includes('.') && str.includes(',')) {
    str = str.replace(/\./g, '').replace(',', '.');
  } else if (str.includes(',')) {
    str = str.replace(',', '.');
  }
  const num = parseFloat(str);
  return isNaN(num) ? 0 : num;
}

function NovoContratoForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rascunhoParam = searchParams.get('rascunhoId');
  const pcaConsolidacaoParam = searchParams.get('consolidacaoId') || '';
  const pcaAnoParam = Number(searchParams.get('pcaAno') || '2027') || 2027;
  const [fornecedores, setFornecedores] = useState<any[]>([]);
  const [usuariosSgc, setUsuariosSgc] = useState<Array<{
    id: string;
    nome: string;
    email: string;
    matricula?: string | null;
    ativo?: boolean;
  }>>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showUploadPdfModal, setShowUploadPdfModal] = useState(false);

  // Vínculo com o PCA (Trava T6 — Integridade PCA ↔ SGC)
  const [pcaAnoSelecao, setPcaAnoSelecao] = useState<number>(pcaAnoParam);
  const [pcaDemandas, setPcaDemandas] = useState<Array<{
    consolidacaoId: string;
    pcaAno: number;
    categoriaNome: string;
    setorTecnicoNome: string;
    tituloObjeto: string;
    codigoPncp: string | null;
    valorPlanejado: number;
    renovacaoStatus: string | null;
    sgcContratoId: string | null;
    sgcNumeroContrato: string | null;
  }>>([]);
  const [pcaCarregando, setPcaCarregando] = useState(false);
  const [pcaConectado, setPcaConectado] = useState(true);
  const [pcaAviso, setPcaAviso] = useState<string | null>(null);
  const [pcaBusca, setPcaBusca] = useState('');
  const [origemPcaConsolidacaoId, setOrigemPcaConsolidacaoId] = useState(pcaConsolidacaoParam);
  const [semVinculoPca, setSemVinculoPca] = useState(false);
  const [pcaJustificativaSemVinculo, setPcaJustificativaSemVinculo] = useState('');

  // Fornecedor Selection / New
  const [isNovoFornecedor, setIsNovoFornecedor] = useState(false);
  const [fornecedorId, setFornecedorId] = useState('');
  const [fornecedorNovo, setFornecedorNovo] = useState({
    razaoSocial: '',
    cnpj: '',
    email: '',
    telefone: '',
    endereco: '',
    nomeRepresentanteLegal: '',
    cpfRepresentanteLegal: '',
    telefoneRepresentanteLegal: '',
    emailRepresentanteLegal: '',
    nomePreposto: '',
    telefonePreposto: '',
    emailPreposto: '',
  });

  // Dados Gerais
  const [numeroContrato, setNumeroContrato] = useState('');
  const [numeroEmpenho, setNumeroEmpenho] = useState('');
  const [empenhoSubstituiContrato, setEmpenhoSubstituiContrato] = useState(false);
  const [processoSeiMae, setProcessoSeiMae] = useState('');
  const [licitacaoProcedimento, setLicitacaoProcedimento] = useState('');
  const [ultimoProcedimentoAtualizacao, setUltimoProcedimentoAtualizacao] = useState('');
  const [objeto, setObjeto] = useState('');

  // Vigência & Classificação
  const [vigenciaInicio, setVigenciaInicio] = useState('');
  const [vigenciaFim, setVigenciaFim] = useState('');
  const [anosVigencia, setAnosVigencia] = useState(1);
  const [valorGlobal, setValorGlobal] = useState('');
  const [valorAnual, setValorAnual] = useState('');
  const [tipoVigencia, setTipoVigencia] = useState('NAO_CONTINUADO');

  // Equipe de Gestão e Fiscalização planejada no rascunho
  const [responsaveisPlanejados, setResponsaveisPlanejados] = useState<Array<{
    tipoAtuacao: 'GESTOR' | 'SUPLENTE' | 'FISCAL_ADMINISTRATIVO' | 'FISCAL_TECNICO' | 'FISCAL_SETORIAL';
    nomeInformado: string;
    telefone?: string;
    campusSetor?: string;
    numeroAtoDesignacao?: string;
    idSeiAtoDesignacao?: string;
    userId?: string | null;
    userEmail?: string | null;
    observacao?: string;
  }>>([]);
  const [observacoesRascunho, setObservacoesRascunho] = useState('');
  const [pcaRecorrenteVinculo, setPcaRecorrenteVinculo] = useState<{
    id: string;
    titulo: string;
    categoria?: string | null;
    unidade?: string | null;
  } | null>(null);
  const [portariaContinuadosRef, setPortariaContinuadosRef] = useState('');
  const [portariaContinuadosIdSei, setPortariaContinuadosIdSei] = useState('');
  const [portariaContinuadosUrl, setPortariaContinuadosUrl] = useState('');

  // Tipos & Regime de Execução
  const [tipoContrato, setTipoContrato] = useState('FORNECIMENTO_SIMPLES');
  const [regimeExecucao, setRegimeExecucao] = useState<'SEM_DEDICACAO_EXCLUSIVA' | 'DEDICACAO_EXCLUSIVA' | 'MISTO'>('SEM_DEDICACAO_EXCLUSIVA');
  const [tipoEmpreitada, setTipoEmpreitada] = useState('PRECO_UNITARIO');
  const [tipoMedicao, setTipoMedicao] = useState('MENSAL');

  // Reajuste & Data-Base
  const [indices, setIndices] = useState<Array<{ tipoIndice: string; nomeIndiceSetorial?: string; justificativaSetorial?: string }>>([]);
  const [indiceIpca, setIndiceIpca] = useState(false);
  const [indiceSetorial, setIndiceSetorial] = useState(false);
  const [nomeIndiceSetorial, setNomeIndiceSetorial] = useState('');
  const [justificativaSetorial, setJustificativaSetorial] = useState('');
  const [indiceCct, setIndiceCct] = useState(false);
  const [dataOrcamentoEstimado, setDataOrcamentoEstimado] = useState('');

  // Convenções Coletivas Vinculadas ao Contrato (Multi-CCT)
  const [convencoes, setConvencoes] = useState<Array<{
    nomeConvencao: string;
    sindicatoLaboral?: string;
    sindicatoPatronal?: string;
    numeroRegistroMte?: string;
    dataBase?: string;
  }>>([
    { nomeConvencao: 'CCT Motoristas (SINDITRANS)', dataBase: 'Maio', sindicatoLaboral: 'SINDITRANS', numeroRegistroMte: '' }
  ]);

  const handleAddConvencao = () => {
    setConvencoes((prev) => [
      ...prev,
      { nomeConvencao: '', dataBase: '', sindicatoLaboral: '', numeroRegistroMte: '' }
    ]);
  };

  const handleRemoveConvencao = (idx: number) => {
    if (convencoes.length <= 1) return;
    setConvencoes((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleConvencaoChange = (idx: number, field: string, val: string) => {
    setConvencoes((prev) => {
      const copy = [...prev];
      copy[idx] = { ...copy[idx], [field]: val };
      return copy;
    });
  };

  // Conta Vinculada & Alíquotas de Retenção (IN nº 02/2024 SEAD/RN)
  const [retencaoContaVinculadaAtiva, setRetencaoContaVinculadaAtiva] = useState(false);
  const [nivelContaVinculada, setNivelContaVinculada] = useState<'NIVEL_1_LEVE_31_54' | 'NIVEL_2_MEDIO_31_77' | 'NIVEL_3_GRAVE_32_00' | 'PERSONALIZADO'>('NIVEL_1_LEVE_31_54');
  const [percentualDecimoTerceiro, setPercentualDecimoTerceiro] = useState('8.33');
  const [percentualFerias, setPercentualFerias] = useState('8.33');
  const [percentualTercoConstitucional, setPercentualTercoConstitucional] = useState('2.78');
  const [percentualMultaFgts, setPercentualMultaFgts] = useState('4.00');
  const [percentualEncargosSubmodulo, setPercentualEncargosSubmodulo] = useState('8.10');
  const [normativoContaVinculadaRef, setNormativoContaVinculadaRef] = useState('Instrução Normativa-SEI nº 2, de 02 de julho de 2024 - SEAD/RN (Anexo I)');
  const [justificativaAlteracaoAliquota, setJustificativaAlteracaoAliquota] = useState('');

  // Dados Bancários da Conta Vinculada
  const [contaVinculadaBanco, setContaVinculadaBanco] = useState('BANCO DO BRASIL S.A.');
  const [contaVinculadaAgencia, setContaVinculadaAgencia] = useState('');
  const [contaVinculadaNumeroConta, setContaVinculadaNumeroConta] = useState('');
  const [contaVinculadaDataAbertura, setContaVinculadaDataAbertura] = useState('');
  const [contaVinculadaOficioAbertura, setContaVinculadaOficioAbertura] = useState('');
  const [contaVinculadaProcessoSei, setContaVinculadaProcessoSei] = useState('');
  const [contaVinculadaStatusConta, setContaVinculadaStatusConta] = useState('ATIVA');
  const [contaVinculadaObservacoes, setContaVinculadaObservacoes] = useState('');

  // Total de retenção calculado dinamicamente em tempo real
  const percentualTotalRetencao = useMemo(() => {
    const p1 = parseFloat(percentualDecimoTerceiro) || 0;
    const p2 = parseFloat(percentualFerias) || 0;
    const p3 = parseFloat(percentualTercoConstitucional) || 0;
    const p4 = parseFloat(percentualMultaFgts) || 0;
    const p5 = parseFloat(percentualEncargosSubmodulo) || 0;
    return Number((p1 + p2 + p3 + p4 + p5).toFixed(2));
  }, [percentualDecimoTerceiro, percentualFerias, percentualTercoConstitucional, percentualMultaFgts, percentualEncargosSubmodulo]);

  // Função para aplicar os presets oficiais da IN 02/2024
  const aplicarNivelContaVinculada = (nivel: 'NIVEL_1_LEVE_31_54' | 'NIVEL_2_MEDIO_31_77' | 'NIVEL_3_GRAVE_32_00' | 'PERSONALIZADO') => {
    setNivelContaVinculada(nivel);
    if (nivel === 'NIVEL_1_LEVE_31_54') {
      setPercentualDecimoTerceiro('8.33');
      setPercentualFerias('8.33');
      setPercentualTercoConstitucional('2.78');
      setPercentualMultaFgts('4.00');
      setPercentualEncargosSubmodulo('8.10'); // SAT 1%
      setNormativoContaVinculadaRef('Instrução Normativa-SEI nº 2/2024 - SEAD/RN (Anexo I - Nível 1: SAT 1%)');
    } else if (nivel === 'NIVEL_2_MEDIO_31_77') {
      setPercentualDecimoTerceiro('8.33');
      setPercentualFerias('8.33');
      setPercentualTercoConstitucional('2.78');
      setPercentualMultaFgts('4.00');
      setPercentualEncargosSubmodulo('8.33'); // SAT 2%
      setNormativoContaVinculadaRef('Instrução Normativa-SEI nº 2/2024 - SEAD/RN (Anexo I - Nível 2: SAT 2%)');
    } else if (nivel === 'NIVEL_3_GRAVE_32_00') {
      setPercentualDecimoTerceiro('8.33');
      setPercentualFerias('8.33');
      setPercentualTercoConstitucional('2.78');
      setPercentualMultaFgts('4.00');
      setPercentualEncargosSubmodulo('8.56'); // SAT 3%
      setNormativoContaVinculadaRef('Instrução Normativa-SEI nº 2/2024 - SEAD/RN (Anexo I - Nível 3: SAT 3%)');
    }
  };

  // Módulo 2 - Itens (Suporta DEMO, Não DEMO e Misto)
  const [tipoAgrupamento, setTipoAgrupamento] = useState('ITEM_INDIVIDUAL'); // GRUPO_UNICO ou ITEM_INDIVIDUAL
  const [mistoFiltroCategoria, setMistoFiltroCategoria] = useState<'TODOS' | 'DEMO' | 'NAO_DEMO'>('TODOS');
  const [itens, setItens] = useState<Array<{
    id?: string;
    numeroItem: number;
    cidade?: string;
    descricao: string;
    unidade: string;
    quantidade: string;
    quantidadeAnual?: string;
    valorUnitario: string;
    tipoReajuste?: string;
    indiceReferencia?: string;
    cctVinculada?: string;
    categoriaItem?: 'DEMO' | 'NAO_DEMO';
  }>>([
    {
      numeroItem: 1,
      cidade: 'Mossoró',
      descricao: '',
      unidade: 'UN',
      quantidade: '1',
      quantidadeAnual: '1',
      valorUnitario: '0',
      tipoReajuste: 'REAJUSTE_INDICE',
      indiceReferencia: '',
      categoriaItem: 'NAO_DEMO',
    }
  ]);

  // Estados de Gerenciamento de Rascunho
  const [rascunhoId, setRascunhoId] = useState<string | null>(null);
  const [rascunhoSalvoEm, setRascunhoSalvoEm] = useState<string | null>(null);
  const [salvandoRascunho, setSalvandoRascunho] = useState(false);
  const [rascunhoDetectado, setRascunhoDetectado] = useState<any | null>(null);
  const [feedbackRascunho, setFeedbackRascunho] = useState<string | null>(null);

  const aplicarDadosRascunho = (dados: any, id?: string) => {
    if (!dados) return;
    if (id) setRascunhoId(id);
    if (dados.fornecedorId !== undefined) setFornecedorId(dados.fornecedorId || '');
    if (dados.isNovoFornecedor !== undefined) setIsNovoFornecedor(!!dados.isNovoFornecedor);
    if (dados.fornecedorNovo) {
      setFornecedorNovo((prev) => ({ ...prev, ...dados.fornecedorNovo }));
    }
    if (dados.numeroContrato !== undefined) setNumeroContrato(dados.numeroContrato || '');
    if (dados.numeroEmpenho !== undefined) setNumeroEmpenho(dados.numeroEmpenho || '');
    if (dados.empenhoSubstituiContrato !== undefined) setEmpenhoSubstituiContrato(!!dados.empenhoSubstituiContrato);
    if (dados.processoSeiMae !== undefined) setProcessoSeiMae(dados.processoSeiMae || '');
    if (dados.licitacaoProcedimento !== undefined) setLicitacaoProcedimento(dados.licitacaoProcedimento || '');
    if (dados.ultimoProcedimentoAtualizacao !== undefined) {
      setUltimoProcedimentoAtualizacao(dados.ultimoProcedimentoAtualizacao || '');
    }
    if (dados.objeto !== undefined) setObjeto(dados.objeto || '');
    if (dados.vigenciaInicio !== undefined) setVigenciaInicio(dados.vigenciaInicio || '');
    if (dados.vigenciaFim !== undefined) setVigenciaFim(dados.vigenciaFim || '');
    const anosCarregados = dados.anosVigencia !== undefined ? Math.max(1, Number(dados.anosVigencia) || 1) : 1;
    if (dados.anosVigencia !== undefined) setAnosVigencia(anosCarregados);
    if (dados.valorGlobal !== undefined) {
      const vgStr = dados.valorGlobal === null ? '' : String(dados.valorGlobal);
      setValorGlobal(vgStr);
      if (dados.valorAnual !== undefined && dados.valorAnual !== null && String(dados.valorAnual).trim() !== '') {
        setValorAnual(String(dados.valorAnual));
      } else if (vgStr.trim() !== '' && !isNaN(parseFloat(vgStr))) {
        setValorAnual((parseFloat(vgStr) / anosCarregados).toFixed(2));
      }
    } else if (dados.valorAnual !== undefined) {
      setValorAnual(String(dados.valorAnual || ''));
    }
    if (Array.isArray(dados.responsaveisPlanejados)) {
      setResponsaveisPlanejados(dados.responsaveisPlanejados);
    }
    if (dados.observacoesRascunho !== undefined) {
      setObservacoesRascunho(dados.observacoesRascunho || '');
    }
    if (dados.pcaRecorrenteId) {
      setPcaRecorrenteVinculo({
        id: String(dados.pcaRecorrenteId),
        titulo: String(dados.pcaRecorrenteTitulo || 'Demanda Recorrente PCA'),
        categoria: dados.pcaRecorrenteCategoria || null,
        unidade: dados.pcaRecorrenteUnidade || null,
      });
    } else if (dados.pcaRecorrenteVinculo?.id) {
      setPcaRecorrenteVinculo(dados.pcaRecorrenteVinculo);
    }
    if (dados.semVinculoPca !== undefined) setSemVinculoPca(!!dados.semVinculoPca);
    if (dados.pcaJustificativaSemVinculo !== undefined) {
      setPcaJustificativaSemVinculo(dados.pcaJustificativaSemVinculo || '');
    }
    if (dados.origemPcaConsolidacaoId !== undefined) {
      setOrigemPcaConsolidacaoId(dados.origemPcaConsolidacaoId || '');
    }
    if (dados.pcaAnoSelecao !== undefined) {
      setPcaAnoSelecao(Number(dados.pcaAnoSelecao) || 2027);
    }
    if (dados.tipoVigencia !== undefined) setTipoVigencia(dados.tipoVigencia || 'NAO_CONTINUADO');
    if (dados.portariaContinuadosRef !== undefined) setPortariaContinuadosRef(dados.portariaContinuadosRef || '');
    if (dados.portariaContinuadosIdSei !== undefined) setPortariaContinuadosIdSei(dados.portariaContinuadosIdSei || '');
    if (dados.portariaContinuadosUrl !== undefined) setPortariaContinuadosUrl(dados.portariaContinuadosUrl || '');
    if (dados.tipoContrato !== undefined) setTipoContrato(dados.tipoContrato || 'FORNECIMENTO_SIMPLES');
    if (dados.regimeExecucao !== undefined) setRegimeExecucao(dados.regimeExecucao || 'SEM_DEDICACAO_EXCLUSIVA');
    if (dados.tipoEmpreitada !== undefined) setTipoEmpreitada(dados.tipoEmpreitada || 'PRECO_UNITARIO');
    if (dados.tipoMedicao !== undefined) setTipoMedicao(dados.tipoMedicao || 'MENSAL');
    if (dados.indiceIpca !== undefined) setIndiceIpca(!!dados.indiceIpca);
    if (dados.indiceSetorial !== undefined) setIndiceSetorial(!!dados.indiceSetorial);
    if (dados.nomeIndiceSetorial !== undefined) setNomeIndiceSetorial(dados.nomeIndiceSetorial || '');
    if (dados.justificativaSetorial !== undefined) setJustificativaSetorial(dados.justificativaSetorial || '');
    if (dados.indiceCct !== undefined) setIndiceCct(!!dados.indiceCct);
    if (dados.dataOrcamentoEstimado !== undefined) setDataOrcamentoEstimado(dados.dataOrcamentoEstimado || '');
    if (dados.convencoes && Array.isArray(dados.convencoes) && dados.convencoes.length > 0) {
      setConvencoes(dados.convencoes);
    }
    if (dados.tipoAgrupamento !== undefined) setTipoAgrupamento(dados.tipoAgrupamento || 'ITEM_INDIVIDUAL');
    if (dados.itens && Array.isArray(dados.itens) && dados.itens.length > 0) {
      setItens(dados.itens.map((it: any, idx: number) => {
        const isDemo = dados.tipoContrato === 'SERVICO_COM_DEDICACAO_TERCEIRIZACAO' || dados.regimeExecucao === 'DEDICACAO_EXCLUSIVA';
        let vUnit = '0';
        if (isDemo) {
          if (it.valorUnitarioMensal && parseFloat(it.valorUnitarioMensal) > 0) {
            vUnit = String(it.valorUnitarioMensal);
          } else if (it.valorUnitarioAnual && parseFloat(it.valorUnitarioAnual) > 0 && String(it.valorUnitario) === String(it.valorUnitarioAnual)) {
            vUnit = String((parseFloat(it.valorUnitarioAnual) / 12).toFixed(2));
          } else {
            vUnit = String(it.valorUnitario || '0');
          }
        } else {
          vUnit = String(it.valorUnitario ?? it.valorUnitarioAnual ?? '0');
        }

        return {
          ...it,
          numeroItem: it.numeroItem || (idx + 1),
          quantidade: String(it.quantidade ?? '1'),
          quantidadeAnual: String(it.quantidadeAnual ?? it.quantidade ?? '1'),
          valorUnitario: vUnit,
          cidade: it.cidade || '',
          unidade: it.unidade || 'Posto',
          descricao: it.descricao || '',
          categoriaItem: it.categoriaItem || (isDemo ? 'DEMO' : 'NAO_DEMO'),
          tipoReajuste: it.tipoReajuste || (isDemo ? 'REPACTUACAO_CCT' : 'REAJUSTE_INDICE'),
        };
      }));
    }
  };

  const handleSalvarRascunho = async () => {
    setSalvandoRascunho(true);
    setFeedbackRascunho(null);
    try {
      const payload = {
        id: rascunhoId || undefined,
        tituloIdentificador: numeroContrato
          ? `Contrato nº ${numeroContrato}`
          : (objeto ? (objeto.length > 40 ? objeto.substring(0, 37) + '...' : objeto) : 'Rascunho em Andamento'),
        numeroContrato: numeroContrato || null,
        processoSei: processoSeiMae || null,
        objeto: objeto || null,
        dados: {
          fornecedorId,
          isNovoFornecedor,
          fornecedorNovo,
          numeroContrato,
          numeroEmpenho,
          empenhoSubstituiContrato,
          processoSeiMae,
          licitacaoProcedimento,
          ultimoProcedimentoAtualizacao,
          objeto,
          vigenciaInicio,
          vigenciaFim,
          anosVigencia,
          valorGlobal,
          valorAnual,
          responsaveisPlanejados,
          observacoesRascunho,
          semVinculoPca,
          pcaJustificativaSemVinculo,
          origemPcaConsolidacaoId,
          pcaAnoSelecao,
          ...(pcaRecorrenteVinculo
            ? {
                pcaRecorrenteId: pcaRecorrenteVinculo.id,
                pcaRecorrenteTitulo: pcaRecorrenteVinculo.titulo,
                pcaRecorrenteCategoria: pcaRecorrenteVinculo.categoria || null,
                pcaRecorrenteUnidade: pcaRecorrenteVinculo.unidade || null,
              }
            : {}),
          tipoVigencia,
          portariaContinuadosRef,
          portariaContinuadosIdSei,
          portariaContinuadosUrl,
          tipoContrato,
          regimeExecucao,
          tipoEmpreitada,
          tipoMedicao,
          indiceIpca,
          indiceSetorial,
          nomeIndiceSetorial,
          justificativaSetorial,
          indiceCct,
          convencoes,
          dataOrcamentoEstimado,
          tipoAgrupamento,
          itens,
        },
      };

      const res = await fetch('/api/contratos/rascunhos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Falha ao salvar rascunho.');

      setRascunhoId(data.id);
      const hora = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
      setRascunhoSalvoEm(hora);
      setFeedbackRascunho(`Rascunho salvo com sucesso às ${hora}! Fica armazenado no sistema mesmo que você deslogue.`);
      setRascunhoDetectado(null);
    } catch (err: any) {
      setError('Erro ao salvar rascunho: ' + err.message);
    } finally {
      setSalvandoRascunho(false);
    }
  };

  const handleDescartarRascunho = async (idParaDescartar?: string) => {
    const targetId = idParaDescartar || rascunhoId || rascunhoDetectado?.id;
    if (!targetId) {
      setRascunhoDetectado(null);
      return;
    }
    if (!confirm('Deseja realmente descartar este rascunho? Os dados preenchidos serão perdidos.')) return;

    try {
      await fetch(`/api/contratos/rascunhos/${targetId}`, { method: 'DELETE' });
      if (rascunhoId === targetId) {
        setRascunhoId(null);
        setRascunhoSalvoEm(null);
      }
      setRascunhoDetectado(null);
      setFeedbackRascunho('Rascunho descartado com sucesso.');
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetch('/api/fornecedores')
      .then((r) => r.json())
      .then((d) => {
        if (d.fornecedores) setFornecedores(d.fornecedores);
      })
      .catch(console.error);

    fetch('/api/usuarios')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && Array.isArray(d.usuarios)) {
          setUsuariosSgc(d.usuarios.filter((u: any) => u.ativo !== false));
        }
      })
      .catch(() => {});

    // Verificar se há rascunho específico solicitado na URL
    if (rascunhoParam) {
      fetch(`/api/contratos/rascunhos/${rascunhoParam}`)
        .then((r) => r.json())
        .then((data) => {
          if (data && data.dados) {
            aplicarDadosRascunho(data.dados, data.id);
            setFeedbackRascunho(`Rascunho carregado (${data.tituloIdentificador || 'Contrato'}). Você pode continuar o preenchimento.`);
          }
        })
        .catch(console.error);
    } else {
      // Verificar se o usuário possui algum rascunho salvo anteriormente
      fetch('/api/contratos/rascunhos')
        .then((r) => r.json())
        .then((list) => {
          if (Array.isArray(list) && list.length > 0) {
            setRascunhoDetectado(list[0]);
          }
        })
        .catch(console.error);
    }
  }, [rascunhoParam]);

  // Carregar demandas planejadas no PCA para o ano selecionado (Trava T6)
  useEffect(() => {
    let ativo = true;
    setPcaCarregando(true);
    setPcaAviso(null);
    fetch(`/api/integracao/pca/demandas?ano=${pcaAnoSelecao}`)
      .then((r) => r.json())
      .then((d) => {
        if (!ativo) return;
        setPcaConectado(d.pcaConectado !== false);
        setPcaDemandas(Array.isArray(d.demandas) ? d.demandas : []);
        if (d.aviso) setPcaAviso(d.aviso);
      })
      .catch(() => {
        if (!ativo) return;
        setPcaConectado(false);
        setPcaDemandas([]);
        setPcaAviso('Não foi possível consultar o PCA agora.');
      })
      .finally(() => {
        if (ativo) setPcaCarregando(false);
      });
    return () => {
      ativo = false;
    };
  }, [pcaAnoSelecao]);

  const pcaDemandaSelecionada = useMemo(
    () => pcaDemandas.find((d) => d.consolidacaoId === origemPcaConsolidacaoId) || null,
    [pcaDemandas, origemPcaConsolidacaoId]
  );

  const pcaDemandasFiltradas = useMemo(() => {
    const q = pcaBusca.trim().toLowerCase();
    if (!q) return pcaDemandas;
    return pcaDemandas.filter(
      (d) =>
        d.tituloObjeto.toLowerCase().includes(q) ||
        d.categoriaNome.toLowerCase().includes(q) ||
        d.setorTecnicoNome.toLowerCase().includes(q) ||
        (d.codigoPncp || '').toLowerCase().includes(q)
    );
  }, [pcaDemandas, pcaBusca]);

  // Helper para cálculo da quantidade de anos a partir das datas
  const calcularAnosPorDatas = (inicio: string, fim: string): number => {
    if (!inicio || !fim) return 1;
    const d1 = new Date(inicio);
    const d2 = new Date(fim);
    if (isNaN(d1.getTime()) || isNaN(d2.getTime()) || d2 <= d1) return 1;
    let months = (d2.getFullYear() - d1.getFullYear()) * 12 + (d2.getMonth() - d1.getMonth());
    if (d2.getDate() >= d1.getDate() - 2) months += 1;
    return Math.max(1, Math.round(months / 12));
  };

  const handleAddItem = (forcedCategoria?: 'DEMO' | 'NAO_DEMO') => {
    const isDemo = forcedCategoria
      ? forcedCategoria === 'DEMO'
      : regimeExecucao === 'DEDICACAO_EXCLUSIVA';

    setItens([
      ...itens,
      {
        numeroItem: itens.length + 1,
        cidade: 'Mossoró',
        descricao: '',
        unidade: isDemo ? 'MÊS' : 'UN',
        quantidade: isDemo ? '1' : '1',
        quantidadeAnual: isDemo ? '12' : '1',
        valorUnitario: '0',
        tipoReajuste: isDemo ? 'REPACTUACAO_CCT' : 'REAJUSTE_INDICE',
        indiceReferencia: '',
        cctVinculada: isDemo ? (convencoes[0]?.nomeConvencao || '') : '',
        categoriaItem: isDemo ? 'DEMO' : 'NAO_DEMO',
      }
    ]);
  };

  const handleAddItemDemo = () => handleAddItem('DEMO');
  const handleAddItemNaoDemo = () => handleAddItem('NAO_DEMO');

  const handleRemoveItem = (index: number) => {
    if (itens.length === 1) return;
    setItens(itens.filter((_, i) => i !== index));
  };

  const handleItemChange = (index: number, field: string, value: string) => {
    const updated = [...itens];
    (updated[index] as any)[field] = value;
    // Se mudar quantidade anual em Não DEMO, sincronizar quantidade total
    if (field === 'quantidadeAnual' && updated[index].categoriaItem !== 'DEMO') {
      const qA = parseFloat(value) || 0;
      updated[index].quantidade = String(anosVigencia > 1 ? qA * anosVigencia : qA);
    }
    setItens(updated);
  };

  // Cálculo individual de cada item:
  // - DEMO: Total Mensal (q * v), Total Anual (x12), Plurianual (x12 x anos se anos > 1)
  // - Não DEMO: Total Anual (qAnual * v), Plurianual (qAnual * v * anos se anos > 1)
  const calcularValoresItem = (it: {
    quantidade: string;
    quantidadeAnual?: string;
    valorUnitario: string;
    unidade?: string;
    categoriaItem?: 'DEMO' | 'NAO_DEMO';
  }) => {
    const isDemo = regimeExecucao === 'DEDICACAO_EXCLUSIVA'
      ? true
      : regimeExecucao === 'SEM_DEDICACAO_EXCLUSIVA'
      ? false
      : (it.categoriaItem === 'DEMO');

    const v = parseFloat(it.valorUnitario) || 0;

    if (isDemo) {
      const q = parseFloat(it.quantidade) || 0;
      const totalMensal = q * v;
      const totalAnual = totalMensal * 12;
      const totalPlurianual = anosVigencia > 1 ? totalMensal * 12 * anosVigencia : 0;
      const totalEfetivo = anosVigencia > 1 ? totalPlurianual : totalAnual;
      return { totalMensal, totalAnual, totalPlurianual, totalEfetivo, isDemo: true };
    } else {
      const qAnual = parseFloat(it.quantidadeAnual || it.quantidade) || 0;
      const totalAnual = qAnual * v;
      const totalPlurianual = anosVigencia > 1 ? totalAnual * anosVigencia : 0;
      const totalEfetivo = anosVigencia > 1 ? totalPlurianual : totalAnual;
      const totalMensal = totalAnual / 12;
      return { totalMensal, totalAnual, totalPlurianual, totalEfetivo, isDemo: false };
    }
  };

  // Totais consolidados de todos os itens do contrato
  const totaisConsolidados = useMemo(() => {
    return itens.reduce(
      (acc, it) => {
        const { totalMensal, totalAnual, totalPlurianual, totalEfetivo, isDemo } = calcularValoresItem(it);
        acc.mensal += totalMensal;
        acc.anual += totalAnual;
        acc.plurianual += totalPlurianual;
        acc.global += totalEfetivo;
        if (isDemo) {
          acc.demoAnual += totalAnual;
          acc.demoGlobal += totalEfetivo;
        } else {
          acc.naoDemoAnual += totalAnual;
          acc.naoDemoGlobal += totalEfetivo;
        }
        return acc;
      },
      {
        mensal: 0,
        anual: 0,
        plurianual: 0,
        global: 0,
        demoAnual: 0,
        demoGlobal: 0,
        naoDemoAnual: 0,
        naoDemoGlobal: 0,
      }
    );
  }, [itens, anosVigencia, regimeExecucao]);

  // Valor total calculado para fins de valor global do contrato: plurianual se anos > 1, senão anual
  const totalCalculadoItens = totaisConsolidados.global;

  // Estados para Importação em Lote de Itens via Planilha
  const [showImportModal, setShowImportModal] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importFileName, setImportFileName] = useState('');
  const [previewItens, setPreviewItens] = useState<Array<{
    numeroItem: number;
    cidade?: string;
    descricao: string;
    unidade: string;
    quantidade: string;
    valorUnitario: string;
    subtotal: number;
  }>>([]);
  const [importMode, setImportMode] = useState<'REPLACE' | 'APPEND'>('REPLACE');
  const [autoUpdateValorGlobal, setAutoUpdateValorGlobal] = useState(true);
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccessMsg, setImportSuccessMsg] = useState<string | null>(null);
  const [itemSearch, setItemSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 15;

  // Processamento da Planilha Excel (.xlsx, .xls, .csv)
  const processarPlanilhaItens = (file: File) => {
    setImportError(null);
    setImportFile(file);
    setImportFileName(file.name);

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        const rows: any[] = XLSX.utils.sheet_to_json(sheet);

        if (!rows || rows.length === 0) {
          setImportError('A planilha selecionada está vazia ou não contém dados na primeira aba.');
          setPreviewItens([]);
          return;
        }

        // Mapear colunas de forma flexível e inteligente
        const parsedList: Array<{
          numeroItem: number;
          cidade?: string;
          descricao: string;
          unidade: string;
          quantidade: string;
          valorUnitario: string;
          subtotal: number;
        }> = [];

        rows.forEach((row, index) => {
          const keys = Object.keys(row);
          let numeroItem = index + 1;
          let cidade = 'Mossoró';
          let descricao = '';
          let unidade = 'UN';
          let quantidade = 1;
          let valorUnitario = 0;

          keys.forEach((key) => {
            const val = row[key];
            const norm = key
              .toLowerCase()
              .normalize('NFD')
              .replace(/[\u0300-\u036f]/g, '')
              .replace(/[^a-z0-9]/g, '');

            // Detectar Número do Item
            if (norm === 'item' || norm === 'n' || norm === 'no' || norm === 'numero' || norm === 'num' || norm === 'seq' || norm === 'codigo') {
              const parsedNum = parseInt(String(val).replace(/\D/g, ''), 10);
              if (!isNaN(parsedNum) && parsedNum > 0) numeroItem = parsedNum;
            }
            // Detectar Cidade / Campus / Município
            else if (norm.includes('cidade') || norm.includes('municipio') || norm.includes('campus') || norm.includes('local')) {
              if (val) cidade = String(val).trim();
            }
            // Detectar Descrição
            else if (norm.includes('desc') || norm.includes('espec') || norm.includes('objeto') || norm.includes('material') || norm.includes('serv') || norm.includes('prod') || norm === 'itemdescricao') {
              if (val) descricao = String(val).trim();
            }
            // Detectar Unidade
            else if (norm === 'un' || norm === 'und' || norm.includes('unid') || norm.includes('medida')) {
              if (val) unidade = String(val).trim().toUpperCase();
            }
            // Detectar Quantidade
            else if (norm.includes('quant') || norm.includes('qtd') || norm === 'q' || norm === 'qnt') {
              const q = parseBrazilianNumber(val);
              if (q > 0) quantidade = q;
            }
            // Detectar Valor Unitário
            else if (norm.includes('unit') || norm.includes('preco') || norm.includes('valorunit') || norm === 'vu' || norm.includes('vlr')) {
              const v = parseBrazilianNumber(val);
              if (v >= 0) valorUnitario = v;
            }
          });

          // Se a descrição foi encontrada ou se há algum valor na linha
          if (descricao || valorUnitario > 0 || row[keys[0]]) {
            if (!descricao) descricao = String(row[keys[0]] || `Item ${index + 1}`);
            parsedList.push({
              numeroItem,
              cidade: cidade || 'Mossoró',
              descricao,
              unidade: unidade || 'UN',
              quantidade: String(quantidade),
              valorUnitario: String(valorUnitario),
              subtotal: quantidade * valorUnitario,
            });
          }
        });

        if (parsedList.length === 0) {
          setImportError('Nenhum item válido pôde ser extraído da planilha. Baixe o modelo oficial para conferir a estrutura.');
          setPreviewItens([]);
        } else {
          setPreviewItens(parsedList);
        }
      } catch (err: any) {
        console.error('Erro ao ler planilha:', err);
        setImportError('Falha ao processar arquivo. Certifique-se de que é uma planilha Excel (.xlsx, .xls) ou CSV válida.');
        setPreviewItens([]);
      }
    };
    reader.readAsArrayBuffer(file);
  };

  // Confirmar Importação
  const confirmarImportacao = () => {
    if (previewItens.length === 0) return;

    let novaLista: typeof itens = [];

    const mapItemImportado = (p: typeof previewItens[0], idx: number) => {
      const isDemo = regimeExecucao === 'DEDICACAO_EXCLUSIVA'
        ? true
        : regimeExecucao === 'SEM_DEDICACAO_EXCLUSIVA'
        ? false
        : ['MÊS', 'MES', 'POSTO'].includes((p.unidade || '').toUpperCase());

      return {
        numeroItem: idx,
        cidade: p.cidade || 'Mossoró',
        descricao: p.descricao,
        unidade: p.unidade,
        quantidade: p.quantidade,
        quantidadeAnual: p.quantidade,
        valorUnitario: p.valorUnitario,
        categoriaItem: (isDemo ? 'DEMO' : 'NAO_DEMO') as 'DEMO' | 'NAO_DEMO',
        tipoReajuste: isDemo
          ? 'REPACTUACAO_CCT'
          : 'REAJUSTE_INDICE',
        indiceReferencia: '',
        cctVinculada: isDemo ? (convencoes[0]?.nomeConvencao || '') : '',
      };
    };

    if (importMode === 'REPLACE') {
      novaLista = previewItens.map((p, idx) => mapItemImportado(p, idx + 1));
    } else {
      const startNum = itens.length;
      const adicionados = previewItens.map((p, idx) => mapItemImportado(p, startNum + idx + 1));
      novaLista = [...itens, ...adicionados];
    }

    setItens(novaLista);

    // Atualizar Valor Global se solicitado
    if (autoUpdateValorGlobal) {
      const somaTotal = novaLista.reduce((acc, it) => {
        const { totalEfetivo } = calcularValoresItem(it);
        return acc + totalEfetivo;
      }, 0);
      setValorGlobal(somaTotal.toFixed(2));
    }

    setImportSuccessMsg(`✅ ${previewItens.length} itens carregados com sucesso da planilha!`);
    setShowImportModal(false);
    setImportFile(null);
    setPreviewItens([]);
    setCurrentPage(1);

    setTimeout(() => {
      setImportSuccessMsg(null);
    }, 6000);
  };

  // Download do Modelo Oficial de Itens Conforme Regime
  const baixarModeloItens = () => {
    if (regimeExecucao === 'SEM_DEDICACAO_EXCLUSIVA') {
      const dadosModelo = [
        {
          Item: 1,
          Cidade: 'Mossoró',
          Descricao_Item_Servico: 'Manutenção preventiva em ar-condicionado Split (até 24.000 BTUs)',
          Unidade_Medida: 'SERVIÇO',
          Regra_Reajuste: 'REAJUSTE_INDICE',
          Quantidade_Anual: 120,
          Valor_Unitario: 85.00,
        },
        {
          Item: 2,
          Cidade: 'Mossoró',
          Descricao_Item_Servico: 'Troca de compressor rotativo 30.000 BTUs',
          Unidade_Medida: 'UN',
          Regra_Reajuste: 'REAJUSTE_INDICE',
          Quantidade_Anual: 15,
          Valor_Unitario: 650.00,
        },
        {
          Item: 3,
          Cidade: 'Caicó',
          Descricao_Item_Servico: 'Carga completa de gás refrigerante ecológico R-410A',
          Unidade_Medida: 'KG',
          Regra_Reajuste: 'REAJUSTE_INDICE',
          Quantidade_Anual: 40,
          Valor_Unitario: 140.00,
        },
      ];
      const ws = XLSX.utils.json_to_sheet(dadosModelo);
      ws['!cols'] = [{ wch: 8 }, { wch: 18 }, { wch: 55 }, { wch: 16 }, { wch: 20 }, { wch: 18 }, { wch: 18 }];
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Itens_Servicos_UERN');
      XLSX.writeFile(wb, 'Modelo_Itens_Sem_Ded_Exclusiva_UERN.xlsx');
      return;
    }

    const dadosModelo = [
      {
        Item: 1,
        Cidade: 'Mossoró',
        Funcao_Posto: 'Motorista Categoria B',
        Unidade: 'MÊS',
        Regra_Reajuste: 'REPACTUACAO_CCT',
        Convencao_CCT: 'CCT Motoristas (SINDITRANS)',
        Qtd_Postos_Mes: 1,
        Valor_Mensal_Unitario: 4250.00,
      },
      {
        Item: 2,
        Cidade: 'Mossoró',
        Funcao_Posto: 'Supervisor de Transporte / Operacional',
        Unidade: 'MÊS',
        Regra_Reajuste: 'REPACTUACAO_CCT',
        Convencao_CCT: 'CCT Supervisores (SINDESP)',
        Qtd_Postos_Mes: 1,
        Valor_Mensal_Unitario: 5800.00,
      },
      {
        Item: 3,
        Cidade: 'Caicó',
        Funcao_Posto: 'Motorista Categoria D',
        Unidade: 'MÊS',
        Regra_Reajuste: 'REPACTUACAO_CCT',
        Convencao_CCT: 'CCT Motoristas (SINDITRANS)',
        Qtd_Postos_Mes: 1,
        Valor_Mensal_Unitario: 4600.00,
      },
      {
        Item: 4,
        Cidade: 'Mossoró',
        Funcao_Posto: 'Insumos e Manutenção da Frota',
        Unidade: 'MÊS',
        Regra_Reajuste: 'REAJUSTE_INDICE',
        Convencao_CCT: '',
        Qtd_Postos_Mes: 1,
        Valor_Mensal_Unitario: 2100.00,
      },
    ];

    const ws = XLSX.utils.json_to_sheet(dadosModelo);
    ws['!cols'] = [
      { wch: 8 },
      { wch: 18 },
      { wch: 45 },
      { wch: 12 },
      { wch: 22 },
      { wch: 32 },
      { wch: 16 },
      { wch: 22 },
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Postos_Contrato_UERN');
    XLSX.writeFile(wb, 'Modelo_Importacao_Itens_Contrato_UERN.xlsx');
  };

  // Exportar Itens Atuais para Excel com Detalhamento Anual e Plurianual
  const exportarItensParaExcel = () => {
    if (itens.length === 0) return;
    const dados = itens.map((it) => {
      const { totalMensal, totalAnual, totalPlurianual, totalEfetivo, isDemo } = calcularValoresItem(it);
      return {
        Item: it.numeroItem,
        Categoria: isDemo ? 'Mão de Obra (DEMO)' : 'Serviços/Insumos (Não DEMO)',
        Descricao: it.descricao,
        Cidade: it.cidade || 'Mossoró',
        Unidade: it.unidade,
        Regra_Reajuste: it.tipoReajuste || (isDemo ? 'REPACTUACAO_CCT' : 'REAJUSTE_INDICE'),
        Convencao_CCT: it.cctVinculada || '',
        Qtd_Mes_ou_Anual: isDemo ? (parseFloat(it.quantidade) || 0) : (parseFloat(it.quantidadeAnual || it.quantidade) || 0),
        Valor_Unitario: parseFloat(it.valorUnitario) || 0,
        Total_Mensal: isDemo ? totalMensal : totalAnual / 12,
        Total_Anual: totalAnual,
        Total_Plurianual: anosVigencia > 1 ? totalPlurianual : 0,
        Valor_Global_Considerado: totalEfetivo,
      };
    });
    const ws = XLSX.utils.json_to_sheet(dados);
    ws['!cols'] = [
      { wch: 8 },
      { wch: 25 },
      { wch: 40 },
      { wch: 16 },
      { wch: 10 },
      { wch: 22 },
      { wch: 30 },
      { wch: 16 },
      { wch: 18 },
      { wch: 16 },
      { wch: 18 },
      { wch: 18 },
      { wch: 22 },
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Itens_Contratados');
    XLSX.writeFile(wb, `Itens_Contrato_${numeroContrato || 'Rascunho'}.xlsx`);
  };

  // Limpar Todos os Itens
  const handleLimparItens = () => {
    if (confirm('Deseja realmente limpar todos os itens/postos cadastrados?')) {
      const isDemo = regimeExecucao === 'DEDICACAO_EXCLUSIVA';
      setItens([{
        numeroItem: 1,
        cidade: 'Mossoró',
        descricao: '',
        unidade: isDemo ? 'MÊS' : 'UN',
        quantidade: isDemo ? '1' : '1',
        quantidadeAnual: isDemo ? '12' : '1',
        valorUnitario: '0',
        tipoReajuste: isDemo ? 'REPACTUACAO_CCT' : 'REAJUSTE_INDICE',
        indiceReferencia: '',
        categoriaItem: isDemo ? 'DEMO' : 'NAO_DEMO'
      }]);
      setCurrentPage(1);
    }
  };

  // Sincronizar Valor Global com Soma dos Itens
  const sincronizarValorGlobal = () => {
    setValorGlobal(totaisConsolidados.global.toFixed(2));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // Trava T6 — Integridade PCA ↔ SGC
    if (!semVinculoPca && !origemPcaConsolidacaoId) {
      setError(
        'Vínculo obrigatório com o PCA (Trava T6): selecione a demanda correspondente do PCA na seção "Vínculo com o PCA" ou marque a opção excepcional com justificativa formal.'
      );
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (semVinculoPca && pcaJustificativaSemVinculo.trim().length < 10) {
      setError(
        'Para cadastrar contrato sem vínculo ao PCA, informe uma justificativa formal com pelo menos 10 caracteres.'
      );
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setLoading(true);

    try {
      // Montar lista de índices
      const listaIndices = [];
      if (indiceIpca) listaIndices.push({ tipoIndice: 'IPCA' });
      if (indiceSetorial) {
        listaIndices.push({
          tipoIndice: 'SETORIAL',
          nomeIndiceSetorial,
          justificativaSetorial,
        });
      }
      if (indiceCct) listaIndices.push({ tipoIndice: 'CONVENCAO_COLETIVA' });

      const payload = {
        numeroContrato,
        numeroEmpenho,
        empenhoSubstituiContrato,
        processoSeiMae,
        licitacaoProcedimento,
        ultimoProcedimentoAtualizacao: ultimoProcedimentoAtualizacao || null,
        objeto,
        vigenciaInicio,
        vigenciaFim,
        anosVigencia,
        valorGlobal,
        rascunhoId: rascunhoId || null,
        responsaveisPlanejados: responsaveisPlanejados.filter((r) => r.userId),
        pcaRecorrenteId: pcaRecorrenteVinculo?.id || null,
        pcaRecorrenteTitulo: pcaRecorrenteVinculo?.titulo || null,
        pcaRecorrenteCategoria: pcaRecorrenteVinculo?.categoria || null,
        pcaRecorrenteUnidade: pcaRecorrenteVinculo?.unidade || null,
        tipoVigencia,
        portariaContinuadosRef,
        portariaContinuadosIdSei,
        portariaContinuadosUrl,
        tipoContrato,
        regimeExecucao,
        tipoEmpreitada,
        tipoMedicao,
        dataOrcamentoEstimado: dataOrcamentoEstimado || null,
        fornecedorId: isNovoFornecedor ? null : fornecedorId,
        fornecedorNovo: isNovoFornecedor ? fornecedorNovo : null,
        indices: listaIndices,
        convencoes: convencoes.filter((c) => c.nomeConvencao?.trim()),
        // Conta Vinculada
        retencaoContaVinculadaAtiva,
        nivelContaVinculada,
        percentualDecimoTerceiro: parseFloat(percentualDecimoTerceiro) || 8.33,
        percentualFerias: parseFloat(percentualFerias) || 8.33,
        percentualTercoConstitucional: parseFloat(percentualTercoConstitucional) || 2.78,
        percentualMultaFgts: parseFloat(percentualMultaFgts) || 4.00,
        percentualEncargosSubmodulo: parseFloat(percentualEncargosSubmodulo) || 8.10,
        percentualTotalRetencao: percentualTotalRetencao,
        normativoContaVinculadaRef,
        justificativaAlteracaoAliquota: justificativaAlteracaoAliquota || null,
        // Dados Bancários da Conta Vinculada
        contaVinculadaBanco: contaVinculadaBanco || null,
        contaVinculadaAgencia: contaVinculadaAgencia || null,
        contaVinculadaNumeroConta: contaVinculadaNumeroConta || null,
        contaVinculadaDataAbertura: contaVinculadaDataAbertura ? new Date(contaVinculadaDataAbertura) : null,
        contaVinculadaOficioAbertura: contaVinculadaOficioAbertura || null,
        contaVinculadaProcessoSei: contaVinculadaProcessoSei || null,
        contaVinculadaStatusConta: contaVinculadaStatusConta || null,
        contaVinculadaObservacoes: contaVinculadaObservacoes || null,
        // Trava T6 — Vínculo com o PCA
        origemPcaConsolidacaoId: semVinculoPca ? null : (origemPcaConsolidacaoId || null),
        pcaAnoVinculado: semVinculoPca ? null : (origemPcaConsolidacaoId ? pcaAnoSelecao : null),
        pcaCodigoPncp: semVinculoPca ? null : (pcaDemandaSelecionada?.codigoPncp || null),
        pcaValorPlanejado: semVinculoPca ? null : (pcaDemandaSelecionada?.valorPlanejado ?? null),
        pcaJustificativaSemVinculo: semVinculoPca ? pcaJustificativaSemVinculo.trim() : null,
        itens: itens.map((it) => {
          const isDemo = regimeExecucao === 'DEDICACAO_EXCLUSIVA'
            ? true
            : regimeExecucao === 'SEM_DEDICACAO_EXCLUSIVA'
            ? false
            : (it.categoriaItem === 'DEMO');

          return {
            ...it,
            categoriaItem: isDemo ? 'DEMO' : 'NAO_DEMO',
            quantidadeAnual: parseFloat(it.quantidadeAnual || it.quantidade) || 0,
            tipoGrupo: tipoAgrupamento,
            cctVinculada: it.tipoReajuste === 'REPACTUACAO_CCT' ? (it.cctVinculada || convencoes[0]?.nomeConvencao || null) : null,
          };
        }),
      };

      const res = await fetch('/api/contratos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Falha ao cadastrar contrato.');

      router.push('/contratos');
      router.refresh();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const isObra = tipoContrato === 'OBRA';
  const limiteAcrescimoLegal = isObra ? 50 : 25;

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12">
      {/* Top Breadcrumb & Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center space-x-3">
          <Link
            href="/contratos"
            className="p-2 rounded-xl bg-white border border-slate-200 text-slate-600 hover:text-slate-900 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="text-xl font-bold text-slate-800">Cadastro de Contrato Administrativo</h1>
            <p className="text-xs text-slate-500">
              Conforme IN nº 01/2026 - PROAD/UERN e Lei Federal nº 14.133/2021
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          <button
            type="button"
            onClick={() => setShowUploadPdfModal(true)}
            className="px-3.5 py-2 bg-blue-50 hover:bg-blue-100 text-blue-900 border border-blue-200 text-xs font-semibold rounded-xl transition-all flex items-center space-x-1.5 shadow-sm cursor-pointer"
            title="Importar dados e 50 itens/postos diretamente a partir do PDF do Contrato"
          >
            <Sparkles className="w-3.5 h-3.5 text-blue-700" />
            <span>Upload Inteligente (PDF)</span>
          </button>
          <button
            type="button"
            onClick={handleSalvarRascunho}
            disabled={salvandoRascunho}
            className="px-4 py-2 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs font-semibold rounded-xl transition-all flex items-center space-x-1.5 shadow-sm cursor-pointer disabled:opacity-60"
            title="Salvar rascunho parcial para continuar depois, mesmo após logout"
          >
            {salvandoRascunho ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin text-amber-700" />
            ) : (
              <Save className="w-3.5 h-3.5 text-amber-700" />
            )}
            <span>{salvandoRascunho ? 'Salvando...' : 'Salvar Rascunho'}</span>
          </button>
        </div>
      </div>

      {/* Banner de Feedback de Rascunho */}
      {feedbackRascunho && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center justify-between animate-in fade-in">
          <div className="flex items-center space-x-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            <span>{feedbackRascunho}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedbackRascunho(null)}
            className="text-emerald-700 hover:text-emerald-900 p-1 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Banner de Rascunho Detectado */}
      {rascunhoDetectado && !rascunhoId && (
        <div className="p-4 rounded-xl bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-300 text-amber-900 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm animate-in fade-in">
          <div className="flex items-start space-x-3">
            <Bookmark className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-slate-800">
                Você possui um rascunho em andamento salvo no banco:
              </p>
              <p className="text-slate-600 mt-0.5">
                <strong>{rascunhoDetectado.tituloIdentificador || 'Rascunho'}</strong>
                {rascunhoDetectado.numeroContrato ? ` • Contrato nº ${rascunhoDetectado.numeroContrato}` : ''}
                {rascunhoDetectado.objeto ? ` • ${rascunhoDetectado.objeto.substring(0, 60)}...` : ''}
                <span className="text-slate-500 block text-[11px] mt-0.5">
                  Salvo em: {new Date(rascunhoDetectado.updatedAt).toLocaleString('pt-BR')}
                </span>
              </p>
            </div>
          </div>
          <div className="flex items-center space-x-2 self-end sm:self-center">
            <button
              type="button"
              onClick={() => handleDescartarRascunho(rascunhoDetectado.id)}
              className="px-3 py-1.5 border border-slate-300 hover:bg-white text-slate-600 rounded-lg font-medium transition-colors cursor-pointer"
            >
              Descartar
            </button>
            <button
              type="button"
              onClick={() => {
                aplicarDadosRascunho(rascunhoDetectado.dados, rascunhoDetectado.id);
                setRascunhoDetectado(null);
                setFeedbackRascunho('Rascunho restaurado com sucesso! Você pode continuar o preenchimento de onde parou.');
              }}
              className="px-3.5 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg font-semibold shadow transition-colors flex items-center space-x-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Restaurar Rascunho</span>
            </button>
          </div>
        </div>
      )}

      {/* Banner de Vínculo com Demanda Recorrente do PCA */}
      {pcaRecorrenteVinculo && (
        <div className="p-4 rounded-xl bg-gradient-to-r from-indigo-50 via-purple-50 to-indigo-50 border border-indigo-200 text-indigo-950 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-sm">
          <div className="flex items-start space-x-2.5">
            <Repeat className="w-4 h-4 text-indigo-700 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-indigo-950">
                Vinculado à Demanda Recorrente do PCA: {pcaRecorrenteVinculo.titulo}
              </p>
              <p className="text-[11px] text-indigo-800 mt-0.5">
                {pcaRecorrenteVinculo.categoria ? `Categoria: ${pcaRecorrenteVinculo.categoria} • ` : ''}
                {pcaRecorrenteVinculo.unidade ? `Unidade: ${pcaRecorrenteVinculo.unidade} • ` : ''}
                Ao efetivar este rascunho em contrato ativo, o vínculo no PCA será promovido e sincronizado automaticamente.
              </p>
            </div>
          </div>
          <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-indigo-100 text-indigo-800 font-bold text-[10px] uppercase shrink-0 self-start sm:self-auto">
            Ponte PCA ↔ SGC Ativa
          </span>
        </div>
      )}

      {/* Banner de Observações de Importação do Rascunho */}
      {observacoesRascunho && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start space-x-2.5">
          <Info className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
          <div>
            <span className="font-bold block">Observações do Rascunho (Planilha Geral):</span>
            <p className="text-[11px] text-amber-800 mt-0.5 whitespace-pre-line">{observacoesRascunho}</p>
          </div>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start space-x-3">
          <AlertCircle className="w-5 h-5 flex-shrink-0 text-red-500 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* SEÇÃO 1: FORNECEDOR / EMPRESA CONTRATADA */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center space-x-2 text-sm font-bold text-slate-800">
              <Building2 className="w-4 h-4 text-blue-700" />
              <span>1. Fornecedor / Empresa Contratada</span>
            </div>
            <button
              type="button"
              onClick={() => setIsNovoFornecedor(!isNovoFornecedor)}
              className="text-xs text-blue-700 hover:underline font-semibold"
            >
              {isNovoFornecedor ? 'Selecionar Cadastrado' : '+ Cadastrar Novo Fornecedor'}
            </button>
          </div>

          {!isNovoFornecedor ? (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Empresa Contratada Cadastrada
              </label>
              <select
                required
                value={fornecedorId}
                onChange={(e) => setFornecedorId(e.target.value)}
                className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-600"
              >
                <option value="">Selecione uma empresa...</option>
                {fornecedores.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.razaoSocial} (CNPJ: {f.cnpj})
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="space-y-4 bg-slate-50/70 p-4 rounded-xl border border-slate-200">
              <div className="text-xs font-bold text-slate-800 border-b border-slate-200 pb-2">
                Dados da Empresa Contratada
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Razão Social *</label>
                  <input
                    type="text"
                    required
                    value={fornecedorNovo.razaoSocial}
                    onChange={(e) => setFornecedorNovo({ ...fornecedorNovo, razaoSocial: e.target.value })}
                    placeholder="Nome empresarial completo"
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">CNPJ *</label>
                  <input
                    type="text"
                    required
                    value={fornecedorNovo.cnpj}
                    onChange={(e) => setFornecedorNovo({ ...fornecedorNovo, cnpj: e.target.value })}
                    placeholder="00.000.000/0000-00"
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">E-mail Institucional *</label>
                  <input
                    type="email"
                    required
                    value={fornecedorNovo.email}
                    onChange={(e) => setFornecedorNovo({ ...fornecedorNovo, email: e.target.value })}
                    placeholder="contato@empresa.com.br"
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Telefone da Empresa</label>
                  <input
                    type="text"
                    value={fornecedorNovo.telefone}
                    onChange={(e) => setFornecedorNovo({ ...fornecedorNovo, telefone: e.target.value })}
                    placeholder="(84) 3315-0000"
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs outline-none focus:border-blue-600"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Endereço Completo da Empresa</label>
                  <input
                    type="text"
                    value={fornecedorNovo.endereco}
                    onChange={(e) => setFornecedorNovo({ ...fornecedorNovo, endereco: e.target.value })}
                    placeholder="Rua/Avenida, nº, Bairro, Cidade/UF, CEP"
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              {/* REPRESENTANTE LEGAL (QUEM ASSINA O CONTRATO) */}
              <div className="pt-2 border-t border-slate-200">
                <div className="flex items-center space-x-1.5 text-xs font-bold text-blue-900 mb-2">
                  <span>Representante Legal (Signatário que Assina o Contrato)</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Nome Completo do Representante Legal</label>
                    <input
                      type="text"
                      value={fornecedorNovo.nomeRepresentanteLegal}
                      onChange={(e) => setFornecedorNovo({ ...fornecedorNovo, nomeRepresentanteLegal: e.target.value })}
                      placeholder="Nome do representante legal"
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs outline-none focus:border-blue-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Telefone do Representante Legal</label>
                    <input
                      type="text"
                      value={fornecedorNovo.telefoneRepresentanteLegal}
                      onChange={(e) => setFornecedorNovo({ ...fornecedorNovo, telefoneRepresentanteLegal: e.target.value })}
                      placeholder="(84) 99999-0000"
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs outline-none focus:border-blue-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">E-mail do Representante Legal</label>
                    <input
                      type="email"
                      value={fornecedorNovo.emailRepresentanteLegal}
                      onChange={(e) => setFornecedorNovo({ ...fornecedorNovo, emailRepresentanteLegal: e.target.value })}
                      placeholder="representante@empresa.com.br"
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs outline-none focus:border-blue-600"
                    />
                  </div>
                </div>
              </div>

              {/* PREPOSTO OPERACIONAL (GESTÃO DO DIA A DIA) */}
              <div className="pt-2 border-t border-slate-200">
                <div className="flex items-center space-x-1.5 text-xs font-bold text-slate-800 mb-2">
                  <span>Preposto da Contratada (Aspectos Operacionais do Contrato)</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Nome do Preposto</label>
                    <input
                      type="text"
                      value={fornecedorNovo.nomePreposto}
                      onChange={(e) => setFornecedorNovo({ ...fornecedorNovo, nomePreposto: e.target.value })}
                      placeholder="Preposto designado no contrato"
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs outline-none focus:border-blue-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Telefone Direto do Preposto</label>
                    <input
                      type="text"
                      value={fornecedorNovo.telefonePreposto}
                      onChange={(e) => setFornecedorNovo({ ...fornecedorNovo, telefonePreposto: e.target.value })}
                      placeholder="(84) 98888-0000"
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs outline-none focus:border-blue-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">E-mail do Preposto</label>
                    <input
                      type="email"
                      value={fornecedorNovo.emailPreposto}
                      onChange={(e) => setFornecedorNovo({ ...fornecedorNovo, emailPreposto: e.target.value })}
                      placeholder="preposto@empresa.com.br"
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs outline-none focus:border-blue-600"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* SEÇÃO 2: DADOS DA CONTRATAÇÃO & VÍNCULO SEI */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center space-x-2 text-sm font-bold text-slate-800 border-b border-slate-100 pb-3">
            <FileText className="w-4 h-4 text-blue-700" />
            <span>2. Identificação da Contratação & Vínculo SEI</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Processo SEI da Contratação (Processo Mãe) *
              </label>
              <input
                type="text"
                required
                value={processoSeiMae}
                onChange={(e) => setProcessoSeiMae(e.target.value)}
                placeholder="Ex: 04410022.000911/2026-29"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs outline-none focus:border-blue-600 font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Procedimento Licitatório *
              </label>
              <input
                type="text"
                required
                value={licitacaoProcedimento}
                onChange={(e) => setLicitacaoProcedimento(e.target.value)}
                placeholder="Ex: Pregão Eletrônico nº 05/2026"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs outline-none focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Número do Empenho <span className="text-slate-400 font-normal">(Opcional)</span>
              </label>
              <input
                type="text"
                value={numeroEmpenho}
                onChange={(e) => setNumeroEmpenho(e.target.value)}
                placeholder="Opcional — Ex: 2026NE000124"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs outline-none focus:border-blue-600 font-mono"
              />
            </div>
          </div>

          <div className="p-3 bg-blue-50/50 rounded-xl border border-blue-100 flex items-center space-x-3">
            <input
              type="checkbox"
              id="empenhoSubstitui"
              checked={empenhoSubstituiContrato}
              onChange={(e) => {
                const checked = e.target.checked;
                setEmpenhoSubstituiContrato(checked);
                if (checked) {
                  setTipoMedicao('ENTREGA_UNICA');
                  setTipoVigencia('NAO_CONTINUADO');
                }
              }}
              className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500 cursor-pointer"
            />
            <label htmlFor="empenhoSubstitui" className="text-xs text-slate-700 cursor-pointer select-none">
              <span className="font-bold text-blue-900">O empenho substitui o termo de contrato? (Art. 95 da Lei 14.133/2021)</span> — Aplicável tanto para <strong>aquisição de bens de entrega única</strong> quanto para <strong>prestação pontual de serviços sem obrigações futuras</strong> (ex.: cursos de capacitação, treinamentos, palestras), dispensando termo formal de contrato.
            </label>
          </div>

          {!empenhoSubstituiContrato && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Número do Contrato
                </label>
                <input
                  type="text"
                  value={numeroContrato}
                  onChange={(e) => setNumeroContrato(e.target.value)}
                  placeholder="Ex: 012/2026"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs outline-none focus:border-blue-600 font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Último Procedimento / Termo Aditivo Atual <span className="text-slate-400 font-normal">(Opcional)</span>
                </label>
                <input
                  type="text"
                  value={ultimoProcedimentoAtualizacao}
                  onChange={(e) => setUltimoProcedimentoAtualizacao(e.target.value)}
                  placeholder="Ex: 2º Termo Aditivo de Prorrogação"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs outline-none focus:border-blue-600"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Objeto do Contrato *</label>
            <textarea
              required
              rows={3}
              value={objeto}
              onChange={(e) => setObjeto(e.target.value)}
              placeholder="Descreva detalhadamente o objeto contratado..."
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs outline-none focus:border-blue-600"
            />
          </div>
        </div>

        {/* SEÇÃO 2B: VÍNCULO COM O PCA (TRAVA T6 — INTEGRIDADE PCA ↔ SGC) */}
        <div className="bg-white rounded-2xl p-6 border-2 border-indigo-200 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-indigo-100 pb-3">
            <div className="flex items-center space-x-2 text-sm font-bold text-indigo-950">
              <ShieldCheck className="w-4 h-4 text-indigo-700" />
              <span>2B. Vínculo com o PCA — Integridade PCA ↔ SGC (Obrigatório)</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-semibold text-slate-600">Exercício PCA:</span>
              <select
                value={pcaAnoSelecao}
                onChange={(e) => {
                  setPcaAnoSelecao(Number(e.target.value));
                  setOrigemPcaConsolidacaoId('');
                }}
                className="rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-900"
              >
                <option value={2026}>PCA 2026</option>
                <option value={2027}>PCA 2027</option>
                <option value={2028}>PCA 2028</option>
              </select>
            </div>
          </div>

          <p className="text-xs text-slate-600 leading-relaxed">
            Todo contrato cadastrado no SGC deve estar vinculado à respectiva demanda do <strong>Plano de Contratações Anual (PCA)</strong> para espelhamento automático da barra de execução e rastreabilidade orçamentária, salvo exceção legal formalmente justificada.
          </p>

          {pcaAviso && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              {pcaAviso}
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            <label
              className={`flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold cursor-pointer transition ${
                !semVinculoPca
                  ? 'border-indigo-500 bg-indigo-50 text-indigo-950'
                  : 'border-slate-200 bg-white text-slate-600'
              }`}
            >
              <input
                type="radio"
                name="modoVinculoPca"
                checked={!semVinculoPca}
                onChange={() => setSemVinculoPca(false)}
              />
              <span>Vincular a uma demanda do PCA {pcaAnoSelecao}</span>
            </label>

            <label
              className={`flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold cursor-pointer transition ${
                semVinculoPca
                  ? 'border-amber-500 bg-amber-50 text-amber-950'
                  : 'border-slate-200 bg-white text-slate-600'
              }`}
            >
              <input
                type="radio"
                name="modoVinculoPca"
                checked={semVinculoPca}
                onChange={() => {
                  setSemVinculoPca(true);
                  setOrigemPcaConsolidacaoId('');
                }}
              />
              <span>Exceção legal (contrato fora do PCA)</span>
            </label>
          </div>

          {!semVinculoPca ? (
            <div className="space-y-2.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={pcaBusca}
                  onChange={(e) => setPcaBusca(e.target.value)}
                  placeholder="Filtrar demanda do PCA por objeto, categoria, setor técnico ou ID PNCP..."
                  className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs outline-none focus:border-indigo-500"
                />
              </div>

              <select
                value={origemPcaConsolidacaoId}
                onChange={(e) => setOrigemPcaConsolidacaoId(e.target.value)}
                disabled={pcaCarregando || !pcaConectado}
                className="w-full px-3 py-2.5 bg-white border border-indigo-200 rounded-xl text-xs font-medium text-slate-800 outline-none focus:border-indigo-600"
              >
                <option value="">
                  {pcaCarregando
                    ? `Carregando demandas do PCA ${pcaAnoSelecao}...`
                    : `— Selecione a demanda planejada no PCA ${pcaAnoSelecao} (${pcaDemandasFiltradas.length} disponíveis) —`}
                </option>
                {pcaDemandasFiltradas.map((d) => {
                  const jaVinculada = Boolean(d.sgcContratoId);
                  return (
                    <option key={d.consolidacaoId} value={d.consolidacaoId} disabled={jaVinculada}>
                      {d.tituloObjeto} • {d.setorTecnicoNome}
                      {d.codigoPncp ? ` • PNCP ${d.codigoPncp}` : ''}
                      {` • R$ ${Number(d.valorPlanejado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`}
                      {jaVinculada ? ` [Já vinculada ao CT ${d.sgcNumeroContrato || 'SGC'}]` : ''}
                    </option>
                  );
                })}
              </select>

              {pcaDemandaSelecionada && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-950 grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-emerald-700 block">Demanda PCA {pcaAnoSelecao}</span>
                    <span className="font-bold">{pcaDemandaSelecionada.tituloObjeto}</span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-emerald-700 block">Setor Técnico / PNCP</span>
                    <span>
                      {pcaDemandaSelecionada.setorTecnicoNome}
                      {pcaDemandaSelecionada.codigoPncp ? ` • ${pcaDemandaSelecionada.codigoPncp}` : ''}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-emerald-700 block">Valor Planejado no PCA</span>
                    <span className="font-bold">
                      R$ {Number(pcaDemandaSelecionada.valorPlanejado || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex flex-wrap gap-1.5">
                {[
                  'Dispensa emergencial (art. 75, VIII, Lei 14.133/2021) — superveniência não prevista no PCA.',
                  'Contrato legado vigente firmado em exercício anterior à integração do PCA.',
                  'Contratação custeada integralmente por convênio/termo de cooperação externo.',
                ].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setPcaJustificativaSemVinculo(preset)}
                    className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-900 hover:bg-amber-100"
                  >
                    {preset.slice(0, 48)}...
                  </button>
                ))}
              </div>
              <textarea
                rows={2}
                value={pcaJustificativaSemVinculo}
                onChange={(e) => setPcaJustificativaSemVinculo(e.target.value)}
                placeholder="Informe a fundamentação legal/administrativa para cadastrar este contrato sem vínculo ao PCA (mín. 10 caracteres)..."
                className="w-full px-3 py-2 bg-amber-50/40 border border-amber-300 rounded-xl text-xs outline-none focus:border-amber-600"
              />
            </div>
          )}
        </div>

        {/* SEÇÃO 3: VIGÊNCIA, VALORES E CLASSIFICAÇÃO NORMATIVA */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center space-x-2 text-sm font-bold text-slate-800 border-b border-slate-100 pb-3">
            <Calendar className="w-4 h-4 text-blue-700" />
            <span>3. Vigência, Valores e Classificação Normativa</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Início da Vigência *</label>
              <input
                type="date"
                required
                min="2000-01-01"
                max="2099-12-31"
                value={vigenciaInicio}
                onChange={(e) => {
                  let val = e.target.value;
                  if (val && val.includes('-')) {
                    const parts = val.split('-');
                    if (parts[0] && parts[0].length > 4) {
                      const cleanYear = parts[0].length === 5 && parts[0].startsWith('200')
                        ? '20' + parts[0].slice(3)
                        : parts[0].slice(0, 4);
                      val = `${cleanYear}-${parts[1] || '01'}-${parts[2] || '01'}`;
                    }
                  }
                  setVigenciaInicio(val);
                  if (val && vigenciaFim) {
                    const novosAnos = calcularAnosPorDatas(val, vigenciaFim);
                    setAnosVigencia(novosAnos);
                    if (valorGlobal !== '' && !isNaN(parseFloat(valorGlobal))) {
                      setValorAnual((parseFloat(valorGlobal) / novosAnos).toFixed(2));
                    }
                  }
                }}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs outline-none focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Fim da Vigência *</label>
              <input
                type="date"
                required
                min="2000-01-01"
                max="2099-12-31"
                value={vigenciaFim}
                onChange={(e) => {
                  let val = e.target.value;
                  if (val && val.includes('-')) {
                    const parts = val.split('-');
                    if (parts[0] && parts[0].length > 4) {
                      const cleanYear = parts[0].length === 5 && parts[0].startsWith('200')
                        ? '20' + parts[0].slice(3)
                        : parts[0].slice(0, 4);
                      val = `${cleanYear}-${parts[1] || '01'}-${parts[2] || '01'}`;
                    }
                  }
                  setVigenciaFim(val);
                  if (vigenciaInicio && val) {
                    const novosAnos = calcularAnosPorDatas(vigenciaInicio, val);
                    setAnosVigencia(novosAnos);
                    if (valorGlobal !== '' && !isNaN(parseFloat(valorGlobal))) {
                      setValorAnual((parseFloat(valorGlobal) / novosAnos).toFixed(2));
                    }
                  }
                }}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs outline-none focus:border-blue-600"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-slate-700">Duração (Anos) *</label>
                <span className="text-[10px] text-blue-700 font-bold bg-blue-50 px-1.5 py-0.5 rounded">
                  {anosVigencia * 12}m
                </span>
              </div>
              <select
                value={anosVigencia}
                onChange={(e) => {
                  const novosAnos = Math.max(1, parseInt(e.target.value, 10) || 1);
                  setAnosVigencia(novosAnos);
                  if (valorGlobal !== '' && !isNaN(parseFloat(valorGlobal))) {
                    setValorAnual((parseFloat(valorGlobal) / novosAnos).toFixed(2));
                  }
                }}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs outline-none focus:border-blue-600 font-bold text-slate-800"
              >
                <option value={1}>1 ano (12 meses)</option>
                <option value={2}>2 anos (24 meses)</option>
                <option value={3}>3 anos (36 meses)</option>
                <option value={4}>4 anos (48 meses)</option>
                <option value={5}>5 anos (60 meses)</option>
                <option value={6}>6 anos (72 meses)</option>
                <option value={7}>7 anos (84 meses)</option>
                <option value={8}>8 anos (96 meses)</option>
                <option value={9}>9 anos (108 meses)</option>
                <option value={10}>10 anos (120 meses)</option>
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-slate-700">Valor Total (R$) *</label>
                {totaisConsolidados.global > 0 && (
                  <button
                    type="button"
                    onClick={sincronizarValorGlobal}
                    className="text-[10px] text-blue-600 hover:text-blue-800 font-bold underline cursor-pointer"
                    title="Preencher com a soma calculada dos itens"
                  >
                    Sincronizar
                  </button>
                )}
              </div>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={valorGlobal}
                onChange={(e) => {
                  const v = e.target.value;
                  setValorGlobal(v);
                  if (v !== '' && !isNaN(parseFloat(v))) {
                    setValorAnual((parseFloat(v) / Math.max(1, anosVigencia)).toFixed(2));
                  } else {
                    setValorAnual('');
                  }
                }}
                placeholder="0,00 (0 p/ Cessão)"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs outline-none focus:border-blue-600 font-semibold"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-slate-700">Valor Anual (R$)</label>
                <span className="text-[10px] text-emerald-700 font-semibold">Total ÷ {anosVigencia}a</span>
              </div>
              <input
                type="number"
                step="0.01"
                min="0"
                value={valorAnual}
                onChange={(e) => {
                  const v = e.target.value;
                  setValorAnual(v);
                  if (v !== '' && !isNaN(parseFloat(v))) {
                    setValorGlobal((parseFloat(v) * Math.max(1, anosVigencia)).toFixed(2));
                  }
                }}
                placeholder="0,00"
                className="w-full px-3 py-2 bg-emerald-50/50 border border-emerald-200 rounded-xl text-xs outline-none focus:border-emerald-600 font-semibold text-emerald-950"
              />
            </div>
          </div>

          {/* Banner Informativo de Vigência e Regra Plurianual */}
          <div className="p-3 rounded-xl border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-blue-50/60 border-blue-200 text-blue-900">
            <div className="flex items-center space-x-2">
              <Sparkles className="w-4 h-4 text-blue-600 shrink-0" />
              <span>
                {anosVigencia > 1 ? (
                  <>
                    Contrato <strong>Plurianual de {anosVigencia} anos ({anosVigencia * 12} meses)</strong>. A coluna <strong>Total Plurianual</strong> calculará o valor correspondente (a * {anosVigencia * 12}) e definirá a base do <strong>Valor Global</strong> do contrato.
                  </>
                ) : (
                  <>
                    Contrato de <strong>1 ano (12 meses)</strong>. A coluna plurianual permanece zerada (R$ 0,00) e o <strong>Valor Global</strong> é calculado com base no <strong>Total Anual (a * 12)</strong>.
                  </>
                )}
              </span>
            </div>
            {totaisConsolidados.global > 0 && (
              <span className="font-bold text-xs bg-white px-2.5 py-1 rounded-lg border border-blue-300 text-blue-950 shrink-0 self-start sm:self-auto">
                Total Calculado: {totaisConsolidados.global.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
              </span>
            )}
          </div>

          {/* Tipo de Vigência */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Tipo de Vigência</label>
              <select
                value={tipoVigencia}
                onChange={(e) => setTipoVigencia(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs outline-none focus:border-blue-600"
              >
                <option value="NAO_CONTINUADO">Não Continuado (Limite legal: 1 ano)</option>
                <option value="CONTINUADO">Contrato Continuado (Limite legal: até 10 anos)</option>
                <option value="LOCACAO_IMOVEL">Locação de Imóvel (Lei do Inquilinato - Sem limite)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Tipo de Contrato</label>
              <select
                value={tipoContrato}
                onChange={(e) => {
                  const val = e.target.value;
                  setTipoContrato(val);
                  if (val === 'SERVICO_COM_DEDICACAO_TERCEIRIZACAO') {
                    setRegimeExecucao('DEDICACAO_EXCLUSIVA');
                    setRetencaoContaVinculadaAtiva(true);
                    setItens((prev) => prev.map((it) => ({
                      ...it,
                      unidade: it.unidade === 'UN' ? 'MÊS' : it.unidade,
                      tipoReajuste: 'REPACTUACAO_CCT',
                      categoriaItem: 'DEMO'
                    })));
                  } else if (val === 'LOCACAO_IMOVEL') {
                    setTipoVigencia('LOCACAO_IMOVEL');
                    setRegimeExecucao('SEM_DEDICACAO_EXCLUSIVA');
                  } else {
                    setRegimeExecucao('SEM_DEDICACAO_EXCLUSIVA');
                  }
                }}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs outline-none focus:border-blue-600 font-semibold"
              >
                <option value="FORNECIMENTO_SIMPLES">Fornecimento Simples (Material)</option>
                <option value="FORNECIMENTO_CONTINUADO">Fornecimento Continuado (Material)</option>
                <option value="SERVICO_SEM_DEDICACAO">Serviço sem Dedicação Exclusiva de Mão de Obra</option>
                <option value="SERVICO_COM_DEDICACAO_TERCEIRIZACAO">Serviço com Dedicação Exclusiva (Terceirização)</option>
                <option value="LOCACAO_IMOVEL">Locação de Imóvel</option>
                <option value="SERVICOS_TECNICOS_PROFISSIONAIS">Serviços Técnicos Profissionais</option>
                <option value="OBRA">Obra / Engenharia</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Tipo da Empreitada</label>
              <select
                value={tipoEmpreitada}
                onChange={(e) => setTipoEmpreitada(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs outline-none focus:border-blue-600"
              >
                <option value="PRECO_UNITARIO">Preço Unitário</option>
                <option value="PRECO_GLOBAL">Preço Global</option>
                <option value="EMPREITADA_INTEGRAL">Empreitada Integral</option>
                <option value="ESCOPO">Por Escopo</option>
                <option value="TAREFA">Por Tarefa</option>
                <option value="CONTRATACAO_INTEGRADA">Contratação Integrada</option>
                <option value="CONTRATACAO_SEMI_INTEGRADA">Contratação Semi-Integrada</option>
                <option value="FORNECIMENTO_SERVICO_ASSOCIADO">Fornecimento e Serviço Associado</option>
              </select>
            </div>
          </div>

          {/* Seletor de Regime de Execução de Mão de Obra */}
          <div className="pt-2">
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                Regime de Execução de Mão de Obra *
              </label>
              <span className="text-[11px] text-slate-400">
                Determina o layout da planilha de itens e fórmulas de cálculo
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div
                onClick={() => setRegimeExecucao('SEM_DEDICACAO_EXCLUSIVA')}
                className={`p-3 rounded-xl border-2 cursor-pointer transition-all ${
                  regimeExecucao === 'SEM_DEDICACAO_EXCLUSIVA'
                    ? 'border-blue-600 bg-blue-50/70 shadow-sm'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center space-x-2">
                  <span className="text-base">🛠️</span>
                  <span className="text-xs font-bold text-slate-800">Sem Dedicação Exclusiva (Não DEMO)</span>
                </div>
                <p className="text-[11px] text-slate-500 mt-1 leading-snug">
                  Climatização, refrigeração, manutenção predial, aquisição de bens, serviços técnicos e locações. Planilha por <strong>Qtd Anual × Valor Unitário</strong>.
                </p>
              </div>

              <div
                onClick={() => setRegimeExecucao('DEDICACAO_EXCLUSIVA')}
                className={`p-3 rounded-xl border-2 cursor-pointer transition-all ${
                  regimeExecucao === 'DEDICACAO_EXCLUSIVA'
                    ? 'border-amber-600 bg-amber-50/70 shadow-sm'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center space-x-2">
                  <span className="text-base">👥</span>
                  <span className="text-xs font-bold text-slate-800">Com Dedicação Exclusiva (DEMO)</span>
                </div>
                <p className="text-[11px] text-slate-500 mt-1 leading-snug">
                  Terceirização de postos residentes (vigilância, limpeza, portaria, motoristas) vinculados a CCT e Planilha IN 05/2017.
                </p>
              </div>

              <div
                onClick={() => setRegimeExecucao('MISTO')}
                className={`p-3 rounded-xl border-2 cursor-pointer transition-all ${
                  regimeExecucao === 'MISTO'
                    ? 'border-indigo-600 bg-indigo-50/70 shadow-sm'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center space-x-2">
                  <span className="text-base">🔀</span>
                  <span className="text-xs font-bold text-slate-800">Contrato Misto (DEMO + Não DEMO)</span>
                </div>
                <p className="text-[11px] text-slate-500 mt-1 leading-snug">
                  Combina postos de trabalho residentes com fornecimento de peças, materiais ou serviços sob demanda, consolidando ambos no Valor Global.
                </p>
              </div>
            </div>
          </div>

          {/* Portaria de Continuados (se for continuado) */}
          {tipoVigencia === 'CONTINUADO' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-amber-50/70 p-4 rounded-xl border border-amber-200">
              <div>
                <label className="block text-[11px] font-semibold text-amber-900 mb-1">
                  Portaria de Serviços Continuados (Número/Ano)
                </label>
                <input
                  type="text"
                  value={portariaContinuadosRef}
                  onChange={(e) => setPortariaContinuadosRef(e.target.value)}
                  placeholder="Ex: Portaria nº 123/2026-GP"
                  className="w-full px-3 py-1.5 bg-white border border-amber-300 rounded-lg text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-amber-900 mb-1">ID SEI da Portaria</label>
                <input
                  type="text"
                  value={portariaContinuadosIdSei}
                  onChange={(e) => setPortariaContinuadosIdSei(e.target.value)}
                  placeholder="Ex: 39959658"
                  className="w-full px-3 py-1.5 bg-white border border-amber-300 rounded-lg text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-amber-900 mb-1">Caminho / Upload do PDF</label>
                <input
                  type="text"
                  value={portariaContinuadosUrl}
                  onChange={(e) => setPortariaContinuadosUrl(e.target.value)}
                  placeholder="/docs/portarias/portaria123.pdf"
                  className="w-full px-3 py-1.5 bg-white border border-amber-300 rounded-lg text-xs"
                />
              </div>
            </div>
          )}

          {/* Tipo de Medição */}
          <div className="pt-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">Tipo de Medição</label>
            <select
              value={tipoMedicao}
              onChange={(e) => setTipoMedicao(e.target.value)}
              className="w-full md:w-1/3 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs outline-none focus:border-blue-600"
            >
              <option value="ENTREGA_UNICA">Entrega Única (Contratos/Empenho de Bens)</option>
              <option value="MENSAL">Mensal</option>
              <option value="POR_DEMANDA">Por Demanda</option>
              <option value="POR_EVENTO">Por Evento (Obra Global ou Escopo)</option>
              <option value="PERIODO_VARIAVEL">Por Período / Recorte Variável</option>
            </select>
          </div>
        </div>

        {/* SEÇÃO 3B: EQUIPE DE GESTÃO E FISCALIZAÇÃO (DO RASCUNHO) */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex items-center space-x-2 text-sm font-bold text-slate-800">
              <Users className="w-4 h-4 text-blue-700" />
              <span>3B. Equipe de Gestão e Fiscalização ({responsaveisPlanejados.length})</span>
            </div>
            <button
              type="button"
              onClick={() =>
                setResponsaveisPlanejados((prev) => [
                  ...prev,
                  {
                    tipoAtuacao: 'FISCAL_TECNICO',
                    nomeInformado: '',
                    campusSetor: '',
                    numeroAtoDesignacao: prev[0]?.numeroAtoDesignacao || '',
                    idSeiAtoDesignacao: prev[0]?.idSeiAtoDesignacao || '',
                    userId: null,
                  },
                ])
              }
              className="inline-flex items-center space-x-1 px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Adicionar Gestor / Fiscal</span>
            </button>
          </div>

          <p className="text-[11px] text-slate-500">
            Os fiscais vinculados a um usuário ativo do SGC serão designados automaticamente ao salvar o contrato. Fiscais ainda sem cadastro no SGC permanecem registrados no rascunho para conferência e vinculação posterior.
          </p>

          {responsaveisPlanejados.length === 0 ? (
            <div className="p-4 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 text-center text-xs text-slate-500">
              Nenhum gestor ou fiscal adicionado neste rascunho ainda. Clique em <strong>Adicionar Gestor / Fiscal</strong> para incluir.
            </div>
          ) : (
            <div className="space-y-2.5">
              {responsaveisPlanejados.map((resp, idx) => {
                const vinculado = Boolean(resp.userId);
                return (
                  <div
                    key={idx}
                    className={`p-3 rounded-xl border grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end ${
                      vinculado
                        ? 'bg-emerald-50/40 border-emerald-200'
                        : 'bg-amber-50/40 border-amber-200'
                    }`}
                  >
                    <div className="md:col-span-2">
                      <label className="block text-[10px] font-bold text-slate-600 mb-1">Papel</label>
                      <select
                        value={resp.tipoAtuacao}
                        onChange={(e) => {
                          const val = e.target.value as any;
                          setResponsaveisPlanejados((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, tipoAtuacao: val } : item))
                          );
                        }}
                        className="w-full px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-[11px] font-semibold"
                      >
                        <option value="GESTOR">Gestor</option>
                        <option value="SUPLENTE">Suplente</option>
                        <option value="FISCAL_ADMINISTRATIVO">Fiscal Adm.</option>
                        <option value="FISCAL_TECNICO">Fiscal Técnico</option>
                        <option value="FISCAL_SETORIAL">Fiscal Setorial</option>
                      </select>
                    </div>

                    <div className="md:col-span-3">
                      <label className="block text-[10px] font-bold text-slate-600 mb-1">
                        Nome na Planilha / Ato {resp.campusSetor ? `(${resp.campusSetor})` : ''}
                      </label>
                      <input
                        type="text"
                        value={resp.nomeInformado}
                        onChange={(e) => {
                          const val = e.target.value;
                          setResponsaveisPlanejados((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, nomeInformado: val } : item))
                          );
                        }}
                        placeholder="Nome completo"
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-[11px]"
                      />
                    </div>

                    <div className="md:col-span-4">
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-[10px] font-bold text-slate-600">Usuário no SGC</label>
                        <span
                          className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${
                            vinculado
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {vinculado ? 'Vinculado' : 'Sem conta SGC'}
                        </span>
                      </div>
                      <select
                        value={resp.userId || ''}
                        onChange={(e) => {
                          const uid = e.target.value || null;
                          const uObj = usuariosSgc.find((u) => u.id === uid);
                          setResponsaveisPlanejados((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? {
                                    ...item,
                                    userId: uid,
                                    userEmail: uObj?.email || null,
                                    nomeInformado: item.nomeInformado || uObj?.nome || '',
                                  }
                                : item
                            )
                          );
                        }}
                        className="w-full px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-[11px]"
                      >
                        <option value="">— Não vinculado (manter nominal no rascunho) —</option>
                        {usuariosSgc.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.nome} ({u.email})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="md:col-span-2">
                      <label className="block text-[10px] font-bold text-slate-600 mb-1">Ato / ID SEI</label>
                      <input
                        type="text"
                        value={
                          [resp.numeroAtoDesignacao, resp.idSeiAtoDesignacao ? `SEI ${resp.idSeiAtoDesignacao}` : '']
                            .filter(Boolean)
                            .join(' • ')
                        }
                        onChange={(e) => {
                          const val = e.target.value;
                          setResponsaveisPlanejados((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, numeroAtoDesignacao: val, idSeiAtoDesignacao: '' } : item
                            )
                          );
                        }}
                        placeholder="Ex: Portaria nº..."
                        className="w-full px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-[11px] font-mono"
                      />
                    </div>

                    <div className="md:col-span-1 flex justify-end">
                      <button
                        type="button"
                        onClick={() =>
                          setResponsaveisPlanejados((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                        title="Remover responsável"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* SEÇÃO 4: REAJUSTE, ÍNDICES & DATA-BASE */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center space-x-2 text-sm font-bold text-slate-800 border-b border-slate-100 pb-3">
            <DollarSign className="w-4 h-4 text-blue-700" />
            <span>4. Regras de Reajuste, Repactuação & Data-Base</span>
          </div>

          {/* Banners Inteligentes de Reajuste / Repactuação */}
          {indiceCct && (indiceIpca || indiceSetorial) && (
            <div className="p-4 bg-gradient-to-r from-amber-50 to-blue-50 rounded-xl border border-amber-300 text-xs text-slate-800 space-y-2">
              <div className="flex items-center space-x-2 font-bold text-amber-900">
                <Sparkles className="w-4 h-4 text-amber-600 flex-shrink-0" />
                <span>Contrato Híbrido Detectado (Mão de Obra + Insumos/Serviços - Ex: Manutenção Predial):</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px] pt-1">
                <div className="bg-white/90 p-3 rounded-lg border border-amber-200">
                  <span className="font-bold text-emerald-800 block mb-1">Trilha 1: Mão de Obra Residente (CCT)</span>
                  <p className="text-slate-600 leading-relaxed">
                    <strong>Sem exigência de interregno de 01 ano.</strong> A repactuação é admitida e produz efeitos tão logo exista nova Convenção Coletiva de Trabalho da categoria homologada/registrada.
                  </p>
                </div>
                <div className="bg-white/90 p-3 rounded-lg border border-blue-200">
                  <span className="font-bold text-blue-800 block mb-1">
                    Trilha 2: Insumos, Materiais & Peças ({nomeIndiceSetorial || (indiceIpca ? 'IPCA' : 'Índice Setorial')})
                  </span>
                  <p className="text-slate-600 leading-relaxed">
                    <strong>Sujeito ao interregno obrigatório de 01 ano</strong> (365 dias) a contar da Data do Orçamento Estimado da Licitação ou do último reajuste por índice.
                  </p>
                </div>
              </div>
            </div>
          )}

          {indiceCct && !indiceIpca && !indiceSetorial && (
            <div className="p-3.5 bg-emerald-50 rounded-xl border border-emerald-200 text-xs text-emerald-900 space-y-1">
              <div className="flex items-center space-x-1.5 font-bold">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                <span>Regime Exclusivo de Repactuação por Convenção Coletiva (CCT):</span>
              </div>
              <p className="text-[11px] leading-relaxed">
                <strong>Não há interregno de 01 ano para repactuação.</strong> Conforme a jurisprudência consolidada e o Art. 135 da Lei 14.133/2021, a repactuação vincula-se ao registro da nova convenção coletiva ou data-base sindical, não subordinando-se à trava anual dos índices de preços.
              </p>
            </div>
          )}

          {!indiceCct && (indiceIpca || indiceSetorial) && (
            <div className="p-3.5 bg-blue-50 rounded-xl border border-blue-200 text-xs text-blue-900 space-y-1">
              <div className="flex items-center space-x-1.5 font-bold">
                <Info className="w-4 h-4 text-blue-600 flex-shrink-0" />
                <span>Regime de Reajuste em Sentido Estrito por Índice de Preços:</span>
              </div>
              <p className="text-[11px] leading-relaxed">
                Sujeito ao <strong>interregno obrigatório de 01 ano (365 dias)</strong> contado da data do orçamento estimado da licitação ou do último reajuste concedido.
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Data do Orçamento Estimado de Referência da Licitação
              </label>
              <input
                type="date"
                value={dataOrcamentoEstimado}
                onChange={(e) => setDataOrcamentoEstimado(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs outline-none focus:border-blue-600"
              />
              <span className="text-[10px] text-slate-400 mt-1 block">
                Define a data-base para verificação do interregno de 1 ano.
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-2">
                Índices de Reajuste Aplicáveis (Pode marcar mais de um)
              </label>
              <div className="space-y-2">
                <label className="flex items-center space-x-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={indiceIpca}
                    onChange={(e) => setIndiceIpca(e.target.checked)}
                    className="w-4 h-4 text-blue-600 rounded"
                  />
                  <span>IPCA (Índice de Preços ao Consumidor Amplo)</span>
                </label>

                <label className="flex items-center space-x-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={indiceCct}
                    onChange={(e) => setIndiceCct(e.target.checked)}
                    className="w-4 h-4 text-blue-600 rounded"
                  />
                  <span>Convenção Coletiva de Trabalho (CCT - Terceirização)</span>
                </label>

                <label className="flex items-center space-x-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={indiceSetorial}
                    onChange={(e) => setIndiceSetorial(e.target.checked)}
                    className="w-4 h-4 text-blue-600 rounded"
                  />
                  <span>Índice Setorial Específico</span>
                </label>
              </div>
            </div>
          </div>

          {indiceSetorial && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Nome do Índice Setorial</label>
                <input
                  type="text"
                  value={nomeIndiceSetorial}
                  onChange={(e) => setNomeIndiceSetorial(e.target.value)}
                  placeholder="Ex: INCC, IGP-M, FIPE"
                  className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Justificativa da Aplicação</label>
                <input
                  type="text"
                  value={justificativaSetorial}
                  onChange={(e) => setJustificativaSetorial(e.target.value)}
                  placeholder="Conforme previsto no item X do Edital..."
                  className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs"
                />
              </div>
            </div>
          )}

          {/* Sub-seção: Convenções Coletivas Vinculadas (Multi-CCT) */}
          {(indiceCct || tipoContrato === 'SERVICO_COM_DEDICACAO_TERCEIRIZACAO' || itens.some((it) => it.tipoReajuste === 'REPACTUACAO_CCT')) && (
            <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-amber-200 pb-2">
                <div>
                  <div className="flex items-center space-x-1.5 text-xs font-bold text-amber-950">
                    <Briefcase className="w-4 h-4 text-amber-700" />
                    <span>Convenções Coletivas Vinculadas ao Contrato (Multi-CCT)</span>
                    <span className="px-2 py-0.5 rounded-full bg-amber-200/80 text-amber-900 text-[10px] font-bold">
                      {convencoes.length} {convencoes.length === 1 ? 'convenção' : 'convenções'}
                    </span>
                  </div>
                  <p className="text-[11px] text-amber-800 mt-0.5">
                    Um mesmo contrato pode ter mais de uma CCT (ex: motoristas vinculados a uma convenção e o supervisor a outra). Cadastre abaixo as convenções para vinculá-las aos postos na tabela de itens.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAddConvencao}
                  className="inline-flex items-center space-x-1 px-3 py-1.5 bg-amber-700 hover:bg-amber-800 text-white text-xs font-semibold rounded-lg shadow-xs transition-colors cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Adicionar Outra CCT</span>
                </button>
              </div>

              {/* Lista de Convenções */}
              <div className="space-y-2.5">
                {convencoes.map((conv, cIdx) => (
                  <div key={cIdx} className="bg-white p-3 rounded-lg border border-amber-200 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
                    <div className="sm:col-span-4">
                      <label className="block text-[10px] font-bold uppercase text-slate-600 mb-0.5">
                        Identificação da Convenção / CCT *
                      </label>
                      <input
                        type="text"
                        value={conv.nomeConvencao}
                        onChange={(e) => handleConvencaoChange(cIdx, 'nomeConvencao', e.target.value)}
                        placeholder="Ex: CCT Motoristas (SINDITRANS)"
                        className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 outline-none focus:border-amber-600"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-[10px] font-bold uppercase text-slate-600 mb-0.5">
                        Sindicato Laboral
                      </label>
                      <input
                        type="text"
                        value={conv.sindicatoLaboral || ''}
                        onChange={(e) => handleConvencaoChange(cIdx, 'sindicatoLaboral', e.target.value)}
                        placeholder="Ex: SINDITRANS/RN"
                        className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs outline-none focus:border-amber-600"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[10px] font-bold uppercase text-slate-600 mb-0.5">
                        Mês Data-Base
                      </label>
                      <input
                        type="text"
                        value={conv.dataBase || ''}
                        onChange={(e) => handleConvencaoChange(cIdx, 'dataBase', e.target.value)}
                        placeholder="Ex: Maio, Janeiro"
                        className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs outline-none focus:border-amber-600"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[10px] font-bold uppercase text-slate-600 mb-0.5">
                        Nº Reg. MTE
                      </label>
                      <input
                        type="text"
                        value={conv.numeroRegistroMte || ''}
                        onChange={(e) => handleConvencaoChange(cIdx, 'numeroRegistroMte', e.target.value)}
                        placeholder="Ex: RN000123/2026"
                        className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs font-mono outline-none focus:border-amber-600"
                      />
                    </div>
                    <div className="sm:col-span-1 text-center flex sm:justify-center items-end">
                      {convencoes.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveConvencao(cIdx)}
                          className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                          title="Remover esta convenção"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* SEÇÃO 4.1: RETENÇÃO DE CONTA VINCULADA (IN nº 02/2024 SEAD/RN) */}
        <div className="bg-white rounded-2xl p-6 border border-emerald-200/80 shadow-xs space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-emerald-100 pb-3">
            <div className="flex items-center space-x-2.5">
              <div className="p-2 bg-emerald-100/80 text-emerald-800 rounded-xl">
                <Landmark className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center space-x-2">
                  <h3 className="text-sm font-bold text-slate-900">
                    4.1. Provisões Trabalhistas - Conta-Depósito Vinculada
                  </h3>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                    IN nº 02/2024 SEAD/RN
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Retenção mensal obrigatória em contratos de mão de obra exclusiva para provisionamento de encargos e verbas rescisórias
                </p>
              </div>
            </div>

            <label className="flex items-center space-x-2 text-xs font-bold text-emerald-950 bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-200 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={retencaoContaVinculadaAtiva}
                onChange={(e) => setRetencaoContaVinculadaAtiva(e.target.checked)}
                className="rounded text-emerald-700 focus:ring-emerald-600 h-4 w-4"
              />
              <span>Ativar Retenção de Conta Vinculada</span>
            </label>
          </div>

          {retencaoContaVinculadaAtiva && (
            <div className="space-y-4">
              {/* Seletor de Níveis / Presets da IN 2/2024 */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <span className="text-xs font-bold text-slate-700 flex items-center space-x-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    <span>Selecione o Grau de Risco / Alíquota Legal de Referência:</span>
                  </span>
                  <span className="text-[11px] text-slate-500 italic">
                    Conforme Grau de Risco SAT/GIIL-RAT x FAP (Anexo I)
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  <button
                    type="button"
                    onClick={() => aplicarNivelContaVinculada('NIVEL_1_LEVE_31_54')}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      nivelContaVinculada === 'NIVEL_1_LEVE_31_54'
                        ? 'bg-emerald-50/90 border-emerald-500 ring-2 ring-emerald-200 text-emerald-950 shadow-xs'
                        : 'bg-white border-slate-200 hover:border-slate-300 text-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold">Nível 1 (Risco Leve)</span>
                      <span className="px-1.5 py-0.5 bg-emerald-200/70 text-emerald-900 rounded font-black text-[11px]">
                        31,54%
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-1">
                      SAT 1% • Subtotal 23,44% + Encargos 8,10%
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => aplicarNivelContaVinculada('NIVEL_2_MEDIO_31_77')}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      nivelContaVinculada === 'NIVEL_2_MEDIO_31_77'
                        ? 'bg-emerald-50/90 border-emerald-500 ring-2 ring-emerald-200 text-emerald-950 shadow-xs'
                        : 'bg-white border-slate-200 hover:border-slate-300 text-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold">Nível 2 (Risco Médio)</span>
                      <span className="px-1.5 py-0.5 bg-emerald-200/70 text-emerald-900 rounded font-black text-[11px]">
                        31,77%
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-1">
                      SAT 2% • Subtotal 23,44% + Encargos 8,33%
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => aplicarNivelContaVinculada('NIVEL_3_GRAVE_32_00')}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      nivelContaVinculada === 'NIVEL_3_GRAVE_32_00'
                        ? 'bg-emerald-50/90 border-emerald-500 ring-2 ring-emerald-200 text-emerald-950 shadow-xs'
                        : 'bg-white border-slate-200 hover:border-slate-300 text-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold">Nível 3 (Risco Grave)</span>
                      <span className="px-1.5 py-0.5 bg-emerald-200/70 text-emerald-900 rounded font-black text-[11px]">
                        32,00%
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-1">
                      SAT 3% • Subtotal 23,44% + Encargos 8,56%
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setNivelContaVinculada('PERSONALIZADO')}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      nivelContaVinculada === 'PERSONALIZADO'
                        ? 'bg-amber-50/90 border-amber-500 ring-2 ring-amber-200 text-amber-950 shadow-xs'
                        : 'bg-white border-slate-200 hover:border-slate-300 text-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold">Personalizado / Outras</span>
                      <span className="px-1.5 py-0.5 bg-amber-200/70 text-amber-900 rounded font-black text-[11px]">
                        {percentualTotalRetencao.toFixed(2)}%
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-1">
                      Edição livre de rubricas ou legislação superveniente
                    </div>
                  </button>
                </div>
              </div>

              {/* Rubricas Detalhadas Editáveis */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-1">
                <div className="bg-white p-2.5 rounded-xl border border-slate-200 shadow-2xs">
                  <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">
                    13º Salário (%)
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      step="0.01"
                      value={percentualDecimoTerceiro}
                      onChange={(e) => {
                        setPercentualDecimoTerceiro(e.target.value);
                        setNivelContaVinculada('PERSONALIZADO');
                      }}
                      className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs font-semibold outline-none focus:border-emerald-600"
                    />
                    <span className="absolute right-2.5 top-1.5 text-xs text-slate-400 font-bold">%</span>
                  </div>
                  <span className="text-[10px] text-slate-400 mt-0.5 block">Padrão: 8,33%</span>
                </div>

                <div className="bg-white p-2.5 rounded-xl border border-slate-200 shadow-2xs">
                  <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">
                    Férias (%)
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      step="0.01"
                      value={percentualFerias}
                      onChange={(e) => {
                        setPercentualFerias(e.target.value);
                        setNivelContaVinculada('PERSONALIZADO');
                      }}
                      className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs font-semibold outline-none focus:border-emerald-600"
                    />
                    <span className="absolute right-2.5 top-1.5 text-xs text-slate-400 font-bold">%</span>
                  </div>
                  <span className="text-[10px] text-slate-400 mt-0.5 block">Padrão: 8,33%</span>
                </div>

                <div className="bg-white p-2.5 rounded-xl border border-slate-200 shadow-2xs">
                  <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">
                    1/3 Constitucional (%)
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      step="0.01"
                      value={percentualTercoConstitucional}
                      onChange={(e) => {
                        setPercentualTercoConstitucional(e.target.value);
                        setNivelContaVinculada('PERSONALIZADO');
                      }}
                      className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs font-semibold outline-none focus:border-emerald-600"
                    />
                    <span className="absolute right-2.5 top-1.5 text-xs text-slate-400 font-bold">%</span>
                  </div>
                  <span className="text-[10px] text-slate-400 mt-0.5 block">Padrão: 2,78%</span>
                </div>

                <div className="bg-white p-2.5 rounded-xl border border-slate-200 shadow-2xs">
                  <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">
                    Multa FGTS / Rescisão (%)
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      step="0.01"
                      value={percentualMultaFgts}
                      onChange={(e) => {
                        setPercentualMultaFgts(e.target.value);
                        setNivelContaVinculada('PERSONALIZADO');
                      }}
                      className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs font-semibold outline-none focus:border-emerald-600"
                    />
                    <span className="absolute right-2.5 top-1.5 text-xs text-slate-400 font-bold">%</span>
                  </div>
                  <span className="text-[10px] text-slate-400 mt-0.5 block">Padrão: 4,00%</span>
                </div>

                <div className="bg-white p-2.5 rounded-xl border border-slate-200 shadow-2xs">
                  <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">
                    Encargos / RAT x FAP (%)
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      step="0.01"
                      value={percentualEncargosSubmodulo}
                      onChange={(e) => {
                        setPercentualEncargosSubmodulo(e.target.value);
                        setNivelContaVinculada('PERSONALIZADO');
                      }}
                      className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs font-semibold outline-none focus:border-emerald-600"
                    />
                    <span className="absolute right-2.5 top-1.5 text-xs text-slate-400 font-bold">%</span>
                  </div>
                  <span className="text-[10px] text-slate-400 mt-0.5 block">Nível 1=8,10% | 2=8,33% | 3=8,56%</span>
                </div>

                <div className="bg-emerald-500/10 border-2 border-emerald-500/30 p-2.5 rounded-xl flex flex-col justify-between">
                  <span className="text-[10px] font-black uppercase text-emerald-950">
                    Total a Reter em Fatura
                  </span>
                  <div className="text-xl font-black text-emerald-900 tracking-tight">
                    {percentualTotalRetencao.toFixed(2)}%
                  </div>
                  <span className="text-[10px] text-emerald-800 font-semibold">
                    Subtotal provisões: {( (parseFloat(percentualDecimoTerceiro)||0) + (parseFloat(percentualFerias)||0) + (parseFloat(percentualTercoConstitucional)||0) + (parseFloat(percentualMultaFgts)||0) ).toFixed(2)}%
                  </span>
                </div>
              </div>

              {/* Fundamentação Normativa & Justificativa para Auditoria */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Normativo Legal de Referência:
                  </label>
                  <input
                    type="text"
                    value={normativoContaVinculadaRef}
                    onChange={(e) => setNormativoContaVinculadaRef(e.target.value)}
                    placeholder="Ex: Instrução Normativa-SEI nº 2, de 02 de julho de 2024 - SEAD/RN"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs outline-none focus:border-emerald-600 font-medium"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Justificativa / Enquadramento do Grau de Risco (Auditoria):
                  </label>
                  <input
                    type="text"
                    value={justificativaAlteracaoAliquota}
                    onChange={(e) => setJustificativaAlteracaoAliquota(e.target.value)}
                    placeholder="Ex: Enquadramento SAT 1% conforme GEFIP da contratada ou alteração por legislação superveniente"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs outline-none focus:border-emerald-600 font-medium"
                  />
                </div>
              </div>

              {/* Dados Oficiais da Conta Bancária Vinculada */}
              <div className="mt-4 pt-4 border-t border-emerald-200">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                  <div className="flex items-center space-x-2">
                    <div className="p-1.5 bg-emerald-100 text-emerald-800 rounded-lg">
                      <Landmark className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-slate-800">
                        Dados Bancários da Conta Vinculada (Garantia Bloqueada)
                      </h4>
                      <p className="text-[11px] text-slate-500">
                        Informações fornecidas pelo banco após a abertura da conta. Podem ser cadastradas agora ou posteriormente.
                      </p>
                    </div>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold self-start sm:self-auto">
                    {contaVinculadaStatusConta || 'ATIVA'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Instituição Financeira:
                    </label>
                    <input
                      type="text"
                      value={contaVinculadaBanco}
                      onChange={(e) => setContaVinculadaBanco(e.target.value)}
                      placeholder="Ex: BANCO DO BRASIL S.A."
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs outline-none focus:border-emerald-600 font-semibold"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Agência Bancária:
                    </label>
                    <input
                      type="text"
                      value={contaVinculadaAgencia}
                      onChange={(e) => setContaVinculadaAgencia(e.target.value)}
                      placeholder="Ex: 3795-8"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs outline-none focus:border-emerald-600 font-mono font-semibold"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Conta Corrente Bloqueada:
                    </label>
                    <input
                      type="text"
                      value={contaVinculadaNumeroConta}
                      onChange={(e) => setContaVinculadaNumeroConta(e.target.value)}
                      placeholder="Ex: 4900101224108"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs outline-none focus:border-emerald-600 font-mono font-bold text-emerald-900"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Status da Conta:
                    </label>
                    <select
                      value={contaVinculadaStatusConta}
                      onChange={(e) => setContaVinculadaStatusConta(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs outline-none focus:border-emerald-600 font-medium"
                    >
                      <option value="ATIVA">ATIVA / OPERACIONAL</option>
                      <option value="PENDENTE_ABERTURA">AGUARDANDO ABERTURA PELO BANCO</option>
                      <option value="ENCERRADA">ENCERRADA / EXTINTA</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Data da Abertura da Conta:
                    </label>
                    <input
                      type="date"
                      value={contaVinculadaDataAbertura}
                      onChange={(e) => setContaVinculadaDataAbertura(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs outline-none focus:border-emerald-600 font-medium"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Nº do Ofício de Abertura:
                    </label>
                    <input
                      type="text"
                      value={contaVinculadaOficioAbertura}
                      onChange={(e) => setContaVinculadaOficioAbertura(e.target.value)}
                      placeholder="Ex: Ofício nº 084/2025-PROAD"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs outline-none focus:border-emerald-600 font-medium"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Processo SEI da Conta:
                    </label>
                    <input
                      type="text"
                      value={contaVinculadaProcessoSei}
                      onChange={(e) => setContaVinculadaProcessoSei(e.target.value)}
                      placeholder="Ex: 04410017.001048/2025-04"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs outline-none focus:border-emerald-600 font-medium"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Observações Bancárias:
                    </label>
                    <input
                      type="text"
                      value={contaVinculadaObservacoes}
                      onChange={(e) => setContaVinculadaObservacoes(e.target.value)}
                      placeholder="Ex: BB Setor Público RN"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs outline-none focus:border-emerald-600 font-medium"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* SEÇÃO 5: MÓDULO 2 - ITENS DO CONTRATO & LIMITES LEGAIS */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center space-x-2">
              <div className="p-2 rounded-xl bg-blue-50 text-blue-700">
                <Layers className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center space-x-2">
                  <h3 className="text-sm font-bold text-slate-800">5. Itens do Contrato & Limite de Aditamento (Lei 14.133)</h3>
                  <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 text-[10px] font-bold">
                    {itens.length} {itens.length === 1 ? 'item' : 'itens'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500">
                  Cadastre manualmente ou importe todos os itens de uma vez via planilha Excel ou CSV.
                </p>
              </div>
            </div>

            {/* Grupo de Ações em Lote */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setImportError(null);
                  setImportFile(null);
                  setPreviewItens([]);
                  setShowImportModal(true);
                }}
                className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl shadow-sm transition-all cursor-pointer"
                title="Carregar lista de itens e postos via arquivo Excel (.xlsx) ou CSV"
              >
                <UploadCloud className="w-3.5 h-3.5" />
                <span>Importar Itens (.xlsx)</span>
              </button>

              <button
                type="button"
                onClick={baixarModeloItens}
                className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
                title="Baixar planilha padrão (.xlsx) com exemplos e formatação correta"
              >
                <Download className="w-3.5 h-3.5 text-slate-500" />
                <span>Baixar Modelo (.xlsx)</span>
              </button>

              {itens.length > 0 && itens.some((it) => it.descricao.trim() !== '') && (
                <button
                  type="button"
                  onClick={exportarItensParaExcel}
                  className="inline-flex items-center space-x-1 px-2.5 py-1.5 bg-slate-50 hover:bg-slate-100 text-slate-600 border border-slate-200 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
                  title="Exportar os itens atuais para planilha Excel"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Exportar</span>
                </button>
              )}

              {itens.length > 1 && (
                <button
                  type="button"
                  onClick={handleLimparItens}
                  className="inline-flex items-center space-x-1 px-2.5 py-1.5 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
                  title="Limpar todos os itens da tabela"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Limpar</span>
                </button>
              )}
            </div>
          </div>

          {/* Aviso sobre Planilhas de Composição de Custos analíticas da IN 05/2017 */}
          <div className="p-3 bg-blue-50/70 border border-blue-200 rounded-xl text-xs text-blue-900 flex items-start sm:items-center space-x-2">
            <Calculator className="w-4 h-4 text-blue-700 flex-shrink-0 mt-0.5 sm:mt-0" />
            <p className="leading-snug">
              <strong>Nota sobre Composição de Custos:</strong> Esta tabela destina-se ao lançamento dos <strong>Itens e Postos do Contrato</strong> (quantidades e valores mensais/anuais). Se você possui a <strong>Planilha Analítica de Composição de Custos (Módulos 1 a 6 e BDI da IN 05/2017)</strong>, ela poderá ser cadastrada ou importada na página de detalhes do contrato logo após salvar este cadastro.
            </p>
          </div>

          {/* Tipo de Licitação & Regra de Acréscimo */}
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs">
            <div className="flex items-center space-x-3">
              <span className="font-semibold text-slate-700">Tipo de Licitação:</span>
              <label className="flex items-center space-x-1 cursor-pointer">
                <input
                  type="radio"
                  name="tipoAgrupamento"
                  checked={tipoAgrupamento === 'ITEM_INDIVIDUAL'}
                  onChange={() => setTipoAgrupamento('ITEM_INDIVIDUAL')}
                  className="text-blue-600"
                />
                <span className="font-medium text-slate-800">Por Item</span>
              </label>

              <label className="flex items-center space-x-1 cursor-pointer">
                <input
                  type="radio"
                  name="tipoAgrupamento"
                  checked={tipoAgrupamento === 'GRUPO_UNICO'}
                  onChange={() => setTipoAgrupamento('GRUPO_UNICO')}
                  className="text-blue-600"
                />
                <span className="font-medium text-slate-800">Grupo Único</span>
              </label>
            </div>

            <div className="text-slate-600 text-[11px]">
              <span className="font-bold text-slate-800">Limite legal de aditamento:</span>{' '}
              {tipoAgrupamento === 'GRUPO_UNICO'
                ? `${limiteAcrescimoLegal}% sobre o valor global do contrato.`
                : `${limiteAcrescimoLegal}% individual para cada item.`}
            </div>
          </div>

          {/* Alerta de Sucesso na Importação */}
          {importSuccessMsg && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-center justify-between animate-in fade-in">
              <div className="flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                <span className="font-medium">{importSuccessMsg}</span>
              </div>
              <button
                type="button"
                onClick={() => setImportSuccessMsg(null)}
                className="text-emerald-600 hover:text-emerald-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Alerta de Divergência entre Soma dos Itens e Valor Global */}
          {totalCalculadoItens > 0 && Math.abs((parseFloat(valorGlobal) || 0) - totalCalculadoItens) > 0.05 && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
              <div className="flex items-center space-x-2">
                <Info className="w-4 h-4 text-amber-600 flex-shrink-0" />
                <span>
                  A soma calculada dos itens ({anosVigencia > 1 ? `Plurianual de ${anosVigencia} anos` : 'Anual de 1 ano'}) é <strong>{totalCalculadoItens.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</strong>, enquanto o Valor Global informado no campo de vigência é <strong>{(parseFloat(valorGlobal) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</strong>.
                </span>
              </div>
              <button
                type="button"
                onClick={sincronizarValorGlobal}
                className="flex items-center space-x-1.5 px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-lg font-semibold text-[11px] shadow-sm transition-colors whitespace-nowrap cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Sincronizar Valor Global ({anosVigencia > 1 ? 'Plurianual' : 'Anual'})</span>
              </button>
            </div>
          )}

          {/* Barra de Filtro e Busca para Contratos com Muitos Itens */}
          {itens.length > 5 && (
            <div className="flex items-center justify-between gap-3 pt-1">
              <div className="relative w-full max-w-xs">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={itemSearch}
                  onChange={(e) => {
                    setItemSearch(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="Filtrar por função, posto, número ou cidade..."
                  className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs outline-none focus:border-blue-600"
                />
              </div>
              <div className="text-[11px] text-slate-500 font-medium whitespace-nowrap">
                Exibindo {itens.filter((it) => {
                  if (!itemSearch.trim()) return true;
                  const q = itemSearch.toLowerCase();
                  return it.descricao.toLowerCase().includes(q) || String(it.numeroItem).includes(q) || (it.cidade || '').toLowerCase().includes(q) || it.unidade.toLowerCase().includes(q);
                }).length} de {itens.length} itens
              </div>
            </div>
          )}

          {/* Barra de Classificação Rápida de Itens em Lote */}
          {itens.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs">
              <span className="font-semibold text-slate-700">Classificação da Regra de Reajuste em Lote:</span>
              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => setItens(itens.map((it) => ({ ...it, tipoReajuste: 'REPACTUACAO_CCT' })))}
                  className="px-2.5 py-1 bg-emerald-100 hover:bg-emerald-200 text-emerald-800 rounded-lg text-[11px] font-bold transition-colors cursor-pointer"
                  title="Marcar todos os itens como Mão de Obra Residente (CCT - Repactuação sem Interregno de 1 ano)"
                >
                  Todos Mão de Obra (CCT)
                </button>
                <button
                  type="button"
                  onClick={() => setItens(itens.map((it) => ({ ...it, tipoReajuste: 'REAJUSTE_INDICE' })))}
                  className="px-2.5 py-1 bg-blue-100 hover:bg-blue-200 text-blue-800 rounded-lg text-[11px] font-bold transition-colors cursor-pointer"
                  title="Marcar todos os itens como Insumos/Serviços (Índice - Interregno de 1 ano)"
                >
                  Todos Insumos/Índice (1 ano)
                </button>
              </div>
            </div>
          )}

          {/* Banner Informativo do Regime de Execução */}
          <div className={`p-3.5 rounded-xl border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            regimeExecucao === 'SEM_DEDICACAO_EXCLUSIVA'
              ? 'bg-blue-50/70 border-blue-200 text-blue-950'
              : regimeExecucao === 'DEDICACAO_EXCLUSIVA'
              ? 'bg-amber-50/70 border-amber-200 text-amber-950'
              : 'bg-indigo-50/70 border-indigo-200 text-indigo-950'
          }`}>
            <div className="flex items-start sm:items-center space-x-2.5">
              <span className="text-lg">
                {regimeExecucao === 'SEM_DEDICACAO_EXCLUSIVA' ? '🛠️' : regimeExecucao === 'DEDICACAO_EXCLUSIVA' ? '👥' : '🔀'}
              </span>
              <div>
                <p className="font-bold">
                  {regimeExecucao === 'SEM_DEDICACAO_EXCLUSIVA' && 'Regime: Sem Dedicação Exclusiva de Mão de Obra (Não DEMO)'}
                  {regimeExecucao === 'DEDICACAO_EXCLUSIVA' && 'Regime: Com Dedicação Exclusiva de Mão de Obra (DEMO / Terceirização)'}
                  {regimeExecucao === 'MISTO' && 'Regime: Contrato Misto (Postos DEMO + Serviços/Peças Não DEMO)'}
                </p>
                <p className="text-[11px] opacity-90 mt-0.5">
                  {regimeExecucao === 'SEM_DEDICACAO_EXCLUSIVA' && (
                    <>Estrutura: <strong>Cidade, Item, Unidade de Medida, Quantidade Anual e Valor Unitário</strong>. O sistema calcula: <strong>Total Anual = Qtd Anual × Valor Unitário</strong>, e <strong>Total Plurianual = Qtd Anual × Valor Unitário × {anosVigencia} anos</strong>.</>
                  )}
                  {regimeExecucao === 'DEDICACAO_EXCLUSIVA' && (
                    <>Estrutura: <strong>Função/Posto, Cidade, Unidade (MÊS), CCT, Qtd Postos/Mês e Valor Mensal</strong>. O sistema calcula: <strong>Total Anual = Qtd × Valor Mensal × 12</strong>, e <strong>Total Plurianual = Qtd × Valor Mensal × 12 × {anosVigencia} anos</strong>.</>
                  )}
                  {regimeExecucao === 'MISTO' && (
                    <>Combine postos residentes vinculados a CCT com itens de serviços e peças sob demanda. O sistema consolida ambas as categorias no <strong>Valor Global</strong>.</>
                  )}
                </p>
              </div>
            </div>

            {regimeExecucao === 'MISTO' && (
              <div className="flex items-center space-x-1.5 self-end sm:self-center bg-white p-1 rounded-lg border border-indigo-200 shrink-0">
                <button
                  type="button"
                  onClick={() => setMistoFiltroCategoria('TODOS')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                    mistoFiltroCategoria === 'TODOS' ? 'bg-indigo-700 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  Todos ({itens.length})
                </button>
                <button
                  type="button"
                  onClick={() => setMistoFiltroCategoria('DEMO')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                    mistoFiltroCategoria === 'DEMO' ? 'bg-amber-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  👥 DEMO ({itens.filter(i => i.categoriaItem === 'DEMO').length})
                </button>
                <button
                  type="button"
                  onClick={() => setMistoFiltroCategoria('NAO_DEMO')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                    mistoFiltroCategoria === 'NAO_DEMO' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  🛠️ Não DEMO ({itens.filter(i => i.categoriaItem !== 'DEMO').length})
                </button>
              </div>
            )}
          </div>

          {/* Tabela de Itens Dinâmica Conforme Regime */}
          <div className="overflow-x-auto border border-slate-200 rounded-xl shadow-sm">
            <table className="w-full text-xs text-slate-700">
              <thead className="bg-slate-50 text-[11px] font-bold text-slate-600 uppercase border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 w-12 text-center">Item</th>
                  {regimeExecucao === 'MISTO' && (
                    <th className="py-2.5 px-2.5 w-28 text-center">Categoria</th>
                  )}
                  <th className="py-2.5 px-3 min-w-[220px]">
                    {regimeExecucao === 'DEDICACAO_EXCLUSIVA' ? 'Função / Posto de Mão de Obra' : 'Descrição do Item / Objeto / Serviço'}
                  </th>
                  <th className="py-2.5 px-3 w-28 text-center">Cidade</th>
                  <th className="py-2.5 px-3 w-24 text-center">Unidade</th>
                  <th className="py-2.5 px-3 w-32 text-center">Regra Reajuste</th>
                  {(regimeExecucao === 'DEDICACAO_EXCLUSIVA' || regimeExecucao === 'MISTO') && (
                    <th className="py-2.5 px-3 min-w-[170px] text-center" title="Convenção Coletiva de Trabalho vinculada a postos DEMO">
                      Convenção (CCT)
                    </th>
                  )}
                  <th className="py-2.5 px-3 w-28 text-right" title="Quantidade mensal para DEMO ou quantidade anual para Não DEMO">
                    {regimeExecucao === 'DEDICACAO_EXCLUSIVA' ? 'Qtd Postos/Mês' : 'Qtd Anual'}
                  </th>
                  <th className="py-2.5 px-3 w-32 text-right" title="Valor unitário ou mensal">
                    {regimeExecucao === 'DEDICACAO_EXCLUSIVA' ? 'Valor Mensal (R$)' : 'Valor Unit. (R$)'}
                  </th>
                  <th className="py-2.5 px-3 w-32 text-right bg-blue-50/50" title="Total Anual do Item">
                    Total Anual
                  </th>
                  <th className={`py-2.5 px-3 w-36 text-right ${anosVigencia > 1 ? 'bg-blue-100/50 text-blue-950 font-black' : 'bg-slate-50 text-slate-400'}`} title="Total para toda a vigência do contrato">
                    Total Plurianual ({anosVigencia > 1 ? `${anosVigencia} anos` : '0'})
                  </th>
                  <th className="py-2.5 px-2 w-12 text-center">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(() => {
                  const filtered = itens
                    .map((item, originalIndex) => ({ ...item, originalIndex }))
                    .filter((item) => {
                      if (regimeExecucao === 'MISTO') {
                        if (mistoFiltroCategoria === 'DEMO' && item.categoriaItem !== 'DEMO') return false;
                        if (mistoFiltroCategoria === 'NAO_DEMO' && item.categoriaItem === 'DEMO') return false;
                      }
                      if (!itemSearch.trim()) return true;
                      const q = itemSearch.toLowerCase();
                      return (
                        item.descricao.toLowerCase().includes(q) ||
                        String(item.numeroItem).includes(q) ||
                        (item.cidade || '').toLowerCase().includes(q) ||
                        item.unidade.toLowerCase().includes(q)
                      );
                    });

                  const totalPages = Math.ceil(filtered.length / pageSize) || 1;
                  const paginated = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

                  if (paginated.length === 0) {
                    return (
                      <tr>
                        <td colSpan={regimeExecucao === 'MISTO' ? 12 : 11} className="text-center py-6 text-slate-400 text-xs">
                          Nenhum item encontrado com os filtros atuais.
                        </td>
                      </tr>
                    );
                  }

                  return paginated.map((it) => {
                    const idx = it.originalIndex;
                    const { totalAnual, totalPlurianual, isDemo } = calcularValoresItem(it);

                    return (
                      <tr key={idx} className="hover:bg-slate-50/60 transition-colors">
                        <td className="py-2 px-3 font-bold text-slate-800 text-center">{it.numeroItem}</td>

                        {/* Coluna de Categoria para Regime MISTO */}
                        {regimeExecucao === 'MISTO' && (
                          <td className="py-2 px-2.5 text-center">
                            <select
                              value={it.categoriaItem || 'NAO_DEMO'}
                              onChange={(e) => {
                                const novaCat = e.target.value as 'DEMO' | 'NAO_DEMO';
                                handleItemChange(idx, 'categoriaItem', novaCat);
                                if (novaCat === 'DEMO') {
                                  handleItemChange(idx, 'unidade', 'MÊS');
                                  handleItemChange(idx, 'tipoReajuste', 'REPACTUACAO_CCT');
                                } else {
                                  handleItemChange(idx, 'unidade', 'UN');
                                  handleItemChange(idx, 'tipoReajuste', 'REAJUSTE_INDICE');
                                }
                              }}
                              className={`w-full px-1.5 py-1 rounded text-[10px] font-bold border ${
                                it.categoriaItem === 'DEMO'
                                  ? 'bg-amber-100 text-amber-900 border-amber-300'
                                  : 'bg-blue-100 text-blue-900 border-blue-300'
                              }`}
                            >
                              <option value="NAO_DEMO">🛠️ Não DEMO</option>
                              <option value="DEMO">👥 DEMO</option>
                            </select>
                          </td>
                        )}

                        {/* Descrição do Item */}
                        <td className="py-2 px-3">
                          <input
                            type="text"
                            required
                            value={it.descricao}
                            onChange={(e) => handleItemChange(idx, 'descricao', e.target.value)}
                            placeholder={isDemo ? 'Ex: Motorista B, Vigia, Recepcionista...' : 'Ex: Manutenção preventiva ar-condicionado, Peça X, Insumo Y...'}
                            className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs outline-none focus:border-blue-600 focus:bg-white"
                          />
                        </td>

                        {/* Cidade de Execução */}
                        <td className="py-2 px-3">
                          <select
                            value={it.cidade || 'Mossoró'}
                            onChange={(e) => handleItemChange(idx, 'cidade', e.target.value)}
                            className="w-full px-2 py-1.5 border border-slate-200 rounded-lg text-xs outline-none focus:border-blue-600 bg-white"
                          >
                            <option value="Mossoró">Mossoró</option>
                            <option value="Assú">Assú</option>
                            <option value="Caicó">Caicó</option>
                            <option value="Patu">Patu</option>
                            <option value="Pau dos Ferros">Pau dos Ferros</option>
                            <option value="Natal">Natal</option>
                            <option value="Geral/Todos">Geral/Todos</option>
                          </select>
                        </td>

                        {/* Unidade de Medida */}
                        <td className="py-2 px-3">
                          <input
                            type="text"
                            value={it.unidade}
                            onChange={(e) => handleItemChange(idx, 'unidade', e.target.value)}
                            placeholder={isDemo ? 'MÊS' : 'UN'}
                            className="w-full px-2 py-1.5 border border-slate-200 rounded-lg text-xs text-center uppercase outline-none focus:border-blue-600 focus:bg-white font-bold"
                          />
                        </td>

                        {/* Regra de Reajuste */}
                        <td className="py-2 px-3">
                          <select
                            value={it.tipoReajuste || (isDemo ? 'REPACTUACAO_CCT' : 'REAJUSTE_INDICE')}
                            onChange={(e) => handleItemChange(idx, 'tipoReajuste', e.target.value)}
                            className="w-full px-2 py-1.5 border border-slate-200 rounded-lg text-[11px] font-semibold outline-none focus:border-blue-600 bg-white"
                          >
                            {isDemo ? (
                              <>
                                <option value="REPACTUACAO_CCT">Mão de Obra (CCT)</option>
                                <option value="REAJUSTE_INDICE">Insumos/Serviços (1a)</option>
                                <option value="NAO_REAJUSTAVEL">Não Reajustável</option>
                              </>
                            ) : (
                              <>
                                <option value="REAJUSTE_INDICE">Índice (IPCA/Setorial)</option>
                                <option value="NAO_REAJUSTAVEL">Não Reajustável</option>
                                <option value="REPACTUACAO_CCT">Mão de Obra (CCT)</option>
                              </>
                            )}
                          </select>
                        </td>

                        {/* Convenção Vinculada (somente visível se houver suporte a CCT) */}
                        {(regimeExecucao === 'DEDICACAO_EXCLUSIVA' || regimeExecucao === 'MISTO') && (
                          <td className="py-2 px-3">
                            {it.tipoReajuste === 'REPACTUACAO_CCT' ? (
                              <div className="space-y-1">
                                <select
                                  value={
                                    convencoes.some((c) => c.nomeConvencao === it.cctVinculada)
                                      ? it.cctVinculada
                                      : (it.cctVinculada ? '__OUTRA__' : (convencoes[0]?.nomeConvencao || ''))
                                  }
                                  onChange={(e) => {
                                    if (e.target.value === '__OUTRA__') {
                                      handleItemChange(idx, 'cctVinculada', 'Nova CCT');
                                    } else {
                                      handleItemChange(idx, 'cctVinculada', e.target.value);
                                      handleItemChange(idx, 'indiceReferencia', e.target.value);
                                    }
                                  }}
                                  className="w-full px-2 py-1.5 border border-amber-300 bg-amber-50/50 rounded-lg text-[11px] font-semibold text-amber-950 outline-none focus:border-amber-600"
                                >
                                  {convencoes.map((c, cI) => (
                                    <option key={cI} value={c.nomeConvencao}>
                                      {c.nomeConvencao || `CCT ${cI + 1}`} {c.dataBase ? `(${c.dataBase})` : ''}
                                    </option>
                                  ))}
                                  <option value="__OUTRA__">✏️ Outra CCT...</option>
                                </select>
                                {(!convencoes.some((c) => c.nomeConvencao === it.cctVinculada) && it.cctVinculada) && (
                                  <input
                                    type="text"
                                    value={it.cctVinculada}
                                    onChange={(e) => {
                                      handleItemChange(idx, 'cctVinculada', e.target.value);
                                      handleItemChange(idx, 'indiceReferencia', e.target.value);
                                    }}
                                    placeholder="Digite a convenção..."
                                    className="w-full px-2 py-1 border border-amber-300 rounded text-[11px] font-medium outline-none bg-white"
                                  />
                                )}
                              </div>
                            ) : (
                              <span className="text-[10px] text-slate-400 italic block text-center">
                                Não se aplica ({it.tipoReajuste === 'NAO_REAJUSTAVEL' ? 'Fixo' : 'Índice'})
                              </span>
                            )}
                          </td>
                        )}

                        {/* Quantidade (Mensal para DEMO ou Anual para Não DEMO) */}
                        <td className="py-2 px-3">
                          {isDemo ? (
                            <input
                              type="number"
                              step="0.01"
                              required
                              value={it.quantidade}
                              onChange={(e) => handleItemChange(idx, 'quantidade', e.target.value)}
                              placeholder="1"
                              title="Quantidade do posto no mês"
                              className="w-full px-2 py-1.5 border border-slate-200 rounded-lg text-xs text-right font-semibold outline-none focus:border-blue-600 focus:bg-white"
                            />
                          ) : (
                            <input
                              type="number"
                              step="0.01"
                              required
                              value={it.quantidadeAnual || it.quantidade}
                              onChange={(e) => handleItemChange(idx, 'quantidadeAnual', e.target.value)}
                              placeholder="1"
                              title="Quantidade total estimada por ano"
                              className="w-full px-2 py-1.5 border border-slate-200 rounded-lg text-xs text-right font-semibold outline-none focus:border-blue-600 focus:bg-white"
                            />
                          )}
                        </td>

                        {/* Valor Unitário / Mensal */}
                        <td className="py-2 px-3">
                          <input
                            type="number"
                            step="0.01"
                            required
                            value={it.valorUnitario}
                            onChange={(e) => handleItemChange(idx, 'valorUnitario', e.target.value)}
                            placeholder="0,00"
                            title={isDemo ? 'Valor mensal unitário do posto (a)' : 'Valor unitário por unidade de medida'}
                            className="w-full px-2 py-1.5 border border-slate-200 rounded-lg text-xs text-right font-semibold outline-none focus:border-blue-600 focus:bg-white"
                          />
                        </td>

                        {/* Total Anual Calculado */}
                        <td className="py-2 px-3 font-semibold text-slate-800 text-right whitespace-nowrap bg-blue-50/30">
                          {totalAnual.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                        </td>

                        {/* Total Plurianual */}
                        <td className={`py-2 px-3 text-right whitespace-nowrap ${anosVigencia > 1 ? 'font-bold text-blue-900 bg-blue-100/40' : 'text-slate-400 bg-slate-50'}`}>
                          {anosVigencia > 1 ? (
                            totalPlurianual.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
                          ) : (
                            <span className="text-[11px] font-medium text-slate-400">R$ 0,00</span>
                          )}
                        </td>

                        {/* Ações */}
                        <td className="py-2 px-2 text-center">
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(idx)}
                            disabled={itens.length === 1}
                            className="text-slate-400 hover:text-red-600 disabled:opacity-30 cursor-pointer p-1 rounded transition-colors"
                            title="Remover item"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  });
                })()}
              </tbody>
            </table>
          </div>

          {/* Paginação para Planilhas com Muitos Itens */}
          {(() => {
            const filtered = itens.filter((it) => {
              if (regimeExecucao === 'MISTO') {
                if (mistoFiltroCategoria === 'DEMO' && it.categoriaItem !== 'DEMO') return false;
                if (mistoFiltroCategoria === 'NAO_DEMO' && it.categoriaItem === 'DEMO') return false;
              }
              if (!itemSearch.trim()) return true;
              const q = itemSearch.toLowerCase();
              return it.descricao.toLowerCase().includes(q) || String(it.numeroItem).includes(q) || (it.cidade || '').toLowerCase().includes(q) || it.unidade.toLowerCase().includes(q);
            });
            const totalPages = Math.ceil(filtered.length / pageSize) || 1;

            if (totalPages <= 1) return null;

            return (
              <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
                <span>
                  Página {currentPage} de {totalPages} (Total: {filtered.length} itens)
                </span>
                <div className="flex items-center space-x-2">
                  <button
                    type="button"
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40"
                  >
                    Anterior
                  </button>
                  <button
                    type="button"
                    disabled={currentPage === totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40"
                  >
                    Próxima
                  </button>
                </div>
              </div>
            );
          })()}

          {/* Rodapé da Seção de Itens com Ações de Adição e Resumo Consolidado */}
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-3 pt-3 border-t border-slate-100">
            <div className="flex flex-wrap items-center gap-2">
              {regimeExecucao === 'MISTO' ? (
                <>
                  <button
                    type="button"
                    onClick={handleAddItemNaoDemo}
                    className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-800 text-xs font-semibold rounded-lg transition-colors cursor-pointer border border-blue-200"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+ Item Não DEMO (Serviço/Peça)</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleAddItemDemo}
                    className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-semibold rounded-lg transition-colors cursor-pointer border border-amber-300"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+ Posto DEMO (Mão de Obra)</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => handleAddItem()}
                  className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold rounded-lg transition-colors cursor-pointer border border-blue-200"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{regimeExecucao === 'DEDICACAO_EXCLUSIVA' ? 'Adicionar Posto de Trabalho' : 'Adicionar Item / Serviço'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setImportError(null);
                  setImportFile(null);
                  setPreviewItens([]);
                  setShowImportModal(true);
                }}
                className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold rounded-lg transition-colors cursor-pointer border border-emerald-200"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                <span>Upload em Lote (.xlsx)</span>
              </button>

              <button
                type="button"
                onClick={sincronizarValorGlobal}
                className="inline-flex items-center space-x-1 px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-semibold rounded-lg transition-colors cursor-pointer border border-amber-200"
                title="Sincronizar Valor Global com o cálculo dos itens"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Sincronizar Valor Global</span>
              </button>
            </div>

            {/* Painel Consolidado de Valores */}
            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 flex flex-wrap items-center gap-4 text-xs">
              {regimeExecucao === 'MISTO' ? (
                <>
                  <div className="flex flex-col text-right">
                    <span className="text-[10px] text-amber-800 font-bold uppercase">Subtotal DEMO:</span>
                    <span className="font-semibold text-slate-800">
                      {totaisConsolidados.demoGlobal.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                    </span>
                  </div>
                  <div className="h-7 w-[1px] bg-slate-200 hidden sm:block" />
                  <div className="flex flex-col text-right">
                    <span className="text-[10px] text-blue-800 font-bold uppercase">Subtotal Não DEMO:</span>
                    <span className="font-semibold text-slate-800">
                      {totaisConsolidados.naoDemoGlobal.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                    </span>
                  </div>
                  <div className="h-7 w-[1px] bg-slate-200 hidden sm:block" />
                  <div className="flex flex-col text-right bg-indigo-100/70 px-3 py-1 rounded-lg border border-indigo-300">
                    <span className="text-[10px] text-indigo-950 font-bold uppercase tracking-wide">
                      Total Consolidado ({anosVigencia > 1 ? `${anosVigencia} anos` : '1 ano'}):
                    </span>
                    <span className="font-black text-indigo-950 text-sm">
                      {totaisConsolidados.global.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                    </span>
                  </div>
                </>
              ) : regimeExecucao === 'SEM_DEDICACAO_EXCLUSIVA' ? (
                <>
                  <div className="flex flex-col text-right">
                    <span className="text-[10px] text-slate-500 font-medium">Soma Anual dos Itens:</span>
                    <span className="font-semibold text-slate-800">
                      {totaisConsolidados.anual.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}/ano
                    </span>
                  </div>

                  {anosVigencia > 1 && (
                    <>
                      <div className="h-7 w-[1px] bg-slate-200 hidden sm:block" />
                      <div className="flex flex-col text-right bg-blue-100/60 px-3 py-1 rounded-lg border border-blue-300">
                        <span className="text-[10px] text-blue-900 font-bold uppercase tracking-wide">
                          Total Plurianual ({anosVigencia} anos) - Base Global:
                        </span>
                        <span className="font-black text-[#003366] text-sm">
                          {totaisConsolidados.plurianual.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                        </span>
                      </div>
                    </>
                  )}
                </>
              ) : (
                <>
                  <div className="flex flex-col text-right">
                    <span className="text-[10px] text-slate-500 font-medium">Soma Mensal dos Postos:</span>
                    <span className="font-semibold text-slate-700">
                      {totaisConsolidados.mensal.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}/mês
                    </span>
                  </div>

                  <div className="h-7 w-[1px] bg-slate-200 hidden sm:block" />

                  <div className="flex flex-col text-right">
                    <span className="text-[10px] text-slate-500 font-medium">Total Anual (12 meses):</span>
                    <span className="font-semibold text-blue-900">
                      {totaisConsolidados.anual.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                    </span>
                  </div>

                  {anosVigencia > 1 && (
                    <>
                      <div className="h-7 w-[1px] bg-slate-200 hidden sm:block" />
                      <div className="flex flex-col text-right bg-blue-100/60 px-3 py-1 rounded-lg border border-blue-300">
                        <span className="text-[10px] text-blue-900 font-bold uppercase tracking-wide">
                          Total Plurianual ({anosVigencia} anos) - Base Global:
                        </span>
                        <span className="font-black text-[#003366] text-sm">
                          {totaisConsolidados.plurianual.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                        </span>
                      </div>
                    </>
                  )}
                </>
              )}
            </div>
          </div>
        </div>

        {/* BOTOES DE AÇÃO */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-4 border-t border-slate-200">
          <div className="text-xs text-slate-500 flex items-center space-x-2">
            {rascunhoSalvoEm && (
              <span className="flex items-center space-x-1.5 text-slate-600 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200">
                <Clock className="w-3.5 h-3.5 text-amber-600" />
                <span>Último rascunho salvo às <strong>{rascunhoSalvoEm}</strong></span>
              </span>
            )}
          </div>

          <div className="flex items-center justify-end space-x-3">
            <button
              type="button"
              onClick={handleSalvarRascunho}
              disabled={salvandoRascunho}
              className="px-4 py-2.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs font-semibold rounded-xl transition-all flex items-center space-x-1.5 cursor-pointer disabled:opacity-60"
            >
              {salvandoRascunho ? (
                <RefreshCw className="w-4 h-4 animate-spin text-amber-700" />
              ) : (
                <Save className="w-4 h-4 text-amber-700" />
              )}
              <span>{salvandoRascunho ? 'Salvando...' : 'Salvar como Rascunho'}</span>
            </button>

            <Link
              href="/contratos"
              className="px-5 py-2.5 border border-slate-300 text-slate-700 text-xs font-semibold rounded-xl hover:bg-slate-50 transition-colors"
            >
              Cancelar
            </Link>

            <button
              type="submit"
              disabled={loading}
              className="px-6 py-2.5 bg-[#003366] hover:bg-[#002244] text-white text-xs font-semibold rounded-xl shadow-lg shadow-blue-900/20 transition-all flex items-center space-x-2 disabled:opacity-60 cursor-pointer"
            >
              {loading ? (
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Salvar Contrato e Itens</span>
                </>
              )}
            </button>
          </div>
        </div>
      </form>

      {/* MODAL DE IMPORTAÇÃO DE ITENS EM LOTE VIA PLANILHA */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full p-6 max-h-[90vh] flex flex-col">
            {/* Cabeçalho do Modal */}
            <div className="flex items-start justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center space-x-2.5">
                <div className="p-2 rounded-xl bg-emerald-50 text-emerald-700">
                  <FileSpreadsheet className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-800">Lançamento de Itens em Lote via Planilha</h3>
                  <p className="text-xs text-slate-500">
                    Importe centenas de itens instantaneamente a partir de um arquivo Excel (.xlsx, .xls) ou CSV.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Conteúdo com Scroll */}
            <div className="flex-1 overflow-y-auto py-4 space-y-4 pr-1">
              {/* Alertas de Erro */}
              {importError && (
                <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-start space-x-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0 text-red-500 mt-0.5" />
                  <span>{importError}</span>
                </div>
              )}

              {/* Área de Seleção e Upload do Arquivo */}
              <div className="border-2 border-dashed border-slate-200 hover:border-emerald-500 rounded-2xl p-6 text-center bg-slate-50/50 transition-colors">
                <input
                  type="file"
                  id="modal-planilha-itens"
                  accept=".xlsx,.xls,.csv"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) processarPlanilhaItens(file);
                  }}
                  className="hidden"
                />
                <label htmlFor="modal-planilha-itens" className="cursor-pointer block space-y-2">
                  <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                    <UploadCloud className="w-6 h-6" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-slate-800 block">
                      {importFile ? importFile.name : 'Clique para selecionar a planilha de itens'}
                    </span>
                    <span className="text-[11px] text-slate-500 block mt-0.5">
                      Arquivos suportados: Excel (.xlsx, .xls) ou CSV
                    </span>
                  </div>
                  {importFile && (
                    <span className="inline-block px-2.5 py-1 bg-emerald-100 text-emerald-800 rounded-full text-[10px] font-semibold">
                      {(importFile.size / 1024).toFixed(1)} KB carregados
                    </span>
                  )}
                </label>
              </div>

              {/* Botão para Baixar Modelo se tiver dúvida */}
              <div className="flex items-center justify-between p-3 bg-blue-50/70 border border-blue-100 rounded-xl text-xs text-blue-900">
                <div className="flex items-center space-x-2">
                  <Info className="w-4 h-4 text-blue-600 flex-shrink-0" />
                  <span>Ainda não preparou a planilha? Use o modelo oficial da PROAD/UERN.</span>
                </div>
                <button
                  type="button"
                  onClick={baixarModeloItens}
                  className="inline-flex items-center space-x-1 px-3 py-1 bg-blue-700 hover:bg-blue-800 text-white rounded-lg text-xs font-semibold shadow-sm transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Baixar Modelo</span>
                </button>
              </div>

              {/* Pré-visualização dos Dados Carregados */}
              {previewItens.length > 0 && (
                <div className="space-y-3">
                  {/* Resumo da Extração */}
                  <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                    <div>
                      <span className="text-[11px] text-slate-500 block">Itens Identificados</span>
                      <span className="text-base font-bold text-emerald-700">
                        {previewItens.length} itens
                      </span>
                    </div>
                    <div>
                      <span className="text-[11px] text-slate-500 block">Soma Financeira Calculada</span>
                      <span className="text-base font-bold text-slate-900">
                        {previewItens.reduce((acc, p) => acc + p.subtotal, 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                      </span>
                    </div>
                  </div>

                  {/* Amostra dos Primeiros 5 Itens */}
                  <div>
                    <span className="text-[11px] font-bold text-slate-700 block mb-1.5">
                      Pré-visualização dos primeiros itens detectados:
                    </span>
                    <div className="border border-slate-200 rounded-xl overflow-hidden max-h-48 overflow-y-auto">
                      <table className="w-full text-[11px] text-slate-700">
                        <thead className="bg-slate-100 text-slate-600 font-bold border-b border-slate-200 sticky top-0">
                          <tr>
                            <th className="py-2 px-2 text-center w-12">Item</th>
                            <th className="py-2 px-2 text-center w-20">Cidade</th>
                            <th className="py-2 px-3 text-left">Descrição</th>
                            <th className="py-2 px-2 text-center w-16">Und</th>
                            <th className="py-2 px-2 text-right w-16">Qtd</th>
                            <th className="py-2 px-2 text-right w-24">Vlr Unit</th>
                            <th className="py-2 px-3 text-right w-24">Subtotal</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {previewItens.slice(0, 5).map((p, idx) => (
                            <tr key={idx} className="hover:bg-slate-50">
                              <td className="py-1.5 px-2 text-center font-bold text-slate-800">{p.numeroItem}</td>
                              <td className="py-1.5 px-2 text-center text-blue-700 font-semibold">{p.cidade || 'Mossoró'}</td>
                              <td className="py-1.5 px-3 truncate max-w-xs">{p.descricao}</td>
                              <td className="py-1.5 px-2 text-center">{p.unidade}</td>
                              <td className="py-1.5 px-2 text-right">{parseFloat(p.quantidade).toLocaleString('pt-BR')}</td>
                              <td className="py-1.5 px-2 text-right font-medium">
                                {parseFloat(p.valorUnitario).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                              </td>
                              <td className="py-1.5 px-3 text-right font-bold text-emerald-700">
                                {p.subtotal.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    {previewItens.length > 5 && (
                      <p className="text-[10px] text-slate-400 text-right mt-1">
                        + {previewItens.length - 5} outros itens serão importados...
                      </p>
                    )}
                  </div>

                  {/* Opções de Inserção */}
                  <div className="space-y-2 pt-2 border-t border-slate-100">
                    <span className="text-xs font-bold text-slate-800 block">Modo de Inserção:</span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <label className={`p-3 rounded-xl border cursor-pointer text-xs flex items-center space-x-2 transition-all ${
                        importMode === 'REPLACE' ? 'border-emerald-600 bg-emerald-50/50 text-emerald-900' : 'border-slate-200 bg-white text-slate-700'
                      }`}>
                        <input
                          type="radio"
                          name="importMode"
                          value="REPLACE"
                          checked={importMode === 'REPLACE'}
                          onChange={() => setImportMode('REPLACE')}
                          className="text-emerald-600"
                        />
                        <div>
                          <span className="font-bold block">Substituir Itens Atuais</span>
                          <span className="text-[10px] text-slate-500 block">Remove o rascunho anterior e carrega a planilha</span>
                        </div>
                      </label>

                      <label className={`p-3 rounded-xl border cursor-pointer text-xs flex items-center space-x-2 transition-all ${
                        importMode === 'APPEND' ? 'border-emerald-600 bg-emerald-50/50 text-emerald-900' : 'border-slate-200 bg-white text-slate-700'
                      }`}>
                        <input
                          type="radio"
                          name="importMode"
                          value="APPEND"
                          checked={importMode === 'APPEND'}
                          onChange={() => setImportMode('APPEND')}
                          className="text-emerald-600"
                        />
                        <div>
                          <span className="font-bold block">Acrescentar aos Existentes</span>
                          <span className="text-[10px] text-slate-500 block">Mantém os {itens.length} itens atuais e adiciona estes</span>
                        </div>
                      </label>
                    </div>

                    <label className="flex items-center space-x-2 pt-1 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={autoUpdateValorGlobal}
                        onChange={(e) => setAutoUpdateValorGlobal(e.target.checked)}
                        className="w-4 h-4 text-emerald-600 rounded"
                      />
                      <span>
                        Atualizar automaticamente o <strong>Valor Global do Contrato</strong> com a soma desta planilha (
                        {previewItens.reduce((acc, p) => acc + p.subtotal, 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })})
                      </span>
                    </label>
                  </div>
                </div>
              )}
            </div>

            {/* Rodapé do Modal com Ações */}
            <div className="flex items-center justify-end space-x-3 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="px-4 py-2 border border-slate-200 text-slate-600 text-xs font-semibold rounded-xl hover:bg-slate-50"
              >
                Cancelar
              </button>

              <button
                type="button"
                disabled={previewItens.length === 0}
                onClick={confirmarImportacao}
                className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl shadow-lg shadow-emerald-900/10 disabled:opacity-40 disabled:cursor-not-allowed flex items-center space-x-2 transition-all cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>Confirmar e Carregar {previewItens.length > 0 ? `(${previewItens.length} itens)` : ''}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Upload Inteligente com Prévia Completa e Itens */}
      <UploadInteligenteContratoModal
        isOpen={showUploadPdfModal}
        onClose={() => setShowUploadPdfModal(false)}
        onSuccess={(id) => {
          if (id) {
            fetch(`/api/contratos/rascunhos/${id}`)
              .then((res) => res.json())
              .then((data) => {
                if (data?.dados) {
                  aplicarDadosRascunho(data.dados, data.id);
                  setFeedbackRascunho(
                    `Contrato e ${data.dados.itens?.length || 0} itens carregados da prévia do PDF com sucesso!`
                  );
                }
              })
              .catch(console.error);
          }
        }}
      />
    </div>
  );
}

export default function NovoContratoPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-5xl mx-auto p-12 text-center text-slate-500 flex items-center justify-center space-x-3">
          <div className="w-5 h-5 border-2 border-[#003366] border-t-transparent rounded-full animate-spin" />
          <span className="text-sm font-medium">Carregando formulário...</span>
        </div>
      }
    >
      <NovoContratoForm />
    </Suspense>
  );
}
