'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bell, Building2, LogOut, User as UserIcon, ChevronDown } from 'lucide-react';
import Link from 'next/link';

interface NavbarProps {
  user: {
    nome: string;
    email: string;
    role: string;
    matricula?: string | null;
  };
}

export default function Navbar({ user }: NavbarProps) {
  const router = useRouter();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      router.push('/login');
      router.refresh();
    } catch (e) {
      console.error(e);
      setLoggingOut(false);
    }
  };

  const formatRole = (role: string) => {
    const rolesMap: Record<string, string> = {
      ADMIN_PROAD: 'Administrador Geral (PROAD)',
      ADMIN_PARCIAL: 'Administrador Parcial',
      USUARIO: 'Servidor / Gestão Contratual',
      GESTOR: 'Gestor de Contrato',
      SUPLENTE: 'Suplente de Gestor',
      FISCAL_ADMINISTRATIVO: 'Fiscal Administrativo',
      FISCAL_TECNICO: 'Fiscal Técnico',
      FISCAL_SETORIAL: 'Fiscal Setorial',
      FORNECEDOR: 'Fornecedor / Contratada',
    };
    return rolesMap[role] || role;
  };

  return (
    <header className="sticky top-0 z-30 h-[54px] bg-[#353C7C] border-b-[2.5px] border-[#009FDF] px-4 md:px-6 flex items-center justify-between gap-4 text-white shadow-md">
      <div className="flex items-center gap-3.5 shrink-0">
        <Link href="/" className="flex flex-col items-start leading-none group">
          <img
            src="/logo-uern-branca.png"
            alt="UERN"
            className="h-[19px] w-auto object-contain transition-opacity group-hover:opacity-90"
          />
          <span className="mt-1 text-[9px] font-bold uppercase tracking-[0.13em] text-[#C7E8FA] whitespace-nowrap">
            Subsistema SGC
          </span>
        </Link>
        <div className="hidden h-7 w-px bg-white/20 md:block" />
        <span className="hidden md:inline-block text-xs font-semibold text-white/90 whitespace-nowrap">
          Gestão de Contratos e Atas • PROAD
        </span>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        <a
          href="https://portal-proad.vercel.app/hub"
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-2.5 text-[11.5px] font-bold text-white transition hover:bg-white/20 whitespace-nowrap"
          title="Voltar ao Painel Geral de Sistemas (Portal PROAD)"
        >
          <Building2 className="h-3.5 w-3.5 text-[#7DD3FC]" />
          <span className="hidden sm:inline">Portal PROAD</span>
        </a>

        {/* Notification Bell */}
        <button
          title="Notificações e Alertas"
          className="relative p-2 rounded-lg text-white/80 hover:text-white hover:bg-white/15 transition-colors cursor-pointer"
        >
          <Bell className="w-4 h-4" />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-amber-400 rounded-full ring-2 ring-[#353C7C]" />
        </button>

        {/* User Dropdown */}
        <div className="relative">
          <button
            onClick={() => setDropdownOpen(!dropdownOpen)}
            className="flex h-[34px] items-center gap-2 pl-1.5 pr-2.5 rounded-lg border border-white/20 bg-white/10 hover:bg-white/20 transition-colors text-left cursor-pointer"
          >
            <div className="w-6 h-6 rounded-md bg-[#009FDF] text-white flex items-center justify-center font-bold text-xs">
              <UserIcon className="w-3.5 h-3.5" />
            </div>
            <div className="hidden md:block leading-tight">
              <div className="max-w-[150px] truncate text-[11.5px] font-bold text-white">
                {user.nome}
              </div>
              <div className="max-w-[150px] truncate text-[9.5px] text-[#C7E8FA] font-medium">
                {formatRole(user.role)}
              </div>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-white/75 hidden md:block" />
          </button>

          {dropdownOpen && (
            <div
              onMouseLeave={() => setDropdownOpen(false)}
              className="absolute right-0 mt-2 w-64 bg-white rounded-2xl shadow-xl border border-slate-100 py-2 z-50 animate-in fade-in slide-in-from-top-2 duration-150"
            >
              <div className="px-4 py-2.5 border-b border-slate-100">
                <p className="text-xs font-semibold text-slate-800 truncate">{user.nome}</p>
                <p className="text-[11px] text-slate-500 truncate">{user.email}</p>
                {user.matricula && (
                  <p className="text-[10px] text-slate-400 mt-0.5">Matrícula: {user.matricula}</p>
                )}
                <span className="inline-block mt-1.5 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-100">
                  {formatRole(user.role)}
                </span>
              </div>

              <div className="py-1">
                <button
                  onClick={handleLogout}
                  disabled={loggingOut}
                  className="w-full px-4 py-2 text-left text-xs font-semibold text-red-600 hover:bg-red-50 flex items-center space-x-2 transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>{loggingOut ? 'Saindo...' : 'Encerrar Sessão'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
