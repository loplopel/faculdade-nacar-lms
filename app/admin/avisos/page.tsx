'use client';

import { FormEvent, useEffect, useState } from 'react';
import { Megaphone, Send, Trash2 } from 'lucide-react';
import { supabase } from '../../../lib/supabaseClient';
import { canManageUsers, getCurrentProfile, type CurrentProfile } from '../../../lib/auth';
import { formatDate } from '../../../lib/format';
import { Alert, Badge, Card, CardTitle, EmptyState, LoadingBlock, PageContainer, PageHeader } from '../../../components/ui';

type Notice = {
  id: string;
  title: string;
  body: string | null;
  link: string | null;
  kind: string;
  user_id: string | null;
  created_at: string;
  created_by: string | null;
};

type Person = { id: string; full_name: string; email: string };

const inputClass =
  'w-full rounded-xl border border-line bg-surface-muted px-4 py-3 text-sm text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15';

export default function AdminNoticesPage() {
  const [profile, setProfile] = useState<CurrentProfile | null>(null);
  const [notices, setNotices] = useState<Notice[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [link, setLink] = useState('');
  const [target, setTarget] = useState('all');
  const isAdmin = profile?.role === 'admin';

  async function load() {
    const [noticesResult, peopleResult] = await Promise.all([
      supabase.from('notifications').select('id, title, body, link, kind, user_id, created_at, created_by').eq('kind', 'announcement').order('created_at', { ascending: false }).limit(50),
      supabase.from('profiles').select('id, full_name, email').order('full_name'),
    ]);

    if (noticesResult.error) {
      setError('Não foi possível carregar os avisos. Confirme se o SQL v3.1 foi aplicado.');
    }

    setNotices((noticesResult.data || []) as Notice[]);
    setPeople((peopleResult.data || []) as Person[]);
    setLoading(false);
  }

  useEffect(() => {
    getCurrentProfile().then((current) => {
      if (!current) {
        window.location.href = '/login';
        return;
      }
      setProfile(current);
      load();
    });
  }, []);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError('');
    setSuccess('');

    const cleanLink = link.trim();
    if (!title.trim()) return setError('Informe o título do aviso.');
    if (target === 'all' && !isAdmin) return setError('Gestor envia avisos para colaboradores da própria loja. Escolha um colaborador.');
    if (cleanLink && !/^\/[A-Za-z0-9/_?=&%.-]*$/.test(cleanLink)) {
      return setError('O link deve ser um endereço interno, começando com "/" (ex.: /cursos).');
    }

    setSaving(true);
    const { error: insertError } = await supabase.from('notifications').insert({
      title: title.trim().slice(0, 140),
      body: body.trim().slice(0, 1000) || null,
      link: cleanLink || null,
      kind: 'announcement',
      user_id: target === 'all' ? null : target,
      created_by: profile?.id,
    });
    setSaving(false);

    if (insertError) {
      setError('Não foi possível enviar o aviso. Verifique sua permissão.');
      return;
    }

    setTitle('');
    setBody('');
    setLink('');
    setTarget('all');
    setSuccess('Aviso enviado.');
    load();
  }

  async function handleDelete(notice: Notice) {
    if (!window.confirm(`Excluir o aviso "${notice.title}"?`)) return;
    const { error: deleteError } = await supabase.from('notifications').delete().eq('id', notice.id);
    if (deleteError) return setError('Não foi possível excluir o aviso.');
    setNotices((current) => current.filter((item) => item.id !== notice.id));
  }

  const canSend = canManageUsers(profile?.role);
  const personName = (id: string | null) => (id ? people.find((p) => p.id === id)?.full_name || 'Colaborador' : 'Todos');

  return (
    <PageContainer>
      <PageHeader kicker="Administração" title="Avisos" description="Envie comunicados que aparecem no sino de notificações e na página inicial dos colaboradores." />

      <div className="grid gap-6 lg:grid-cols-[420px_minmax(0,1fr)]">
        <Card>
          <CardTitle>
            <span className="inline-flex items-center gap-2">
              <Megaphone size={18} className="text-accent" aria-hidden="true" /> Novo aviso
            </span>
          </CardTitle>

          {!canSend ? (
            <Alert tone="accent">Somente administradores e gestores podem enviar avisos.</Alert>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && <Alert>{error}</Alert>}
              {success && <Alert tone="green">{success}</Alert>}

              <label className="block">
                <span className="mb-1 block text-sm font-semibold text-ink-soft">Título *</span>
                <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={140} className={inputClass} placeholder="Ex.: Novo treinamento de garantia" />
              </label>

              <label className="block">
                <span className="mb-1 block text-sm font-semibold text-ink-soft">Mensagem</span>
                <textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={1000} rows={4} className={inputClass} />
              </label>

              <label className="block">
                <span className="mb-1 block text-sm font-semibold text-ink-soft">Link interno (opcional)</span>
                <input value={link} onChange={(e) => setLink(e.target.value)} className={inputClass} placeholder="/cursos/atendimento-nacar" />
              </label>

              <label className="block">
                <span className="mb-1 block text-sm font-semibold text-ink-soft">Para quem</span>
                <select value={target} onChange={(e) => setTarget(e.target.value)} className={inputClass}>
                  {isAdmin ? <option value="all">Todos os colaboradores</option> : <option value="all" disabled>Escolha um colaborador da sua loja</option>}
                  {people.map((person) => (
                    <option key={person.id} value={person.id}>
                      {person.full_name} — {person.email}
                    </option>
                  ))}
                </select>
              </label>

              <button type="submit" disabled={saving} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 text-sm font-bold text-white hover:bg-brand-strong disabled:opacity-60">
                <Send size={16} aria-hidden="true" /> {saving ? 'Enviando...' : 'Enviar aviso'}
              </button>
            </form>
          )}
        </Card>

        <Card>
          <CardTitle>Avisos enviados</CardTitle>
          {loading ? (
            <LoadingBlock />
          ) : notices.length === 0 ? (
            <EmptyState title="Nenhum aviso enviado ainda" />
          ) : (
            <ul className="divide-y divide-line">
              {notices.map((notice) => (
                <li key={notice.id} className="flex items-start justify-between gap-4 py-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-ink">{notice.title}</p>
                      <Badge tone={notice.user_id ? 'neutral' : 'brand'}>{personName(notice.user_id)}</Badge>
                    </div>
                    {notice.body && <p className="mt-1 text-sm text-ink-muted">{notice.body}</p>}
                    <p className="mt-1 text-xs text-ink-faint">{formatDate(notice.created_at)}</p>
                  </div>
                  {(profile?.role === 'admin' || notice.created_by === profile?.id) && (
                    <button type="button" onClick={() => handleDelete(notice)} className="rounded-lg p-2 text-ink-muted hover:bg-red-50 hover:text-red-700" aria-label={`Excluir aviso ${notice.title}`}>
                      <Trash2 size={16} aria-hidden="true" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </PageContainer>
  );
}
