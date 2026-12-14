'use client';

import { useMemo, useState } from 'react';
import { usePathname } from 'next/navigation';
import {
  Award,
  KeyRound,
  BookOpen,
  ClipboardCheck,
  LayoutDashboard,
  Library,
  LogOut,
  Settings,
  type LucideIcon,
} from 'lucide-react';
import { supabase } from '../lib/supabaseClient';
import { canAccessAdmin, type CurrentProfile } from '../lib/auth';
import BrandLogo from './BrandLogo';
import NotificationBell from './NotificationBell';

type Tab = { label: string; href: string; icon: LucideIcon };

const baseTabs: Tab[] = [
  { label: 'Início', href: '/', icon: LayoutDashboard },
  { label: 'Meus cursos', href: '/cursos', icon: BookOpen },
  { label: 'Provas e notas', href: '/provas', icon: ClipboardCheck },
  { label: 'Certificados', href: '/certificados', icon: Award },
  { label: 'Biblioteca', href: '/biblioteca', icon: Library },
];

function getRoleLabel(role?: string | null) {
  if (role === 'admin') return 'Administrador';
  if (role === 'gestor') return 'Gestor';
  if (role === 'instrutor') return 'Instrutor';
  return 'Funcionário';
}

/**
 * Menu superior (mesmo formato do RH Grupo Nacar):
 * marca à esquerda, abas no meio, usuário + notificações + sair à direita.
 * No celular as abas viram uma faixa com rolagem horizontal.
 */
export default function TopNav({ currentProfile }: { currentProfile?: CurrentProfile | null }) {
  const pathname = usePathname();
  const [leaving, setLeaving] = useState(false);

  const tabs = useMemo(
    () =>
      canAccessAdmin(currentProfile?.role)
        ? [...baseTabs, { label: 'Administração', href: '/admin', icon: Settings }]
        : baseTabs,
    [currentProfile?.role],
  );

  // A aba mais específica que casa com o caminho atual.
  const active = tabs
    .filter((tab) => (tab.href === '/' ? pathname === '/' : pathname === tab.href || pathname.startsWith(`${tab.href}/`)))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;

  async function handleLogout() {
    setLeaving(true);
    await supabase.auth.signOut();
    window.location.href = '/login';
  }

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface/95 backdrop-blur">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-x-5 gap-y-3 px-4 py-3 sm:px-6 lg:px-8">
        <a href="/" className="flex shrink-0 items-center gap-4" aria-label="Faculdade Nacar — início">
          <BrandLogo className="h-8" />
          <span className="hidden h-9 w-px bg-line md:block xl:hidden 2xl:block" aria-hidden="true" />
          <span className="hidden flex-col leading-tight md:flex xl:hidden 2xl:flex">
            <strong className="text-base font-bold text-ink">Faculdade Nacar</strong>
            <span className="text-xs text-ink-muted">Treinamento corporativo</span>
          </span>
        </a>

        <div className="order-2 ml-auto flex items-center gap-3 xl:order-3">
          <span className="hidden flex-col items-end leading-tight sm:flex">
            <strong className="text-sm font-bold text-ink">{currentProfile?.full_name || 'Usuário Nacar'}</strong>
            <span className="text-xs text-ink-muted">{getRoleLabel(currentProfile?.role)}</span>
          </span>
          <NotificationBell />
          <a
            href="/trocar-senha"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-line text-ink-muted transition hover:border-brand hover:text-brand"
            aria-label="Trocar minha senha"
            title="Trocar minha senha"
          >
            <KeyRound size={17} aria-hidden="true" />
          </a>
          <button
            type="button"
            onClick={handleLogout}
            disabled={leaving}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-ink px-4 text-sm font-bold text-white transition hover:bg-ink-soft disabled:opacity-60"
          >
            <LogOut size={16} aria-hidden="true" />
            <span className="hidden sm:inline">{leaving ? 'Saindo…' : 'Sair'}</span>
          </button>
        </div>

        <nav
          aria-label="Menu principal"
          className="order-3 -mx-4 flex w-[calc(100%+2rem)] gap-1.5 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:w-[calc(100%+3rem)] sm:px-6 xl:order-2 xl:mx-0 xl:w-auto xl:min-w-0 xl:flex-1 xl:px-0 xl:pb-0"
        >
          {tabs.map(({ label, href, icon: Icon }) => {
            const isActive = active === href;
            return (
              <a
                key={href}
                href={href}
                aria-current={isActive ? 'page' : undefined}
                className={`inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border px-3 text-sm font-semibold transition ${
                  isActive
                    ? 'border-transparent bg-brand text-white shadow-sm'
                    : 'border-line bg-surface text-ink hover:border-brand/30 hover:bg-brand-soft hover:text-brand'
                }`}
              >
                <Icon size={16} aria-hidden="true" className={isActive ? 'text-accent' : 'text-ink-muted'} />
                {label}
              </a>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
