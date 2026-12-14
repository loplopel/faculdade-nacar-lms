'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Download,
  History,
  LogIn,
  Search,
  ShieldCheck,
  UserCog,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { supabase } from '../../../lib/supabaseClient';
import { getCurrentProfile, isMaster } from '../../../lib/auth';
import { downloadCsv, formatDate } from '../../../lib/format';
import { Alert, Badge, Card, EmptyState, LoadingBlock, PageContainer, PageHeader, StatTile, type Tone } from '../../../components/ui';

type AuditRow = {
  id: number;
  created_at: string;
  actor_id: string | null;
  actor_name: string | null;
  actor_email: string | null;
  action: string;
  entity: string | null;
  entity_id: string | null;
  target_name: string | null;
  details: Record<string, unknown> | null;
};

type AdminRow = {
  id: string;
  full_name: string;
  email: string;
  is_active: boolean | null;
  situation: string | null;
  is_master: boolean | null;
  last_seen_at: string | null;
  created_at: string | null;
};

const PAGE = 200;

/** Nome em português de cada ação e a cor do selo. */
const ACTIONS: Record<string, { label: string; tone: Tone }> = {
  'acesso.entrou': { label: 'Entrou no sistema', tone: 'neutral' },
  'senha.trocada': { label: 'Trocou a própria senha', tone: 'neutral' },
  'senha.redefinida': { label: 'Redefiniu senha', tone: 'accent' },
  'usuario.criado': { label: 'Criou usuário', tone: 'brand' },
  'usuario.editado': { label: 'Editou usuário', tone: 'brand' },
  'usuario.perfil_alterado': { label: 'Mudou perfil de acesso', tone: 'red' },
  'usuario.situacao_alterada': { label: 'Ativou/inativou usuário', tone: 'accent' },
  'usuario.loja_alterada': { label: 'Mudou loja do usuário', tone: 'brand' },
  'usuario.excluido': { label: 'Excluiu usuário', tone: 'red' },
  'matricula.criada': { label: 'Matriculou', tone: 'green' },
  'matricula.alterada': { label: 'Alterou matrícula', tone: 'accent' },
  'matricula.removida': { label: 'Removeu matrícula', tone: 'red' },
  'curso.criado': { label: 'Criou curso', tone: 'green' },
  'curso.editado': { label: 'Editou curso', tone: 'brand' },
  'curso.status_alterado': { label: 'Publicou/arquivou curso', tone: 'accent' },
  'curso.excluido': { label: 'Excluiu curso', tone: 'red' },
  'aula.excluida': { label: 'Excluiu aula', tone: 'red' },
  'prova.criada': { label: 'Criou prova', tone: 'green' },
  'prova.regras_alteradas': { label: 'Mudou regras da prova', tone: 'accent' },
  'prova.gabarito_alterado': { label: 'Mudou gabarito', tone: 'red' },
  'prova.excluida': { label: 'Excluiu prova', tone: 'red' },
  'certificado.emitido': { label: 'Certificado emitido', tone: 'green' },
  'certificado.excluido': { label: 'Excluiu certificado', tone: 'red' },
  'material.removido': { label: 'Removeu da biblioteca', tone: 'accent' },
  'aviso.enviado': { label: 'Enviou aviso', tone: 'brand' },
  'aviso.removido': { label: 'Removeu aviso', tone: 'accent' },
  'loja.insert': { label: 'Criou loja', tone: 'green' },
  'loja.update': { label: 'Editou loja', tone: 'brand' },
  'loja.delete': { label: 'Excluiu loja', tone: 'red' },
  'trilha.insert': { label: 'Criou trilha', tone: 'green' },
  'trilha.update': { label: 'Editou trilha', tone: 'brand' },
  'trilha.delete': { label: 'Excluiu trilha', tone: 'red' },
};

const CATEGORIES: { value: string; label: string; prefixes: string[] }[] = [
  { value: 'all', label: 'Tudo', prefixes: [] },
  { value: 'sensitive', label: 'Sensíveis', prefixes: [] },
  { value: 'access', label: 'Acessos e senhas', prefixes: ['acesso.', 'senha.'] },
  { value: 'users', label: 'Usuários', prefixes: ['usuario.'] },
  { value: 'enrollments', label: 'Matrículas', prefixes: ['matricula.'] },
  { value: 'content', label: 'Cursos e provas', prefixes: ['curso.', 'aula.', 'prova.', 'material.'] },
  { value: 'certificates', label: 'Certificados', prefixes: ['certificado.'] },
  { value: 'other', label: 'Avisos, lojas e trilhas', prefixes: ['aviso.', 'loja.', 'trilha.'] },
];

/** Ações que merecem atenção (aparecem no filtro "Sensíveis"). */
const SENSITIVE = [
  'usuario.perfil_alterado',
  'usuario.excluido',
  'senha.redefinida',
  'prova.gabarito_alterado',
  'prova.regras_alteradas',
  'certificado.excluido',
  'curso.excluido',
  'matricula.removida',
];

const PERIODS = [
  { value: 7, label: 'Últimos 7 dias' },
  { value: 30, label: 'Últimos 30 dias' },
  { value: 90, label: 'Últimos 90 dias' },
  { value: 0, label: 'Todo o período' },
];

const ROLE_RULES: { role: string; text: string }[] = [
  { role: 'Administrador master', text: 'Você. Vê esta tela, a auditoria e é o único que cria, altera ou exclui administradores. Fica invisível para os demais.' },
  { role: 'Administrador', text: 'Gerencia cursos, usuários (menos administradores), matrículas, trilhas, lojas e relatórios de todo o grupo.' },
  { role: 'Gestor', text: 'Vê e gerencia só os colaboradores da própria loja: cadastro, senha, matrículas e relatórios.' },
  { role: 'Instrutor', text: 'Cria e edita cursos, aulas, provas e materiais. Acompanha o andamento dos alunos.' },
  { role: 'Funcionário / vendedor', text: 'Vê só os próprios cursos, provas, notas e certificados.' },
];

function actionInfo(action: string) {
  return ACTIONS[action] || { label: action, tone: 'neutral' as Tone };
}

function formatDateTime(value: string | null) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

const STATUS_LABELS: Record<string, string> = {
  not_started: 'não iniciado',
  in_progress: 'em andamento',
  completed: 'concluído',
  approved: 'aprovado',
  failed: 'reprovado',
  active: 'ativo',
  inactive: 'inativo',
  blocked: 'bloqueado',
  published: 'publicado',
  draft: 'rascunho',
  archived: 'arquivado',
  admin: 'administrador',
  gestor: 'gestor',
  instrutor: 'instrutor',
  funcionario: 'funcionário',
};

/** Resume os detalhes do evento em uma frase curta. */
function describeDetails(details: Record<string, unknown> | null) {
  if (!details) return '';
  const word = (value: unknown) => {
    if (value === null || value === undefined || value === '') return '—';
    const text = String(value);
    if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return formatDate(text);
    return STATUS_LABELS[text] || text;
  };
  const parts: string[] = [];
  if ('de' in details || 'para' in details) parts.push(`${word(details.de)} → ${word(details.para)}`);
  if ('status_de' in details && details.status_de !== details.status_para) parts.push(`status: ${word(details.status_de)} → ${word(details.status_para)}`);
  if ('prazo_de' in details && details.prazo_de !== details.prazo_para) parts.push(`prazo: ${word(details.prazo_de)} → ${word(details.prazo_para)}`);
  if ('perfil' in details && !('de' in details)) parts.push(`perfil: ${word(details.perfil)}`);
  if ('prazo' in details && details.prazo) parts.push(`prazo: ${word(details.prazo)}`);
  if ('curso' in details) parts.push(`curso: ${word(details.curso)}`);
  if ('alternativa' in details) parts.push(`"${word(details.alternativa)}" ${details.correta === 'true' ? 'virou correta' : details.correta === 'false' ? 'deixou de ser correta' : 'removida'}`);
  if ('nota_minima' in details) parts.push(`nota mínima ${word(details.nota_minima)}%, ${word(details.tentativas)} tentativa(s)`);
  if ('codigo' in details && details.codigo) parts.push(`código ${word(details.codigo)}`);
  if ('para' in details && !('de' in details)) parts.push(`para: ${word(details.para)}`);
  return parts.join(' · ');
}

type TabKey = 'audit' | 'admins' | 'rules';

const TABS: { key: TabKey; label: string; icon: LucideIcon }[] = [
  { key: 'audit', label: 'Auditoria', icon: History },
  { key: 'admins', label: 'Administradores', icon: UserCog },
  { key: 'rules', label: 'Regras de acesso', icon: ShieldCheck },
];

export default function SecurityPage() {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [tab, setTab] = useState<TabKey>('audit');
  const [rows, setRows] = useState<AuditRow[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [admins, setAdmins] = useState<AdminRow[]>([]);
  const [counts, setCounts] = useState({ today: 0, logins7: 0, sensitive7: 0, neverLogged: 0 });
  const [period, setPeriod] = useState(30);
  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const buildQuery = useCallback(
    (from: number) => {
      let query = supabase
        .from('audit_log')
        .select('id, created_at, actor_id, actor_name, actor_email, action, entity, entity_id, target_name, details')
        .order('created_at', { ascending: false })
        .range(from, from + PAGE - 1);

      if (period > 0) {
        query = query.gte('created_at', new Date(Date.now() - period * 86_400_000).toISOString());
      }

      if (category === 'sensitive') {
        query = query.in('action', SENSITIVE);
      } else if (category !== 'all') {
        const prefixes = CATEGORIES.find((item) => item.value === category)?.prefixes || [];
        query = query.or(prefixes.map((prefix) => `action.like.${prefix}%`).join(','));
      }

      return query;
    },
    [period, category],
  );

  const loadAudit = useCallback(async () => {
    setLoading(true);
    setErrorMessage('');
    const { data, error } = await buildQuery(0);
    if (error) {
      setErrorMessage('Não foi possível carregar a auditoria. Tente novamente.');
      setRows([]);
    } else {
      setRows((data || []) as AuditRow[]);
      setHasMore((data || []).length === PAGE);
    }
    setLoading(false);
  }, [buildQuery]);

  async function loadMore() {
    setLoadingMore(true);
    const { data } = await buildQuery(rows.length);
    setRows((current) => [...current, ...((data || []) as AuditRow[])]);
    setHasMore((data || []).length === PAGE);
    setLoadingMore(false);
  }

  useEffect(() => {
    getCurrentProfile().then(async (profile) => {
      const master = isMaster(profile);
      setAllowed(master);
      if (!master) return;

      const since7 = new Date(Date.now() - 7 * 86_400_000).toISOString();
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const count = (query: PromiseLike<{ count: number | null }>) => query.then((result) => result.count || 0);

      const [todayCount, logins7, sensitive7, neverLogged, adminsResult] = await Promise.all([
        count(supabase.from('audit_log').select('id', { count: 'exact', head: true }).gte('created_at', today.toISOString())),
        count(supabase.from('audit_log').select('id', { count: 'exact', head: true }).eq('action', 'acesso.entrou').gte('created_at', since7)),
        count(supabase.from('audit_log').select('id', { count: 'exact', head: true }).in('action', SENSITIVE).gte('created_at', since7)),
        count(supabase.from('profiles').select('id', { count: 'exact', head: true }).is('last_seen_at', null).eq('is_active', true)),
        supabase
          .from('profiles')
          .select('id, full_name, email, is_active, situation, is_master, last_seen_at, created_at')
          .eq('role', 'admin')
          .order('full_name'),
      ]);

      setCounts({ today: todayCount, logins7, sensitive7, neverLogged });
      setAdmins((adminsResult.data || []) as AdminRow[]);
    });
  }, []);

  useEffect(() => {
    if (allowed) loadAudit();
  }, [allowed, loadAudit]);

  const visibleRows = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return rows;
    return rows.filter((row) =>
      [row.actor_name, row.actor_email, row.target_name, actionInfo(row.action).label]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(term),
    );
  }, [rows, search]);

  function exportCsv() {
    downloadCsv(
      `auditoria-faculdade-nacar-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Data e hora', 'Quem', 'E-mail', 'Ação', 'Alvo', 'Detalhes'],
      visibleRows.map((row) => [
        formatDateTime(row.created_at),
        row.actor_name,
        row.actor_email,
        actionInfo(row.action).label,
        row.target_name,
        describeDetails(row.details),
      ]),
    );
  }

  if (allowed === null) {
    return (
      <PageContainer>
        <LoadingBlock />
      </PageContainer>
    );
  }

  if (!allowed) {
    return (
      <PageContainer>
        <EmptyState title="Área restrita" description="Esta área é exclusiva do administrador master." />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <PageHeader
        kicker="Administrador master"
        title="Segurança e auditoria"
        description="Tudo o que foi feito no sistema, por quem e quando. Só você vê esta área."
        actions={
          tab === 'audit' ? (
            <button
              type="button"
              onClick={exportCsv}
              disabled={visibleRows.length === 0}
              className="inline-flex items-center gap-2 rounded-xl border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-brand hover:border-brand disabled:opacity-50"
            >
              <Download size={16} aria-hidden="true" /> Exportar CSV
            </button>
          ) : undefined
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile label="Eventos hoje" value={counts.today} icon={Activity} />
        <StatTile label="Acessos (7 dias)" value={counts.logins7} icon={LogIn} tone="green" />
        <StatTile label="Ações sensíveis (7 dias)" value={counts.sensitive7} icon={ShieldCheck} tone={counts.sensitive7 ? 'accent' : 'neutral'} />
        <StatTile label="Nunca acessaram" value={counts.neverLogged} hint="usuários ativos" icon={Users} tone="neutral" />
      </div>

      <div className="mb-5 flex gap-2 overflow-x-auto" role="tablist">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
              tab === key ? 'bg-brand text-white' : 'border border-line bg-surface text-ink hover:border-brand hover:text-brand'
            }`}
          >
            <Icon size={16} aria-hidden="true" /> {label}
          </button>
        ))}
      </div>

      {errorMessage && (
        <div className="mb-5">
          <Alert>{errorMessage}</Alert>
        </div>
      )}

      {tab === 'audit' && (
        <>
          <Card className="mb-5">
            <div className="grid gap-3 md:grid-cols-[1fr_auto_auto]">
              <label className="relative">
                <span className="sr-only">Buscar</span>
                <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint" aria-hidden="true" />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Buscar por pessoa, alvo ou ação"
                  className="w-full rounded-xl border border-line bg-surface-muted py-2.5 pl-9 pr-3 text-sm text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                />
              </label>
              <select
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                aria-label="Tipo de evento"
                className="rounded-xl border border-line bg-surface-muted px-3 py-2.5 text-sm text-ink outline-none focus:border-brand"
              >
                {CATEGORIES.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
              <select
                value={period}
                onChange={(event) => setPeriod(Number(event.target.value))}
                aria-label="Período"
                className="rounded-xl border border-line bg-surface-muted px-3 py-2.5 text-sm text-ink outline-none focus:border-brand"
              >
                {PERIODS.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>
          </Card>

          {loading ? (
            <LoadingBlock />
          ) : visibleRows.length === 0 ? (
            <EmptyState title="Nenhum evento encontrado" description="Mude o período ou o filtro." />
          ) : (
            <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-sm">
              <ul className="divide-y divide-line">
                {visibleRows.map((row) => {
                  const info = actionInfo(row.action);
                  const detail = describeDetails(row.details);
                  return (
                    <li key={row.id} className="grid gap-1 px-4 py-3 text-sm md:grid-cols-[150px_200px_1fr] md:gap-4">
                      <span className="text-xs text-ink-muted md:pt-0.5 md:text-sm">{formatDateTime(row.created_at)}</span>
                      <span className="min-w-0">
                        <span className="block truncate font-semibold text-ink">{row.actor_name || 'Sistema'}</span>
                        {row.actor_email && <span className="block truncate text-xs text-ink-muted">{row.actor_email}</span>}
                      </span>
                      <span className="min-w-0">
                        <span className="flex flex-wrap items-center gap-2">
                          <Badge tone={info.tone}>{info.label}</Badge>
                          {row.target_name && <span className="font-medium text-ink">{row.target_name}</span>}
                        </span>
                        {detail && <span className="mt-1 block text-xs text-ink-muted">{detail}</span>}
                      </span>
                    </li>
                  );
                })}
              </ul>
              {hasMore && !search && (
                <div className="border-t border-line p-3 text-center">
                  <button
                    type="button"
                    onClick={loadMore}
                    disabled={loadingMore}
                    className="rounded-xl px-4 py-2 text-sm font-semibold text-brand hover:bg-brand-soft disabled:opacity-60"
                  >
                    {loadingMore ? 'Carregando…' : 'Carregar mais'}
                  </button>
                </div>
              )}
            </div>
          )}
          <p className="mt-3 text-xs text-ink-muted">
            O registro de auditoria não pode ser alterado nem apagado pelo sistema.
          </p>
        </>
      )}

      {tab === 'admins' && (
        <Card>
          <p className="mb-4 text-sm text-ink-muted">
            Só você pode criar, alterar ou excluir administradores. Os outros administradores não veem o seu usuário.
          </p>
          {admins.length === 0 ? (
            <EmptyState title="Nenhum administrador" />
          ) : (
            <ul className="divide-y divide-line">
              {admins.map((admin) => (
                <li key={admin.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <span className="min-w-0">
                    <span className="flex items-center gap-2 font-semibold text-ink">
                      {admin.full_name}
                      {admin.is_master && <Badge tone="brand">Master</Badge>}
                      {admin.is_active === false && <Badge tone="neutral">Inativo</Badge>}
                    </span>
                    <span className="block text-sm text-ink-muted">{admin.email}</span>
                  </span>
                  <span className="text-sm text-ink-muted">
                    Último acesso: <strong className="text-ink">{admin.last_seen_at ? formatDateTime(admin.last_seen_at) : 'nunca'}</strong>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {tab === 'rules' && (
        <div className="grid gap-4 md:grid-cols-2">
          {ROLE_RULES.map((item) => (
            <Card key={item.role}>
              <h2 className="font-bold text-brand">{item.role}</h2>
              <p className="mt-2 text-sm leading-6 text-ink-soft">{item.text}</p>
            </Card>
          ))}
          <Card>
            <h2 className="font-bold text-brand">Proteções ativas</h2>
            <ul className="mt-2 space-y-1.5 text-sm leading-6 text-ink-soft">
              <li>• Prova corrigida no servidor; o gabarito nunca vai para o navegador.</li>
              <li>• Vídeos e PDFs só abrem para usuários logados, por link temporário.</li>
              <li>• Senha inicial obrigatoriamente trocada no primeiro acesso.</li>
              <li>• Usuário inativo perde o acesso na hora.</li>
              <li>• Certificados com código de validação pública.</li>
            </ul>
          </Card>
        </div>
      )}
    </PageContainer>
  );
}
