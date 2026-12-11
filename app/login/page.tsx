'use client';

import { FormEvent, useState } from 'react';
import { Award, BookOpen, ClipboardCheck, Eye, EyeOff, Loader2 } from 'lucide-react';
import BrandLogo from '../../components/BrandLogo';
import { getCurrentProfile, getDefaultRouteForRole, isActiveProfile } from '../../lib/auth';
import { supabase } from '../../lib/supabaseClient';

function getFriendlyLoginError(message: string) {
  const normalized = message.toLowerCase();

  if (normalized.includes('invalid login') || normalized.includes('invalid credentials')) {
    return 'E-mail ou senha incorretos. Confira os dados e tente novamente.';
  }

  if (normalized.includes('email not confirmed')) {
    return 'Este e-mail ainda não foi confirmado. Fale com um administrador.';
  }

  if (normalized.includes('rate limit')) {
    return 'Muitas tentativas seguidas. Aguarde alguns minutos e tente novamente.';
  }

  return 'Não foi possível entrar agora. Confira seu acesso ou fale com um administrador.';
}

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  async function handleLogin(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    setErrorMessage('');

    if (!email.trim() || !password.trim()) {
      setErrorMessage('Preencha o e-mail e a senha para acessar a Faculdade Nacar.');
      return;
    }

    setLoading(true);

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error) {
      setLoading(false);
      setErrorMessage(getFriendlyLoginError(error.message));
      return;
    }

    const profile = await getCurrentProfile();

    if (!profile) {
      await supabase.auth.signOut();
      setLoading(false);
      setErrorMessage('Login realizado, mas o perfil do usuário não foi encontrado. Fale com um administrador.');
      return;
    }

    if (!isActiveProfile(profile)) {
      await supabase.auth.signOut();
      setLoading(false);
      setErrorMessage('Seu usuário está inativo. Fale com um administrador para reativar o acesso.');
      return;
    }

    window.location.href = getDefaultRouteForRole(profile.role);
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas p-4 sm:p-6">
      <section className="grid w-full max-w-5xl overflow-hidden rounded-3xl border border-line bg-surface shadow-xl lg:grid-cols-[1fr_1fr]">
        <div className="relative hidden flex-col justify-between overflow-hidden bg-brand p-10 text-white lg:flex">
          <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-white/5" aria-hidden="true" />
          <div className="pointer-events-none absolute -bottom-32 -left-16 h-80 w-80 rounded-full bg-accent/15" aria-hidden="true" />

          <div className="relative">
            <BrandLogo onDark className="h-10" />

            <h1 className="mt-10 max-w-md text-4xl font-bold leading-tight">
              Faculdade Nacar
            </h1>
            <p className="mt-4 max-w-md text-lg leading-8 text-white/85">
              Treinamentos, trilhas obrigatórias, provas e certificados dos colaboradores do Grupo Nacar.
            </p>
          </div>

          <ul className="relative grid gap-3 text-sm">
            {[
              { icon: BookOpen, text: 'Cursos e trilhas por loja e cargo' },
              { icon: ClipboardCheck, text: 'Provas com correção automática' },
              { icon: Award, text: 'Certificados com código de validação' },
            ].map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10">
                  <Icon size={18} className="text-accent" aria-hidden="true" />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>

        <form onSubmit={handleLogin} className="w-full p-6 sm:p-10" noValidate>
          <div className="mb-8 flex justify-center lg:hidden">
            <BrandLogo className="h-10" />
          </div>

          <div className="mx-auto flex max-w-sm flex-col justify-center lg:min-h-[520px]">
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-brand">Acesso do colaborador</p>

            <h2 className="mt-3 text-3xl font-bold text-ink">Entrar</h2>

            <p className="mt-2 text-sm leading-6 text-ink-muted">
              Use seu e-mail corporativo para acessar cursos, provas e certificados.
            </p>

            {errorMessage && (
              <div role="alert" className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm leading-6 text-red-700">
                {errorMessage}
              </div>
            )}

            <div className="mt-8 space-y-5">
              <div>
                <label htmlFor="email" className="mb-2 block text-sm font-semibold text-ink-soft">
                  E-mail
                </label>
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="w-full rounded-xl border border-line bg-surface-muted px-4 py-3.5 text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                  placeholder="seuemail@nacar.com.br"
                  autoComplete="email"
                  required
                />
              </div>

              <div>
                <label htmlFor="password" className="mb-2 block text-sm font-semibold text-ink-soft">
                  Senha
                </label>
                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    className="w-full rounded-xl border border-line bg-surface-muted px-4 py-3.5 pr-12 text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                    placeholder="Digite sua senha"
                    autoComplete="current-password"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-ink-muted hover:text-brand"
                    aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                  >
                    {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-5 py-3.5 text-base font-bold text-white transition hover:bg-brand-strong disabled:opacity-60"
              >
                {loading && <Loader2 size={18} className="animate-spin" aria-hidden="true" />}
                {loading ? 'Validando acesso...' : 'Entrar'}
              </button>
            </div>

            <p className="mt-6 text-xs leading-5 text-ink-muted">
              Acesso restrito a colaboradores autorizados. Esqueceu a senha? Fale com o administrador da sua loja.
            </p>

            <a href="/validar" className="mt-4 text-xs font-semibold text-brand hover:underline">
              Validar um certificado
            </a>
          </div>
        </form>
      </section>
    </main>
  );
}
