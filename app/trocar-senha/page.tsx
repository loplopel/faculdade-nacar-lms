'use client';

import { useEffect, useState } from 'react';
import { Eye, EyeOff, KeyRound, Loader2 } from 'lucide-react';
import { supabase } from '../../lib/supabaseClient';
import { getCurrentProfile, getDefaultRouteForRole, type CurrentProfile } from '../../lib/auth';
import BrandLogo from '../../components/BrandLogo';
import { Alert } from '../../components/ui';

function validate(password: string, confirm: string) {
  if (password.length < 8) return 'A senha precisa ter pelo menos 8 caracteres.';
  if (password.length > 72) return 'A senha pode ter no máximo 72 caracteres.';
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return 'Use letras e números na senha.';
  if (password !== confirm) return 'As duas senhas não são iguais.';
  return null;
}

export default function ChangePasswordPage() {
  const [profile, setProfile] = useState<CurrentProfile | null>(null);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  useEffect(() => {
    getCurrentProfile().then(setProfile);
  }, []);

  const forced = profile?.must_change_password === true;

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError('');

    const problem = validate(password, confirm);
    if (problem) {
      setError(problem);
      return;
    }

    setSaving(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });

    if (updateError) {
      setSaving(false);
      setError(
        /different|same/i.test(updateError.message)
          ? 'A nova senha precisa ser diferente da atual.'
          : 'Não foi possível trocar a senha. Tente novamente.',
      );
      return;
    }

    await supabase.rpc('nacar_password_changed');
    setSaving(false);
    setDone(true);
    setTimeout(() => {
      window.location.href = getDefaultRouteForRole(profile?.role);
    }, 1200);
  }

  return (
    <main className="flex min-h-[80vh] items-center justify-center p-6">
      <section className="w-full max-w-md rounded-3xl border border-line bg-surface p-8 shadow-sm">
        <div className="mb-6 flex justify-center">
          <BrandLogo className="h-9" />
        </div>

        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-soft text-brand">
          <KeyRound size={22} aria-hidden="true" />
        </div>
        <h1 className="mt-4 text-center text-2xl font-bold text-ink">{forced ? 'Crie sua senha' : 'Trocar senha'}</h1>
        <p className="mt-2 text-center text-sm leading-6 text-ink-muted">
          {forced
            ? 'Por segurança, troque a senha que você recebeu por uma só sua antes de continuar.'
            : 'Escolha uma nova senha para entrar na Faculdade Nacar.'}
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
          {error && <Alert>{error}</Alert>}
          {done && <Alert tone="green">Senha trocada! Entrando…</Alert>}

          <label className="block">
            <span className="text-sm font-semibold text-ink">Nova senha</span>
            <div className="relative mt-1.5">
              <input
                type={show ? 'text' : 'password'}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="new-password"
                className="w-full rounded-xl border border-line bg-surface-muted px-4 py-3 pr-12 text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
              />
              <button
                type="button"
                onClick={() => setShow((value) => !value)}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-ink-muted hover:text-brand"
                aria-label={show ? 'Ocultar senha' : 'Mostrar senha'}
              >
                {show ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
              </button>
            </div>
            <span className="mt-1 block text-xs text-ink-muted">Pelo menos 8 caracteres, com letras e números.</span>
          </label>

          <label className="block">
            <span className="text-sm font-semibold text-ink">Repita a nova senha</span>
            <input
              type={show ? 'text' : 'password'}
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              autoComplete="new-password"
              className="mt-1.5 w-full rounded-xl border border-line bg-surface-muted px-4 py-3 text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
            />
          </label>

          <button
            type="submit"
            disabled={saving || done}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-5 py-3 text-sm font-bold text-white hover:bg-brand-strong disabled:opacity-60"
          >
            {saving && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
            {saving ? 'Salvando…' : 'Salvar nova senha'}
          </button>

          {!forced && (
            <a href="/" className="block text-center text-sm font-semibold text-ink-muted hover:text-brand">
              Cancelar
            </a>
          )}
        </form>
      </section>
    </main>
  );
}
