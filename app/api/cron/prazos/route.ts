import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '../../../../lib/supabaseAdmin';

/**
 * Lembrete diário de prazo por e-mail (v3.3).
 * Chamado pela Vercel Schedules todo dia às 9h (ver vercel.json).
 *
 * Envia para o colaborador ativo cujos cursos não aprovados vencem
 * em 7, 3 ou 1 dia, vencem hoje ou venceram ontem. Um e-mail por pessoa,
 * listando os cursos. Não repete no mesmo dia (enrollments.last_reminder_on).
 *
 * Variáveis na Vercel: CRON_SECRET, RESEND_API_KEY, EMAIL_FROM, NEXT_PUBLIC_APP_URL.
 */

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

const REMIND_DAYS = new Set([7, 3, 1, 0, -1]);
const TIME_ZONE = 'America/Sao_Paulo';

type Row = {
  id: string;
  user_id: string;
  due_date: string;
  status: string | null;
  last_reminder_on: string | null;
  profiles: { full_name: string; email: string; is_active: boolean | null; situation: string | null } | null;
  courses: { title: string; slug: string } | null;
};

function todayInBrazil() {
  // AAAA-MM-DD no fuso de São Paulo
  return new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }).format(new Date());
}

function daysBetween(from: string, to: string) {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

function formatBr(date: string) {
  const [y, m, d] = date.split('-');
  return `${d}/${m}/${y}`;
}

function describe(days: number) {
  if (days < 0) return 'venceu ontem';
  if (days === 0) return 'vence hoje';
  if (days === 1) return 'vence amanhã';
  return `vence em ${days} dias`;
}

function isActive(profile: Row['profiles']) {
  if (!profile) return false;
  const situation = String(profile.situation || '').toLowerCase();
  return profile.is_active !== false && !['inactive', 'inativo', 'blocked', 'bloqueado'].includes(situation);
}

async function sendEmail(to: string, subject: string, html: string) {
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [to], subject, html }),
  });

  if (!response.ok) {
    throw new Error(`Resend ${response.status}: ${(await response.text()).slice(0, 200)}`);
  }
}

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return new NextResponse('Unauthorized', { status: 401 });
  }

  if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM) {
    return NextResponse.json({ ok: false, skipped: 'RESEND_API_KEY ou EMAIL_FROM não configurados' });
  }

  const today = todayInBrazil();
  const from = new Date(Date.parse(`${today}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
  const until = new Date(Date.parse(`${today}T00:00:00Z`) + 7 * 86_400_000).toISOString().slice(0, 10);

  const { data, error } = await supabaseAdmin
    .from('enrollments')
    .select('id, user_id, due_date, status, last_reminder_on, profiles(full_name, email, is_active, situation), courses(title, slug)')
    .gte('due_date', from)
    .lte('due_date', until)
    .neq('status', 'approved');

  if (error) {
    console.error('[cron/prazos] consulta', error.message);
    return NextResponse.json({ ok: false, error: 'Falha ao consultar matrículas' }, { status: 500 });
  }

  // Agrupa por colaborador
  const byUser = new Map<string, { profile: NonNullable<Row['profiles']>; items: { row: Row; days: number }[] }>();
  for (const row of (data || []) as unknown as Row[]) {
    const days = daysBetween(today, row.due_date);
    if (!REMIND_DAYS.has(days) || row.last_reminder_on === today || !row.courses || !isActive(row.profiles)) continue;
    const entry = byUser.get(row.user_id) || { profile: row.profiles!, items: [] };
    entry.items.push({ row, days });
    byUser.set(row.user_id, entry);
  }

  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || '').replace(/\/$/, '');
  let sent = 0;
  let failed = 0;

  for (const { profile, items } of byUser.values()) {
    items.sort((a, b) => a.days - b.days);
    const firstName = escapeHtml(profile.full_name.split(' ')[0] || 'colaborador');
    const list = items
      .map(({ row, days }) => {
        const link = appUrl ? `${appUrl}/cursos/${encodeURIComponent(row.courses!.slug)}` : '';
        const title = escapeHtml(row.courses!.title);
        return `<li style="margin:0 0 10px"><strong>${link ? `<a href="${link}" style="color:#27408d">${title}</a>` : title}</strong><br><span style="color:${days < 0 ? '#b42318' : '#686b72'}">${describe(days)} · prazo ${formatBr(row.due_date)}</span></li>`;
      })
      .join('');

    const overdue = items.some((item) => item.days < 0);
    const subject = overdue
      ? 'Faculdade Nacar: você tem treinamento com prazo vencido'
      : `Faculdade Nacar: treinamento ${describe(items[0].days)}`;

    const html = `<div style="font-family:Arial,Helvetica,sans-serif;color:#35363a;max-width:560px">
<div style="background:#27408d;color:#fff;padding:18px 22px;border-radius:12px 12px 0 0"><strong style="font-size:18px">Faculdade Nacar</strong></div>
<div style="border:1px solid #dde2ec;border-top:0;padding:22px;border-radius:0 0 12px 12px">
<p>Olá, ${firstName}!</p>
<p>Este é um lembrete dos seus treinamentos obrigatórios:</p>
<ul style="padding-left:18px">${list}</ul>
${appUrl ? `<p><a href="${appUrl}" style="display:inline-block;background:#27408d;color:#fff;padding:12px 18px;border-radius:10px;text-decoration:none;font-weight:bold">Acessar a Faculdade Nacar</a></p>` : ''}
<p style="color:#686b72;font-size:12px">Mensagem automática do Grupo Nacar. Dúvidas? Fale com o gestor da sua loja.</p>
</div></div>`;

    try {
      await sendEmail(profile.email, subject, html);
      await supabaseAdmin
        .from('enrollments')
        .update({ last_reminder_on: today })
        .in('id', items.map((item) => item.row.id));
      sent += 1;
    } catch (sendError) {
      failed += 1;
      console.error('[cron/prazos] envio', profile.email, sendError);
    }
  }

  return NextResponse.json({ ok: true, date: today, people: byUser.size, sent, failed });
}
