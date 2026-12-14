'use client';

import { FormEvent, useState } from 'react';
import { Eye, EyeOff, Loader2, LockKeyhole, UserRound } from 'lucide-react';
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

    window.location.href = profile.must_change_password ? '/trocar-senha' : getDefaultRouteForRole(profile.role);
  }

  return (
    <main className="lms-login-page">
      <div className="lms-login-bg" aria-hidden="true" />
      <div className="lms-login-fume" aria-hidden="true" />

      <section className="lms-login-shell" aria-label="Login Faculdade Nacar">
        <div className="lms-login-brand-block">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-grupo-nacar.png" alt="Grupo Nacar" width={968} height={258} className="lms-login-logo" />
          <h1>
            <span>Faculdade Nacar</span> - Treinamento Corporativo
          </h1>
        </div>

        <form className="lms-login-form" onSubmit={handleLogin} noValidate>
          {errorMessage && (
            <div role="alert" className="lms-login-error">
              {errorMessage}
            </div>
          )}

          <label className="lms-login-field" htmlFor="email">
            <span>E-mail</span>
            <div className="lms-login-input-wrap">
              <UserRound size={22} aria-hidden="true" />
              <input
                id="email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="seuemail@nacar.com.br"
                autoComplete="email"
                required
              />
            </div>
          </label>

          <label className="lms-login-field" htmlFor="password">
            <span>Senha</span>
            <div className="lms-login-input-wrap">
              <LockKeyhole size={22} aria-hidden="true" />
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Digite sua senha"
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                className="lms-password-toggle"
                onClick={() => setShowPassword((value) => !value)}
                aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
              >
                {showPassword ? <EyeOff size={22} aria-hidden="true" /> : <Eye size={22} aria-hidden="true" />}
              </button>
            </div>
          </label>

          <button className="lms-login-submit" type="submit" disabled={loading}>
            <span>{loading ? 'Entrando...' : 'Entrar'}</span>
            {loading ? <Loader2 size={28} className="animate-spin" aria-hidden="true" /> : <strong aria-hidden="true">→</strong>}
          </button>

          <div className="lms-login-links">
            <span>Esqueceu a senha? Fale com o gestor da sua loja.</span>
            <a href="/validar">Validar certificado</a>
          </div>
        </form>

        <p className="lms-login-footer">© {new Date().getFullYear()} Grupo Nacar. Todos os direitos reservados.</p>
      </section>
    </main>
  );
}
