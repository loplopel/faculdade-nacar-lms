'use client';

import { useEffect, useMemo, useState } from 'react';
import { usePathname } from 'next/navigation';
import {
  Award,
  BookOpen,
  ClipboardCheck,
  LayoutDashboard,
  Library,
  LogOut,
  Menu,
  Settings,
  X,
  type LucideIcon,
} from 'lucide-react';
import { supabase } from '../lib/supabaseClient';
import { canAccessAdmin, type CurrentProfile } from '../lib/auth';
import BrandLogo from './BrandLogo';
import NotificationBell from './NotificationBell';

type MenuItem = { label: string; href: string; icon: LucideIcon };

const baseMenuItems: MenuItem[] = [
  { label: 'Início', href: '/', icon: LayoutDashboard },
  { label: 'Meus cursos', href: '/cursos', icon: BookOpen },
  { label: 'Provas e notas', href: '/provas', icon: ClipboardCheck },
  { label: 'Certificados', href: '/certificados', icon: Award },
  { label: 'Biblioteca', href: '/biblioteca', icon: Library },
];

function isActivePath(pathname: string, href: string) {
  if (href === '/') return pathname === '/';
  return pathname === href || pathname.startsWith(`${href}/`);
}

function getRoleLabel(role?: string | null) {
  if (role === 'admin') return 'Administrador';
  if (role === 'gestor') return 'Gestor';
  if (role === 'instrutor') return 'Instrutor';
  return 'Funcionário';
}

function getInitials(name?: string | null) {
  const parts = String(name || 'Usuário Nacar').trim().split(/\s+/);
  return `${parts[0]?.[0] || ''}${parts.length > 1 ? parts[parts.length - 1][0] : ''}`.toUpperCase();
}

export default function Sidebar({ currentProfile }: { currentProfile?: CurrentProfile | null }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const menuItems = useMemo(() => {
    if (canAccessAdmin(currentProfile?.role)) {
      return [...baseMenuItems, { label: 'Administração', href: '/admin', icon: Settings }];
    }

    return baseMenuItems;
  }, [currentProfile?.role]);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setMobileOpen(false);
    }

    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileOpen]);

  async function handleLogout() {
    await supabase.auth.signOut();
    window.location.href = '/login';
  }

  const navigation = (
    <>
      <div className="mb-8">
        <a href="/" aria-label="Faculdade Nacar — início" className="block">
          <BrandLogo onDark className="h-9" />
        </a>
        <p className="mt-4 text-sm font-semibold uppercase tracking-[0.2em] text-white/80">
          Faculdade Corporativa
        </p>
      </div>

      {currentProfile && (
        <div className="mb-6 flex items-center gap-3 rounded-2xl bg-white/10 p-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-sm font-bold text-brand">
            {getInitials(currentProfile.full_name)}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-white">
              {currentProfile.full_name || 'Usuário Nacar'}
            </p>
            <p className="text-xs text-white/75">{getRoleLabel(currentProfile.role)}</p>
          </div>
        </div>
      )}

      <nav aria-label="Menu principal" className="space-y-1 text-sm">
        {menuItems.map((item) => {
          const active = isActivePath(pathname, item.href);
          const Icon = item.icon;

          return (
            <a
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={`flex items-center gap-3 rounded-xl px-4 py-3 font-semibold transition ${
                active
                  ? 'bg-white text-brand shadow-sm'
                  : 'text-white/85 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Icon size={18} aria-hidden="true" className={active ? 'text-accent' : ''} />
              {item.label}
            </a>
          );
        })}
      </nav>

      <div className="mt-auto pt-8">
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/25 px-4 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
        >
          <LogOut size={16} aria-hidden="true" />
          Sair
        </button>
      </div>
    </>
  );

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-line bg-surface/95 px-4 py-3 shadow-sm backdrop-blur lg:hidden">
        <div className="flex items-center justify-between gap-3">
          <a href="/" aria-label="Faculdade Nacar — início">
            <BrandLogo className="h-7" />
          </a>

          <div className="flex items-center gap-2">
            <NotificationBell />
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-line text-brand"
              aria-label="Abrir menu"
              aria-expanded={mobileOpen}
            >
              <Menu size={20} aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <aside className="sticky top-0 hidden h-screen w-72 shrink-0 flex-col overflow-y-auto bg-brand p-6 lg:flex text-white">
        {navigation}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button
            type="button"
            className="absolute inset-0 bg-ink/50"
            aria-label="Fechar menu"
            onClick={() => setMobileOpen(false)}
          />

          <aside className="relative flex h-full w-[86vw] max-w-sm flex-col overflow-y-auto bg-brand p-5 shadow-2xl text-white">
            <div className="mb-4 flex justify-end">
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/25 text-white"
                aria-label="Fechar menu"
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>

            {navigation}
          </aside>
        </div>
      )}
    </>
  );
}
