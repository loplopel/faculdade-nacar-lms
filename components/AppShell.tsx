'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Loader2, Lock, PauseCircle } from 'lucide-react';
import TopNav from './TopNav';
import BrandLogo from './BrandLogo';
import { canAccessAdmin, getCurrentProfile, isActiveProfile, isMaster, type CurrentProfile } from '../lib/auth';
import { supabase } from '../lib/supabaseClient';

type GuardState = 'loading' | 'allowed' | 'blocked' | 'inactive' | 'password';

/** Áreas só do administrador master. */
const MASTER_PREFIXES = ['/admin/seguranca'];

/** Registra o acesso (último acesso + auditoria) uma vez por sessão do navegador. */
function registerAccess(userId: string) {
  const key = `nacar_access_${userId}`;
  try {
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, '1');
  } catch {
    // navegador sem sessionStorage: registra mesmo assim
  }
  supabase.rpc('nacar_register_access').then(
    () => undefined,
    () => undefined,
  );
}

/** Rotas abertas, sem login (ex.: validação pública de certificado). */
const PUBLIC_PREFIXES = ['/login', '/validar'];

function isPublicPath(pathname: string) {
  return PUBLIC_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

function CenteredCard({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <section className="w-full max-w-lg rounded-3xl border border-line bg-surface p-8 text-center shadow-sm">
        <div className="mb-6 flex justify-center">
          <BrandLogo className="h-9" />
        </div>
        {children}
      </section>
    </main>
  );
}

function LoadingScreen() {
  return (
    <CenteredCard>
      <Loader2 className="mx-auto animate-spin text-brand" size={28} aria-hidden="true" />
      <h1 className="mt-4 text-xl font-bold text-ink">Validando acesso</h1>
      <p className="mt-2 text-sm text-ink-muted">Conferindo sua sessão e suas permissões.</p>
    </CenteredCard>
  );
}

function BlockedScreen({ profile }: { profile: CurrentProfile | null }) {
  return (
    <CenteredCard>
      <Lock className="mx-auto text-red-600" size={28} aria-hidden="true" />
      <h1 className="mt-4 text-xl font-bold text-ink">Acesso restrito</h1>
      <p className="mt-3 text-sm leading-6 text-ink-soft">
        Seu perfil (<strong>{profile?.role || 'não identificado'}</strong>) não tem acesso a esta área.
      </p>
      <a href="/cursos" className="mt-6 inline-block rounded-xl bg-brand px-5 py-3 text-sm font-bold text-white hover:bg-brand-strong">
        Voltar para meus cursos
      </a>
    </CenteredCard>
  );
}

function InactiveScreen() {
  return (
    <CenteredCard>
      <PauseCircle className="mx-auto text-accent" size={28} aria-hidden="true" />
      <h1 className="mt-4 text-xl font-bold text-ink">Seu usuário está inativo</h1>
      <p className="mt-3 text-sm leading-6 text-ink-soft">
        Fale com um administrador para reativar seu acesso à Faculdade Nacar.
      </p>
      <a href="/login" className="mt-6 inline-block rounded-xl border border-line px-5 py-3 text-sm font-bold text-brand hover:border-brand">
        Voltar ao login
      </a>
    </CenteredCard>
  );
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isPublic = isPublicPath(pathname);
  const [guardState, setGuardState] = useState<GuardState>('loading');
  const [profile, setProfile] = useState<CurrentProfile | null>(null);

  useEffect(() => {
    let mounted = true;

    async function validateAccess() {
      if (isPublic) {
        setGuardState('allowed');
        return;
      }

      const currentProfile = await getCurrentProfile();

      if (!mounted) return;

      if (!currentProfile) {
        window.location.href = '/login';
        return;
      }

      setProfile(currentProfile);

      if (!isActiveProfile(currentProfile)) {
        setGuardState('inactive');
        return;
      }

      registerAccess(currentProfile.id);

      if (currentProfile.must_change_password) {
        if (pathname !== '/trocar-senha') {
          window.location.href = '/trocar-senha';
          return;
        }
        setGuardState('password');
        return;
      }

      if (pathname.startsWith('/admin') && !canAccessAdmin(currentProfile.role)) {
        setGuardState('blocked');
        return;
      }

      if (MASTER_PREFIXES.some((prefix) => pathname.startsWith(prefix)) && !isMaster(currentProfile)) {
        setGuardState('blocked');
        return;
      }

      setGuardState('allowed');
    }

    validateAccess();

    return () => {
      mounted = false;
    };
  }, [isPublic, pathname]);

  if (isPublic) {
    return <>{children}</>;
  }

  if (guardState === 'loading') return <LoadingScreen />;
  if (guardState === 'inactive') return <InactiveScreen />;
  if (guardState === 'blocked') return <BlockedScreen profile={profile} />;
  // Troca de senha obrigatória: tela sozinha, sem menu.
  if (guardState === 'password') return <>{children}</>;

  return (
    <div className="min-h-screen">
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-brand focus:px-4 focus:py-2 focus:text-white"
      >
        Pular para o conteúdo
      </a>

      <TopNav currentProfile={profile} />

      <div id="conteudo" className="min-w-0">
        {children}
      </div>
    </div>
  );
}
