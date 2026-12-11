'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import { BadgeCheck, Loader2, SearchX, ShieldCheck } from 'lucide-react';
import { supabase } from '../../lib/supabaseClient';
import { formatDate } from '../../lib/format';
import BrandLogo from '../../components/BrandLogo';

type Result = { code: string; full_name: string; course_title: string; issued_at: string };

function normalize(code: string) {
  return code.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
}

export default function ValidateCertificate({ initialCode = '' }: { initialCode?: string }) {
  const [code, setCode] = useState(normalize(initialCode));
  const [state, setState] = useState<'idle' | 'loading' | 'valid' | 'invalid' | 'error'>('idle');
  const [result, setResult] = useState<Result | null>(null);

  const check = useCallback(async (value: string) => {
    const normalized = normalize(value);
    if (normalized.length !== 12) {
      setState('invalid');
      setResult(null);
      return;
    }

    setState('loading');
    const { data, error } = await supabase.rpc('verify_certificate', { p_code: normalized });

    if (error) {
      setState('error');
      return;
    }

    if (data) {
      setResult(data as Result);
      setState('valid');
    } else {
      setResult(null);
      setState('invalid');
    }
  }, []);

  useEffect(() => {
    if (initialCode) check(initialCode);
  }, [initialCode, check]);

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    window.history.replaceState(null, '', `/validar/${normalize(code)}`);
    check(code);
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas p-4">
      <section className="w-full max-w-lg rounded-3xl border border-line bg-surface p-6 shadow-sm sm:p-8">
        <div className="flex justify-center">
          <BrandLogo className="h-10" />
        </div>

        <div className="mt-6 text-center">
          <ShieldCheck className="mx-auto text-brand" size={32} aria-hidden="true" />
          <h1 className="mt-3 text-2xl font-bold text-ink">Validar certificado</h1>
          <p className="mt-2 text-sm text-ink-muted">
            Digite o código de 12 caracteres impresso no certificado da Faculdade Nacar.
          </p>
        </div>

        <form onSubmit={onSubmit} className="mt-6 flex gap-2">
          <label htmlFor="codigo" className="sr-only">Código do certificado</label>
          <input
            id="codigo"
            value={code}
            onChange={(event) => setCode(normalize(event.target.value))}
            placeholder="Ex.: E84C56C4CB65"
            className="min-w-0 flex-1 rounded-xl border border-line bg-surface-muted px-4 py-3 font-mono uppercase tracking-widest text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
            autoComplete="off"
            inputMode="text"
          />
          <button
            type="submit"
            disabled={state === 'loading'}
            className="rounded-xl bg-brand px-5 py-3 text-sm font-bold text-white hover:bg-brand-strong disabled:opacity-60"
          >
            {state === 'loading' ? <Loader2 className="animate-spin" size={18} aria-label="Validando" /> : 'Validar'}
          </button>
        </form>

        <div aria-live="polite" className="mt-6">
          {state === 'valid' && result && (
            <div className="rounded-2xl border border-green-200 bg-green-50 p-5">
              <p className="flex items-center gap-2 font-bold text-green-800">
                <BadgeCheck size={20} aria-hidden="true" /> Certificado autêntico
              </p>
              <dl className="mt-4 grid gap-3 text-sm">
                <div>
                  <dt className="text-ink-muted">Colaborador</dt>
                  <dd className="font-semibold text-ink">{result.full_name}</dd>
                </div>
                <div>
                  <dt className="text-ink-muted">Curso</dt>
                  <dd className="font-semibold text-ink">{result.course_title}</dd>
                </div>
                <div className="flex gap-8">
                  <div>
                    <dt className="text-ink-muted">Emitido em</dt>
                    <dd className="font-semibold text-ink">{formatDate(result.issued_at)}</dd>
                  </div>
                  <div>
                    <dt className="text-ink-muted">Código</dt>
                    <dd className="font-mono font-semibold text-ink">{result.code}</dd>
                  </div>
                </div>
              </dl>
            </div>
          )}

          {state === 'invalid' && (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
              <p className="flex items-center gap-2 font-bold">
                <SearchX size={20} aria-hidden="true" /> Certificado não encontrado
              </p>
              <p className="mt-1">Confira o código. Ele tem 12 caracteres (letras e números).</p>
            </div>
          )}

          {state === 'error' && (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
              Não foi possível validar agora. Tente novamente em instantes.
            </div>
          )}
        </div>

        <p className="mt-8 text-center text-xs text-ink-muted">
          <a href="/login" className="font-semibold text-brand hover:underline">Acessar a Faculdade Nacar</a>
        </p>
      </section>
    </main>
  );
}
