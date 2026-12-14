'use client';

import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Award, CheckCircle2, Download, GraduationCap, Target, Trophy, Users } from 'lucide-react';
import { supabase } from '../../../lib/supabaseClient';
import { canAccessAdmin, getCurrentProfile } from '../../../lib/auth';
import { daysUntil, downloadCsv, formatDate, percent } from '../../../lib/format';
import {
  Alert,
  Badge,
  Card,
  CardTitle,
  EmptyState,
  LoadingBlock,
  PageContainer,
  PageHeader,
  ProgressBar,
  StatTile,
  enrollmentStatusLabel,
  enrollmentStatusTone,
} from '../../../components/ui';

type Named = { id: string; name: string };
type Profile = {
  id: string;
  full_name: string;
  email: string;
  role: string;
  position: string | null;
  store_id: string | null;
  position_id: string | null;
  group_id: string | null;
  is_active: boolean | null;
  situation: string | null;
};
type Course = { id: string; title: string; slug: string; is_required: boolean | null };
type Enrollment = {
  id: string;
  user_id: string;
  course_id: string;
  status: string | null;
  progress: number | null;
  due_date?: string | null;
  completed_at: string | null;
  created_at: string | null;
};
type Attempt = { user_id: string; course_id: string | null; score: number | null; status: string | null };
type Certificate = { user_id: string; course_id: string };

type Row = {
  enrollment: Enrollment;
  profile: Profile;
  course: Course;
  store: string;
  position: string;
  group: string;
  overdueDays: number | null;
};

type Dimension = 'store' | 'position' | 'group' | 'course';

const dimensionLabel: Record<Dimension, string> = {
  store: 'Loja',
  position: 'Cargo',
  group: 'Grupo',
  course: 'Curso',
};

const PAGE_SIZE = 50;

function isActive(profile: Profile) {
  const situation = String(profile.situation || '').toLowerCase();
  return profile.is_active !== false && !['inactive', 'inativo', 'blocked', 'bloqueado'].includes(situation);
}

function avg(values: number[]) {
  return values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : null;
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

export default function ExecutiveReportsPage() {
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [stores, setStores] = useState<Named[]>([]);
  const [positions, setPositions] = useState<Named[]>([]);
  const [groups, setGroups] = useState<Named[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [hasDueDates, setHasDueDates] = useState(true);

  const [search, setSearch] = useState('');
  const [storeFilter, setStoreFilter] = useState('all');
  const [positionFilter, setPositionFilter] = useState('all');
  const [groupFilter, setGroupFilter] = useState('all');
  const [courseFilter, setCourseFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [dimension, setDimension] = useState<Dimension>('store');
  const [page, setPage] = useState(0);

  useEffect(() => {
    async function load() {
      const current = await getCurrentProfile();
      if (!current) {
        window.location.href = '/login';
        return;
      }
      if (!canAccessAdmin(current.role)) {
        setErrorMessage('Você não tem permissão para ver relatórios.');
        setLoading(false);
        return;
      }

      let enrollmentsResult: { data: unknown; error: { message: string } | null } = await supabase
        .from('enrollments')
        .select('id, user_id, course_id, status, progress, due_date, completed_at, created_at');

      if (enrollmentsResult.error) {
        setHasDueDates(false);
        enrollmentsResult = await supabase
          .from('enrollments')
          .select('id, user_id, course_id, status, progress, completed_at, created_at');
      }

      const [profilesResult, coursesResult, storesResult, positionsResult, groupsResult, attemptsResult, certificatesResult] =
        await Promise.all([
          supabase
            .from('profiles')
            .select('id, full_name, email, role, position, store_id, position_id, group_id, is_active, situation')
            .order('full_name'),
          supabase.from('courses').select('id, title, slug, is_required').order('title'),
          supabase.from('stores').select('id, name').order('name'),
          supabase.from('positions').select('id, name').order('name'),
          supabase.from('user_groups').select('id, name').order('name'),
          supabase.from('exam_attempts').select('user_id, course_id, score, status').in('status', ['passed', 'failed']),
          supabase.from('certificates').select('user_id, course_id'),
        ]);

      const firstError = enrollmentsResult.error || profilesResult.error || coursesResult.error || attemptsResult.error;
      if (firstError) {
        console.error(firstError);
        setErrorMessage('Não foi possível carregar os relatórios. Tente novamente.');
        setLoading(false);
        return;
      }

      setEnrollments((enrollmentsResult.data || []) as Enrollment[]);
      setProfiles((profilesResult.data || []) as Profile[]);
      setCourses((coursesResult.data || []) as Course[]);
      setStores((storesResult.data || []) as Named[]);
      setPositions((positionsResult.data || []) as Named[]);
      setGroups((groupsResult.data || []) as Named[]);
      setAttempts((attemptsResult.data || []) as Attempt[]);
      setCertificates((certificatesResult.data || []) as Certificate[]);
      setLoading(false);
    }

    load();
  }, []);

  const lookups = useMemo(() => {
    const byId = <T extends { id: string }>(items: T[]) => new Map(items.map((item) => [item.id, item]));
    return {
      profile: byId(profiles),
      course: byId(courses),
      store: byId(stores),
      position: byId(positions),
      group: byId(groups),
    };
  }, [profiles, courses, stores, positions, groups]);

  const allRows = useMemo<Row[]>(() => {
    const now = today();
    return enrollments
      .map((enrollment) => {
        const profile = lookups.profile.get(enrollment.user_id);
        const course = lookups.course.get(enrollment.course_id);
        if (!profile || !course) return null;
        const overdue =
          enrollment.due_date && enrollment.status !== 'approved' && enrollment.due_date < now
            ? -(daysUntil(enrollment.due_date) || 0)
            : null;
        return {
          enrollment,
          profile,
          course,
          store: (profile.store_id && lookups.store.get(profile.store_id)?.name) || 'Sem loja',
          position: (profile.position_id && lookups.position.get(profile.position_id)?.name) || profile.position || 'Sem cargo',
          group: (profile.group_id && lookups.group.get(profile.group_id)?.name) || 'Sem grupo',
          overdueDays: overdue,
        } satisfies Row;
      })
      .filter(Boolean) as Row[];
  }, [enrollments, lookups]);

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    return allRows.filter((row) => {
      if (storeFilter !== 'all' && row.profile.store_id !== storeFilter) return false;
      if (positionFilter !== 'all' && row.profile.position_id !== positionFilter) return false;
      if (groupFilter !== 'all' && row.profile.group_id !== groupFilter) return false;
      if (courseFilter !== 'all' && row.course.id !== courseFilter) return false;
      if (statusFilter === 'overdue' && row.overdueDays === null) return false;
      if (statusFilter !== 'all' && statusFilter !== 'overdue' && (row.enrollment.status || 'not_started') !== statusFilter) return false;
      if (term && !`${row.profile.full_name} ${row.profile.email} ${row.course.title}`.toLowerCase().includes(term)) return false;
      return true;
    });
  }, [allRows, search, storeFilter, positionFilter, groupFilter, courseFilter, statusFilter]);

  useEffect(() => setPage(0), [search, storeFilter, positionFilter, groupFilter, courseFilter, statusFilter]);

  const scoreKey = (userId: string, courseId: string | null) => `${userId}:${courseId}`;
  const bestScore = useMemo(() => {
    const map = new Map<string, number>();
    attempts.forEach((attempt) => {
      const key = scoreKey(attempt.user_id, attempt.course_id);
      map.set(key, Math.max(map.get(key) ?? 0, Number(attempt.score || 0)));
    });
    return map;
  }, [attempts]);

  const kpis = useMemo(() => {
    const userIds = new Set(rows.map((row) => row.profile.id));
    const approved = rows.filter((row) => row.enrollment.status === 'approved').length;
    const overdue = rows.filter((row) => row.overdueDays !== null).length;
    const scores = rows.map((row) => bestScore.get(scoreKey(row.profile.id, row.course.id))).filter((v): v is number => v !== undefined);
    const certSet = new Set(certificates.map((c) => scoreKey(c.user_id, c.course_id)));
    const certs = rows.filter((row) => certSet.has(scoreKey(row.profile.id, row.course.id))).length;
    return {
      people: userIds.size,
      activePeople: profiles.filter(isActive).length,
      enrollments: rows.length,
      approved,
      completion: percent(approved, rows.length),
      overdue,
      avgScore: avg(scores),
      certificates: certs,
    };
  }, [rows, bestScore, certificates, profiles]);

  const breakdown = useMemo(() => {
    const groupsMap = new Map<string, Row[]>();
    rows.forEach((row) => {
      const key = dimension === 'store' ? row.store : dimension === 'position' ? row.position : dimension === 'group' ? row.group : row.course.title;
      const list = groupsMap.get(key) || [];
      list.push(row);
      groupsMap.set(key, list);
    });

    return Array.from(groupsMap.entries())
      .map(([name, list]) => {
        const approved = list.filter((row) => row.enrollment.status === 'approved').length;
        const scores = list.map((row) => bestScore.get(scoreKey(row.profile.id, row.course.id))).filter((v): v is number => v !== undefined);
        return {
          name,
          people: new Set(list.map((row) => row.profile.id)).size,
          enrollments: list.length,
          approved,
          inProgress: list.filter((row) => ['in_progress', 'completed'].includes(row.enrollment.status || '')).length,
          overdue: list.filter((row) => row.overdueDays !== null).length,
          completion: percent(approved, list.length),
          avgScore: avg(scores),
        };
      })
      .sort((a, b) => b.completion - a.completion || b.approved - a.approved || a.name.localeCompare(b.name));
  }, [rows, dimension, bestScore]);

  const ranking = useMemo(() => {
    const byUser = new Map<string, { profile: Profile; store: string; approved: number; total: number; scores: number[] }>();
    rows.forEach((row) => {
      const entry = byUser.get(row.profile.id) || { profile: row.profile, store: row.store, approved: 0, total: 0, scores: [] };
      entry.total += 1;
      if (row.enrollment.status === 'approved') entry.approved += 1;
      const score = bestScore.get(scoreKey(row.profile.id, row.course.id));
      if (score !== undefined) entry.scores.push(score);
      byUser.set(row.profile.id, entry);
    });
    return Array.from(byUser.values())
      .map((entry) => ({ ...entry, avgScore: avg(entry.scores), completion: percent(entry.approved, entry.total) }))
      .sort((a, b) => b.approved - a.approved || (b.avgScore ?? 0) - (a.avgScore ?? 0))
      .slice(0, 10);
  }, [rows, bestScore]);

  const overdueRows = useMemo(
    () => rows.filter((row) => row.overdueDays !== null).sort((a, b) => (b.overdueDays ?? 0) - (a.overdueDays ?? 0)),
    [rows],
  );

  const pagedRows = rows.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const stamp = today();

  function exportDetail() {
    downloadCsv(
      `faculdade-nacar-matriculas-${stamp}.csv`,
      ['Colaborador', 'E-mail', 'Loja', 'Cargo', 'Grupo', 'Curso', 'Obrigatório', 'Situação', 'Progresso (%)', 'Melhor nota', 'Prazo', 'Dias de atraso', 'Concluído em'],
      rows.map((row) => [
        row.profile.full_name,
        row.profile.email,
        row.store,
        row.position,
        row.group,
        row.course.title,
        row.course.is_required ? 'Sim' : 'Não',
        enrollmentStatusLabel[row.enrollment.status || 'not_started'] || row.enrollment.status,
        Math.round(Number(row.enrollment.progress || 0)),
        bestScore.get(scoreKey(row.profile.id, row.course.id)) ?? '',
        row.enrollment.due_date ? formatDate(row.enrollment.due_date) : '',
        row.overdueDays ?? '',
        row.enrollment.completed_at ? formatDate(row.enrollment.completed_at) : '',
      ]),
    );
  }

  function exportBreakdown() {
    downloadCsv(
      `faculdade-nacar-indicadores-por-${dimensionLabel[dimension].toLowerCase()}-${stamp}.csv`,
      [dimensionLabel[dimension], 'Colaboradores', 'Matrículas', 'Aprovados', 'Em andamento', 'Atrasados', 'Conclusão (%)', 'Média das notas'],
      breakdown.map((item) => [item.name, item.people, item.enrollments, item.approved, item.inProgress, item.overdue, item.completion, item.avgScore ?? '']),
    );
  }

  function exportOverdue() {
    downloadCsv(
      `faculdade-nacar-atrasos-${stamp}.csv`,
      ['Colaborador', 'E-mail', 'Loja', 'Curso', 'Prazo', 'Dias de atraso', 'Situação'],
      overdueRows.map((row) => [
        row.profile.full_name,
        row.profile.email,
        row.store,
        row.course.title,
        formatDate(row.enrollment.due_date),
        row.overdueDays,
        enrollmentStatusLabel[row.enrollment.status || 'not_started'],
      ]),
    );
  }

  const selectClass =
    'w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15';
  const exportButton =
    'inline-flex items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2 text-sm font-semibold text-brand hover:border-brand';

  return (
    <PageContainer>
      <PageHeader
        kicker="Administração"
        title="Relatórios executivos"
        description="Indicadores de conclusão por loja, cargo, grupo e curso, ranking, prazos e exportação para Excel."
        actions={
          <button type="button" onClick={exportDetail} disabled={loading || rows.length === 0} className="inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-strong disabled:opacity-50">
            <Download size={16} aria-hidden="true" /> Exportar matrículas (CSV)
          </button>
        }
      />

      {errorMessage && <Alert>{errorMessage}</Alert>}

      {loading ? (
        <LoadingBlock />
      ) : errorMessage ? null : (
        <div className="space-y-6">
          <Card>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
              <label className="lg:col-span-2">
                <span className="mb-1 block text-xs font-semibold text-ink-muted">Buscar</span>
                <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Nome, e-mail ou curso" className={selectClass} />
              </label>
              <label>
                <span className="mb-1 block text-xs font-semibold text-ink-muted">Loja</span>
                <select value={storeFilter} onChange={(e) => setStoreFilter(e.target.value)} className={selectClass}>
                  <option value="all">Todas</option>
                  {stores.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
              </label>
              <label>
                <span className="mb-1 block text-xs font-semibold text-ink-muted">Cargo</span>
                <select value={positionFilter} onChange={(e) => setPositionFilter(e.target.value)} className={selectClass}>
                  <option value="all">Todos</option>
                  {positions.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
              </label>
              <label>
                <span className="mb-1 block text-xs font-semibold text-ink-muted">Grupo</span>
                <select value={groupFilter} onChange={(e) => setGroupFilter(e.target.value)} className={selectClass}>
                  <option value="all">Todos</option>
                  {groups.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
              </label>
              <label>
                <span className="mb-1 block text-xs font-semibold text-ink-muted">Curso</span>
                <select value={courseFilter} onChange={(e) => setCourseFilter(e.target.value)} className={selectClass}>
                  <option value="all">Todos</option>
                  {courses.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
                </select>
              </label>
            </div>
            <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Filtrar por situação">
              {[
                ['all', 'Todas'],
                ['not_started', 'Não iniciado'],
                ['in_progress', 'Em andamento'],
                ['completed', 'Aulas concluídas'],
                ['approved', 'Aprovado'],
                ['failed', 'Reprovado'],
                ...(hasDueDates ? [['overdue', 'Atrasados']] : []),
              ].map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setStatusFilter(value)}
                  aria-pressed={statusFilter === value}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                    statusFilter === value ? 'bg-brand text-white' : 'bg-surface-muted text-ink-soft hover:bg-brand-soft hover:text-brand'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </Card>

          <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
            <StatTile label="Colaboradores" value={kpis.people} hint={`${kpis.activePeople} ativos no total`} icon={Users} />
            <StatTile label="Matrículas" value={kpis.enrollments} hint={`${kpis.approved} aprovadas`} icon={GraduationCap} />
            <StatTile label="Taxa de conclusão" value={`${kpis.completion}%`} icon={CheckCircle2} tone="green" />
            <StatTile label="Atrasados" value={hasDueDates ? kpis.overdue : '—'} hint={hasDueDates ? 'Prazo vencido e não aprovado' : 'Sem prazos definidos'} icon={AlertTriangle} tone={kpis.overdue ? 'red' : 'neutral'} />
            <StatTile label="Média das notas" value={kpis.avgScore === null ? '—' : `${kpis.avgScore}%`} hint={`${kpis.certificates} certificados`} icon={Target} tone="accent" />
          </div>

          <Card>
            <CardTitle
              action={
                <button type="button" onClick={exportBreakdown} className={exportButton}>
                  <Download size={16} aria-hidden="true" /> CSV
                </button>
              }
            >
              Indicadores por {dimensionLabel[dimension].toLowerCase()}
            </CardTitle>

            <div className="mb-4 inline-flex rounded-xl bg-surface-muted p-1" role="tablist">
              {(Object.keys(dimensionLabel) as Dimension[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={dimension === key}
                  onClick={() => setDimension(key)}
                  className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${dimension === key ? 'bg-surface text-brand shadow-sm' : 'text-ink-muted hover:text-brand'}`}
                >
                  {dimensionLabel[key]}
                </button>
              ))}
            </div>

            {breakdown.length === 0 ? (
              <EmptyState title="Nenhum dado para os filtros escolhidos" />
            ) : (
              <div className="mobile-scroll">
                <table className="w-full min-w-[720px] text-left text-sm">
                  <thead className="text-xs uppercase tracking-wide text-ink-muted">
                    <tr className="border-b border-line">
                      <th className="py-2 pr-3 font-semibold">#</th>
                      <th className="py-2 pr-3 font-semibold">{dimensionLabel[dimension]}</th>
                      <th className="py-2 pr-3 text-right font-semibold">Pessoas</th>
                      <th className="py-2 pr-3 text-right font-semibold">Matrículas</th>
                      <th className="py-2 pr-3 text-right font-semibold">Aprovados</th>
                      <th className="py-2 pr-3 text-right font-semibold">Atrasados</th>
                      <th className="py-2 pr-3 text-right font-semibold">Média</th>
                      <th className="w-48 py-2 font-semibold">Conclusão</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {breakdown.map((item, index) => (
                      <tr key={item.name}>
                        <td className="py-3 pr-3 text-ink-muted">{index + 1}</td>
                        <td className="py-3 pr-3 font-semibold text-ink">{item.name}</td>
                        <td className="py-3 pr-3 text-right">{item.people}</td>
                        <td className="py-3 pr-3 text-right">{item.enrollments}</td>
                        <td className="py-3 pr-3 text-right">{item.approved}</td>
                        <td className={`py-3 pr-3 text-right ${item.overdue ? 'font-semibold text-red-700' : ''}`}>{hasDueDates ? item.overdue : '—'}</td>
                        <td className="py-3 pr-3 text-right">{item.avgScore === null ? '—' : `${item.avgScore}%`}</td>
                        <td className="py-3">
                          <div className="flex items-center gap-2">
                            <ProgressBar value={item.completion} tone={item.completion >= 80 ? 'green' : 'brand'} />
                            <span className="w-10 text-right text-xs font-semibold text-ink">{item.completion}%</span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardTitle>
                <span className="inline-flex items-center gap-2">
                  <Trophy size={18} className="text-accent" aria-hidden="true" /> Ranking de colaboradores
                </span>
              </CardTitle>
              {ranking.length === 0 ? (
                <EmptyState title="Sem dados" />
              ) : (
                <ol className="space-y-2">
                  {ranking.map((entry, index) => (
                    <li key={entry.profile.id} className="flex items-center gap-3 rounded-xl p-2 hover:bg-surface-muted">
                      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${index < 3 ? 'bg-accent text-ink' : 'bg-surface-muted text-ink-muted'}`}>
                        {index + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-ink">{entry.profile.full_name}</p>
                        <p className="truncate text-xs text-ink-muted">{entry.store}</p>
                      </div>
                      <div className="text-right text-xs">
                        <p className="font-semibold text-ink">
                          {entry.approved}/{entry.total} aprovados
                        </p>
                        <p className="text-ink-muted">Média {entry.avgScore === null ? '—' : `${entry.avgScore}%`}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </Card>

            <Card>
              <CardTitle
                action={
                  overdueRows.length > 0 && (
                    <button type="button" onClick={exportOverdue} className={exportButton}>
                      <Download size={16} aria-hidden="true" /> CSV
                    </button>
                  )
                }
              >
                <span className="inline-flex items-center gap-2">
                  <AlertTriangle size={18} className="text-red-600" aria-hidden="true" /> Prazos vencidos
                </span>
              </CardTitle>
              {!hasDueDates ? (
                <EmptyState title="Sem prazos definidos" description="Defina um prazo nas matrículas ou trilhas para acompanhar atrasos aqui." />
              ) : overdueRows.length === 0 ? (
                <EmptyState title="Nenhum atraso" description="Todos os prazos estão em dia." />
              ) : (
                <ul className="max-h-[420px] divide-y divide-line overflow-y-auto">
                  {overdueRows.slice(0, 50).map((row) => (
                    <li key={row.enrollment.id} className="flex items-center justify-between gap-3 py-2.5">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-ink">{row.profile.full_name}</p>
                        <p className="truncate text-xs text-ink-muted">
                          {row.course.title} · {row.store}
                        </p>
                      </div>
                      <Badge tone="red">{row.overdueDays} dia(s)</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          <Card>
            <CardTitle action={<span className="text-sm text-ink-muted">{rows.length} matrícula(s)</span>}>Detalhe das matrículas</CardTitle>
            {rows.length === 0 ? (
              <EmptyState title="Nenhuma matrícula encontrada" />
            ) : (
              <>
                <div className="mobile-scroll">
                  <table className="w-full min-w-[860px] text-left text-sm">
                    <thead className="text-xs uppercase tracking-wide text-ink-muted">
                      <tr className="border-b border-line">
                        <th className="py-2 pr-3 font-semibold">Colaborador</th>
                        <th className="py-2 pr-3 font-semibold">Loja</th>
                        <th className="py-2 pr-3 font-semibold">Curso</th>
                        <th className="py-2 pr-3 font-semibold">Situação</th>
                        <th className="py-2 pr-3 text-right font-semibold">Nota</th>
                        <th className="py-2 pr-3 font-semibold">Prazo</th>
                        <th className="w-36 py-2 font-semibold">Progresso</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {pagedRows.map((row) => {
                        const score = bestScore.get(scoreKey(row.profile.id, row.course.id));
                        return (
                          <tr key={row.enrollment.id}>
                            <td className="py-2.5 pr-3">
                              <p className="font-semibold text-ink">{row.profile.full_name}</p>
                              <p className="text-xs text-ink-muted">{row.position}</p>
                            </td>
                            <td className="py-2.5 pr-3 text-ink-soft">{row.store}</td>
                            <td className="py-2.5 pr-3 text-ink-soft">{row.course.title}</td>
                            <td className="py-2.5 pr-3">
                              <Badge tone={enrollmentStatusTone[row.enrollment.status || 'not_started'] || 'neutral'}>
                                {enrollmentStatusLabel[row.enrollment.status || 'not_started'] || row.enrollment.status}
                              </Badge>
                            </td>
                            <td className="py-2.5 pr-3 text-right">{score === undefined ? '—' : `${score}%`}</td>
                            <td className={`py-2.5 pr-3 ${row.overdueDays !== null ? 'font-semibold text-red-700' : 'text-ink-soft'}`}>
                              {row.enrollment.due_date ? formatDate(row.enrollment.due_date) : '—'}
                            </td>
                            <td className="py-2.5">
                              <ProgressBar value={Number(row.enrollment.progress || 0)} />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                {totalPages > 1 && (
                  <div className="mt-4 flex items-center justify-between text-sm">
                    <button type="button" disabled={page === 0} onClick={() => setPage((p) => p - 1)} className="rounded-lg border border-line px-3 py-1.5 font-semibold text-brand disabled:opacity-40">
                      Anterior
                    </button>
                    <span className="text-ink-muted">
                      Página {page + 1} de {totalPages}
                    </span>
                    <button type="button" disabled={page + 1 >= totalPages} onClick={() => setPage((p) => p + 1)} className="rounded-lg border border-line px-3 py-1.5 font-semibold text-brand disabled:opacity-40">
                      Próxima
                    </button>
                  </div>
                )}
              </>
            )}
          </Card>

          <p className="flex items-center gap-2 text-xs text-ink-muted">
            <Award size={14} aria-hidden="true" /> Os arquivos CSV abrem direto no Excel (separador ponto e vírgula).
          </p>
        </div>
      )}
    </PageContainer>
  );
}
