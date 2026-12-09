'use client';

import React, { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Link from 'next/link';
import {
  FileText,
  Building2,
  Calendar,
  DollarSign,
  ArrowLeft,
  Edit3,
  Layers,
  ShieldCheck,
  Clock,
  CheckCircle2,
  AlertCircle,
  FileSpreadsheet,
  Download,
  Search,
  ExternalLink,
  Users,
  Briefcase,
  Plus,
  Trash2,
  Calculator,
  HelpCircle,
  MapPin,
  ArrowRight,
  Sparkles,
  Building,
  Landmark,
  History,
  CreditCard,
  Repeat,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import PlanilhaCustosModal from '@/components/contratos/PlanilhaCustosModal';
import UploadLotePlanilhaCustosModal from '@/components/contratos/UploadLotePlanilhaCustosModal';
import AlteracoesContratuaisSection from '@/components/contratos/AlteracoesContratuaisSection';
import EsteiraPosHomologacaoSection from '@/components/contratos/EsteiraPosHomologacaoSection';
import GerarAtoDesignacaoModal from '@/components/fiscais/GerarAtoDesignacaoModal';
import DadosContaVinculadaModal from '@/components/conta-vinculada/DadosContaVinculadaModal';

export default function DetalhesContratoPage() {
  const router = useRouter();
  const params = useParams();
  const id = params?.id as string;

  const [contrato, setContrato] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [itemSearch, setItemSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 15;

  const [showPlanilhaModal, setShowPlanilhaModal] = useState(false);
  const [showUploadLoteModal, setShowUploadLoteModal] = useState(false);
  const [showGerarAtoModal, setShowGerarAtoModal] = useState(false);
  const [showDadosBancariosModal, setShowDadosBancariosModal] = useState(false);
  const [filtroCampusPlanilha, setFiltroCampusPlanilha] = useState('TODOS');
  const [buscaPlanilha, setBuscaPlanilha] = useState('');
  const [planilhaParaEditar, setPlanilhaParaEditar] = useState<any | null>(null);
  const [excluindoPlanilhaId, setExcluindoPlanilhaId] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [excluindoContrato, setExcluindoContrato] = useState(false);

  useEffect(() => {
    fetch('/api/auth/me')
      .then((r) => r.json())
      .then((d) => {
        if (d.user) {
          setCurrentUser({
            ...d.user,
            isAdmin: d.user.role === 'ADMIN_PROAD' || d.user.role === 'ADMIN_PARCIAL',
          });
        }
      })
      .catch(() => {});
  }, []);

  const carregarContrato = () => {
    if (id) {
      setLoading(true);
      fetch(`/api/contratos/${id}`)
        .then((r) => r.json())
        .then((d) => {
          if (d.error) throw new Error(d.error);
          setContrato(d.contrato);
        })
        .catch((err: any) => {
          setError(err.message);
        })
        .finally(() => {
          setLoading(false);
        });
    }
  };

  useEffect(() => {
    carregarContrato();
  }, [id]);

  const handleDeleteContrato = async () => {
    if (!contrato) return;
    const ident = contrato.numeroContrato || contrato.processoSeiMae || 'este contrato';
    if (
      !confirm(
        `ATENÇÃO ADMINISTRADOR:\nDeseja realmente EXCLUIR DEFINITIVAMENTE o Contrato "${ident}"?\n\nEsta ação excluirá em cascata todos os itens, medições, despesas por campus, aditivos e vinculações associadas a ele. Esta ação é irreversível.`
      )
    ) {
      return;
    }

    setExcluindoContrato(true);
    try {
      const res = await fetch(`/api/contratos/${contrato.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erro ao excluir contrato');
      alert(data.message || 'Contrato excluído com sucesso!');
      router.push('/contratos');
    } catch (err: any) {
      alert(err.message);
      setExcluindoContrato(false);
    }
  };

  const handleDeletePlanilha = async (planilhaId: string) => {
    if (!confirm('Deseja realmente excluir esta planilha de composição de custos?')) return;
    setExcluindoPlanilhaId(planilhaId);
    try {
      const res = await fetch(`/api/contratos/planilhas-custos/${planilhaId}`, { method: 'DELETE' });
      if (res.ok) {
        carregarContrato();
      } else {
        const d = await res.json();
        alert(d.error || 'Erro ao excluir planilha');
      }
    } catch (e: any) {
      alert(e.message || 'Erro de conexão');
    } finally {
      setExcluindoPlanilhaId(null);
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto p-16 text-center text-slate-500 flex flex-col items-center justify-center space-y-3">
        <div className="w-8 h-8 border-3 border-[#003366] border-t-transparent rounded-full animate-spin" />
        <p className="text-sm font-medium">Carregando detalhes do contrato institucional...</p>
      </div>
    );
  }

  if (error || !contrato) {
    return (
      <div className="max-w-3xl mx-auto p-8 text-center space-y-4">
        <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-2xl text-xs flex items-center justify-center space-x-2">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <span>{error || 'Contrato não localizado.'}</span>
        </div>
        <Link
          href="/contratos"
          className="inline-flex items-center space-x-1.5 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Voltar para Listagem de Contratos</span>
        </Link>
      </div>
    );
  }

  const exportarItensParaExcel = () => {
    if (!contrato.itens || contrato.itens.length === 0) return;

    const dataToExport = contrato.itens.map((it: any) => ({
      'Item': it.numeroItem,
      'Descrição': it.descricao,
      'Unidade': it.unidade,
      'Quantidade Original': it.quantidadeOriginal,
      'Quantidade Atual': it.quantidadeAtual,
      'Valor Unitário (R$)': it.valorUnitarioAtual,
      'Valor Total (R$)': it.valorTotalAtual,
      'Limite Acréscimo (%)': `${it.limiteAcrescimoPercent}%`,
    }));

    const ws = XLSX.utils.json_to_sheet(dataToExport);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Itens');
    const num = contrato.numeroContrato ? contrato.numeroContrato.replace(/[\/\\]/g, '_') : 'Contrato';
    XLSX.writeFile(wb, `Itens_${num}_UERN.xlsx`);
  };

  const gestor = contrato.responsaveis?.find((r: any) => r.tipoAtuacao === 'GESTOR')?.user?.nome;
  const suplente = contrato.responsaveis?.find((r: any) => r.tipoAtuacao === 'SUPLENTE')?.user?.nome;
  const fiscalAdm = contrato.responsaveis?.find((r: any) => r.tipoAtuacao === 'FISCAL_ADMINISTRATIVO')?.user?.nome;
  const fiscalTec = contrato.responsaveis?.find((r: any) => r.tipoAtuacao === 'FISCAL_TECNICO')?.user?.nome;
  const fiscalSetorial = contrato.responsaveis?.find((r: any) => r.tipoAtuacao === 'FISCAL_SETORIAL')?.user?.nome;

  const itensList = contrato.itens || [];
  const filteredItens = itensList.filter(
    (it: any) =>
      it.descricao?.toLowerCase().includes(itemSearch.toLowerCase()) ||
      String(it.numeroItem).includes(itemSearch)
  );
  const totalPages = Math.ceil(filteredItens.length / pageSize) || 1;
  const paginatedItens = filteredItens.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const totalCalculado = itensList.reduce((acc: number, it: any) => acc + (it.valorTotalAtual || 0), 0);

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-16">
      {/* Top Header & Breadcrumb */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
        <div className="flex items-center space-x-3">
          <Link
            href="/contratos"
            className="p-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-600 hover:text-slate-900 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <div className="flex items-center space-x-2">
              <h1 className="text-xl font-bold text-slate-800">
                {contrato.empenhoSubstituiContrato
                  ? `Nota de Empenho nº ${contrato.numeroEmpenho}`
                  : contrato.numeroContrato
                  ? `Contrato Administrativo nº ${contrato.numeroContrato}`
                  : `Empenho nº ${contrato.numeroEmpenho}`}
              </h1>
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                  contrato.status === 'ATIVO'
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : contrato.status === 'SUSPENSO'
                    ? 'bg-amber-50 text-amber-700 border border-amber-200'
                    : 'bg-slate-100 text-slate-600 border border-slate-200'
                }`}
              >
                {contrato.status}
              </span>
              {contrato.pcaRecorrenteId && (
                <span
                  className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-800 border border-indigo-200"
                  title={`Vinculado à Demanda Recorrente do PCA (${contrato.pcaRecorrenteCategoria || 'Serviço Recorrente'})`}
                >
                  <Repeat className="w-3 h-3" />
                  <span>Recorrente PCA: {contrato.pcaRecorrenteTitulo || 'Vinculado'}</span>
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 font-mono mt-0.5">
              Processo SEI: {contrato.processoSeiMae} • {contrato.licitacaoProcedimento}
            </p>
          </div>
        </div>

        {/* Botões de Ação Principal */}
        <div className="flex flex-wrap items-center gap-2 self-end sm:self-center">
          <a
            href={`/api/contratos/${contrato.id}/docx`}
            download
            className="inline-flex items-center space-x-1.5 px-3 py-2 bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-800 text-xs font-semibold rounded-xl transition-all shadow-xs"
            title="Exportar Termo de Contrato no Modelo Oficial AGU (DOCX)"
          >
            <Download className="w-4 h-4 text-blue-600" />
            <span>Contrato AGU (.DOCX)</span>
          </a>

          <Link
            href={`/contratos/${contrato.id}/editar`}
            className="inline-flex items-center space-x-1.5 px-3 py-2 bg-[#003366] hover:bg-[#002244] text-white text-xs font-semibold rounded-xl shadow-md transition-all cursor-pointer"
          >
            <Edit3 className="w-4 h-4" />
            <span>Editar</span>
          </Link>

          {currentUser?.isAdmin && (
            <button
              type="button"
              disabled={excluindoContrato}
              onClick={handleDeleteContrato}
              className="inline-flex items-center space-x-1.5 px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-xl shadow-md transition-all cursor-pointer disabled:opacity-50"
              title="Excluir Contrato e Vínculos"
            >
              <Trash2 className="w-4 h-4" />
              <span>{excluindoContrato ? 'Excluindo...' : 'Excluir Contrato'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Banner de Atuação do Usuário neste Contrato */}
      {(() => {
        const minhaDesignacao = contrato.responsaveis?.filter(
          (r: any) => r.userId === currentUser?.id && r.ativo !== false
        ) || [];

        if (minhaDesignacao.length === 0 && !currentUser?.isAdmin) return null;

        const rolesNomes: Record<string, string> = {
          GESTOR: 'Gestor do Contrato (Competência: Recebimento Definitivo, Emissão de OS, Gestão Global)',
          SUPLENTE: 'Gestor Suplente (Competência: Recebimento Definitivo na ausência do titular, Emissão de OS)',
          FISCAL_ADMINISTRATIVO: 'Fiscal Administrativo (Competência: Recebimento Provisório Adm/Docs, Emissão de OS, Gestão de Conta Vinculada)',
          FISCAL_TECNICO: 'Fiscal Técnico (Competência: Recebimento Provisório Técnico do objeto, Glosas e Medições)',
          FISCAL_SETORIAL: 'Fiscal Setorial (Competência: Acompanhamento setorial nos Campi/Setores e apoio à fiscalização técnica)',
        };

        return (
          <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 p-4 rounded-2xl shadow-sm">
            <div className="flex items-start space-x-3">
              <div className="p-2 bg-blue-600 text-white rounded-xl shadow-sm">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-blue-900">
                    Sua Atuação Formal neste Contrato
                  </h3>
                  {currentUser?.isAdmin && (
                    <span className="text-[10px] font-bold px-2 py-0.5 bg-blue-100 text-blue-800 rounded-full border border-blue-200">
                      Administrador PROAD
                    </span>
                  )}
                </div>
                {minhaDesignacao.length > 0 ? (
                  <div className="mt-1 space-y-1">
                    {minhaDesignacao.map((d: any, idx: number) => (
                      <div key={idx} className="text-xs text-blue-800 flex items-center space-x-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-blue-600"></span>
                        <span className="font-semibold">{rolesNomes[d.tipoAtuacao] || d.tipoAtuacao}</span>
                        {d.campusSetor && <span className="text-blue-600">({d.campusSetor})</span>}
                        {d.portariaDesignacao && (
                          <span className="text-[11px] text-blue-500 font-mono">Portaria: {d.portariaDesignacao}</span>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-blue-700 mt-0.5">
                    Você possui acesso de supervisão geral como Administrador PROAD.
                  </p>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Esteira Pós-Homologação no SGC (Empenho -> Gabinete PROAD -> UCI -> Contrato / Execução Direta) */}
      {/* Exibida SOMENTE durante as etapas iniciais de pré-ativação para o Gestor do Contrato ou Administrador PROAD. */}
      {/* Quando o contrato já estiver ATIVO e formalizado/vigente, a esteira não deve aparecer para ninguém. */}
      {contrato.status !== 'ATIVO' &&
        contrato.etapaFluxoPosHomologacao !== 'VIGENTE' &&
        contrato.etapaFluxoPosHomologacao !== 'EXECUCAO_DIRETA_EMPENHO' &&
        (currentUser?.isAdmin ||
          contrato.responsaveis?.some(
            (r: any) =>
              r.userId === currentUser?.id &&
              r.ativo !== false &&
              (r.tipoAtuacao === 'GESTOR' || r.tipoAtuacao === 'SUPLENTE')
          )) && (
          <EsteiraPosHomologacaoSection
            contrato={contrato}
            onUpdated={(contratoAtualizado) => setContrato(contratoAtualizado)}
          />
        )}

      {/* Banner de Ativação do Módulo de Terceirização & Mão de Obra */}
      {contrato.tipoContrato === 'SERVICO_COM_DEDICACAO_TERCEIRIZACAO' && (
        <div className="bg-gradient-to-r from-[#002244] via-[#003366] to-[#0a4580] text-white p-5 rounded-2xl shadow-md border border-blue-400/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start space-x-3.5">
            <div className="p-3 bg-amber-400/20 text-amber-300 rounded-xl border border-amber-400/30 shrink-0">
              <Users className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-400 text-slate-950">
                  Dedicação Exclusiva de Mão de Obra
                </span>
                <span className="text-[11px] text-blue-200">IN nº 01/2026 • Súmula 331 TST</span>
              </div>
              <h3 className="text-base font-bold text-white mt-1">
                Cockpit de Gestão de Mão de Obra & Terceirização
              </h3>
              <p className="text-xs text-blue-100/90 mt-1 max-w-xl leading-relaxed">
                Acesse o ambiente especializado para gerenciar o quadro de colaboradores, documentos admissionais (ASO/CTPS), apuração de ponto/frequência (glosas), conta vinculada e CCT deste contrato.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-center shrink-0">
            <Link
              href={`/terceirizacao?contratoId=${contrato.id}`}
              className="inline-flex items-center space-x-1.5 px-4 py-2.5 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-black text-xs rounded-xl shadow-md transition-all cursor-pointer"
            >
              <Users className="w-4 h-4" />
              <span>Gestão de Trabalhadores</span>
            </Link>
            <Link
              href={`/conta-vinculada?contratoId=${contrato.id}`}
              className="inline-flex items-center space-x-1.5 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs rounded-xl shadow-md transition-all cursor-pointer"
            >
              <Landmark className="w-4 h-4 text-emerald-200" />
              <span>Conta Vinculada</span>
            </Link>
          </div>
        </div>
      )}

      {/* Banner / Acesso Direto à Execução, Ordens e Medições */}
      <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-indigo-950 text-white p-5 rounded-2xl shadow-sm border border-blue-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start space-x-3.5">
          <div className="p-3 bg-blue-500/20 text-blue-300 rounded-xl border border-blue-400/30 shrink-0">
            <FileSpreadsheet className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-blue-500 text-white">
                Execução Contratual (SGC)
              </span>
              <span className="text-[11px] text-blue-200">
                {contrato.tipoContrato === 'FORNECIMENTO_SIMPLES' || contrato.tipoContrato === 'FORNECIMENTO_CONTINUADO'
                  ? 'Aquisição de Bens / Materiais'
                  : 'Prestação de Serviços / Obras'}
              </span>
            </div>
            <h3 className="text-base font-bold text-white mt-1">
              Ordens de {contrato.tipoContrato === 'FORNECIMENTO_SIMPLES' || contrato.tipoContrato === 'FORNECIMENTO_CONTINUADO' ? 'Compra (OC)' : 'Serviço (OS)'}, Conferência e Medições
            </h3>
            <p className="text-xs text-blue-100/90 mt-1 max-w-xl leading-relaxed">
              Emita ordens, registre termos de recebimento provisório, atestos definitivos de faturas e acompanhe saldos por campus com retroalimentação em tempo real ao PCA.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-center shrink-0">
          <Link
            href={`/execucao?contratoId=${contrato.id}`}
            className="inline-flex items-center space-x-1.5 px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl shadow-md transition-all cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Acessar Execução & Medições</span>
          </Link>
        </div>
      </div>

      {/* Grid de Informações Chave */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Card Fornecedor */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3">
          <div className="flex items-center space-x-2 text-xs font-bold text-slate-700 border-b border-slate-100 pb-2">
            <Building2 className="w-4 h-4 text-blue-700" />
            <span>Empresa Contratada</span>
          </div>
          <div className="space-y-1">
            <h4 className="text-sm font-bold text-slate-800 leading-snug">
              {contrato.fornecedor?.razaoSocial}
            </h4>
            <p className="text-xs text-slate-500 font-mono">
              CNPJ: {contrato.fornecedor?.cnpj}
            </p>
            {contrato.fornecedor?.email && (
              <p className="text-xs text-slate-600">
                E-mail: {contrato.fornecedor.email}
              </p>
            )}
            {contrato.fornecedor?.nomePreposto && (
              <p className="text-xs text-slate-600">
                Preposto: {contrato.fornecedor.nomePreposto}
              </p>
            )}
          </div>
        </div>

        {/* Card Vigência e Classificação */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3">
          <div className="flex items-center space-x-2 text-xs font-bold text-slate-700 border-b border-slate-100 pb-2">
            <Calendar className="w-4 h-4 text-blue-700" />
            <span>Vigência & Regime</span>
          </div>
          <div className="space-y-1 text-xs">
            <div>
              <span className="text-slate-500">Período: </span>
              <strong className="text-slate-800">
                {new Date(contrato.vigenciaInicio).toLocaleDateString('pt-BR')} a{' '}
                {new Date(contrato.vigenciaFim).toLocaleDateString('pt-BR')}
              </strong>
            </div>
            <div>
              <span className="text-slate-500">Regime: </span>
              <span className="font-semibold text-blue-800">
                {contrato.tipoVigencia?.replace('_', ' ')}
              </span>
            </div>
            <div>
              <span className="text-slate-500">Mão de Obra: </span>
              <span className="font-semibold text-indigo-700">
                {contrato.regimeExecucao === 'DEDICACAO_EXCLUSIVA'
                  ? 'Dedicação Exclusiva (DEMO)'
                  : contrato.regimeExecucao === 'MISTO'
                  ? 'Regime Misto (DEMO + Não DEMO)'
                  : 'Sem Dedicação Exclusiva (Não DEMO)'}
              </span>
            </div>
            <div>
              <span className="text-slate-500">Tipo: </span>
              <span className="font-semibold text-slate-700">
                {contrato.tipoContrato?.replace(/_/g, ' ')}
              </span>
            </div>
            <div>
              <span className="text-slate-500">Empreitada: </span>
              <span className="font-semibold text-slate-700">
                {contrato.tipoEmpreitada?.replace(/_/g, ' ')}
              </span>
            </div>
            <div>
              <span className="text-slate-500">Agrupamento: </span>
              <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                contrato.itens?.[0]?.tipoGrupo === 'GRUPO_UNICO'
                  ? 'bg-purple-100 text-purple-800 border border-purple-200'
                  : 'bg-blue-100 text-blue-800 border border-blue-200'
              }`}>
                {contrato.itens?.[0]?.tipoGrupo === 'GRUPO_UNICO'
                  ? '📦 Grupo Único (Lote Global)'
                  : '🏷️ Por Item (Individual)'}
              </span>
            </div>
          </div>
        </div>

        {/* Card Valores Financeiros */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3">
          <div className="flex items-center space-x-2 text-xs font-bold text-slate-700 border-b border-slate-100 pb-2">
            <DollarSign className="w-4 h-4 text-blue-700" />
            <span>Valores e Regras de Reajuste</span>
          </div>
          <div className="space-y-1 text-xs">
            <div>
              <span className="text-slate-500">Valor Global Original: </span>
              <strong className="text-slate-800 text-sm">
                {contrato.valorGlobal?.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
              </strong>
            </div>
            <div>
              <span className="text-slate-500">Valor Atualizado: </span>
              <span className="font-bold text-emerald-700">
                {contrato.valorAtualizado?.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
              </span>
            </div>

            {/* Análise de Mão de Obra CCT vs Insumos/Índice */}
            {(() => {
              const itensCCT = contrato.itens?.filter((i: any) => i.tipoReajuste === 'REPACTUACAO_CCT') || [];
              const itensIndice = contrato.itens?.filter((i: any) => i.tipoReajuste === 'REAJUSTE_INDICE' || !i.tipoReajuste) || [];
              const totalCCT = itensCCT.reduce((acc: number, cur: any) => acc + (cur.valorTotalAtual || cur.valorTotalOriginal || 0), 0);
              const totalIndice = itensIndice.reduce((acc: number, cur: any) => acc + (cur.valorTotalAtual || cur.valorTotalOriginal || 0), 0);
              const isHibrido = itensCCT.length > 0 && itensIndice.length > 0;
              const isExclusivoCCT = itensCCT.length > 0 && itensIndice.length === 0;

              if (isHibrido) {
                return (
                  <div className="pt-2 border-t border-slate-100 space-y-1.5">
                    <div className="flex items-center gap-1 text-[11px] font-bold text-indigo-900 bg-indigo-50 border border-indigo-200 px-2 py-1 rounded-md">
                      <span>⚖️ Contrato Híbrido (Mão de Obra CCT + Insumos)</span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                      <div className="p-1.5 bg-amber-50/70 border border-amber-200 rounded-md">
                        <span className="font-bold text-amber-900 block">M.O. Terceirizada (CCT):</span>
                        <span className="text-amber-800 font-semibold">{totalCCT.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span>
                        <span className="text-[10px] text-amber-700 block mt-0.5">⚡ Sem interregno de 1 ano</span>
                      </div>
                      <div className="p-1.5 bg-blue-50/70 border border-blue-200 rounded-md">
                        <span className="font-bold text-blue-900 block">Insumos / Serviços:</span>
                        <span className="text-blue-800 font-semibold">{totalIndice.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span>
                        <span className="text-[10px] text-blue-700 block mt-0.5">⏱️ Interregno obrigatório 1 ano</span>
                      </div>
                    </div>
                  </div>
                );
              }

              if (isExclusivoCCT) {
                return (
                  <div className="pt-2 border-t border-slate-100">
                    <div className="p-2 bg-amber-50 border border-amber-200 rounded-md text-[11px]">
                      <span className="font-bold text-amber-900 block">Repactuação Exclusiva CCT:</span>
                      <span className="text-amber-800 text-[10px] block mt-0.5 leading-tight">
                        Vinculada à convenção coletiva / data-base. <strong>Não há interregno de 01 ano</strong> para repactuação.
                      </span>
                    </div>
                  </div>
                );
              }

              return null;
            })()}

            {contrato.indicesReajuste && contrato.indicesReajuste.length > 0 && (
              <div className="pt-1">
                <span className="text-slate-500 block text-[11px]">Índices aplicáveis:</span>
                <div className="flex flex-wrap gap-1 mt-0.5">
                  {contrato.indicesReajuste.map((i: any) => (
                    <span
                      key={i.id}
                      className="px-1.5 py-0.5 bg-blue-50 text-blue-700 border border-blue-200 rounded text-[10px] font-semibold"
                    >
                      {i.tipoIndice === 'SETORIAL' ? i.nomeIndiceSetorial : i.tipoIndice}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Objeto do Contrato */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-2">
        <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
          Objeto Contratual
        </h3>
        <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line bg-slate-50 p-4 rounded-xl border border-slate-100">
          {contrato.objeto}
        </p>
      </div>

      {/* Equipe de Fiscalização */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
          <div className="flex items-center space-x-2 text-xs font-bold text-slate-700">
            <Users className="w-4 h-4 text-blue-700" />
            <span>Equipe de Gestão e Fiscalização Designada (IN 01/2026)</span>
          </div>

          <button
            type="button"
            onClick={() => setShowGerarAtoModal(true)}
            className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-900 border border-blue-200 text-xs font-bold rounded-xl transition-colors cursor-pointer shadow-sm"
            title="Emitir Ato de Designação Oficial nos padrões da PROAD e do SEI (.docx / .pdf)"
          >
            <FileText className="w-3.5 h-3.5 text-blue-700" />
            <span>Gerar Ato de Designação (SEI)</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
            <span className="text-[10px] text-slate-400 font-bold uppercase block">Gestor Titular</span>
            <span className="font-semibold text-slate-800">{gestor || 'Não designado'}</span>
          </div>
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
            <span className="text-[10px] text-slate-400 font-bold uppercase block">Suplente do Gestor</span>
            <span className="font-semibold text-slate-800">{suplente || 'Não designado'}</span>
          </div>
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
            <span className="text-[10px] text-slate-400 font-bold uppercase block">Fiscal Administrativo</span>
            <span className="font-semibold text-slate-800">{fiscalAdm || 'Não designado'}</span>
          </div>
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
            <span className="text-[10px] text-slate-400 font-bold uppercase block">Fiscal Técnico</span>
            <span className="font-semibold text-slate-800">{fiscalTec || 'Não designado'}</span>
          </div>
        </div>

        {contrato.responsaveis?.some((r: any) => r.tipoAtuacao === 'FISCAL_SETORIAL') && (
          <div className="pt-2 border-t border-slate-100">
            <span className="text-[10px] text-slate-400 font-bold uppercase block mb-1.5">
              Fiscais Setoriais nos Campi / Unidades:
            </span>
            <div className="flex flex-wrap gap-2">
              {contrato.responsaveis
                ?.filter((r: any) => r.tipoAtuacao === 'FISCAL_SETORIAL')
                .map((r: any) => (
                  <span
                    key={r.id}
                    className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-lg text-xs bg-indigo-50 border border-indigo-200 text-indigo-900 font-medium"
                  >
                    <span className="font-bold">{r.user?.nome}</span>
                    <span className="text-[10px] text-indigo-600 font-semibold">({r.campusSetor || r.user?.campus || 'Campus'})</span>
                  </span>
                ))}
            </div>
          </div>
        )}
      </div>

      {/* Retenção de Provisões Trabalhistas - Conta Vinculada */}
      {(contrato.retencaoContaVinculadaAtiva || contrato.tipoContrato === 'SERVICO_COM_DEDICACAO_TERCEIRIZACAO' || contrato.regimeExecucao === 'DEDICACAO_EXCLUSIVA') && (
        <div className="bg-white rounded-2xl p-6 border border-emerald-200/90 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-emerald-100 pb-3">
            <div className="flex items-center space-x-2.5">
              <div className="p-2 bg-emerald-100/80 text-emerald-800 rounded-xl">
                <Landmark className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center space-x-2">
                  <h3 className="text-sm font-bold text-slate-900">
                    Conta-Depósito Vinculada - Alíquotas e Provisões Trabalhistas
                  </h3>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                    {contrato.nivelContaVinculada === 'NIVEL_1_LEVE_31_54'
                      ? 'Nível 1 (Risco Leve - SAT 1%)'
                      : contrato.nivelContaVinculada === 'NIVEL_2_MEDIO_31_77'
                      ? 'Nível 2 (Risco Médio - SAT 2%)'
                      : contrato.nivelContaVinculada === 'NIVEL_3_GRAVE_32_00'
                      ? 'Nível 3 (Risco Grave - SAT 3%)'
                      : 'Alíquotas Personalizadas'}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  {contrato.normativoContaVinculadaRef || 'Instrução Normativa-SEI nº 2, de 02 de julho de 2024 - SEAD/RN'}
                </p>
              </div>
            </div>

            <div className="flex items-center space-x-2">
              <Link
                href={`/conta-vinculada?contratoId=${contrato.id}`}
                className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors"
              >
                <Landmark className="w-3.5 h-3.5" />
                <span>Extrato & Movimentações</span>
              </Link>
              <Link
                href={`/contratos/${contrato.id}/editar`}
                className="inline-flex items-center space-x-1 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl transition-colors"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Editar Alíquotas</span>
              </Link>
            </div>
          </div>

          {/* Cards com as Alíquotas Individuais */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
              <span className="text-[10px] text-slate-500 font-bold uppercase block">13º Salário</span>
              <span className="text-base font-black text-slate-800">
                {(contrato.percentualDecimoTerceiro ?? 8.33).toFixed(2)}%
              </span>
              <span className="text-[10px] text-slate-400 block mt-0.5">Art. 5º, I</span>
            </div>

            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
              <span className="text-[10px] text-slate-500 font-bold uppercase block">Férias</span>
              <span className="text-base font-black text-slate-800">
                {(contrato.percentualFerias ?? 8.33).toFixed(2)}%
              </span>
              <span className="text-[10px] text-slate-400 block mt-0.5">Art. 5º, II</span>
            </div>

            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
              <span className="text-[10px] text-slate-500 font-bold uppercase block">1/3 Constitucional</span>
              <span className="text-base font-black text-slate-800">
                {(contrato.percentualTercoConstitucional ?? 2.78).toFixed(2)}%
              </span>
              <span className="text-[10px] text-slate-400 block mt-0.5">Art. 5º, II</span>
            </div>

            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
              <span className="text-[10px] text-slate-500 font-bold uppercase block">Multa FGTS / Rescisão</span>
              <span className="text-base font-black text-slate-800">
                {(contrato.percentualMultaFgts ?? 4.00).toFixed(2)}%
              </span>
              <span className="text-[10px] text-slate-400 block mt-0.5">Art. 5º, III</span>
            </div>

            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
              <span className="text-[10px] text-slate-500 font-bold uppercase block">Encargos s/ Provisões</span>
              <span className="text-base font-black text-slate-800">
                {(contrato.percentualEncargosSubmodulo ?? 8.10).toFixed(2)}%
              </span>
              <span className="text-[10px] text-slate-400 block mt-0.5">RAT x FAP (Grupo A)</span>
            </div>

            <div className="p-3 bg-emerald-50 rounded-xl border-2 border-emerald-300 flex flex-col justify-between">
              <span className="text-[10px] text-emerald-950 font-black uppercase block">Retenção Total</span>
              <span className="text-lg font-black text-emerald-900">
                {(contrato.percentualTotalRetencao ?? 31.54).toFixed(2)}%
              </span>
              <span className="text-[10px] text-emerald-800 font-semibold block mt-0.5">Retido na fatura</span>
            </div>
          </div>

          {contrato.justificativaAlteracaoAliquota && (
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-700">
              <span className="font-bold text-slate-900">Enquadramento / Justificativa Legal: </span>
              <span>{contrato.justificativaAlteracaoAliquota}</span>
            </div>
          )}

          {/* Histórico de alterações se houver */}
          {Array.isArray(contrato.historicoAliquotasJson) && contrato.historicoAliquotasJson.length > 0 && (
            <div className="pt-2 border-t border-slate-100">
              <div className="flex items-center space-x-1.5 text-xs font-bold text-slate-700 mb-2">
                <History className="w-3.5 h-3.5 text-slate-500" />
                <span>Histórico de Atualizações de Alíquotas ({contrato.historicoAliquotasJson.length} registros)</span>
              </div>
              <div className="space-y-1.5">
                {contrato.historicoAliquotasJson.slice().reverse().map((h: any, idx: number) => (
                  <div key={idx} className="bg-slate-50 p-2.5 rounded-lg border border-slate-200 text-[11px] flex flex-col sm:flex-row justify-between sm:items-center gap-1">
                    <div>
                      <strong className="text-slate-800">{h.usuario || 'Usuário PROAD'}</strong>: {h.motivo || 'Parametrização inicial'}
                      {h.aliquotas?.total && (
                        <span className="ml-1 text-emerald-800 font-bold">
                          • Alíquota Efetiva: {h.aliquotas.total}%
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] text-slate-400 font-mono">
                      {h.data ? new Date(h.data).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Dados Oficiais da Conta Bancária Vinculada */}
          <div className="bg-emerald-50/60 rounded-xl p-4 border border-emerald-200">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
              <div className="flex items-center space-x-2">
                <div className="p-1.5 bg-emerald-100 text-emerald-800 rounded-lg">
                  <CreditCard className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-800">
                    Dados da Conta Vinculada Cadastrada
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    Conta corrente garantia bloqueada utilizada para retenções e ofícios de liberação ao banco.
                  </p>
                </div>
              </div>

              <div className="flex items-center space-x-2">
                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                  contrato.contaVinculadaStatusConta === 'ATIVA'
                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                    : 'bg-amber-100 text-amber-800 border border-amber-300'
                }`}>
                  {contrato.contaVinculadaStatusConta || 'ATIVA'}
                </span>
                <button
                  type="button"
                  onClick={() => setShowDadosBancariosModal(true)}
                  className="px-2.5 py-1 bg-white hover:bg-slate-50 border border-emerald-300 text-emerald-800 rounded-lg text-xs font-semibold shadow-2xs transition"
                >
                  Gerenciar Dados Bancários
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
              <div className="bg-white p-2.5 rounded-lg border border-emerald-100">
                <span className="text-[10px] text-slate-400 font-bold uppercase block">Banco</span>
                <span className="font-bold text-slate-800 truncate block">
                  {contrato.contaVinculadaBanco || 'Banco do Brasil S.A.'}
                </span>
              </div>
              <div className="bg-white p-2.5 rounded-lg border border-emerald-100">
                <span className="text-[10px] text-slate-400 font-bold uppercase block">Agência</span>
                <span className="font-mono font-bold text-slate-800 block">
                  {contrato.contaVinculadaAgencia || '3795-8'}
                </span>
              </div>
              <div className="bg-white p-2.5 rounded-lg border border-emerald-100 col-span-2">
                <span className="text-[10px] text-slate-400 font-bold uppercase block">Conta Corrente Bloqueada</span>
                <span className="font-mono font-bold text-emerald-900 text-sm block">
                  {contrato.contaVinculadaNumeroConta || '4900101224108'}
                </span>
              </div>
              <div className="bg-white p-2.5 rounded-lg border border-emerald-100">
                <span className="text-[10px] text-slate-400 font-bold uppercase block">Data Abertura</span>
                <span className="font-medium text-slate-700 block">
                  {contrato.contaVinculadaDataAbertura
                    ? new Date(contrato.contaVinculadaDataAbertura).toLocaleDateString('pt-BR')
                    : '04/12/2025'}
                </span>
              </div>
              <div className="bg-white p-2.5 rounded-lg border border-emerald-100">
                <span className="text-[10px] text-slate-400 font-bold uppercase block">Processo SEI</span>
                <span className="font-mono text-[11px] text-slate-700 truncate block" title={contrato.contaVinculadaProcessoSei || contrato.processoSei}>
                  {contrato.contaVinculadaProcessoSei || contrato.processoSei || '04410017.001048/2025-04'}
                </span>
              </div>
            </div>

            <div className="mt-3 pt-3 border-t border-emerald-200/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span className="text-[11px] text-emerald-950 font-medium">
                Controle de retenções nominais por trabalhador, espelho da fatura mensal da planilha DAIN PCD e histórico de liberações.
              </span>
              <Link
                href={`/conta-vinculada?contratoId=${contrato.id}`}
                className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold shadow-xs transition"
              >
                <Landmark className="w-3.5 h-3.5" />
                <span>Acessar Painel Oficial da Conta Vinculada &rarr;</span>
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Relação de Itens Contratados */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-slate-800">
              <Layers className="w-4 h-4 text-blue-700" />
              <span>Itens Contratados ({itensList.length} itens)</span>
              <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                contrato.itens?.[0]?.tipoGrupo === 'GRUPO_UNICO'
                  ? 'bg-purple-100 text-purple-800 border border-purple-200'
                  : 'bg-blue-100 text-blue-800 border border-blue-200'
              }`}>
                {contrato.itens?.[0]?.tipoGrupo === 'GRUPO_UNICO' ? '📦 Grupo Único (Lote Global)' : '🏷️ Por Item (Individual)'}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Total consolidado dos itens:{' '}
              <strong className="text-slate-800 font-semibold">
                {totalCalculado.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
              </strong>
              {' • '}
              <span className="text-slate-600">
                {contrato.itens?.[0]?.tipoGrupo === 'GRUPO_UNICO'
                  ? 'Aditamento limitado a 25%/50% sobre o valor global do contrato'
                  : 'Aditamento limitado a 25%/50% calculado individualmente por item'}
              </span>
            </p>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={exportarItensParaExcel}
              disabled={itensList.length === 0}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-semibold rounded-xl transition-colors cursor-pointer disabled:opacity-40"
            >
              <Download className="w-3.5 h-3.5 text-emerald-600" />
              <span>Exportar Itens (.xlsx)</span>
            </button>

            <Link
              href={`/contratos/${contrato.id}/editar`}
              className="inline-flex items-center space-x-1 px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 text-xs font-semibold rounded-xl transition-colors"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Editar Itens</span>
            </Link>
          </div>
        </div>

        {/* Busca rápida de itens */}
        {itensList.length > 5 && (
          <div className="flex items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={itemSearch}
                onChange={(e) => {
                  setItemSearch(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Filtrar itens por descrição ou número..."
                className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs outline-none"
              />
            </div>
            <span className="text-xs text-slate-500">
              Página {currentPage} de {totalPages}
            </span>
          </div>
        )}

        {/* Tabela de Itens */}
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase text-[10px]">
              <tr>
                <th className="py-2.5 px-3 w-14 text-center">Item</th>
                <th className="py-2.5 px-3">Descrição Detalhada do Objeto / Serviço</th>
                <th className="py-2.5 px-3 w-28 text-center">Cidade</th>
                <th className="py-2.5 px-3 w-20 text-center">Unidade</th>
                <th className="py-2.5 px-3 w-36 text-center">Regra Reajuste</th>
                <th className="py-2.5 px-3 w-28 text-right">
                  {contrato.regimeExecucao === 'SEM_DEDICACAO_EXCLUSIVA' ? 'Qtd Anual' : 'Qtd'}
                </th>
                <th className="py-2.5 px-3 w-28 text-right">Valor Unit. (R$)</th>
                <th className="py-2.5 px-3 w-32 text-right">Subtotal (R$)</th>
                <th className="py-2.5 px-3 w-24 text-center">Limite Adit.</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginatedItens.length === 0 ? (
                <tr>
                  <td colSpan={9} className="text-center py-8 text-slate-400">
                    Nenhum item encontrado.
                  </td>
                </tr>
              ) : (
                paginatedItens.map((item: any) => (
                  <tr key={item.id || item.numeroItem} className="hover:bg-slate-50/60">
                    <td className="py-2 px-3 text-center font-bold text-slate-700">
                      {item.numeroItem}
                    </td>
                    <td className="py-2 px-3 text-slate-800">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {contrato.regimeExecucao === 'MISTO' && (
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider ${
                              item.categoriaItem === 'DEMO'
                                ? 'bg-amber-100 text-amber-800 border border-amber-200'
                                : 'bg-blue-100 text-blue-800 border border-blue-200'
                            }`}
                          >
                            {item.categoriaItem === 'DEMO' ? 'DEMO' : 'NÃO DEMO'}
                          </span>
                        )}
                        <span>{item.descricao}</span>
                      </div>
                    </td>
                    <td className="py-2 px-3 text-center">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                        <MapPin className="w-3 h-3 text-blue-600 shrink-0" />
                        <span>{item.cidade || 'Mossoró'}</span>
                      </span>
                    </td>
                    <td className="py-2 px-3 text-center font-semibold text-slate-600">
                      {item.unidade}
                    </td>
                    <td className="py-2 px-3 text-center">
                      {item.tipoReajuste === 'REPACTUACAO_CCT' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-50 text-amber-900 border border-amber-200" title="Repactuação vinculada à Convenção Coletiva (Sem interregno de 1 ano)">
                          <Briefcase className="w-3 h-3 text-amber-600 shrink-0" />
                          <span>Mão de Obra (CCT)</span>
                        </span>
                      ) : item.tipoReajuste === 'NAO_REAJUSTAVEL' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium bg-slate-100 text-slate-600 border border-slate-200">
                          Preço Fixo
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-blue-50 text-blue-900 border border-blue-200" title="Reajuste por índice (Sujeito ao interregno de 1 ano)">
                          <Clock className="w-3 h-3 text-blue-600 shrink-0" />
                          <span>{item.indiceReferencia ? `${item.indiceReferencia} (1a)` : 'Índice (1 ano)'}</span>
                        </span>
                      )}
                    </td>
                    <td className="py-2 px-3 text-right font-medium text-slate-700">
                      {item.categoriaItem === 'NAO_DEMO' || contrato.regimeExecucao === 'SEM_DEDICACAO_EXCLUSIVA' ? (
                        <div>
                          <span>{(item.quantidadeAnual ?? item.quantidadeAtual)?.toLocaleString('pt-BR')}</span>
                          <span className="block text-[10px] text-slate-400 font-normal">anual</span>
                        </div>
                      ) : (
                        <div>
                          <span>{item.quantidadeAtual?.toLocaleString('pt-BR')}</span>
                          <span className="block text-[10px] text-amber-600 font-normal">postos</span>
                        </div>
                      )}
                    </td>
                    <td className="py-2 px-3 text-right font-medium text-slate-700">
                      {item.valorUnitarioAtual?.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                    </td>
                    <td className="py-2 px-3 text-right font-bold text-slate-800">
                      {item.valorTotalAtual?.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                    </td>
                    <td className="py-2 px-3 text-center text-[11px] text-slate-500">
                      +{item.limiteAcrescimoPercent || 25}%
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Paginação */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              disabled={currentPage === 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg disabled:opacity-40 cursor-pointer"
            >
              Anterior
            </button>
            <span className="text-xs text-slate-500">
              Página {currentPage} de {totalPages}
            </span>
            <button
              type="button"
              disabled={currentPage === totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="px-3 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg disabled:opacity-40 cursor-pointer"
            >
              Próxima
            </button>
          </div>
        )}
      </div>

      {/* SEÇÃO: Alterações Contratuais, Timeline, Base de 25% e Resíduos Retroativos (Item 5 e Item 6) */}
      <AlteracoesContratuaisSection
        contratoId={contrato.id}
        onAlteracaoRealizada={carregarContrato}
      />

      {/* SEÇÃO: Planilhas de Composição de Custos e Formação de Preços (IN 05/2017 & IN 01/2026) */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <div className="flex items-center space-x-2 text-sm font-bold text-slate-800">
              <FileSpreadsheet className="w-4 h-4 text-blue-700" />
              <span>Planilhas de Composição de Custos e Formação de Preços</span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                {contrato.planilhasCustos?.length || 0} {contrato.planilhasCustos?.length === 1 ? 'função' : 'funções'}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Cadastro facultativo por função e posto de trabalho (IN 05/2017 e IN 01/2026 - UERN) com detalhamento dos 6 módulos e BDI.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href="/api/modelos-planilhas/custos"
              download="Planilha_de_custos_e_formacao_de_precos_UERN.xlsx"
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-emerald-600" />
              <span>Baixar Modelo (.xlsx)</span>
            </a>

            <button
              type="button"
              onClick={() => setShowUploadLoteModal(true)}
              className="inline-flex items-center space-x-1.5 px-3.5 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-300 text-xs font-semibold rounded-xl transition-colors cursor-pointer shadow-sm"
            >
              <Sparkles className="w-3.5 h-3.5 text-blue-600" />
              <span>Importar Anexo I (Multi-Abas)</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setPlanilhaParaEditar(null);
                setShowPlanilhaModal(true);
              }}
              className="inline-flex items-center space-x-1.5 px-3.5 py-1.5 bg-[#003366] hover:bg-[#002244] text-white text-xs font-semibold rounded-xl shadow-sm transition-all cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Cadastrar Função Individual</span>
            </button>
          </div>
        </div>

        {/* Listagem das Planilhas de Custos */}
        {!contrato.planilhasCustos || contrato.planilhasCustos.length === 0 ? (
          <div className="p-8 text-center bg-slate-50 rounded-xl border border-dashed border-slate-200 space-y-3">
            <div className="w-10 h-10 rounded-full bg-blue-50 text-blue-700 flex items-center justify-center mx-auto">
              <Calculator className="w-5 h-5" />
            </div>
            <div className="max-w-md mx-auto space-y-1">
              <h4 className="text-xs font-bold text-slate-800">Nenhuma planilha de composição de custos cadastrada</h4>
              <p className="text-[11px] text-slate-500">
                Você pode importar diretamente a planilha completa do contrato (Anexo I Multi-Abas com 50 postos da UERN) ou cadastrar postos individualmente.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowUploadLoteModal(true)}
                className="inline-flex items-center space-x-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl shadow-sm transition-all cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Importar Planilha Completa (Anexo I Multi-Abas)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setPlanilhaParaEditar(null);
                  setShowPlanilhaModal(true);
                }}
                className="inline-flex items-center space-x-1.5 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl transition-all cursor-pointer border border-slate-300"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Cadastrar Função Manual</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* KPI Consolidado das Planilhas do Contrato */}
            {(() => {
              const totalPostos = contrato.planilhasCustos.reduce((acc: number, p: any) => acc + (p.quantidadePostos || 1), 0);
              const totalMensal = contrato.planilhasCustos.reduce((acc: number, p: any) => acc + (p.valorMensalTotal || 0), 0);
              const totalAnual = contrato.planilhasCustos.reduce((acc: number, p: any) => acc + (p.valorGlobalTotal || 0), 0);
              const campuses = Array.from(new Set(contrato.planilhasCustos.map((p: any) => p.municipio || 'Mossoró'))).filter(Boolean);

              return (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <div className="p-3 bg-blue-50/70 border border-blue-200 rounded-xl">
                      <span className="text-[10px] font-bold text-blue-900 uppercase block">Total de Funções</span>
                      <strong className="text-blue-950 text-base font-bold flex items-center gap-1.5 mt-0.5">
                        <FileSpreadsheet className="w-4 h-4 text-blue-700" />
                        <span>{contrato.planilhasCustos.length} funções</span>
                      </strong>
                    </div>

                    <div className="p-3 bg-indigo-50/70 border border-indigo-200 rounded-xl">
                      <span className="text-[10px] font-bold text-indigo-900 uppercase block">Total de Postos Ativos</span>
                      <strong className="text-indigo-950 text-base font-bold flex items-center gap-1.5 mt-0.5">
                        <Users className="w-4 h-4 text-indigo-700" />
                        <span>{totalPostos} postos de trabalho</span>
                      </strong>
                    </div>

                    <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl">
                      <span className="text-[10px] font-bold text-emerald-900 uppercase block">Custo Mensal Geral</span>
                      <strong className="text-emerald-950 text-base font-bold flex items-center gap-1.5 mt-0.5">
                        <DollarSign className="w-4 h-4 text-emerald-700" />
                        <span>{totalMensal.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span>
                      </strong>
                    </div>

                    <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl">
                      <span className="text-[10px] font-bold text-amber-900 uppercase block">Custo Anual Consolidado</span>
                      <strong className="text-amber-950 text-base font-bold flex items-center gap-1.5 mt-0.5">
                        <DollarSign className="w-4 h-4 text-amber-700" />
                        <span>{totalAnual.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span>
                      </strong>
                    </div>
                  </div>

                  {/* Filtro por Campus e Busca */}
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                        <Building className="w-4 h-4 text-slate-600" />
                        <span>Filtrar por Campus / Localidade:</span>
                      </div>
                      <div className="relative w-full sm:w-64">
                        <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
                        <input
                          type="text"
                          placeholder="Buscar função ou CBO..."
                          value={buscaPlanilha}
                          onChange={(e) => setBuscaPlanilha(e.target.value)}
                          className="w-full pl-8 pr-3 py-1 bg-white border border-slate-200 rounded-lg text-xs outline-none focus:border-blue-600 shadow-sm"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => setFiltroCampusPlanilha('TODOS')}
                        className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                          filtroCampusPlanilha === 'TODOS'
                            ? 'bg-blue-600 text-white shadow-sm'
                            : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        Todos ({contrato.planilhasCustos.length})
                      </button>

                      {campuses.map((c: any) => {
                        const count = contrato.planilhasCustos.filter((p: any) => p.municipio === c).length;
                        const postosCount = contrato.planilhasCustos
                          .filter((p: any) => p.municipio === c)
                          .reduce((acc: number, p: any) => acc + (p.quantidadePostos || 1), 0);

                        return (
                          <button
                            key={c}
                            type="button"
                            onClick={() => setFiltroCampusPlanilha(c)}
                            className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                              filtroCampusPlanilha.toUpperCase() === String(c).toUpperCase()
                                ? 'bg-blue-600 text-white shadow-sm'
                                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            {c} ({count} • {postosCount}p)
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Listagem das Funções Filtradas */}
            {(() => {
              const planilhasFiltradas = contrato.planilhasCustos.filter((p: any) => {
                const matchCampus =
                  filtroCampusPlanilha === 'TODOS' ||
                  (p.municipio && p.municipio.toUpperCase().includes(filtroCampusPlanilha.toUpperCase()));
                const matchBusca =
                  !buscaPlanilha ||
                  p.funcao?.toLowerCase().includes(buscaPlanilha.toLowerCase()) ||
                  (p.municipio && p.municipio.toLowerCase().includes(buscaPlanilha.toLowerCase())) ||
                  (p.cbo && p.cbo.includes(buscaPlanilha));
                return matchCampus && matchBusca;
              });

              if (planilhasFiltradas.length === 0) {
                return (
                  <div className="p-6 text-center text-xs text-slate-400 bg-slate-50 rounded-xl">
                    Nenhum posto encontrado para o filtro selecionado.
                  </div>
                );
              }

              return planilhasFiltradas.map((p: any) => (
                <div key={p.id} className="p-5 bg-slate-50/70 border border-slate-200 rounded-2xl space-y-4 hover:border-blue-200 transition-colors">
                  {/* Linha 1: Identificação e Ações */}
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-200 pb-3">
                    <div>
                      <div className="flex items-center space-x-2">
                        <h4 className="font-bold text-slate-900 text-sm">{p.funcao}</h4>
                        {p.numeroItem && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                            Item {p.numeroItem} {p.item?.descricao ? `- ${p.item.descricao.slice(0, 30)}...` : ''}
                          </span>
                        )}
                        {p.cbo && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-slate-200 text-slate-700">
                            CBO: {p.cbo}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {p.municipio || 'Mossoró/RN'} • {p.jornada || '44h semanais'} • {p.cctReferencia ? `CCT: ${p.cctReferencia}` : 'CCT Padrão'} • {p.mesesExecucao || 12} meses
                      </p>
                    </div>

                    <div className="flex items-center space-x-2 self-end sm:self-center">
                      <button
                        type="button"
                        onClick={() => {
                          setPlanilhaParaEditar(p);
                          setShowPlanilhaModal(true);
                        }}
                        className="inline-flex items-center space-x-1 px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                      >
                        <Edit3 className="w-3 h-3" />
                        <span>Editar</span>
                      </button>
                      <button
                        type="button"
                        disabled={excluindoPlanilhaId === p.id}
                        onClick={() => handleDeletePlanilha(p.id)}
                        className="inline-flex items-center space-x-1 px-2.5 py-1 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-semibold rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Excluir</span>
                      </button>
                    </div>
                  </div>

                  {/* Linha 2: KPIs Financeiros */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
                    <div className="p-2.5 bg-white rounded-xl border border-slate-200">
                      <span className="text-[10px] text-slate-400 font-bold uppercase block">Salário-Base CCT</span>
                      <strong className="text-slate-800 text-sm font-bold">
                        {p.salarioBase?.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                      </strong>
                    </div>
                    <div className="p-2.5 bg-white rounded-xl border border-slate-200">
                      <span className="text-[10px] text-slate-400 font-bold uppercase block">Custo por Empregado</span>
                      <strong className="text-emerald-700 text-sm font-bold">
                        {p.precoTotalEmpregado?.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                      </strong>
                    </div>
                    <div className="p-2.5 bg-white rounded-xl border border-slate-200">
                      <span className="text-[10px] text-slate-400 font-bold uppercase block">Postos / Empregados</span>
                      <strong className="text-slate-800 text-sm font-bold">
                        {p.quantidadePostos || 1} postos ({p.quantidadeEmpregados || 1} emp/posto)
                      </strong>
                    </div>
                    <div className="p-2.5 bg-white rounded-xl border border-slate-200">
                      <span className="text-[10px] text-slate-400 font-bold uppercase block">Valor Mensal do Posto</span>
                      <strong className="text-blue-900 text-sm font-bold">
                        {p.valorMensalTotal?.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                      </strong>
                    </div>
                    <div className="p-2.5 bg-white rounded-xl border border-slate-200">
                      <span className="text-[10px] text-slate-400 font-bold uppercase block">Valor Global da Proposta</span>
                      <strong className="text-indigo-900 text-sm font-bold">
                        {p.valorGlobalTotal?.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                      </strong>
                    </div>
                  </div>

                  {/* Linha 3: Módulos Detalhados */}
                  <div className="p-3 bg-white rounded-xl border border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <div className="flex flex-wrap gap-2 text-slate-600">
                      <span className="px-2 py-0.5 bg-slate-50 border border-slate-200 rounded font-medium">
                        M1 Remuneração: <strong>{p.totalModulo1?.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</strong>
                      </span>
                      <span className="px-2 py-0.5 bg-slate-50 border border-slate-200 rounded font-medium">
                        M2 Encargos: <strong>{p.totalModulo2?.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</strong>
                      </span>
                      <span className="px-2 py-0.5 bg-slate-50 border border-slate-200 rounded font-medium">
                        M3 Rescisão: <strong>{p.totalModulo3?.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</strong>
                      </span>
                      <span className="px-2 py-0.5 bg-slate-50 border border-slate-200 rounded font-medium">
                        M4 Demais Comp.: <strong>{p.totalModulo4?.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</strong>
                      </span>
                      <span className="px-2 py-0.5 bg-slate-50 border border-slate-200 rounded font-medium">
                        M5 Insumos: <strong>{p.totalModulo5?.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</strong>
                      </span>
                      <span className="px-2 py-0.5 bg-slate-50 border border-slate-200 rounded font-medium">
                        M6 Tributos: <strong>{p.totalModulo6?.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</strong>
                      </span>
                    </div>
                    {p.fatorK && (
                      <span className="px-2 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded font-bold font-mono">
                        Fator K: {Number(p.fatorK).toFixed(4)}
                      </span>
                    )}
                  </div>
                </div>
              ));
            })()}
          </div>
        )}
      </div>

      {/* Modal de Importação em Lote da Planilha Completa (Anexo I) */}
      {showUploadLoteModal && (
        <UploadLotePlanilhaCustosModal
          isOpen={showUploadLoteModal}
          contratoId={contrato.id}
          onClose={() => setShowUploadLoteModal(false)}
          onSuccess={carregarContrato}
        />
      )}

      {/* Modal de Cadastro / Edição da Planilha de Custos */}
      {showPlanilhaModal && (
        <PlanilhaCustosModal
          isOpen={showPlanilhaModal}
          onClose={() => {
            setShowPlanilhaModal(false);
            setPlanilhaParaEditar(null);
          }}
          contratoId={contrato.id}
          contratoNumero={contrato.numeroContrato || contrato.numeroEmpenho}
          itensContrato={contrato.itens || []}
          onSuccess={carregarContrato}
          planilhaParaEditar={planilhaParaEditar}
        />
      )}

      {/* Modal de Emissão do Ato de Designação Oficial */}
      {showGerarAtoModal && contrato && (
        <GerarAtoDesignacaoModal
          isOpen={showGerarAtoModal}
          onClose={() => setShowGerarAtoModal(false)}
          contratos={[contrato]}
          initialContratoId={contrato.id}
        />
      )}

      {/* Modal de Gerenciamento dos Dados da Conta Vinculada */}
      {showDadosBancariosModal && contrato && (
        <DadosContaVinculadaModal
          contrato={contrato}
          onClose={() => setShowDadosBancariosModal(false)}
          onSucesso={() => {
            setShowDadosBancariosModal(false);
            carregarContrato();
          }}
        />
      )}
    </div>
  );
}
