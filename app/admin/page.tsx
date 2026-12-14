'use client';

import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  Briefcase,
  CheckCircle2,
  FolderTree,
  GraduationCap,
  Library,
  Megaphone,
  PlusCircle,
  Route,
  ShieldCheck,
  Store,
  UserCog,
  Users,
  UsersRound,
  type LucideIcon,
} from 'lucide-react';
import { supabase } from '../../lib/supabaseClient';
import { getCurrentProfile, isMaster, type UserRole } from '../../lib/auth';
import { percent } from '../../lib/format';
import { PageContainer, PageHeader, StatTile } from '../../components/ui';

type Action = { title: string; description: string; href: string; icon: LucideIcon; roles?: UserRole[]; masterOnly?: boolean };

const sections: { title: string; actions: Action[] }[] = [
  {
    title: 'Conteúdo',
    actions: [
      { title: 'Novo curso', description: 'Título, categoria, status e regras.', href: '/admin/novo-curso', icon: PlusCircle, roles: ['admin', 'instrutor'] },
      { title: 'Cursos, aulas e provas', description: 'Editar cursos já cadastrados.', href: '/admin/cursos', icon: BookOpen },
      { title: 'Categorias', description: 'Organizar cursos por tema.', href: '/admin/categorias', icon: FolderTree, roles: ['admin', 'instrutor'] },
      { title: 'Biblioteca', description: 'Materiais, vídeos e PDFs.', href: '/biblioteca', icon: Library },
    ],
  },
  {
    title: 'Pessoas e acesso',
    actions: [
      { title: 'Usuários', description: 'Cadastro, perfil e situação.', href: '/admin/usuarios', icon: UserCog, roles: ['admin', 'gestor'] },
      { title: 'Matrículas', description: 'Liberar cursos e definir prazos.', href: '/admin/matriculas', icon: GraduationCap },
      { title: 'Trilhas obrigatórias', description: 'Matrícula automática por público.', href: '/admin/trilhas', icon: Route },
      { title: 'Lojas', description: 'Unidades do grupo.', href: '/admin/lojas', icon: Store, roles: ['admin', 'gestor'] },
      { title: 'Cargos', description: 'Funções para filtros e trilhas.', href: '/admin/cargos', icon: Briefcase, roles: ['admin', 'gestor'] },
      { title: 'Grupos', description: 'Equipes e turmas.', href: '/admin/grupos', icon: UsersRound, roles: ['admin', 'gestor'] },
    ],
  },
  {
    title: 'Acompanhamento',
    actions: [
      { title: 'Relatórios executivos', description: 'Indicadores, ranking, atrasos e CSV.', href: '/admin/relatorios', icon: BarChart3 },
      { title: 'Avisos', description: 'Comunicados para os colaboradores.', href: '/admin/avisos', icon: Megaphone, roles: ['admin', 'gestor'] },
      { title: 'Segurança e auditoria', description: 'Quem fez o quê, acessos e administradores.', href: '/admin/seguranca', icon: ShieldCheck, masterOnly: true },
    ],
  },
];

export default function AdminHomePage() {
  const [role, setRole] = useState<UserRole>('funcionario');
  const [master, setMaster] = useState(false);
  const [stats, setStats] = useState({ people: 0, courses: 0, enrollments: 0, approved: 0, overdue: 0 });

  useEffect(() => {
    async function load() {
      const profile = await getCurrentProfile();
      if (profile) {
        setRole(profile.role);
        setMaster(isMaster(profile));
      }

      const count = (query: PromiseLike<{ count: number | null }>) => query.then((r) => r.count || 0);
      const today = new Date().toISOString().slice(0, 10);

      const [people, courses, enrollments, approved, overdue] = await Promise.all([
        count(supabase.from('profiles').select('id', { count: 'exact', head: true })),
        count(supabase.from('courses').select('id', { count: 'exact', head: true }).eq('status', 'published')),
        count(supabase.from('enrollments').select('id', { count: 'exact', head: true })),
        count(supabase.from('enrollments').select('id', { count: 'exact', head: true }).eq('status', 'approved')),
        count(supabase.from('enrollments').select('id', { count: 'exact', head: true }).lt('due_date', today).neq('status', 'approved')),
      ]);

      setStats({ people, courses, enrollments, approved, overdue });
    }

    load();
  }, []);

  return (
    <PageContainer>
      <PageHeader kicker="Painel administrativo" title="Administração" description="Gestão de cursos, pessoas, trilhas e indicadores da Faculdade Nacar." />

      <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile label="Colaboradores" value={stats.people} icon={Users} />
        <StatTile label="Cursos publicados" value={stats.courses} icon={BookOpen} tone="accent" />
        <StatTile label="Taxa de conclusão" value={`${percent(stats.approved, stats.enrollments)}%`} hint={`${stats.approved} de ${stats.enrollments} matrículas`} icon={CheckCircle2} tone="green" />
        <StatTile label="Prazos vencidos" value={stats.overdue} icon={AlertTriangle} tone={stats.overdue ? 'red' : 'neutral'} />
      </div>

      <div className="space-y-8">
        {sections.map((section) => {
          const visible = section.actions.filter(
            (action) => (action.masterOnly ? master : !action.roles || action.roles.includes(role)),
          );
          if (visible.length === 0) return null;

          return (
            <section key={section.title}>
              <h2 className="mb-3 text-sm font-semibold uppercase tracking-[0.15em] text-ink-muted">{section.title}</h2>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {visible.map(({ title, description, href, icon: Icon }) => (
                  <a
                    key={href}
                    href={href}
                    className="group flex items-start gap-4 rounded-2xl border border-line bg-surface p-4 shadow-sm transition hover:border-brand hover:shadow-md"
                  >
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand transition group-hover:bg-brand group-hover:text-white">
                      <Icon size={20} aria-hidden="true" />
                    </span>
                    <span>
                      <span className="block font-semibold text-ink">{title}</span>
                      <span className="mt-0.5 block text-sm text-ink-muted">{description}</span>
                    </span>
                  </a>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </PageContainer>
  );
}
