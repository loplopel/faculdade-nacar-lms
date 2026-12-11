'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Megaphone,
  PlayCircle,
  Route,
  Target,
} from 'lucide-react';
import { supabase } from '../lib/supabaseClient';
import { canAccessAdmin, getCurrentProfile, type CurrentProfile } from '../lib/auth';
import { daysUntil, formatDate, percent } from '../lib/format';
import {
  Badge,
  Card,
  CardTitle,
  EmptyState,
  LinkButton,
  LoadingBlock,
  PageContainer,
  ProgressBar,
  StatTile,
  enrollmentStatusLabel,
  enrollmentStatusTone,
} from '../components/ui';

type CourseInfo = { id: string; title: string; slug: string; description: string | null; is_required: boolean | null };

type Enrollment = {
  id: string;
  course_id: string;
  status: string | null;
  progress: number | null;
  due_date?: string | null;
  courses: CourseInfo | CourseInfo[] | null;
};

type Lesson = { id: string; course_id: string; title: string; order_index: number | null };
type Exam = { id: string; course_id: string; title: string };
type PathCourse = { course_id: string; training_paths: { name: string; is_active: boolean | null } | { name: string; is_active: boolean | null }[] | null };
type Notice = { id: string; title: string; body: string | null; link: string | null; created_at: string };

type CourseCard = {
  enrollment: Enrollment;
  course: CourseInfo;
  totalLessons: number;
  doneLessons: number;
  progress: number;
  nextLesson: Lesson | null;
  exam: Exam | null;
  dueIn: number | null;
  required: boolean;
  pathName: string | null;
};

const one = <T,>(value: T | T[] | null | undefined) => (Array.isArray(value) ? value[0] ?? null : value ?? null);

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Bom dia';
  if (hour < 18) return 'Boa tarde';
  return 'Boa noite';
}

export default function StudentHomePage() {
  const [profile, setProfile] = useState<CurrentProfile | null>(null);
  const [cards, setCards] = useState<CourseCard[]>([]);
  const [certificates, setCertificates] = useState(0);
  const [averageScore, setAverageScore] = useState<number | null>(null);
  const [notices, setNotices] = useState<Notice[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      const current = await getCurrentProfile();
      if (!current) {
        window.location.href = '/login';
        return;
      }
      setProfile(current);

      // due_date existe a partir da v3.1; se a coluna ainda não existir, refaz sem ela.
      let enrollmentsResult: { data: unknown; error: { message: string } | null } = await supabase
        .from('enrollments')
        .select('id, course_id, status, progress, due_date, courses(id, title, slug, description, is_required)')
        .eq('user_id', current.id);

      if (enrollmentsResult.error) {
        enrollmentsResult = await supabase
          .from('enrollments')
          .select('id, course_id, status, progress, courses(id, title, slug, description, is_required)')
          .eq('user_id', current.id);
      }

      const enrollments = (enrollmentsResult.data || []) as Enrollment[];
      const courseIds = enrollments.map((item) => item.course_id);

      const [lessonsResult, progressResult, examsResult, pathsResult, certificatesResult, attemptsResult, noticesResult] =
        await Promise.all([
          courseIds.length
            ? supabase.from('lessons').select('id, course_id, title, order_index').in('course_id', courseIds).order('order_index')
            : Promise.resolve({ data: [] as Lesson[] }),
          supabase.from('lesson_progress').select('lesson_id').eq('user_id', current.id).eq('is_completed', true),
          courseIds.length
            ? supabase.from('exams').select('id, course_id, title').in('course_id', courseIds).eq('is_active', true)
            : Promise.resolve({ data: [] as Exam[] }),
          courseIds.length
            ? supabase.from('training_path_courses').select('course_id, training_paths(name, is_active)').in('course_id', courseIds)
            : Promise.resolve({ data: [] as PathCourse[] }),
          supabase.from('certificates').select('id', { count: 'exact', head: true }).eq('user_id', current.id),
          supabase.from('exam_attempts').select('score').eq('user_id', current.id).in('status', ['passed', 'failed']),
          supabase
            .from('notifications')
            .select('id, title, body, link, created_at')
            .or(`user_id.eq.${current.id},user_id.is.null`)
            .order('created_at', { ascending: false })
            .limit(3),
        ]);

      const lessons = (lessonsResult.data || []) as Lesson[];
      const done = new Set(((progressResult.data || []) as { lesson_id: string }[]).map((row) => row.lesson_id));
      const exams = (examsResult.data || []) as Exam[];
      const pathByCourse = new Map<string, string>();
      ((pathsResult.data || []) as PathCourse[]).forEach((row) => {
        const path = one(row.training_paths);
        if (path && path.is_active !== false && !pathByCourse.has(row.course_id)) pathByCourse.set(row.course_id, path.name);
      });

      const built: CourseCard[] = enrollments
        .map((enrollment) => {
          const course = one(enrollment.courses);
          if (!course) return null;
          const courseLessons = lessons.filter((lesson) => lesson.course_id === enrollment.course_id);
          const doneLessons = courseLessons.filter((lesson) => done.has(lesson.id)).length;
          const progress =
            enrollment.status === 'approved' ? 100 : courseLessons.length ? percent(doneLessons, courseLessons.length) : Number(enrollment.progress || 0);

          return {
            enrollment,
            course,
            totalLessons: courseLessons.length,
            doneLessons,
            progress,
            nextLesson: courseLessons.find((lesson) => !done.has(lesson.id)) || null,
            exam: exams.find((exam) => exam.course_id === enrollment.course_id) || null,
            dueIn: enrollment.status === 'approved' ? null : daysUntil(enrollment.due_date),
            required: Boolean(course.is_required) || pathByCourse.has(enrollment.course_id),
            pathName: pathByCourse.get(enrollment.course_id) || null,
          } satisfies CourseCard;
        })
        .filter(Boolean) as CourseCard[];

      const scores = ((attemptsResult.data || []) as { score: number | null }[]).map((row) => Number(row.score || 0));

      setCards(built);
      setCertificates(certificatesResult.count || 0);
      setAverageScore(scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null);
      setNotices((noticesResult.data || []) as Notice[]);
      setLoading(false);
    }

    load();
  }, []);

  const active = useMemo(() => cards.filter((card) => card.enrollment.status !== 'approved'), [cards]);
  const approved = cards.length - active.length;
  const overallProgress = cards.length ? Math.round(cards.reduce((sum, card) => sum + card.progress, 0) / cards.length) : 0;

  const pending = useMemo(() => {
    const items: { key: string; icon: typeof AlertTriangle; tone: 'red' | 'accent' | 'brand'; title: string; detail: string; href: string }[] = [];

    active.forEach((card) => {
      if (card.dueIn !== null && card.dueIn < 0) {
        items.push({ key: `late-${card.course.id}`, icon: AlertTriangle, tone: 'red', title: `Prazo vencido: ${card.course.title}`, detail: `Venceu em ${formatDate(card.enrollment.due_date)}`, href: `/cursos/${card.course.slug}` });
      } else if (card.dueIn !== null && card.dueIn <= 7) {
        items.push({ key: `soon-${card.course.id}`, icon: CalendarClock, tone: 'accent', title: `Vence ${card.dueIn === 0 ? 'hoje' : `em ${card.dueIn} dia(s)`}: ${card.course.title}`, detail: `Concluir até ${formatDate(card.enrollment.due_date)}`, href: `/cursos/${card.course.slug}` });
      }

      if (card.exam && card.totalLessons > 0 && card.doneLessons >= card.totalLessons && card.enrollment.status !== 'failed') {
        items.push({ key: `exam-${card.course.id}`, icon: ClipboardCheck, tone: 'brand', title: `Prova liberada: ${card.course.title}`, detail: 'Você concluiu todas as aulas.', href: `/provas/${card.exam.id}` });
      }
    });

    return items;
  }, [active]);

  const continueCards = useMemo(
    () =>
      [...active]
        .filter((card) => card.nextLesson)
        .sort((a, b) => (a.dueIn ?? 9999) - (b.dueIn ?? 9999) || b.progress - a.progress)
        .slice(0, 3),
    [active],
  );

  const requiredCards = useMemo(() => cards.filter((card) => card.required), [cards]);
  const firstName = (profile?.full_name || '').split(' ')[0] || 'colaborador';

  return (
    <PageContainer>
      <section className="relative mb-8 overflow-hidden rounded-3xl bg-brand p-6 text-white shadow-sm sm:p-8">
        <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-white/5" aria-hidden="true" />
        <div className="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-white/75">Faculdade Nacar</p>
            <h1 className="mt-2 text-3xl font-bold md:text-4xl">
              {greeting()}, {firstName}!
            </h1>
            <p className="mt-2 max-w-xl text-white/85">
              {loading
                ? 'Carregando seus treinamentos...'
                : active.length
                  ? `Você tem ${active.length} curso(s) em andamento${pending.length ? ` e ${pending.length} pendência(s)` : ''}.`
                  : 'Você está em dia com seus treinamentos.'}
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              {continueCards[0]?.nextLesson ? (
                <a
                  href={`/cursos/${continueCards[0].course.slug}/aulas/${continueCards[0].nextLesson.id}`}
                  className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-brand hover:bg-brand-soft"
                >
                  <PlayCircle size={18} aria-hidden="true" />
                  Continuar estudando
                </a>
              ) : (
                <a href="/cursos" className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-brand hover:bg-brand-soft">
                  <BookOpen size={18} aria-hidden="true" />
                  Ver meus cursos
                </a>
              )}
              {canAccessAdmin(profile?.role) && (
                <a href="/admin" className="inline-flex items-center gap-2 rounded-xl border border-white/30 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/10">
                  Painel administrativo
                </a>
              )}
            </div>
          </div>

          <div className="w-full max-w-xs rounded-2xl bg-white/10 p-5">
            <p className="text-sm text-white/80">Progresso geral</p>
            <p className="mt-1 text-4xl font-bold">{overallProgress}%</p>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/20">
              <div className="h-full rounded-full bg-accent" style={{ width: `${overallProgress}%` }} />
            </div>
            <p className="mt-2 text-xs text-white/75">
              {approved} de {cards.length} curso(s) aprovados
            </p>
          </div>
        </div>
      </section>

      {loading ? (
        <LoadingBlock />
      ) : (
        <>
          <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatTile label="Em andamento" value={active.length} icon={BookOpen} />
            <StatTile label="Aprovados" value={approved} icon={CheckCircle2} tone="green" />
            <StatTile label="Média nas provas" value={averageScore === null ? '—' : `${averageScore}%`} icon={Target} tone="accent" />
            <StatTile label="Certificados" value={certificates} icon={Award} tone="brand" />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
            <div className="min-w-0 space-y-6">
              <Card>
                <CardTitle action={<a href="/cursos" className="text-sm font-semibold text-brand hover:underline">Todos os cursos</a>}>
                  Continue de onde parou
                </CardTitle>

                {continueCards.length === 0 ? (
                  <EmptyState title="Nenhuma aula pendente" description="Quando um curso for liberado para você, ele aparece aqui." />
                ) : (
                  <ul className="space-y-3">
                    {continueCards.map((card) => (
                      <li key={card.course.id} className="rounded-xl border border-line p-4">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-bold text-ink">{card.course.title}</p>
                              {card.required && <Badge tone="accent">Obrigatório</Badge>}
                            </div>
                            <p className="mt-1 truncate text-sm text-ink-muted">Próxima aula: {card.nextLesson?.title}</p>
                          </div>
                          <a
                            href={`/cursos/${card.course.slug}/aulas/${card.nextLesson?.id}`}
                            className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-strong"
                          >
                            Continuar <ArrowRight size={16} aria-hidden="true" />
                          </a>
                        </div>
                        <div className="mt-3 flex items-center gap-3">
                          <ProgressBar value={card.progress} />
                          <span className="w-24 shrink-0 text-right text-xs text-ink-muted">
                            {card.doneLessons}/{card.totalLessons} aulas
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>

              <Card>
                <CardTitle>
                  <span className="inline-flex items-center gap-2">
                    <Route size={18} className="text-accent" aria-hidden="true" />
                    Trilha obrigatória
                  </span>
                </CardTitle>

                {requiredCards.length === 0 ? (
                  <EmptyState title="Nenhum curso obrigatório no momento" />
                ) : (
                  <div className="mobile-scroll">
                    <table className="w-full min-w-[520px] text-left text-sm">
                      <thead className="text-xs uppercase tracking-wide text-ink-muted">
                        <tr>
                          <th className="pb-2 font-semibold">Curso</th>
                          <th className="pb-2 font-semibold">Situação</th>
                          <th className="pb-2 font-semibold">Prazo</th>
                          <th className="w-32 pb-2 font-semibold">Progresso</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {requiredCards.map((card) => (
                          <tr key={card.course.id}>
                            <td className="py-3 pr-3">
                              <a href={`/cursos/${card.course.slug}`} className="font-semibold text-ink hover:text-brand">
                                {card.course.title}
                              </a>
                              {card.pathName && <p className="text-xs text-ink-muted">{card.pathName}</p>}
                            </td>
                            <td className="py-3 pr-3">
                              <Badge tone={enrollmentStatusTone[card.enrollment.status || 'not_started'] || 'neutral'}>
                                {enrollmentStatusLabel[card.enrollment.status || 'not_started'] || 'Não iniciado'}
                              </Badge>
                            </td>
                            <td className={`py-3 pr-3 ${card.dueIn !== null && card.dueIn < 0 ? 'font-semibold text-red-700' : 'text-ink-soft'}`}>
                              {card.enrollment.due_date ? formatDate(card.enrollment.due_date) : '—'}
                            </td>
                            <td className="py-3">
                              <ProgressBar value={card.progress} tone={card.progress >= 100 ? 'green' : 'accent'} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>
            </div>

            <aside className="min-w-0 space-y-6">
              <Card>
                <CardTitle>Pendências</CardTitle>
                {pending.length === 0 ? (
                  <p className="flex items-center gap-2 text-sm text-green-700">
                    <CheckCircle2 size={18} aria-hidden="true" /> Nenhuma pendência. Bom trabalho!
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {pending.slice(0, 6).map(({ key, icon: Icon, tone, title, detail, href }) => (
                      <li key={key}>
                        <a href={href} className="flex gap-3 rounded-xl p-3 hover:bg-surface-muted">
                          <Icon
                            size={18}
                            aria-hidden="true"
                            className={`mt-0.5 shrink-0 ${tone === 'red' ? 'text-red-600' : tone === 'accent' ? 'text-accent' : 'text-brand'}`}
                          />
                          <span>
                            <span className="block text-sm font-semibold text-ink">{title}</span>
                            <span className="block text-xs text-ink-muted">{detail}</span>
                          </span>
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
                {pending.length > 6 && (
                  <p className="mt-2 text-xs text-ink-muted">+ {pending.length - 6} pendência(s). Veja todas em Meus cursos.</p>
                )}
              </Card>

              <Card>
                <CardTitle>Avisos</CardTitle>
                {notices.length === 0 ? (
                  <p className="text-sm text-ink-muted">Nenhum aviso recente.</p>
                ) : (
                  <ul className="space-y-3">
                    {notices.map((notice) => (
                      <li key={notice.id} className="flex gap-3">
                        <Megaphone size={16} className="mt-0.5 shrink-0 text-brand" aria-hidden="true" />
                        <div>
                          <p className="text-sm font-semibold text-ink">{notice.title}</p>
                          {notice.body && <p className="text-xs text-ink-muted">{notice.body}</p>}
                          <p className="mt-0.5 text-[11px] text-ink-faint">{formatDate(notice.created_at)}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>

              <Card>
                <CardTitle>Atalhos</CardTitle>
                <div className="grid gap-2">
                  <LinkButton href="/provas" variant="secondary"><ClipboardCheck size={16} aria-hidden="true" /> Provas e notas</LinkButton>
                  <LinkButton href="/certificados" variant="secondary"><Award size={16} aria-hidden="true" /> Meus certificados</LinkButton>
                  <LinkButton href="/biblioteca" variant="secondary"><BookOpen size={16} aria-hidden="true" /> Biblioteca</LinkButton>
                </div>
              </Card>
            </aside>
          </div>
        </>
      )}
    </PageContainer>
  );
}
