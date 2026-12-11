'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, CalendarClock, CheckCheck, Megaphone, BookOpen } from 'lucide-react';
import { supabase } from '../lib/supabaseClient';
import { getCurrentUserId } from '../lib/auth';
import { daysUntil, formatDate } from '../lib/format';

type NotificationRow = {
  id: string;
  title: string;
  body: string | null;
  link: string | null;
  kind: string;
  created_at: string;
};

type DeadlineRow = {
  id: string;
  due_date: string;
  status: string;
  courses: { title: string; slug: string } | { title: string; slug: string }[] | null;
};

type Item = {
  key: string;
  title: string;
  body: string | null;
  link: string | null;
  kind: string;
  date: string;
  unread: boolean;
  notificationId?: string;
};

function safeLink(link: string | null) {
  return link && /^\/[A-Za-z0-9/_?=&%.-]*$/.test(link) ? link : null;
}

function KindIcon({ kind }: { kind: string }) {
  if (kind === 'deadline') return <CalendarClock size={16} className="text-accent" aria-hidden="true" />;
  if (kind === 'announcement') return <Megaphone size={16} className="text-brand" aria-hidden="true" />;
  return <BookOpen size={16} className="text-brand" aria-hidden="true" />;
}

export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Item[]>([]);
  const panelRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    const userId = await getCurrentUserId();
    if (!userId) return;

    const [notificationsResult, readsResult, deadlinesResult] = await Promise.all([
      supabase
        .from('notifications')
        .select('id, title, body, link, kind, created_at')
        .or(`user_id.eq.${userId},user_id.is.null`)
        .order('created_at', { ascending: false })
        .limit(20),
      supabase.from('notification_reads').select('notification_id').eq('user_id', userId),
      supabase
        .from('enrollments')
        .select('id, due_date, status, courses(title, slug)')
        .eq('user_id', userId)
        .not('due_date', 'is', null)
        .not('status', 'in', '(approved)'),
    ]);

    const readIds = new Set((readsResult.data || []).map((row) => row.notification_id as string));

    const deadlineItems: Item[] = ((deadlinesResult.data || []) as DeadlineRow[])
      .map((row) => {
        const days = daysUntil(row.due_date);
        const course = Array.isArray(row.courses) ? row.courses[0] : row.courses;
        if (days === null || days > 7 || !course) return null;

        return {
          key: `deadline-${row.id}`,
          title: days < 0 ? `Prazo vencido: ${course.title}` : `Prazo em ${days === 0 ? 'hoje' : `${days} dia(s)`}: ${course.title}`,
          body: `Concluir até ${formatDate(row.due_date)}.`,
          link: `/cursos/${course.slug}`,
          kind: 'deadline',
          date: row.due_date,
          unread: true,
        } satisfies Item;
      })
      .filter(Boolean) as Item[];

    const notificationItems: Item[] = ((notificationsResult.data || []) as NotificationRow[]).map((row) => ({
      key: row.id,
      notificationId: row.id,
      title: row.title,
      body: row.body,
      link: safeLink(row.link),
      kind: row.kind,
      date: row.created_at,
      unread: !readIds.has(row.id),
    }));

    setItems([...deadlineItems, ...notificationItems]);
  }, []);

  useEffect(() => {
    load();
    const timer = window.setInterval(load, 120_000);
    return () => window.clearInterval(timer);
  }, [load]);

  useEffect(() => {
    if (!open) return;

    function onClick(event: MouseEvent) {
      if (panelRef.current && !panelRef.current.contains(event.target as Node)) setOpen(false);
    }

    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false);
    }

    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const unreadCount = items.filter((item) => item.unread).length;

  async function markAllRead() {
    const userId = await getCurrentUserId();
    const unreadIds = items.filter((item) => item.unread && item.notificationId).map((item) => item.notificationId!);
    if (!userId || unreadIds.length === 0) return;

    await supabase
      .from('notification_reads')
      .upsert(unreadIds.map((id) => ({ notification_id: id, user_id: userId })), {
        onConflict: 'notification_id,user_id',
        ignoreDuplicates: true,
      });

    setItems((current) => current.map((item) => (item.notificationId ? { ...item, unread: false } : item)));
  }

  return (
    <div className="relative" ref={panelRef}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-surface text-brand transition hover:border-brand"
        aria-label={unreadCount > 0 ? `Notificações: ${unreadCount} não lidas` : 'Notificações'}
        aria-expanded={open}
      >
        <Bell size={18} aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1 text-[11px] font-bold text-ink">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-[min(92vw,380px)] overflow-hidden rounded-2xl border border-line bg-surface shadow-xl">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <p className="font-bold text-ink">Notificações</p>
            {items.some((item) => item.unread && item.notificationId) && (
              <button
                type="button"
                onClick={markAllRead}
                className="flex items-center gap-1 text-xs font-semibold text-brand hover:underline"
              >
                <CheckCheck size={14} aria-hidden="true" />
                Marcar como lidas
              </button>
            )}
          </div>

          <ul className="max-h-[60vh] divide-y divide-line overflow-y-auto">
            {items.length === 0 && (
              <li className="px-4 py-8 text-center text-sm text-ink-muted">Nenhuma notificação por enquanto.</li>
            )}

            {items.map((item) => {
              const content = (
                <div className="flex gap-3 px-4 py-3">
                  <span className="mt-0.5">
                    <KindIcon kind={item.kind} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={`block text-sm ${item.unread ? 'font-bold text-ink' : 'text-ink-soft'}`}>
                      {item.title}
                    </span>
                    {item.body && <span className="mt-0.5 block text-xs text-ink-muted">{item.body}</span>}
                    {item.kind !== 'deadline' && (
                      <span className="mt-1 block text-[11px] text-ink-faint">{formatDate(item.date)}</span>
                    )}
                  </span>
                  {item.unread && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-accent" aria-hidden="true" />}
                </div>
              );

              return (
                <li key={item.key} className="hover:bg-surface-muted">
                  {item.link ? <a href={item.link}>{content}</a> : content}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
