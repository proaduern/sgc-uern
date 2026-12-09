'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  FileText,
  PlusCircle,
  FileSpreadsheet,
  Download,
  Search,
  Filter,
  Eye,
  Building2,
  Calendar,
  DollarSign,
  AlertCircle,
  Clock,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  UploadCloud,
  Bookmark,
  ArrowRight,
  Edit3,
  Sparkles,
  Trash2,
  Repeat,
  Users,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import UploadInteligenteContratoModal from '@/components/contratos/UploadInteligenteContratoModal';

export default function ContratosPage() {
  const [contratos, setContratos] = useState<any[]>([]);
  const [rascunhos, setRascunhos] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [rascunhoSearch, setRascunhoSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [showImportModal, setShowImportModal] = useState(false);
  const [showUploadPdfModal, setShowUploadPdfModal] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<any>(null);
  const [currentUser, setCurrentUser] = useState<any>(null);

  useEffect(() => {
    fetch('/api/auth/me')
      .then((res) => res.json())
      .then((data) => {
        if (data.user) setCurrentUser(data.user);
      })
      .catch(console.error);
  }, []);

  const carregarRascunhos = async () => {
    try {
      const res = await fetch('/api/contratos/rascunhos');
      const data = await res.json();
      if (Array.isArray(data)) {
        setRascunhos(data);
      }
    } catch (err) {
      console.error('Erro ao carregar rascunhos:', err);
    }
  };

  const excluirRascunho = async (id: string) => {
    if (!confirm('Deseja realmente excluir este rascunho de contrato?')) return;
    try {
      await fetch(`/api/contratos/rascunhos/${id}`, { method: 'DELETE' });
      carregarRascunhos();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteContrato = async (c: any) => {
    const ident = c.numeroContrato || c.processoSeiMae || 'este contrato';
    if (
      !confirm(
        `ATENÇÃO ADMINISTRADOR:\nDeseja realmente EXCLUIR DEFINITIVAMENTE o Contrato "${ident}"?\n\nEsta ação excluirá em cascata todos os itens, medições, despesas por campus, aditivos e vinculações associadas a ele. Esta ação é irreversível.`
      )
    ) {
      return;
    }

    try {
      const res = await fetch(`/api/contratos/${c.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erro ao excluir contrato');
      alert(data.message || 'Contrato excluído com sucesso!');
      carregarContratos();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const carregarContratos = async () => {
    setLoading(true);
    try {
      let url = '/api/contratos?';
      if (search) url += `q=${encodeURIComponent(search)}&`;
      if (statusFilter) url += `status=${statusFilter}&`;
      const res = await fetch(url);
      const data = await res.json();
      if (data.contratos) {
        setContratos(data.contratos);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    carregarContratos();
    carregarRascunhos();
  }, [statusFilter]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    carregarContratos();
  };

  const calcularTempoTotal = (inicio: string, fim: string) => {
    const d1 = new Date(inicio);
    const d2 = new Date(fim);
    const meses = Math.round((d2.getTime() - d1.getTime()) / (1000 * 60 * 60 * 24 * 30.4375));
    if (meses < 12) return `${meses} meses`;
    const anos = (meses / 12).toFixed(1);
    return `${anos} anos (${meses}m)`;
  };

  const obterLimiteLegalTexto = (tipoVigencia: string) => {
    if (tipoVigencia === 'CONTINUADO') return 'Limite legal: até 10 anos';
    if (tipoVigencia === 'LOCACAO_IMOVEL') return 'Sem limite de 10 anos (Lei do Inquilinato)';
    return 'Limite legal: 1 ano';
  };

  const exportarParaExcel = () => {
    if (contratos.length === 0) return;

    const dataToExport = contratos.map((c) => {
      const gestor = c.responsaveis?.find((r: any) => r.tipoAtuacao === 'GESTOR')?.user?.nome || 'Não designado';
      const suplente = c.responsaveis?.find((r: any) => r.tipoAtuacao === 'SUPLENTE')?.user?.nome || '-';
      const fiscalAdm = c.responsaveis?.find((r: any) => r.tipoAtuacao === 'FISCAL_ADMINISTRATIVO')?.user?.nome || 'Não designado';
      const fiscalTec = c.responsaveis?.find((r: any) => r.tipoAtuacao === 'FISCAL_TECNICO')?.user?.nome || 'Não designado';
      const fiscalSetorial = c.responsaveis?.find((r: any) => r.tipoAtuacao === 'FISCAL_SETORIAL')?.user?.nome || '-';

      return {
        'Status': c.status,
        'Contrato / Empenho': c.empenhoSubstituiContrato ? `Empenho: ${c.numeroEmpenho}` : (c.numeroContrato || c.numeroEmpenho || 'S/N'),
        'Objeto': c.objeto,
        'Processo SEI Mãe': c.processoSeiMae,
        'Contratada': c.fornecedor?.razaoSocial || '-',
        'CNPJ': c.fornecedor?.cnpj || '-',
        'E-mail': c.fornecedor?.email || '-',
        'Preposto': c.fornecedor?.nomePreposto || '-',
        'Telefone': c.fornecedor?.telefone || '-',
        'Gestor': gestor,
        'Suplente': suplente,
        'Fiscal Adm': fiscalAdm,
        'Fiscal Técnico': fiscalTec,
        'Fiscal Setorial': fiscalSetorial,
        'Início Vigência': c.vigenciaInicio ? new Date(c.vigenciaInicio).toLocaleDateString('pt-BR') : '-',
        'Fim Vigência': c.vigenciaFim ? new Date(c.vigenciaFim).toLocaleDateString('pt-BR') : '-',
        'Valor Global (R$)': c.valorGlobal,
        'Valor Atualizado (R$)': c.valorAtualizado,
        'Tipo Vigência': c.tipoVigencia,
        'Tipo Contrato': c.tipoContrato,
      };
    });

    const worksheet = XLSX.utils.json_to_sheet(dataToExport);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Contratos_UERN');
    XLSX.writeFile(workbook, `Contratos_UERN_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const handleImportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importFile) return;

    setImporting(true);
    setImportResult(null);

    const formData = new FormData();
    formData.append('planilha', importFile);

    try {
      const res = await fetch('/api/contratos/importar', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      setImportResult(data);
      if (data.success) {
        carregarContratos();
        carregarRascunhos();
      }
    } catch (err) {
      console.error(err);
      setImportResult({ error: 'Falha na comunicação com o servidor.' });
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
        <div>
          <div className="flex items-center space-x-2 text-slate-800 font-bold text-lg md:text-xl">
            <FileText className="w-6 h-6 text-blue-700" />
            <h2>{currentUser?.isAdmin ? 'Controle e Listagem Geral de Contratos' : 'Contratos Vinculados à Minha Gestão/Fiscalização'}</h2>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {currentUser?.isAdmin
              ? 'Módulo 1 & 2 - Monitoramento contínuo de vigências, empenhos, fiscais e saldos contratuais.'
              : 'Visualização restrita aos contratos em que você possui designação formal de Gestor ou Fiscal.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {currentUser?.isAdmin && (
            <>
              <button
                onClick={() => setShowUploadPdfModal(true)}
                className="inline-flex items-center space-x-1.5 px-3.5 py-2 bg-blue-50 hover:bg-blue-100 text-blue-800 text-xs font-semibold rounded-xl transition-colors cursor-pointer border border-blue-200"
              >
                <Sparkles className="w-4 h-4 text-blue-600" />
                <span>Upload Inteligente (PDF)</span>
              </button>

              <button
                onClick={() => setShowImportModal(true)}
                className="inline-flex items-center space-x-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl transition-colors cursor-pointer border border-slate-200"
              >
                <UploadCloud className="w-4 h-4 text-slate-500" />
                <span>Importar Planilha</span>
              </button>
            </>
          )}

          <button
            onClick={exportarParaExcel}
            className="inline-flex items-center space-x-1.5 px-3.5 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold rounded-xl transition-colors cursor-pointer border border-emerald-200"
          >
            <Download className="w-4 h-4 text-emerald-600" />
            <span>Exportar Excel</span>
          </button>

          {currentUser?.isAdmin && (
            <Link
              href="/contratos/novo"
              className="inline-flex items-center space-x-2 px-4 py-2 bg-[#003366] hover:bg-[#002244] text-white text-xs font-semibold rounded-xl shadow transition-all cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Novo Contrato</span>
            </Link>
          )}
        </div>
      </div>

      {/* SEÇÃO DE RASCUNHOS EM ANDAMENTO (Exclusivo Administrador PROAD) */}
      {currentUser?.isAdmin && rascunhos.length > 0 && (() => {
        const qRasc = rascunhoSearch.trim().toLowerCase();
        const rascunhosFiltrados = qRasc
          ? rascunhos.filter((r) => {
              const dados = r.dados || {};
              const hay = [
                r.tituloIdentificador,
                r.numeroContrato,
                r.processoSei,
                r.objeto,
                dados?.fornecedorNovo?.razaoSocial,
                dados?.fornecedorNovo?.cnpj,
                dados?.pcaRecorrenteTitulo,
              ]
                .filter(Boolean)
                .join(' ')
                .toLowerCase();
              return hay.includes(qRasc);
            })
          : rascunhos;

        return (
        <div className="bg-gradient-to-r from-amber-50/90 via-orange-50/70 to-amber-50/90 border border-amber-300 rounded-2xl p-5 shadow-sm space-y-3 animate-in fade-in">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center space-x-2.5">
              <div className="p-1.5 bg-amber-200/80 text-amber-800 rounded-lg">
                <Bookmark className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-800">
                  Rascunhos em Andamento ({rascunhosFiltrados.length}{qRasc ? ` de ${rascunhos.length}` : ''})
                </h3>
                <p className="text-[11px] text-slate-500">
                  Cadastros parciais salvos no banco de dados. Você pode revisar, vincular ao PCA e continuar o preenchimento a qualquer momento.
                </p>
              </div>
            </div>
            {rascunhos.length > 4 && (
              <div className="relative w-full sm:w-72">
                <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  value={rascunhoSearch}
                  onChange={(e) => setRascunhoSearch(e.target.value)}
                  placeholder="Filtrar rascunhos (nº, empresa, SEI, objeto)..."
                  className="w-full pl-8 pr-3 py-1.5 bg-white border border-amber-300 rounded-xl text-xs outline-none focus:border-amber-600"
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 pt-1 max-h-[540px] overflow-y-auto pr-1">
            {rascunhosFiltrados.map((r) => {
              const dados = r.dados || {};
              const fornecedorNome = dados?.fornecedorNovo?.razaoSocial || '';
              const valorGlobalNum = Number(dados?.valorGlobal);
              const valorAnualNum = Number(dados?.valorAnual);
              const temValor = dados?.valorGlobal !== undefined && dados?.valorGlobal !== '' && !isNaN(valorGlobalNum);
              const qtdFiscais = Array.isArray(dados?.responsaveisPlanejados) ? dados.responsaveisPlanejados.length : 0;
              const qtdFiscaisVinculados = Array.isArray(dados?.responsaveisPlanejados)
                ? dados.responsaveisPlanejados.filter((f: any) => f.userId).length
                : 0;
              const fmtData = (iso?: string) => {
                if (!iso) return '';
                const p = String(iso).slice(0, 10).split('-');
                return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : iso;
              };

              return (
              <div
                key={r.id}
                className="bg-white/95 border border-amber-200 rounded-xl p-3.5 flex flex-col justify-between space-y-2.5 shadow-sm hover:border-amber-400 transition-all"
              >
                <div className="space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-bold text-xs text-slate-800 line-clamp-1" title={r.tituloIdentificador || ''}>
                      {r.tituloIdentificador || 'Rascunho de Contrato'}
                    </span>
                    <span className="text-[10px] text-slate-400 shrink-0">
                      {r.updatedAt
                        ? new Date(r.updatedAt).toLocaleDateString('pt-BR')
                        : ''}
                    </span>
                  </div>
                  {dados?.pcaRecorrenteId && (
                    <div className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-800 text-[10px] font-bold">
                      <Repeat className="w-3 h-3" />
                      <span className="truncate max-w-[200px]" title={dados.pcaRecorrenteTitulo || ''}>
                        Recorrente PCA: {dados.pcaRecorrenteTitulo || 'Vinculado'}
                      </span>
                    </div>
                  )}
                  {fornecedorNome && (
                    <p className="text-[11px] font-semibold text-slate-700 truncate" title={fornecedorNome}>
                      {fornecedorNome}
                    </p>
                  )}
                  {r.objeto && (
                    <p className="text-[11px] text-slate-600 line-clamp-2">
                      {r.objeto}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-[10px] text-slate-500">
                    {r.processoSei && <span className="font-mono text-blue-700">SEI: {r.processoSei}</span>}
                    {dados?.vigenciaInicio && dados?.vigenciaFim && (
                      <span>
                        Vig.: {fmtData(dados.vigenciaInicio)} a <strong>{fmtData(dados.vigenciaFim)}</strong>
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-1 pt-0.5 text-[10px]">
                    {temValor && (
                      <span className="font-bold text-slate-800">
                        {valorGlobalNum === 0
                          ? 'Sem ônus (Cessão de Uso)'
                          : `Total: ${valorGlobalNum.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}`}
                        {valorGlobalNum > 0 && !isNaN(valorAnualNum) && valorAnualNum > 0 && valorAnualNum !== valorGlobalNum
                          ? ` • Anual: ${valorAnualNum.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}`
                          : ''}
                      </span>
                    )}
                    {qtdFiscais > 0 && (
                      <span className="inline-flex items-center space-x-1 text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded font-semibold">
                        <Users className="w-3 h-3 text-slate-500" />
                        <span>{qtdFiscais} fiscais ({qtdFiscaisVinculados} SGC)</span>
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-end space-x-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => excluirRascunho(r.id)}
                    className="px-2.5 py-1 text-[11px] text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                  >
                    Excluir
                  </button>
                  <Link
                    href={`/contratos/novo?rascunhoId=${r.id}`}
                    className="px-3 py-1 bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-semibold rounded-lg shadow-sm transition-colors cursor-pointer flex items-center space-x-1"
                  >
                    <span>Continuar Preenchimento</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              </div>
              );
            })}
          </div>
        </div>
        );
      })()}

      {/* Filters and Search */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row gap-3 items-center justify-between">
        <form onSubmit={handleSearchSubmit} className="relative w-full md:w-96">
          <Search className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por contrato, objeto, empresa, CNPJ ou SEI..."
            className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-blue-100 focus:border-blue-600 outline-none"
          />
        </form>

        <div className="flex items-center space-x-2 w-full md:w-auto">
          <Filter className="w-4 h-4 text-slate-400" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 outline-none focus:ring-2 focus:ring-blue-100"
          >
            <option value="">Todos os Status</option>
            <option value="ATIVO">Ativo</option>
            <option value="INATIVO">Inativo</option>
            <option value="SUSPENSO">Suspenso</option>
            <option value="RESCINDIDO">Rescindido</option>
            <option value="ENCERRADO">Encerrado</option>
          </select>
        </div>
      </div>

      {/* Contracts Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="bg-slate-50/80 text-[11px] font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200">
              <tr>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">Contrato / Empenho</th>
                <th className="py-3.5 px-4">Objeto & Processo SEI</th>
                <th className="py-3.5 px-4">Contratada & CNPJ</th>
                <th className="py-3.5 px-4">Vigência & Duração</th>
                <th className="py-3.5 px-4">Valor Global</th>
                <th className="py-3.5 px-4">Equipe de Fiscalização</th>
                <th className="py-3.5 px-4 text-center">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {loading ? (
                <tr>
                  <td colSpan={8} className="text-center py-12 text-slate-400">
                    Carregando contratos da UERN...
                  </td>
                </tr>
              ) : contratos.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-12 text-slate-400">
                    Nenhum contrato encontrado com os filtros aplicados.
                  </td>
                </tr>
              ) : (
                contratos.map((c) => {
                  const gestor = c.responsaveis?.find((r: any) => r.tipoAtuacao === 'GESTOR')?.user?.nome;
                  const fiscalAdm = c.responsaveis?.find((r: any) => r.tipoAtuacao === 'FISCAL_ADMINISTRATIVO')?.user?.nome;
                  const fiscalTec = c.responsaveis?.find((r: any) => r.tipoAtuacao === 'FISCAL_TECNICO')?.user?.nome;

                  return (
                    <tr key={c.id} className="hover:bg-slate-50/80 transition-colors">
                      {/* Status */}
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            c.status === 'ATIVO'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : c.status === 'SUSPENSO'
                              ? 'bg-amber-50 text-amber-700 border border-amber-200'
                              : 'bg-slate-100 text-slate-600 border border-slate-200'
                          }`}
                        >
                          {c.status}
                        </span>
                      </td>

                      {/* Contrato / Empenho */}
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-800">
                          {c.empenhoSubstituiContrato
                            ? `Empenho: ${c.numeroEmpenho}`
                            : c.numeroContrato
                            ? `Contrato nº ${c.numeroContrato}`
                            : `Empenho nº ${c.numeroEmpenho || 'S/N'}`}
                        </div>
                        {c.empenhoSubstituiContrato && (
                          <span className="text-[10px] text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-100 font-semibold block w-fit mt-0.5">
                            Empenho substitui contrato
                          </span>
                        )}
                        {c.pcaRecorrenteId && (
                          <span
                            className="inline-flex items-center space-x-1 text-[10px] text-indigo-800 bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-200 font-bold mt-1"
                            title={`Vinculado à Demanda Recorrente do PCA: ${c.pcaRecorrenteTitulo || ''}`}
                          >
                            <Repeat className="w-3 h-3" />
                            <span>Recorrente PCA</span>
                          </span>
                        )}
                      </td>

                      {/* Objeto & Processo */}
                      <td className="py-3 px-4 max-w-xs">
                        <p className="font-semibold text-slate-800 line-clamp-2 leading-tight" title={c.objeto}>
                          {c.objeto}
                        </p>
                        <span className="text-[10px] text-blue-700 font-mono mt-0.5 block">
                          SEI: {c.processoSeiMae}
                        </span>
                      </td>

                      {/* Contratada */}
                      <td className="py-3 px-4 max-w-xs">
                        <div className="font-semibold text-slate-800 truncate" title={c.fornecedor?.razaoSocial || 'Fornecedor Pendente'}>
                          {c.fornecedor?.razaoSocial || 'Fornecedor Pendente'}
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono">
                          CNPJ: {c.fornecedor?.cnpj || '-'}
                        </div>
                        {c.fornecedor?.nomePreposto && (
                          <div className="text-[10px] text-slate-500 truncate">
                            Preposto: {c.fornecedor.nomePreposto}
                          </div>
                        )}
                      </td>

                      {/* Vigência & Duração */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="text-xs text-slate-700">
                          {c.vigenciaInicio ? new Date(c.vigenciaInicio).toLocaleDateString('pt-BR') : '-'} a{' '}
                          <span className="font-bold text-slate-800">
                            {c.vigenciaFim ? new Date(c.vigenciaFim).toLocaleDateString('pt-BR') : '-'}
                          </span>
                        </div>
                        {c.vigenciaInicio && c.vigenciaFim && (
                          <div className="text-[10px] text-blue-600 font-semibold mt-0.5">
                            {calcularTempoTotal(c.vigenciaInicio, c.vigenciaFim)}
                          </div>
                        )}
                        <div className="text-[9px] text-slate-400" title={obterLimiteLegalTexto(c.tipoVigencia)}>
                          {(c.tipoVigencia || '').replace('_', ' ')}
                        </div>
                      </td>

                      {/* Valor Global */}
                      <td className="py-3 px-4 whitespace-nowrap font-semibold text-slate-800">
                        {Number(c.valorGlobal || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                        {c.valorAtualizado && c.valorAtualizado !== c.valorGlobal && (
                          <div className="text-[10px] text-emerald-600">
                            Atualizado: {Number(c.valorAtualizado).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                          </div>
                        )}
                      </td>

                      {/* Equipe Fiscalização */}
                      <td className="py-3 px-4 max-w-xs">
                        <div className="space-y-0.5 text-[10px]">
                          <div><span className="font-bold text-slate-700">Gestor:</span> {gestor || <span className="text-rose-500 font-semibold">Pendente</span>}</div>
                          <div><span className="font-bold text-slate-700">F. Adm:</span> {fiscalAdm || <span className="text-rose-500 font-semibold">Pendente</span>}</div>
                          <div><span className="font-bold text-slate-700">F. Téc:</span> {fiscalTec || <span className="text-rose-500 font-semibold">Pendente</span>}</div>
                        </div>
                      </td>

                      {/* Ações */}
                      <td className="py-3 px-4 text-center">
                        <div className="inline-flex items-center space-x-1.5">
                          <Link
                            href={`/contratos/${c.id}`}
                            className="p-1.5 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 transition-colors"
                            title="Visualizar e Detalhar Contrato"
                          >
                            <Eye className="w-4 h-4" />
                          </Link>
                          {currentUser?.isAdmin && (
                            <>
                              <Link
                                href={`/contratos/${c.id}/editar`}
                                className="p-1.5 rounded-lg bg-amber-50 text-amber-800 hover:bg-amber-100 transition-colors"
                                title="Editar Contrato e Itens"
                              >
                                <Edit3 className="w-4 h-4" />
                              </Link>
                              <button
                                type="button"
                                onClick={() => handleDeleteContrato(c)}
                                className="p-1.5 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 transition-colors cursor-pointer"
                                title="Excluir Contrato e Vínculos"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal de Importação de Planilha */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-6 animate-in fade-in zoom-in-95 duration-150 space-y-4">
            <div className="flex items-center space-x-2 font-bold text-slate-800 text-base">
              <UploadCloud className="w-5 h-5 text-blue-600" />
              <h3>Importar Contratos por Planilha</h3>
            </div>
            <p className="text-xs text-slate-500">
              Faça upload de arquivo Excel (.xlsx, .xls) ou CSV contendo as colunas padronizadas de contratos.
            </p>

            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-900 space-y-1">
              <p className="font-semibold">Importação Inteligente em Lote (Geração de Rascunhos):</p>
              <p className="text-[11px] text-amber-800 leading-relaxed">
                Os contratos importados via planilha serão registrados como <strong>Rascunho</strong>. Para validá-los e ativá-los oficialmente no sistema, basta acessar cada rascunho e inserir os respectivos itens contratuais.
              </p>
              <div className="pt-1">
                <a
                  href="/api/modelos-planilhas/contratos"
                  download="Modelo_Importacao_Contratos_UERN.xlsx"
                  className="inline-flex items-center space-x-1 text-xs font-bold text-blue-800 hover:text-blue-900 underline"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Baixar Modelo Oficial de Planilha de Contratos (.xlsx)</span>
                </a>
              </div>
            </div>

            {importResult && (
              <div
                className={`p-3 rounded-xl text-xs ${
                  importResult.success ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-red-50 text-red-800 border border-red-200'
                }`}
              >
                {importResult.success ? (
                  <div>
                    <p className="font-bold">{importResult.message || 'Importação concluída!'}</p>
                    {importResult.sucessos > 0 && <p className="mt-0.5">{importResult.sucessos} contratos criados como rascunhos no painel.</p>}
                  </div>
                ) : (
                  <p>{importResult.error || 'Erro ao processar arquivo.'}</p>
                )}
              </div>
            )}

            <form onSubmit={handleImportSubmit} className="space-y-4">
              <div className="border-2 border-dashed border-slate-200 rounded-xl p-6 text-center hover:border-blue-500 transition-colors bg-slate-50/50">
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={(e) => setImportFile(e.target.files?.[0] || null)}
                  className="hidden"
                  id="file-upload"
                />
                <label htmlFor="file-upload" className="cursor-pointer block">
                  <FileSpreadsheet className="w-8 h-8 text-blue-600 mx-auto mb-2" />
                  <span className="text-xs font-semibold text-slate-700 block">
                    {importFile ? importFile.name : 'Clique para selecionar a planilha de contratos'}
                  </span>
                  <span className="text-[10px] text-slate-400 block mt-1">
                    Formatos suportados: .xlsx, .xls, .csv
                  </span>
                </label>
              </div>

              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowImportModal(false)}
                  className="px-4 py-2 border border-slate-200 text-slate-600 text-xs font-semibold rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  Fechar
                </button>
                <button
                  type="submit"
                  disabled={!importFile || importing}
                  className="px-4 py-2 bg-[#003366] text-white text-xs font-semibold rounded-lg hover:bg-[#002244] disabled:opacity-50 cursor-pointer"
                >
                  {importing ? 'Importando Rascunhos...' : 'Importar como Rascunho'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de Upload Inteligente de Contratos via PDF */}
      <UploadInteligenteContratoModal
        isOpen={showUploadPdfModal}
        onClose={() => setShowUploadPdfModal(false)}
        onSuccess={() => {
          carregarContratos();
          carregarRascunhos();
        }}
      />
    </div>
  );
}
