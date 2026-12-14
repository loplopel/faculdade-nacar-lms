-- =====================================================
-- FACULDADE NACAR LMS — SETUP COMPLETO (banco novo)
-- Gerado a partir dos scripts schema.sql ... v3.1, na ordem.
-- Rode UMA vez num projeto Supabase novo, no SQL Editor.
-- Depois rode 01_criar_admin.sql.
-- =====================================================


-- >>>>>>>>>> schema.sql <<<<<<<<<<

-- =====================================================
-- FACULDADE NACAR LMS
-- Estrutura inicial do banco Supabase/PostgreSQL
-- =====================================================

create extension if not exists "uuid-ossp";

-- =========================
-- LOJAS
-- =========================
create table if not exists stores (
  id uuid primary key default uuid_generate_v4(),
  name text not null unique,
  code text,
  is_active boolean default true,
  created_at timestamp with time zone default now()
);

-- =========================
-- PERFIS DE USUÁRIO
-- =========================
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null unique,
  role text not null check (role in ('admin', 'gestor', 'instrutor', 'funcionario')),
  store_id uuid references stores(id),
  position text,
  region text,
  seller_name text,
  phone text,
  whatsapp text,
  situation text default 'active',
  is_active boolean default true,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

-- =========================
-- CATEGORIAS DE CURSOS
-- =========================
create table if not exists course_categories (
  id uuid primary key default uuid_generate_v4(),
  name text not null unique,
  description text,
  is_active boolean default true,
  created_at timestamp with time zone default now()
);

-- =========================
-- CURSOS
-- =========================
create table if not exists courses (
  id uuid primary key default uuid_generate_v4(),
  title text not null,
  slug text not null unique,
  description text,
  category_id uuid references course_categories(id),
  cover_url text,
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  is_required boolean default false,
  minimum_score numeric default 80,
  certificate_enabled boolean default true,
  created_by uuid references profiles(id),
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

-- =========================
-- AULAS
-- =========================
create table if not exists lessons (
  id uuid primary key default uuid_generate_v4(),
  course_id uuid not null references courses(id) on delete cascade,
  title text not null,
  description text,
  content_type text not null check (content_type in ('video', 'text', 'pdf', 'image', 'mixed')),
  content_url text,
  text_content text,
  duration_minutes integer default 0,
  order_index integer not null default 1,
  is_required boolean default true,
  created_at timestamp with time zone default now()
);

-- =========================
-- MATERIAIS COMPLEMENTARES
-- =========================
create table if not exists materials (
  id uuid primary key default uuid_generate_v4(),
  course_id uuid references courses(id) on delete cascade,
  lesson_id uuid references lessons(id) on delete cascade,
  title text not null,
  file_type text not null check (file_type in ('pdf', 'video', 'image', 'text', 'link')),
  file_url text,
  description text,
  created_at timestamp with time zone default now()
);

-- =========================
-- MATRÍCULAS / CURSOS LIBERADOS
-- =========================
create table if not exists enrollments (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references profiles(id) on delete cascade,
  course_id uuid not null references courses(id) on delete cascade,
  status text not null default 'not_started' check (status in ('not_started', 'in_progress', 'completed', 'failed')),
  progress numeric default 0,
  started_at timestamp with time zone,
  completed_at timestamp with time zone,
  created_at timestamp with time zone default now(),
  unique(user_id, course_id)
);

-- =========================
-- PROGRESSO DAS AULAS
-- =========================
create table if not exists lesson_progress (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references profiles(id) on delete cascade,
  lesson_id uuid not null references lessons(id) on delete cascade,
  course_id uuid not null references courses(id) on delete cascade,
  is_completed boolean default false,
  completed_at timestamp with time zone,
  created_at timestamp with time zone default now(),
  unique(user_id, lesson_id)
);

-- =========================
-- PROVAS
-- =========================
create table if not exists exams (
  id uuid primary key default uuid_generate_v4(),
  course_id uuid not null references courses(id) on delete cascade,
  title text not null,
  description text,
  minimum_score numeric default 80,
  max_attempts integer default 3,
  is_active boolean default true,
  created_at timestamp with time zone default now()
);

-- =========================
-- PERGUNTAS
-- =========================
create table if not exists questions (
  id uuid primary key default uuid_generate_v4(),
  exam_id uuid not null references exams(id) on delete cascade,
  question_text text not null,
  question_type text not null default 'multiple_choice' check (question_type in ('multiple_choice', 'true_false', 'text')),
  points numeric default 1,
  order_index integer not null default 1,
  created_at timestamp with time zone default now()
);

-- =========================
-- ALTERNATIVAS
-- =========================
create table if not exists question_options (
  id uuid primary key default uuid_generate_v4(),
  question_id uuid not null references questions(id) on delete cascade,
  option_text text not null,
  is_correct boolean default false,
  order_index integer not null default 1,
  created_at timestamp with time zone default now()
);

-- =========================
-- TENTATIVAS DE PROVA
-- =========================
create table if not exists exam_attempts (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references profiles(id) on delete cascade,
  exam_id uuid not null references exams(id) on delete cascade,
  course_id uuid not null references courses(id) on delete cascade,
  score numeric default 0,
  status text not null default 'started' check (status in ('started', 'passed', 'failed')),
  started_at timestamp with time zone default now(),
  finished_at timestamp with time zone
);

-- =========================
-- RESPOSTAS DAS PROVAS
-- =========================
create table if not exists exam_answers (
  id uuid primary key default uuid_generate_v4(),
  attempt_id uuid not null references exam_attempts(id) on delete cascade,
  question_id uuid not null references questions(id) on delete cascade,
  selected_option_id uuid references question_options(id),
  text_answer text,
  is_correct boolean,
  created_at timestamp with time zone default now()
);

-- =========================
-- CERTIFICADOS
-- =========================
create table if not exists certificates (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references profiles(id) on delete cascade,
  course_id uuid not null references courses(id) on delete cascade,
  certificate_url text,
  issued_at timestamp with time zone default now(),
  unique(user_id, course_id)
);

-- =========================
-- SEED INICIAL
-- =========================
insert into stores (name, code) values
('Nacar Mega Store', '22'),
('Nacar Motorcycle', '27'),
('Nacar Campinas', '34'),
('Nacar Taubaté', '36'),
('Web Racing', '14'),
('Planet Bike', '19'),
('Super Bike', '18'),
('Toleman', '20'),
('Motosport', '16'),
('Nova Centro', '11'),
('Nova Suzuki', '10'),
('Nova MotoStore', '9')
on conflict (name) do nothing;

insert into course_categories (name, description) values
('Atendimento', 'Treinamentos de atendimento, relacionamento e experiência do cliente.'),
('Vendas', 'Técnicas comerciais, abordagem, negociação e conversão.'),
('Produtos', 'Conhecimento técnico sobre produtos, marcas e categorias.'),
('Garantia', 'Processos de garantia, análise, documentação e acompanhamento.'),
('Operacional', 'Rotinas internas, loja, estoque, processos e padrões.'),
('Cultura Nacar', 'Valores, postura, padrão de loja e cultura do Grupo Nacar.'),
('Gestão', 'Treinamentos para gestores, supervisores e liderança.'),
('Marketing', 'Conteúdos de marketing, campanhas, redes e comunicação.')
on conflict (name) do nothing;-- v1.5 Faculdade Nacar
-- Matrículas, regras do aluno e controle de progresso por curso

create extension if not exists "uuid-ossp";

create table if not exists public.enrollments (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  status text not null default 'not_started',
  progress numeric default 0,
  started_at timestamp with time zone,
  completed_at timestamp with time zone,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now(),
  unique(user_id, course_id)
);

alter table public.enrollments
add column if not exists status text default 'not_started',
add column if not exists progress numeric default 0,
add column if not exists started_at timestamp with time zone,
add column if not exists completed_at timestamp with time zone,
add column if not exists created_at timestamp with time zone default now(),
add column if not exists updated_at timestamp with time zone default now();

alter table public.enrollments
alter column status set default 'not_started';

update public.enrollments
set status = 'not_started'
where status is null or status = '';

update public.enrollments
set progress = 0
where progress is null;

-- Atualiza constraint de status para aceitar o fluxo completo da v1.5
alter table public.enrollments
  drop constraint if exists enrollments_status_check;

alter table public.enrollments
  add constraint enrollments_status_check
  check (status in ('not_started', 'in_progress', 'completed', 'approved', 'failed'));

-- Índices úteis para consultas do LMS
create index if not exists enrollments_user_id_idx on public.enrollments(user_id);
create index if not exists enrollments_course_id_idx on public.enrollments(course_id);
create index if not exists enrollments_status_idx on public.enrollments(status);

-- Permissões temporárias para desenvolvimento e testes na Vercel.
-- Na v2.0, vamos reativar RLS e criar policies seguras.
alter table public.enrollments disable row level security;

grant usage on schema public to anon;
grant usage on schema public to authenticated;

grant select, insert, update, delete on table public.enrollments to anon;
grant select, insert, update, delete on table public.enrollments to authenticated;


-- >>>>>>>>>> v1.4_profiles_upgrade.sql <<<<<<<<<<

-- =====================================================
-- FACULDADE NACAR LMS - v1.4
-- Upgrade da tabela profiles para cadastro completo
-- Rode este script no Supabase SQL Editor antes de testar /admin/usuarios
-- =====================================================

alter table profiles
  add column if not exists region text,
  add column if not exists seller_name text,
  add column if not exists phone text,
  add column if not exists whatsapp text,
  add column if not exists situation text default 'active';

update profiles
set situation = case
  when is_active = true then 'active'
  else 'inactive'
end
where situation is null;

grant select, insert, update, delete on table profiles to anon;
grant select, insert, update, delete on table profiles to authenticated;

grant select on table stores to anon;
grant select on table stores to authenticated;

-- Durante desenvolvimento, se necessário:
-- alter table profiles disable row level security;
-- alter table stores disable row level security;


-- >>>>>>>>>> v1.5_enrollments_upgrade.sql <<<<<<<<<<

-- v1.5 Faculdade Nacar
-- Matrículas, regras do aluno e controle de progresso por curso

create extension if not exists "uuid-ossp";

create table if not exists public.enrollments (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  status text not null default 'not_started',
  progress numeric default 0,
  started_at timestamp with time zone,
  completed_at timestamp with time zone,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now(),
  unique(user_id, course_id)
);

alter table public.enrollments
add column if not exists status text default 'not_started',
add column if not exists progress numeric default 0,
add column if not exists started_at timestamp with time zone,
add column if not exists completed_at timestamp with time zone,
add column if not exists created_at timestamp with time zone default now(),
add column if not exists updated_at timestamp with time zone default now();

alter table public.enrollments
alter column status set default 'not_started';

update public.enrollments
set status = 'not_started'
where status is null or status = '';

update public.enrollments
set progress = 0
where progress is null;

-- Atualiza constraint de status para aceitar o fluxo completo da v1.5
alter table public.enrollments
  drop constraint if exists enrollments_status_check;

alter table public.enrollments
  add constraint enrollments_status_check
  check (status in ('not_started', 'in_progress', 'completed', 'approved', 'failed'));

-- Índices úteis para consultas do LMS
create index if not exists enrollments_user_id_idx on public.enrollments(user_id);
create index if not exists enrollments_course_id_idx on public.enrollments(course_id);
create index if not exists enrollments_status_idx on public.enrollments(status);

-- Permissões temporárias para desenvolvimento e testes na Vercel.
-- Na v2.0, vamos reativar RLS e criar policies seguras.
alter table public.enrollments disable row level security;

grant usage on schema public to anon;
grant usage on schema public to authenticated;

grant select, insert, update, delete on table public.enrollments to anon;
grant select, insert, update, delete on table public.enrollments to authenticated;


-- >>>>>>>>>> v1.6_reports_permissions.sql <<<<<<<<<<

-- v1.6 Faculdade Nacar
-- Permissões temporárias para o painel de relatórios do LMS.
-- Na v2.0, vamos reativar RLS e criar policies seguras por perfil.

grant usage on schema public to anon;
grant usage on schema public to authenticated;

alter table public.profiles disable row level security;
alter table public.courses disable row level security;
alter table public.lessons disable row level security;
alter table public.lesson_progress disable row level security;
alter table public.enrollments disable row level security;
alter table public.exam_attempts disable row level security;
alter table public.certificates disable row level security;

grant select, insert, update, delete on table public.profiles to anon, authenticated;
grant select, insert, update, delete on table public.courses to anon, authenticated;
grant select, insert, update, delete on table public.lessons to anon, authenticated;
grant select, insert, update, delete on table public.lesson_progress to anon, authenticated;
grant select, insert, update, delete on table public.enrollments to anon, authenticated;
grant select, insert, update, delete on table public.exam_attempts to anon, authenticated;
grant select, insert, update, delete on table public.certificates to anon, authenticated;

create index if not exists lesson_progress_user_course_idx on public.lesson_progress(user_id, course_id);
create index if not exists exam_attempts_user_course_idx on public.exam_attempts(user_id, course_id);
create index if not exists certificates_user_course_idx on public.certificates(user_id, course_id);


-- >>>>>>>>>> v1.7_storage_materials.sql <<<<<<<<<<

-- v1.7 Faculdade Nacar
-- Uploads, Storage e Biblioteca de Materiais

-- Buckets públicos para testes e uso inicial do LMS
insert into storage.buckets (id, name, public)
values
  ('course-videos', 'course-videos', true),
  ('course-pdfs', 'course-pdfs', true),
  ('course-images', 'course-images', true),
  ('course-materials', 'course-materials', true)
on conflict (id) do update set
  public = excluded.public;

-- Garante tabela de materiais
create table if not exists public.materials (
  id uuid primary key default uuid_generate_v4(),
  course_id uuid references public.courses(id) on delete cascade,
  lesson_id uuid references public.lessons(id) on delete cascade,
  title text not null,
  file_type text not null,
  file_url text,
  description text,
  created_at timestamp with time zone default now()
);

-- Permissões temporárias para desenvolvimento.
-- Na v2.0 vamos fechar isso com RLS e policies por perfil.
alter table public.materials disable row level security;

grant usage on schema public to anon;
grant usage on schema public to authenticated;

grant select, insert, update, delete on table public.materials to anon;
grant select, insert, update, delete on table public.materials to authenticated;

-- Policies do Supabase Storage para upload e leitura pelos usuários logados.
-- Se alguma policy já existir com estes nomes, removemos e recriamos.
drop policy if exists "lms_storage_read_public_buckets" on storage.objects;
drop policy if exists "lms_storage_insert_authenticated_buckets" on storage.objects;
drop policy if exists "lms_storage_update_authenticated_buckets" on storage.objects;
drop policy if exists "lms_storage_delete_authenticated_buckets" on storage.objects;

create policy "lms_storage_read_public_buckets"
on storage.objects
for select
using (
  bucket_id in ('course-videos', 'course-pdfs', 'course-images', 'course-materials')
);

create policy "lms_storage_insert_authenticated_buckets"
on storage.objects
for insert
to authenticated
with check (
  bucket_id in ('course-videos', 'course-pdfs', 'course-images', 'course-materials')
);

create policy "lms_storage_update_authenticated_buckets"
on storage.objects
for update
to authenticated
using (
  bucket_id in ('course-videos', 'course-pdfs', 'course-images', 'course-materials')
)
with check (
  bucket_id in ('course-videos', 'course-pdfs', 'course-images', 'course-materials')
);

create policy "lms_storage_delete_authenticated_buckets"
on storage.objects
for delete
to authenticated
using (
  bucket_id in ('course-videos', 'course-pdfs', 'course-images', 'course-materials')
);


-- >>>>>>>>>> v1.8_organization_mobile.sql <<<<<<<<<<

-- =====================================================
-- FACULDADE NACAR LMS
-- v1.8 — Organização corporativa
-- Lojas, cargos, grupos e base mobile/admin
-- =====================================================

create extension if not exists "uuid-ossp";

-- LOJAS
create table if not exists public.stores (
  id uuid primary key default uuid_generate_v4(),
  name text not null unique,
  code text,
  is_active boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table public.stores
add column if not exists code text,
add column if not exists is_active boolean default true,
add column if not exists updated_at timestamptz default now();

-- CARGOS / FUNÇÕES
create table if not exists public.positions (
  id uuid primary key default uuid_generate_v4(),
  title text not null unique,
  description text,
  is_active boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- GRUPOS DE USUÁRIOS
create table if not exists public.user_groups (
  id uuid primary key default uuid_generate_v4(),
  name text not null unique,
  description text,
  is_active boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.user_group_members (
  id uuid primary key default uuid_generate_v4(),
  group_id uuid not null references public.user_groups(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz default now(),
  unique(group_id, user_id)
);

-- PERFIS
alter table public.profiles
add column if not exists store_id uuid references public.stores(id),
add column if not exists store text,
add column if not exists position_id uuid references public.positions(id),
add column if not exists group_id uuid references public.user_groups(id),
add column if not exists position text,
add column if not exists region text,
add column if not exists seller_name text,
add column if not exists phone text,
add column if not exists whatsapp text,
add column if not exists situation text default 'active',
add column if not exists is_active boolean default true,
add column if not exists updated_at timestamptz default now();

-- Normaliza situação para padrão da v1.8
update public.profiles
set situation = case
  when lower(coalesce(situation, '')) in ('ativo', 'active') then 'active'
  when lower(coalesce(situation, '')) in ('inativo', 'inactive') then 'inactive'
  when lower(coalesce(situation, '')) in ('bloqueado', 'blocked') then 'blocked'
  else 'active'
end
where situation is null
   or lower(situation) in ('ativo', 'active', 'inativo', 'inactive', 'bloqueado', 'blocked', '');

-- Seeds oficiais de loja
insert into public.stores (name, code, is_active) values
('Nacar Mega Store', '22', true),
('Nacar Motorcycle', '27', true),
('Nacar Campinas', '34', true),
('Nacar Taubaté', '36', true),
('Web Racing', '14', true),
('Planet Bike', '19', true),
('Super Bike', '18', true),
('Toleman', '20', true),
('MotoSports', '16', true),
('Nova Centro', '11', true),
('Nova Suzuki', '10', true),
('Nova MotoStore', '9', true)
on conflict (name) do update set
  code = excluded.code,
  is_active = excluded.is_active,
  updated_at = now();

-- Cargos iniciais
insert into public.positions (title, description, is_active) values
('Administrador', 'Responsável por administrar o LMS e suas configurações.', true),
('Gestor', 'Responsável por acompanhar equipe, progresso e resultados.', true),
('Instrutor', 'Responsável por apoiar conteúdos, aulas e treinamentos.', true),
('Vendedor', 'Colaborador comercial e atendimento ao cliente.', true),
('Estoquista', 'Colaborador de estoque e operação.', true),
('Garantia / Pós-venda', 'Colaborador responsável por garantia, SAC e pós-venda.', true),
('Marketing / E-commerce', 'Colaborador de marketing, tráfego, conteúdo ou e-commerce.', true),
('Colaborador', 'Perfil geral de funcionário/aluno.', true)
on conflict (title) do update set
  description = excluded.description,
  is_active = excluded.is_active,
  updated_at = now();

-- Grupos iniciais
insert into public.user_groups (name, description, is_active) values
('Administradores', 'Grupo com usuários administradores do LMS.', true),
('Gestores', 'Grupo de liderança e acompanhamento de equipes.', true),
('Instrutores', 'Grupo de criação e apoio a conteúdos.', true),
('Funcionários', 'Grupo padrão dos colaboradores/alunos.', true),
('Vendas e Atendimento', 'Grupo de equipes comerciais e atendimento.', true),
('Operação e Estoque', 'Grupo de equipes operacionais.', true),
('Garantia e Pós-venda', 'Grupo de equipes de garantia, SAC e pós-venda.', true),
('Marketing e E-commerce', 'Grupo de marketing, tráfego, design e e-commerce.', true)
on conflict (name) do update set
  description = excluded.description,
  is_active = excluded.is_active,
  updated_at = now();

-- Permissões temporárias para desenvolvimento
alter table public.stores disable row level security;
alter table public.positions disable row level security;
alter table public.user_groups disable row level security;
alter table public.user_group_members disable row level security;
alter table public.profiles disable row level security;

grant usage on schema public to anon;
grant usage on schema public to authenticated;

grant select, insert, update, delete on table public.stores to anon, authenticated;
grant select, insert, update, delete on table public.positions to anon, authenticated;
grant select, insert, update, delete on table public.user_groups to anon, authenticated;
grant select, insert, update, delete on table public.user_group_members to anon, authenticated;
grant select, insert, update, delete on table public.profiles to anon, authenticated;


-- >>>>>>>>>> v1.9_training_paths.sql <<<<<<<<<<

-- =====================================================
-- FACULDADE NACAR LMS
-- v1.9 — Trilhas obrigatórias por loja, cargo e grupo
-- =====================================================

create extension if not exists "uuid-ossp";

-- Trilhas de treinamento
create table if not exists public.training_paths (
  id uuid primary key default uuid_generate_v4(),
  name text not null unique,
  description text,
  audience_type text not null default 'all',
  audience_role text,
  audience_store_id uuid references public.stores(id) on delete set null,
  audience_position_id uuid references public.positions(id) on delete set null,
  audience_group_id uuid references public.user_groups(id) on delete set null,
  is_active boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table public.training_paths
add column if not exists description text,
add column if not exists audience_type text default 'all',
add column if not exists audience_role text,
add column if not exists audience_store_id uuid references public.stores(id) on delete set null,
add column if not exists audience_position_id uuid references public.positions(id) on delete set null,
add column if not exists audience_group_id uuid references public.user_groups(id) on delete set null,
add column if not exists is_active boolean default true,
add column if not exists updated_at timestamptz default now();

alter table public.training_paths
drop constraint if exists training_paths_audience_type_check;

alter table public.training_paths
add constraint training_paths_audience_type_check
check (audience_type in ('all', 'role', 'store', 'position', 'group'));

-- Cursos vinculados à trilha
create table if not exists public.training_path_courses (
  id uuid primary key default uuid_generate_v4(),
  path_id uuid not null references public.training_paths(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  order_index integer not null default 1,
  is_required boolean default true,
  created_at timestamptz default now(),
  unique(path_id, course_id)
);

alter table public.training_path_courses
add column if not exists order_index integer default 1,
add column if not exists is_required boolean default true;

-- Garante colunas esperadas nas tabelas usadas pela v1.9
alter table public.profiles
add column if not exists store_id uuid references public.stores(id),
add column if not exists position_id uuid references public.positions(id),
add column if not exists group_id uuid references public.user_groups(id),
add column if not exists situation text default 'active',
add column if not exists is_active boolean default true,
add column if not exists updated_at timestamptz default now();

alter table public.enrollments
add column if not exists status text default 'not_started',
add column if not exists progress numeric default 0,
add column if not exists started_at timestamptz,
add column if not exists completed_at timestamptz,
add column if not exists created_at timestamptz default now(),
add column if not exists updated_at timestamptz default now();

alter table public.enrollments
drop constraint if exists enrollments_status_check;

alter table public.enrollments
add constraint enrollments_status_check
check (
  status in (
    'not_started',
    'in_progress',
    'completed',
    'approved',
    'failed',
    'Não iniciado',
    'Em andamento',
    'Concluído',
    'Aprovado',
    'Reprovado'
  )
);

-- Exemplo inicial de trilha, sem cursos vinculados automaticamente
insert into public.training_paths (
  name,
  description,
  audience_type,
  is_active
)
values (
  'Integração Nacar',
  'Trilha padrão para novos colaboradores e treinamentos corporativos iniciais.',
  'all',
  true
)
on conflict (name) do nothing;

-- Permissões temporárias de desenvolvimento
-- Na v2.0 vamos substituir por RLS e policies seguras.
alter table public.training_paths disable row level security;
alter table public.training_path_courses disable row level security;
alter table public.enrollments disable row level security;
alter table public.profiles disable row level security;
alter table public.courses disable row level security;
alter table public.stores disable row level security;
alter table public.positions disable row level security;
alter table public.user_groups disable row level security;
alter table public.user_group_members disable row level security;

grant usage on schema public to anon;
grant usage on schema public to authenticated;

grant select, insert, update, delete on table public.training_paths to anon, authenticated;
grant select, insert, update, delete on table public.training_path_courses to anon, authenticated;
grant select, insert, update, delete on table public.enrollments to anon, authenticated;
grant select, insert, update, delete on table public.profiles to anon, authenticated;
grant select, insert, update, delete on table public.courses to anon, authenticated;
grant select, insert, update, delete on table public.stores to anon, authenticated;
grant select, insert, update, delete on table public.positions to anon, authenticated;
grant select, insert, update, delete on table public.user_groups to anon, authenticated;
grant select, insert, update, delete on table public.user_group_members to anon, authenticated;


-- >>>>>>>>>> v2.0_security_rls.sql <<<<<<<<<<

-- =====================================================
-- FACULDADE NACAR LMS
-- v2.0 — Segurança, RLS e produção inicial
-- Rode este SQL SOMENTE depois de aplicar o ZIP v2.0,
-- passar o build e publicar na Vercel.
-- =====================================================

create extension if not exists "uuid-ossp";

-- -----------------------------------------------------
-- 1) Funções seguras de permissão
-- -----------------------------------------------------
create or replace function public.current_user_role()
returns text
language sql
security definer
set search_path = public
stable
as $$
  select coalesce(
    (select role from public.profiles where id = auth.uid() limit 1),
    'anon'
  );
$$;

create or replace function public.current_user_is_active()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select coalesce(
    (
      select
        coalesce(is_active, true) = true
        and lower(coalesce(situation, 'active')) not in ('inactive', 'inativo', 'blocked', 'bloqueado')
      from public.profiles
      where id = auth.uid()
      limit 1
    ),
    false
  );
$$;

create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select public.current_user_role() = 'admin' and public.current_user_is_active();
$$;

create or replace function public.is_manager()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select public.current_user_role() in ('admin', 'gestor') and public.current_user_is_active();
$$;

create or replace function public.is_content_manager()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select public.current_user_role() in ('admin', 'instrutor') and public.current_user_is_active();
$$;

create or replace function public.is_admin_area_user()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select public.current_user_role() in ('admin', 'gestor', 'instrutor') and public.current_user_is_active();
$$;

-- -----------------------------------------------------
-- 2) Garante colunas usadas pelas policies
-- -----------------------------------------------------
alter table public.profiles
add column if not exists situation text default 'active',
add column if not exists is_active boolean default true,
add column if not exists store_id uuid references public.stores(id),
add column if not exists position_id uuid references public.positions(id),
add column if not exists group_id uuid references public.user_groups(id),
add column if not exists updated_at timestamptz default now();

alter table public.enrollments
add column if not exists status text default 'not_started',
add column if not exists progress numeric default 0,
add column if not exists started_at timestamptz,
add column if not exists completed_at timestamptz,
add column if not exists updated_at timestamptz default now();

alter table public.lesson_progress
add column if not exists is_completed boolean default false,
add column if not exists completed_at timestamptz;

-- -----------------------------------------------------
-- 3) Revoga acesso aberto de desenvolvimento
-- -----------------------------------------------------
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;

grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- -----------------------------------------------------
-- 4) Ativa RLS nas tabelas do LMS
-- -----------------------------------------------------
alter table public.profiles enable row level security;
alter table public.stores enable row level security;
alter table public.positions enable row level security;
alter table public.user_groups enable row level security;
alter table public.user_group_members enable row level security;
alter table public.course_categories enable row level security;
alter table public.courses enable row level security;
alter table public.lessons enable row level security;
alter table public.materials enable row level security;
alter table public.enrollments enable row level security;
alter table public.lesson_progress enable row level security;
alter table public.exams enable row level security;
alter table public.questions enable row level security;
alter table public.question_options enable row level security;
alter table public.exam_attempts enable row level security;
alter table public.exam_answers enable row level security;
alter table public.certificates enable row level security;
alter table public.training_paths enable row level security;
alter table public.training_path_courses enable row level security;

-- -----------------------------------------------------
-- 5) Limpa policies antigas da v2.0 para reprocessar sem erro
-- -----------------------------------------------------
do $$
declare
  tbl text;
  pol text;
begin
  foreach tbl in array array[
    'profiles','stores','positions','user_groups','user_group_members','course_categories','courses',
    'lessons','materials','enrollments','lesson_progress','exams','questions','question_options',
    'exam_attempts','exam_answers','certificates','training_paths','training_path_courses'
  ] loop
    for pol in
      select policyname from pg_policies where schemaname = 'public' and tablename = tbl and policyname like 'v2_%'
    loop
      execute format('drop policy if exists %I on public.%I', pol, tbl);
    end loop;
  end loop;
end $$;

-- -----------------------------------------------------
-- 6) Profiles
-- -----------------------------------------------------
create policy "v2_profiles_select"
on public.profiles
for select
to authenticated
using (
  id = auth.uid()
  or public.is_admin_area_user()
);

create policy "v2_profiles_insert"
on public.profiles
for insert
to authenticated
with check (public.is_manager());

create policy "v2_profiles_update"
on public.profiles
for update
to authenticated
using (id = auth.uid() or public.is_manager())
with check (id = auth.uid() or public.is_manager());

create policy "v2_profiles_delete"
on public.profiles
for delete
to authenticated
using (public.is_admin());

-- -----------------------------------------------------
-- 7) Tabelas organizacionais
-- -----------------------------------------------------
create policy "v2_stores_select" on public.stores for select to authenticated using (public.current_user_is_active());
create policy "v2_stores_insert" on public.stores for insert to authenticated with check (public.is_manager());
create policy "v2_stores_update" on public.stores for update to authenticated using (public.is_manager()) with check (public.is_manager());
create policy "v2_stores_delete" on public.stores for delete to authenticated using (public.is_admin());

create policy "v2_positions_select" on public.positions for select to authenticated using (public.current_user_is_active());
create policy "v2_positions_insert" on public.positions for insert to authenticated with check (public.is_manager());
create policy "v2_positions_update" on public.positions for update to authenticated using (public.is_manager()) with check (public.is_manager());
create policy "v2_positions_delete" on public.positions for delete to authenticated using (public.is_admin());

create policy "v2_user_groups_select" on public.user_groups for select to authenticated using (public.current_user_is_active());
create policy "v2_user_groups_insert" on public.user_groups for insert to authenticated with check (public.is_manager());
create policy "v2_user_groups_update" on public.user_groups for update to authenticated using (public.is_manager()) with check (public.is_manager());
create policy "v2_user_groups_delete" on public.user_groups for delete to authenticated using (public.is_admin());

create policy "v2_user_group_members_select" on public.user_group_members for select to authenticated using (user_id = auth.uid() or public.is_admin_area_user());
create policy "v2_user_group_members_insert" on public.user_group_members for insert to authenticated with check (public.is_manager());
create policy "v2_user_group_members_update" on public.user_group_members for update to authenticated using (public.is_manager()) with check (public.is_manager());
create policy "v2_user_group_members_delete" on public.user_group_members for delete to authenticated using (public.is_manager());

-- -----------------------------------------------------
-- 8) Conteúdo de cursos
-- -----------------------------------------------------
create policy "v2_course_categories_select" on public.course_categories for select to authenticated using (public.current_user_is_active());
create policy "v2_course_categories_insert" on public.course_categories for insert to authenticated with check (public.is_content_manager());
create policy "v2_course_categories_update" on public.course_categories for update to authenticated using (public.is_content_manager()) with check (public.is_content_manager());
create policy "v2_course_categories_delete" on public.course_categories for delete to authenticated using (public.is_admin());

create policy "v2_courses_select"
on public.courses
for select
to authenticated
using (
  public.is_admin_area_user()
  or (
    public.current_user_is_active()
    and status = 'published'
  )
  or exists (
    select 1 from public.enrollments e
    where e.course_id = courses.id
      and e.user_id = auth.uid()
  )
);

create policy "v2_courses_insert" on public.courses for insert to authenticated with check (public.is_content_manager());
create policy "v2_courses_update" on public.courses for update to authenticated using (public.is_content_manager()) with check (public.is_content_manager());
create policy "v2_courses_delete" on public.courses for delete to authenticated using (public.is_admin());

create policy "v2_lessons_select"
on public.lessons
for select
to authenticated
using (
  public.is_admin_area_user()
  or exists (
    select 1 from public.enrollments e
    where e.course_id = lessons.course_id
      and e.user_id = auth.uid()
  )
  or exists (
    select 1 from public.courses c
    where c.id = lessons.course_id
      and c.status = 'published'
  )
);

create policy "v2_lessons_insert" on public.lessons for insert to authenticated with check (public.is_content_manager());
create policy "v2_lessons_update" on public.lessons for update to authenticated using (public.is_content_manager()) with check (public.is_content_manager());
create policy "v2_lessons_delete" on public.lessons for delete to authenticated using (public.is_admin());

create policy "v2_materials_select"
on public.materials
for select
to authenticated
using (
  public.is_admin_area_user()
  or course_id is null
  or exists (
    select 1 from public.enrollments e
    where e.course_id = materials.course_id
      and e.user_id = auth.uid()
  )
);

create policy "v2_materials_insert" on public.materials for insert to authenticated with check (public.is_content_manager());
create policy "v2_materials_update" on public.materials for update to authenticated using (public.is_content_manager()) with check (public.is_content_manager());
create policy "v2_materials_delete" on public.materials for delete to authenticated using (public.is_admin());

-- -----------------------------------------------------
-- 9) Matrículas e progresso
-- -----------------------------------------------------
create policy "v2_enrollments_select"
on public.enrollments
for select
to authenticated
using (user_id = auth.uid() or public.is_admin_area_user());

create policy "v2_enrollments_insert"
on public.enrollments
for insert
to authenticated
with check (public.is_admin_area_user());

create policy "v2_enrollments_update"
on public.enrollments
for update
to authenticated
using (user_id = auth.uid() or public.is_admin_area_user())
with check (user_id = auth.uid() or public.is_admin_area_user());

create policy "v2_enrollments_delete"
on public.enrollments
for delete
to authenticated
using (public.is_manager());

create policy "v2_lesson_progress_select"
on public.lesson_progress
for select
to authenticated
using (user_id = auth.uid() or public.is_admin_area_user());

create policy "v2_lesson_progress_insert"
on public.lesson_progress
for insert
to authenticated
with check (user_id = auth.uid() or public.is_admin_area_user());

create policy "v2_lesson_progress_update"
on public.lesson_progress
for update
to authenticated
using (user_id = auth.uid() or public.is_admin_area_user())
with check (user_id = auth.uid() or public.is_admin_area_user());

create policy "v2_lesson_progress_delete"
on public.lesson_progress
for delete
to authenticated
using (public.is_admin_area_user());

-- -----------------------------------------------------
-- 10) Provas, tentativas e certificados
-- -----------------------------------------------------
create policy "v2_exams_select"
on public.exams
for select
to authenticated
using (
  public.is_admin_area_user()
  or (
    public.current_user_is_active()
    and is_active = true
    and exists (
      select 1 from public.enrollments e
      where e.course_id = exams.course_id
        and e.user_id = auth.uid()
    )
  )
);

create policy "v2_exams_insert" on public.exams for insert to authenticated with check (public.is_content_manager());
create policy "v2_exams_update" on public.exams for update to authenticated using (public.is_content_manager()) with check (public.is_content_manager());
create policy "v2_exams_delete" on public.exams for delete to authenticated using (public.is_admin());

create policy "v2_questions_select"
on public.questions
for select
to authenticated
using (
  public.is_admin_area_user()
  or exists (
    select 1
    from public.exams ex
    join public.enrollments e on e.course_id = ex.course_id
    where ex.id = questions.exam_id
      and ex.is_active = true
      and e.user_id = auth.uid()
  )
);

create policy "v2_questions_insert" on public.questions for insert to authenticated with check (public.is_content_manager());
create policy "v2_questions_update" on public.questions for update to authenticated using (public.is_content_manager()) with check (public.is_content_manager());
create policy "v2_questions_delete" on public.questions for delete to authenticated using (public.is_admin());

create policy "v2_question_options_select"
on public.question_options
for select
to authenticated
using (
  public.is_admin_area_user()
  or exists (
    select 1
    from public.questions q
    join public.exams ex on ex.id = q.exam_id
    join public.enrollments e on e.course_id = ex.course_id
    where q.id = question_options.question_id
      and ex.is_active = true
      and e.user_id = auth.uid()
  )
);

create policy "v2_question_options_insert" on public.question_options for insert to authenticated with check (public.is_content_manager());
create policy "v2_question_options_update" on public.question_options for update to authenticated using (public.is_content_manager()) with check (public.is_content_manager());
create policy "v2_question_options_delete" on public.question_options for delete to authenticated using (public.is_admin());

create policy "v2_exam_attempts_select" on public.exam_attempts for select to authenticated using (user_id = auth.uid() or public.is_admin_area_user());
create policy "v2_exam_attempts_insert" on public.exam_attempts for insert to authenticated with check (user_id = auth.uid() or public.is_admin_area_user());
create policy "v2_exam_attempts_update" on public.exam_attempts for update to authenticated using (user_id = auth.uid() or public.is_admin_area_user()) with check (user_id = auth.uid() or public.is_admin_area_user());
create policy "v2_exam_attempts_delete" on public.exam_attempts for delete to authenticated using (public.is_admin());

create policy "v2_exam_answers_select"
on public.exam_answers
for select
to authenticated
using (
  public.is_admin_area_user()
  or exists (
    select 1 from public.exam_attempts a
    where a.id = exam_answers.attempt_id
      and a.user_id = auth.uid()
  )
);

create policy "v2_exam_answers_insert"
on public.exam_answers
for insert
to authenticated
with check (
  public.is_admin_area_user()
  or exists (
    select 1 from public.exam_attempts a
    where a.id = exam_answers.attempt_id
      and a.user_id = auth.uid()
  )
);

create policy "v2_exam_answers_update" on public.exam_answers for update to authenticated using (public.is_admin_area_user()) with check (public.is_admin_area_user());
create policy "v2_exam_answers_delete" on public.exam_answers for delete to authenticated using (public.is_admin());

create policy "v2_certificates_select" on public.certificates for select to authenticated using (user_id = auth.uid() or public.is_admin_area_user());
create policy "v2_certificates_insert" on public.certificates for insert to authenticated with check (user_id = auth.uid() or public.is_admin_area_user());
create policy "v2_certificates_update" on public.certificates for update to authenticated using (public.is_admin_area_user()) with check (public.is_admin_area_user());
create policy "v2_certificates_delete" on public.certificates for delete to authenticated using (public.is_admin());

-- -----------------------------------------------------
-- 11) Trilhas obrigatórias
-- -----------------------------------------------------
create policy "v2_training_paths_select" on public.training_paths for select to authenticated using (public.current_user_is_active());
create policy "v2_training_paths_insert" on public.training_paths for insert to authenticated with check (public.is_admin_area_user());
create policy "v2_training_paths_update" on public.training_paths for update to authenticated using (public.is_admin_area_user()) with check (public.is_admin_area_user());
create policy "v2_training_paths_delete" on public.training_paths for delete to authenticated using (public.is_admin());

create policy "v2_training_path_courses_select" on public.training_path_courses for select to authenticated using (public.current_user_is_active());
create policy "v2_training_path_courses_insert" on public.training_path_courses for insert to authenticated with check (public.is_admin_area_user());
create policy "v2_training_path_courses_update" on public.training_path_courses for update to authenticated using (public.is_admin_area_user()) with check (public.is_admin_area_user());
create policy "v2_training_path_courses_delete" on public.training_path_courses for delete to authenticated using (public.is_admin_area_user());

-- -----------------------------------------------------
-- 12) Storage: upload restrito para admins/instrutores
-- Leitura permanece compatível com os links públicos já usados no sistema.
-- -----------------------------------------------------
grant select, insert, update, delete on table storage.objects to authenticated;

do $$
declare
  pol text;
begin
  for pol in
    select policyname from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname like 'v2_%'
  loop
    execute format('drop policy if exists %I on storage.objects', pol);
  end loop;
end $$;

create policy "v2_storage_read_course_files"
on storage.objects
for select
to authenticated
using (
  bucket_id in ('course-videos', 'course-pdfs', 'course-images', 'course-materials', 'materials')
);

create policy "v2_storage_insert_course_files"
on storage.objects
for insert
to authenticated
with check (
  bucket_id in ('course-videos', 'course-pdfs', 'course-images', 'course-materials', 'materials')
  and public.is_content_manager()
);

create policy "v2_storage_update_course_files"
on storage.objects
for update
to authenticated
using (
  bucket_id in ('course-videos', 'course-pdfs', 'course-images', 'course-materials', 'materials')
  and public.is_content_manager()
)
with check (
  bucket_id in ('course-videos', 'course-pdfs', 'course-images', 'course-materials', 'materials')
  and public.is_content_manager()
);

create policy "v2_storage_delete_course_files"
on storage.objects
for delete
to authenticated
using (
  bucket_id in ('course-videos', 'course-pdfs', 'course-images', 'course-materials', 'materials')
  and public.is_admin()
);

-- -----------------------------------------------------
-- 13) Confirma Rodrigo como admin, se existir no Auth/Profile
-- -----------------------------------------------------
update public.profiles
set role = 'admin', is_active = true, situation = 'active', updated_at = now()
where lower(email) = 'rodrigo.franco@nacar.com.br';

-- =====================================================
-- Fim v2.0
-- =====================================================


-- >>>>>>>>>> v3.0_security_hardening.sql <<<<<<<<<<

-- =====================================================
-- FACULDADE NACAR LMS
-- v3.0 — Blindagem de segurança
--
-- Corrige:
--  1) Usuário comum conseguia alterar o próprio "role" (virar admin).
--  2) Gestor conseguia promover usuários a admin/gestor ou editar admins.
--  3) Gabarito das provas (is_correct) era enviado ao navegador do aluno.
--  4) Nota da prova era calculada no navegador e gravada pelo aluno.
--  5) Aluno conseguia emitir o próprio certificado e marcar matrícula como aprovada.
--  6) Leitura do Storage liberada até para usuários inativos.
--
-- Pré-requisito: v2.0_security_rls.sql já aplicado.
-- Rode no SQL Editor do Supabase DEPOIS de publicar o código da v3.0
-- (a tela de prova passa a usar as funções get_exam_questions e submit_exam).
-- Pode ser executado mais de uma vez.
-- =====================================================

-- -----------------------------------------------------
-- 0) Função auxiliar: chamada "privilegiada"?
--    Verdadeiro para SQL Editor / service role (API do servidor)
--    ou quando uma função interna do LMS liga a flag nacar.internal.
-- -----------------------------------------------------
create or replace function public.nacar_is_privileged_context()
returns boolean
language sql
stable
set search_path = public
as $$
  -- session_user não muda dentro de funções SECURITY DEFINER:
  -- 'postgres'/'supabase_admin' = SQL Editor; via API é sempre 'authenticator'.
  select
    coalesce(auth.role(), '') = 'service_role'
    or session_user in ('postgres', 'supabase_admin')
    or coalesce(current_setting('nacar.internal', true), '') = 'on';
$$;

revoke all on function public.nacar_is_privileged_context() from public, anon;

-- -----------------------------------------------------
-- 1) PROFILES — trava de colunas sensíveis
-- -----------------------------------------------------
create or replace function public.nacar_protect_profiles()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_self_editable text[] := array['full_name', 'phone', 'whatsapp', 'updated_at'];
  v_new jsonb;
  v_old jsonb;
  k text;
begin
  if public.nacar_is_privileged_context() or public.is_admin() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    -- Gestor só cria funcionário ou instrutor.
    if public.is_manager() and new.role in ('funcionario', 'instrutor') then
      return new;
    end if;
    raise exception 'Sem permissão para criar este perfil.' using errcode = '42501';
  end if;

  -- UPDATE
  if new.id <> old.id then
    raise exception 'Não é permitido alterar o ID do perfil.' using errcode = '42501';
  end if;

  -- Gestor editando outra pessoa
  if public.is_manager() and old.id <> auth.uid() then
    if old.role not in ('funcionario', 'instrutor') or new.role not in ('funcionario', 'instrutor') then
      raise exception 'Gestor só pode gerenciar funcionários e instrutores.' using errcode = '42501';
    end if;
    return new;
  end if;

  -- Qualquer usuário (inclusive gestor) editando o próprio perfil:
  -- só pode mexer em nome, telefone e WhatsApp.
  v_new := to_jsonb(new);
  v_old := to_jsonb(old);
  foreach k in array v_self_editable loop
    v_new := v_new - k;
    v_old := v_old - k;
  end loop;

  if v_new is distinct from v_old then
    raise exception 'Você só pode alterar nome, telefone e WhatsApp do seu perfil.' using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists nacar_protect_profiles on public.profiles;
create trigger nacar_protect_profiles
before insert or update on public.profiles
for each row execute function public.nacar_protect_profiles();

-- -----------------------------------------------------
-- 2) ENROLLMENTS — aluno só atualiza progresso
--    Campos protegidos são silenciosamente mantidos (não quebra a tela).
-- -----------------------------------------------------
create or replace function public.nacar_protect_enrollments()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_editable text[] := array['progress', 'status', 'started_at', 'completed_at', 'updated_at'];
  v_new jsonb;
  v_old jsonb;
  k text;
begin
  if public.nacar_is_privileged_context() or public.is_admin_area_user() then
    return new;
  end if;

  v_new := to_jsonb(new);
  v_old := to_jsonb(old);
  foreach k in array v_editable loop
    v_new := v_new - k;
    v_old := v_old - k;
  end loop;

  if v_new is distinct from v_old then
    raise exception 'Não é permitido alterar esta matrícula.' using errcode = '42501';
  end if;

  -- Aprovação/reprovação só pela correção oficial da prova.
  if old.status in ('approved', 'failed') then
    new.status := old.status;
    new.completed_at := old.completed_at;
    new.progress := old.progress;
  elsif new.status in ('approved', 'failed') then
    new.status := old.status;
  end if;

  new.progress := least(greatest(coalesce(new.progress, 0), 0), 100);
  return new;
end;
$$;

drop trigger if exists nacar_protect_enrollments on public.enrollments;
create trigger nacar_protect_enrollments
before update on public.enrollments
for each row execute function public.nacar_protect_enrollments();

-- -----------------------------------------------------
-- 3) PROVAS — gabarito e correção ficam só no servidor
-- -----------------------------------------------------
drop policy if exists "v2_questions_select" on public.questions;
drop policy if exists "v3_questions_select" on public.questions;
create policy "v3_questions_select"
on public.questions for select to authenticated
using (public.is_admin_area_user());

drop policy if exists "v2_question_options_select" on public.question_options;
drop policy if exists "v3_question_options_select" on public.question_options;
create policy "v3_question_options_select"
on public.question_options for select to authenticated
using (public.is_admin_area_user());

-- Tentativas: aluno só lê as próprias; quem grava é a função submit_exam.
drop policy if exists "v2_exam_attempts_insert" on public.exam_attempts;
drop policy if exists "v2_exam_attempts_update" on public.exam_attempts;
drop policy if exists "v3_exam_attempts_insert" on public.exam_attempts;
drop policy if exists "v3_exam_attempts_update" on public.exam_attempts;
create policy "v3_exam_attempts_insert" on public.exam_attempts for insert to authenticated with check (public.is_admin());
create policy "v3_exam_attempts_update" on public.exam_attempts for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- Respostas: só a equipe do LMS lê (evita "colar" o gabarito entre tentativas).
drop policy if exists "v2_exam_answers_select" on public.exam_answers;
drop policy if exists "v2_exam_answers_insert" on public.exam_answers;
drop policy if exists "v3_exam_answers_select" on public.exam_answers;
drop policy if exists "v3_exam_answers_insert" on public.exam_answers;
create policy "v3_exam_answers_select" on public.exam_answers for select to authenticated using (public.is_admin_area_user());
create policy "v3_exam_answers_insert" on public.exam_answers for insert to authenticated with check (public.is_admin());

-- Certificados: emitidos apenas pela correção oficial ou por admin.
drop policy if exists "v2_certificates_insert" on public.certificates;
drop policy if exists "v2_certificates_update" on public.certificates;
drop policy if exists "v3_certificates_insert" on public.certificates;
drop policy if exists "v3_certificates_update" on public.certificates;
create policy "v3_certificates_insert" on public.certificates for insert to authenticated with check (public.is_admin());
create policy "v3_certificates_update" on public.certificates for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- Código público de validação do certificado
alter table public.certificates
add column if not exists verification_code text;

update public.certificates
set verification_code = upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12))
where verification_code is null;

alter table public.certificates
alter column verification_code set default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));

create unique index if not exists certificates_verification_code_idx
on public.certificates(verification_code);

-- 3.1) Perguntas da prova SEM gabarito
create or replace function public.get_exam_questions(p_exam_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_course uuid;
  v_active boolean;
  v_lessons int;
  v_done int;
begin
  if v_uid is null or not public.current_user_is_active() then
    raise exception 'Sessão inválida.' using errcode = '42501';
  end if;

  select course_id, coalesce(is_active, true) into v_course, v_active
  from exams where id = p_exam_id;

  if v_course is null then
    raise exception 'Prova não encontrada.' using errcode = 'P0002';
  end if;

  if not public.is_admin_area_user() then
    if not v_active then
      raise exception 'Prova indisponível.' using errcode = '42501';
    end if;

    if not exists (select 1 from enrollments where user_id = v_uid and course_id = v_course) then
      raise exception 'Você não está matriculado neste curso.' using errcode = '42501';
    end if;

    select count(*) into v_lessons from lessons where course_id = v_course;
    select count(*) into v_done
    from lesson_progress lp
    join lessons l on l.id = lp.lesson_id
    where lp.user_id = v_uid and l.course_id = v_course and lp.is_completed = true;

    if v_done < v_lessons then
      raise exception 'Conclua todas as aulas antes de fazer a prova.' using errcode = '42501';
    end if;
  end if;

  return coalesce((
    select jsonb_agg(
      jsonb_build_object(
        'id', q.id,
        'question_text', q.question_text,
        'points', coalesce(q.points, 1),
        'order_index', q.order_index,
        'question_options', coalesce((
          select jsonb_agg(
            jsonb_build_object('id', o.id, 'option_text', o.option_text, 'order_index', o.order_index)
            order by o.order_index
          )
          from question_options o
          where o.question_id = q.id
        ), '[]'::jsonb)
      )
      order by q.order_index
    )
    from questions q
    where q.exam_id = p_exam_id
  ), '[]'::jsonb);
end;
$$;

-- 3.2) Correção oficial da prova
create or replace function public.submit_exam(p_exam_id uuid, p_answers jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_exam record;
  v_attempts int;
  v_max int;
  v_lessons int;
  v_done int;
  v_q record;
  v_opt uuid;
  v_ok boolean;
  v_total numeric := 0;
  v_earned numeric := 0;
  v_correct int := 0;
  v_count int := 0;
  v_score int;
  v_status text;
  v_attempt uuid;
  v_code text;
begin
  if v_uid is null or not public.current_user_is_active() then
    raise exception 'Sessão inválida.' using errcode = '42501';
  end if;

  if p_answers is null or jsonb_typeof(p_answers) <> 'object' then
    raise exception 'Respostas inválidas.' using errcode = '22023';
  end if;

  select id, course_id, coalesce(minimum_score, 80) as minimum_score,
         coalesce(max_attempts, 3) as max_attempts, coalesce(is_active, true) as is_active
  into v_exam
  from exams where id = p_exam_id;

  if v_exam.id is null or not v_exam.is_active then
    raise exception 'Prova indisponível.' using errcode = '42501';
  end if;

  if not exists (select 1 from enrollments where user_id = v_uid and course_id = v_exam.course_id) then
    raise exception 'Você não está matriculado neste curso.' using errcode = '42501';
  end if;

  -- Evita envio duplo simultâneo
  perform pg_advisory_xact_lock(hashtext(v_uid::text || ':' || p_exam_id::text));

  if exists (select 1 from exam_attempts where user_id = v_uid and exam_id = p_exam_id and status = 'passed') then
    raise exception 'Você já foi aprovado nesta prova.' using errcode = '42501';
  end if;

  v_max := v_exam.max_attempts;
  select count(*) into v_attempts
  from exam_attempts where user_id = v_uid and exam_id = p_exam_id and status in ('passed', 'failed');

  if v_attempts >= v_max then
    raise exception 'Você atingiu o limite de tentativas desta prova.' using errcode = '42501';
  end if;

  select count(*) into v_lessons from lessons where course_id = v_exam.course_id;
  select count(*) into v_done
  from lesson_progress lp
  join lessons l on l.id = lp.lesson_id
  where lp.user_id = v_uid and l.course_id = v_exam.course_id and lp.is_completed = true;

  if v_done < v_lessons then
    raise exception 'Conclua todas as aulas antes de fazer a prova.' using errcode = '42501';
  end if;

  insert into exam_attempts (user_id, exam_id, course_id, score, status, started_at)
  values (v_uid, p_exam_id, v_exam.course_id, 0, 'started', now())
  returning id into v_attempt;

  for v_q in
    select id, coalesce(points, 1) as pts from questions where exam_id = p_exam_id order by order_index
  loop
    v_count := v_count + 1;
    v_total := v_total + v_q.pts;

    begin
      v_opt := nullif(p_answers ->> v_q.id::text, '')::uuid;
    exception when invalid_text_representation then
      v_opt := null;
    end;

    if v_opt is null then
      raise exception 'Responda todas as perguntas antes de enviar.' using errcode = '22023';
    end if;

    select coalesce(is_correct, false) into v_ok
    from question_options where id = v_opt and question_id = v_q.id;

    if not found then
      raise exception 'Alternativa inválida.' using errcode = '22023';
    end if;

    if v_ok then
      v_earned := v_earned + v_q.pts;
      v_correct := v_correct + 1;
    end if;

    insert into exam_answers (attempt_id, question_id, selected_option_id, is_correct)
    values (v_attempt, v_q.id, v_opt, v_ok);
  end loop;

  if v_count = 0 then
    raise exception 'Esta prova ainda não tem perguntas.' using errcode = '22023';
  end if;

  v_score := case when v_total > 0 then round((v_earned / v_total) * 100) else 0 end;
  v_status := case when v_score >= v_exam.minimum_score then 'passed' else 'failed' end;

  update exam_attempts
  set score = v_score, status = v_status, finished_at = now()
  where id = v_attempt;

  -- Libera as escritas internas (triggers de proteção respeitam esta flag)
  perform set_config('nacar.internal', 'on', true);

  if v_status = 'passed' then
    insert into certificates (user_id, course_id, certificate_url, issued_at)
    values (v_uid, v_exam.course_id, null, now())
    on conflict (user_id, course_id) do nothing;

    update enrollments
    set status = 'approved', progress = 100, completed_at = now(), updated_at = now()
    where user_id = v_uid and course_id = v_exam.course_id;
  else
    update enrollments
    set status = case when v_attempts + 1 >= v_max then 'failed' else 'completed' end,
        progress = 100,
        completed_at = coalesce(completed_at, now()),
        updated_at = now()
    where user_id = v_uid and course_id = v_exam.course_id;
  end if;

  perform set_config('nacar.internal', 'off', true);

  select verification_code into v_code from certificates where user_id = v_uid and course_id = v_exam.course_id;

  return jsonb_build_object(
    'score', v_score,
    'status', v_status,
    'correct', v_correct,
    'total', v_count,
    'attempts_used', v_attempts + 1,
    'max_attempts', v_max,
    'certificate_code', case when v_status = 'passed' then v_code else null end
  );
end;
$$;

revoke all on function public.get_exam_questions(uuid) from public, anon;
revoke all on function public.submit_exam(uuid, jsonb) from public, anon;
grant execute on function public.get_exam_questions(uuid) to authenticated;
grant execute on function public.submit_exam(uuid, jsonb) to authenticated;

-- Funções de trigger não devem ser chamáveis pela API
revoke all on function public.nacar_protect_profiles() from public, anon, authenticated;
revoke all on function public.nacar_protect_enrollments() from public, anon, authenticated;

-- -----------------------------------------------------
-- 4) STORAGE — leitura só para usuários ativos
--    Obs.: buckets marcados como "Public" no painel continuam acessíveis
--    pela URL pública. Ver recomendação no INSTRUCOES_V3_0.txt.
-- -----------------------------------------------------
-- Remove as policies antigas da v1.7, que deixavam QUALQUER usuário logado
-- enviar, sobrescrever e apagar vídeos/PDFs dos cursos (somavam com as da v2.0).
drop policy if exists "lms_storage_read_public_buckets" on storage.objects;
drop policy if exists "lms_storage_insert_authenticated_buckets" on storage.objects;
drop policy if exists "lms_storage_update_authenticated_buckets" on storage.objects;
drop policy if exists "lms_storage_delete_authenticated_buckets" on storage.objects;

drop policy if exists "v2_storage_read_course_files" on storage.objects;
drop policy if exists "v3_storage_read_course_files" on storage.objects;
create policy "v3_storage_read_course_files"
on storage.objects for select to authenticated
using (
  bucket_id in ('course-videos', 'course-pdfs', 'course-images', 'course-materials', 'materials')
  and public.current_user_is_active()
);

-- -----------------------------------------------------
-- 5) Conferência rápida (deve retornar as policies v3_ e os triggers)
-- -----------------------------------------------------
select tablename, policyname, cmd
from pg_policies
where policyname like 'v3_%'
order by tablename, policyname;

-- =====================================================
-- Fim v3.0
-- =====================================================


-- >>>>>>>>>> v3.1_experiencia_relatorios.sql <<<<<<<<<<

-- =====================================================
-- FACULDADE NACAR LMS
-- v3.1 — Prazos, notificações e validação pública de certificado
--
-- Pré-requisito: v3.0_security_hardening.sql já aplicado.
-- Pode ser executado mais de uma vez.
-- =====================================================

-- -----------------------------------------------------
-- 1) Prazo de conclusão por matrícula
-- -----------------------------------------------------
alter table public.enrollments
add column if not exists due_date date;

create index if not exists enrollments_due_date_idx on public.enrollments(due_date);

-- Prazo padrão (em dias) ao aplicar uma trilha obrigatória
alter table public.training_paths
add column if not exists deadline_days integer
check (deadline_days is null or deadline_days between 1 and 365);

-- -----------------------------------------------------
-- 2) Notificações
--    user_id nulo = aviso geral para todos os colaboradores.
-- -----------------------------------------------------
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 140),
  body text check (body is null or char_length(body) <= 1000),
  link text check (link is null or link ~ '^/[A-Za-z0-9/_?=&%.-]*$'),
  kind text not null default 'info' check (kind in ('info', 'course', 'deadline', 'announcement')),
  created_by uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create index if not exists notifications_user_idx on public.notifications(user_id, created_at desc);

create table if not exists public.notification_reads (
  notification_id uuid not null references public.notifications(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade default auth.uid(),
  read_at timestamptz not null default now(),
  primary key (notification_id, user_id)
);

alter table public.notifications enable row level security;
alter table public.notification_reads enable row level security;

grant select, insert, delete on public.notifications to authenticated;
grant select, insert, delete on public.notification_reads to authenticated;
revoke all on public.notifications, public.notification_reads from anon;

drop policy if exists "v3_notifications_select" on public.notifications;
drop policy if exists "v3_notifications_insert" on public.notifications;
drop policy if exists "v3_notifications_delete" on public.notifications;

create policy "v3_notifications_select" on public.notifications for select to authenticated
using (
  public.current_user_is_active()
  and (user_id = auth.uid() or user_id is null or public.is_admin_area_user())
);

create policy "v3_notifications_insert" on public.notifications for insert to authenticated
with check (public.is_manager() and created_by = auth.uid());

create policy "v3_notifications_delete" on public.notifications for delete to authenticated
using (public.is_admin() or (public.is_manager() and created_by = auth.uid()));

drop policy if exists "v3_notification_reads_select" on public.notification_reads;
drop policy if exists "v3_notification_reads_insert" on public.notification_reads;
drop policy if exists "v3_notification_reads_delete" on public.notification_reads;

create policy "v3_notification_reads_select" on public.notification_reads for select to authenticated
using (user_id = auth.uid());

create policy "v3_notification_reads_insert" on public.notification_reads for insert to authenticated
with check (user_id = auth.uid());

create policy "v3_notification_reads_delete" on public.notification_reads for delete to authenticated
using (user_id = auth.uid());

-- Aviso automático quando um curso é liberado (matrícula nova)
create or replace function public.nacar_notify_enrollment()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_title text;
  v_slug text;
begin
  select title, slug into v_title, v_slug from courses where id = new.course_id;

  if v_title is not null then
    insert into notifications (user_id, title, body, link, kind, created_by)
    values (
      new.user_id,
      left('Novo curso liberado: ' || v_title, 140),
      case when new.due_date is not null
        then 'Prazo para concluir: ' || to_char(new.due_date, 'DD/MM/YYYY') || '.'
        else 'O curso já está disponível em Meus cursos.'
      end,
      case when v_slug ~ '^[A-Za-z0-9_-]+$' then '/cursos/' || v_slug else '/cursos' end,
      'course',
      null
    );
  end if;

  return new;
end;
$$;

revoke all on function public.nacar_notify_enrollment() from public, anon, authenticated;

drop trigger if exists nacar_notify_enrollment on public.enrollments;
create trigger nacar_notify_enrollment
after insert on public.enrollments
for each row execute function public.nacar_notify_enrollment();

-- -----------------------------------------------------
-- 3) Validação pública de certificado (sem login)
--    Retorna apenas nome, curso e data. Nada mais é exposto.
-- -----------------------------------------------------
create or replace function public.verify_certificate(p_code text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_code text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  v_result jsonb;
begin
  if char_length(v_code) <> 12 then
    return null;
  end if;

  select jsonb_build_object(
    'code', c.verification_code,
    'full_name', p.full_name,
    'course_title', co.title,
    'issued_at', c.issued_at
  )
  into v_result
  from certificates c
  join profiles p on p.id = c.user_id
  join courses co on co.id = c.course_id
  where c.verification_code = v_code;

  return v_result;
end;
$$;

revoke all on function public.verify_certificate(text) from public;
grant execute on function public.verify_certificate(text) to anon, authenticated;

-- -----------------------------------------------------
-- 4) Prazo editável só pela equipe (a trava da v3.0 já impede o aluno,
--    pois due_date não está na lista de campos que o aluno pode mudar).
-- -----------------------------------------------------

-- -----------------------------------------------------
-- 5) Permissões da API (projetos Supabase novos não liberam sozinhos)
-- -----------------------------------------------------
grant usage on schema public to anon, authenticated;

grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

grant execute on function
  public.current_user_role(),
  public.current_user_is_active(),
  public.is_admin(),
  public.is_manager(),
  public.is_content_manager(),
  public.is_admin_area_user()
to authenticated;

grant execute on function public.get_exam_questions(uuid) to authenticated;
grant execute on function public.submit_exam(uuid, jsonb) to authenticated;
grant execute on function public.verify_certificate(text) to anon, authenticated;


select 'v3.1 aplicada' as status;


-- >>>>>>>>>> v3.2_gestor_loja_arquivos_privados.sql <<<<<<<<<<

-- =====================================================
-- FACULDADE NACAR LMS
-- v3.2 — Gestor por loja + arquivos privados
--
-- 1) Gestor vê e gerencia SÓ os colaboradores da própria loja
--    (perfil, matrículas, progresso, provas, certificados, avisos).
--    Admin e instrutor continuam vendo todos.
--    ATENÇÃO: gestor sem loja cadastrada passa a ver só a si mesmo.
-- 2) Vídeos, PDFs e imagens deixam de ser públicos: só abrem para
--    usuários logados e ativos, por links temporários.
--
-- Pré-requisito: v3.0 e v3.1 aplicadas. Pode rodar mais de uma vez.
-- =====================================================

-- -----------------------------------------------------
-- 1) Funções auxiliares
-- -----------------------------------------------------
create or replace function public.current_user_store_id()
returns uuid
language sql
security definer
set search_path = public
stable
as $$
  select store_id from public.profiles where id = auth.uid() limit 1;
$$;

-- Pode o usuário logado ver/gerenciar os dados de p_user?
create or replace function public.can_see_user(p_user uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select
    p_user = auth.uid()
    or (public.current_user_is_active() and public.current_user_role() in ('admin', 'instrutor'))
    or (
      public.current_user_is_active()
      and public.current_user_role() = 'gestor'
      and exists (
        select 1 from public.profiles t
        where t.id = p_user
          and t.store_id is not null
          and t.store_id = public.current_user_store_id()
      )
    );
$$;

revoke all on function public.current_user_store_id() from public, anon;
revoke all on function public.can_see_user(uuid) from public, anon;
grant execute on function public.current_user_store_id() to authenticated;
grant execute on function public.can_see_user(uuid) to authenticated;

-- -----------------------------------------------------
-- 2) Profiles
-- -----------------------------------------------------
drop policy if exists "v2_profiles_select" on public.profiles;
drop policy if exists "v2_profiles_update" on public.profiles;
drop policy if exists "v2_profiles_insert" on public.profiles;
drop policy if exists "v3_profiles_select" on public.profiles;
drop policy if exists "v3_profiles_update" on public.profiles;
drop policy if exists "v3_profiles_insert" on public.profiles;

create policy "v3_profiles_select" on public.profiles for select to authenticated
using (public.can_see_user(id));

create policy "v3_profiles_insert" on public.profiles for insert to authenticated
with check (
  public.is_admin()
  or (public.is_manager() and store_id is not null and store_id = public.current_user_store_id())
);

create policy "v3_profiles_update" on public.profiles for update to authenticated
using (id = auth.uid() or public.is_admin() or (public.is_manager() and public.can_see_user(id)))
with check (id = auth.uid() or public.is_admin() or (public.is_manager() and public.can_see_user(id)));

-- Trava extra: gestor não move colaborador para outra loja
create or replace function public.nacar_protect_profiles()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_self_editable text[] := array['full_name', 'phone', 'whatsapp', 'updated_at'];
  v_new jsonb;
  v_old jsonb;
  k text;
begin
  if public.nacar_is_privileged_context() or public.is_admin() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if public.is_manager()
       and new.role in ('funcionario', 'instrutor')
       and new.store_id is not null
       and new.store_id = public.current_user_store_id() then
      return new;
    end if;
    raise exception 'Sem permissão para criar este perfil.' using errcode = '42501';
  end if;

  if new.id <> old.id then
    raise exception 'Não é permitido alterar o ID do perfil.' using errcode = '42501';
  end if;

  if public.is_manager() and old.id <> auth.uid() then
    if old.role not in ('funcionario', 'instrutor') or new.role not in ('funcionario', 'instrutor') then
      raise exception 'Gestor só pode gerenciar funcionários e instrutores.' using errcode = '42501';
    end if;
    if new.store_id is distinct from old.store_id then
      raise exception 'Gestor não pode transferir colaborador de loja.' using errcode = '42501';
    end if;
    return new;
  end if;

  v_new := to_jsonb(new);
  v_old := to_jsonb(old);
  foreach k in array v_self_editable loop
    v_new := v_new - k;
    v_old := v_old - k;
  end loop;

  if v_new is distinct from v_old then
    raise exception 'Você só pode alterar nome, telefone e WhatsApp do seu perfil.' using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke all on function public.nacar_protect_profiles() from public, anon, authenticated;

-- -----------------------------------------------------
-- 3) Matrículas, progresso, provas e certificados
-- -----------------------------------------------------
drop policy if exists "v2_enrollments_select" on public.enrollments;
drop policy if exists "v2_enrollments_insert" on public.enrollments;
drop policy if exists "v2_enrollments_update" on public.enrollments;
drop policy if exists "v2_enrollments_delete" on public.enrollments;
drop policy if exists "v3_enrollments_select" on public.enrollments;
drop policy if exists "v3_enrollments_insert" on public.enrollments;
drop policy if exists "v3_enrollments_update" on public.enrollments;
drop policy if exists "v3_enrollments_delete" on public.enrollments;

create policy "v3_enrollments_select" on public.enrollments for select to authenticated
using (public.can_see_user(user_id));
create policy "v3_enrollments_insert" on public.enrollments for insert to authenticated
with check (public.is_admin_area_user() and public.can_see_user(user_id));
create policy "v3_enrollments_update" on public.enrollments for update to authenticated
using (user_id = auth.uid() or (public.is_admin_area_user() and public.can_see_user(user_id)))
with check (user_id = auth.uid() or (public.is_admin_area_user() and public.can_see_user(user_id)));
create policy "v3_enrollments_delete" on public.enrollments for delete to authenticated
using (public.is_manager() and public.can_see_user(user_id));

drop policy if exists "v2_lesson_progress_select" on public.lesson_progress;
drop policy if exists "v2_lesson_progress_insert" on public.lesson_progress;
drop policy if exists "v2_lesson_progress_update" on public.lesson_progress;
drop policy if exists "v2_lesson_progress_delete" on public.lesson_progress;
drop policy if exists "v3_lesson_progress_select" on public.lesson_progress;
drop policy if exists "v3_lesson_progress_insert" on public.lesson_progress;
drop policy if exists "v3_lesson_progress_update" on public.lesson_progress;
drop policy if exists "v3_lesson_progress_delete" on public.lesson_progress;

create policy "v3_lesson_progress_select" on public.lesson_progress for select to authenticated
using (public.can_see_user(user_id));
create policy "v3_lesson_progress_insert" on public.lesson_progress for insert to authenticated
with check (user_id = auth.uid() or (public.is_admin_area_user() and public.can_see_user(user_id)));
create policy "v3_lesson_progress_update" on public.lesson_progress for update to authenticated
using (user_id = auth.uid() or (public.is_admin_area_user() and public.can_see_user(user_id)))
with check (user_id = auth.uid() or (public.is_admin_area_user() and public.can_see_user(user_id)));
create policy "v3_lesson_progress_delete" on public.lesson_progress for delete to authenticated
using (public.is_admin_area_user() and public.can_see_user(user_id));

drop policy if exists "v2_exam_attempts_select" on public.exam_attempts;
drop policy if exists "v3_exam_attempts_select" on public.exam_attempts;
create policy "v3_exam_attempts_select" on public.exam_attempts for select to authenticated
using (public.can_see_user(user_id));

drop policy if exists "v3_exam_answers_select" on public.exam_answers;
create policy "v3_exam_answers_select" on public.exam_answers for select to authenticated
using (
  public.is_admin_area_user()
  and exists (select 1 from public.exam_attempts a where a.id = exam_answers.attempt_id and public.can_see_user(a.user_id))
);

drop policy if exists "v2_certificates_select" on public.certificates;
drop policy if exists "v3_certificates_select" on public.certificates;
create policy "v3_certificates_select" on public.certificates for select to authenticated
using (public.can_see_user(user_id));

drop policy if exists "v2_user_group_members_select" on public.user_group_members;
drop policy if exists "v3_user_group_members_select" on public.user_group_members;
create policy "v3_user_group_members_select" on public.user_group_members for select to authenticated
using (public.can_see_user(user_id));

-- -----------------------------------------------------
-- 4) Avisos: gestor só envia para colaboradores da própria loja
--    (aviso geral para todos fica só com o admin)
-- -----------------------------------------------------
drop policy if exists "v3_notifications_select" on public.notifications;
drop policy if exists "v3_notifications_insert" on public.notifications;

create policy "v3_notifications_select" on public.notifications for select to authenticated
using (
  public.current_user_is_active()
  and (user_id = auth.uid() or user_id is null or (public.is_admin_area_user() and public.can_see_user(user_id)))
);

create policy "v3_notifications_insert" on public.notifications for insert to authenticated
with check (
  created_by = auth.uid()
  and (public.is_admin() or (public.is_manager() and user_id is not null and public.can_see_user(user_id)))
);

-- -----------------------------------------------------
-- 5) Arquivos privados
--    Os links salvos continuam iguais; o site gera um link temporário
--    (válido por algumas horas) na hora de exibir.
-- -----------------------------------------------------
update storage.buckets
set public = false
where id in ('course-videos', 'course-pdfs', 'course-images', 'course-materials', 'materials');

drop policy if exists "v3_storage_read_course_files" on storage.objects;
create policy "v3_storage_read_course_files"
on storage.objects for select to authenticated
using (
  bucket_id in ('course-videos', 'course-pdfs', 'course-images', 'course-materials', 'materials')
  and public.current_user_is_active()
);

select 'v3.2 aplicada' as status;


-- >>>>>>>>>> v3.3_lembrete_prazo_email.sql <<<<<<<<<<

-- =====================================================
-- FACULDADE NACAR LMS
-- v3.3 — Lembrete de prazo por e-mail
-- Guarda o dia do último e-mail enviado por matrícula, para não
-- mandar o mesmo lembrete duas vezes no mesmo dia.
-- Pode rodar mais de uma vez.
-- =====================================================

alter table public.enrollments
add column if not exists last_reminder_on date;

select 'v3.3 aplicada' as status;

-- =====================================================
-- FACULDADE NACAR LMS
-- v3.4 — Administrador master + auditoria
--
-- 1) Administrador master (um só):
--    - não aparece para mais ninguém (nem para outros admins);
--    - só ele mesmo altera o próprio cadastro;
--    - não pode ser rebaixado, inativado nem excluído por ninguém;
--    - só ele cria, altera ou exclui outros administradores.
-- 2) Auditoria: registro de quem fez o quê (usuários, matrículas,
--    cursos, provas, gabarito, biblioteca, certificados, lojas,
--    trilhas, avisos e acessos). Só o master consegue ler.
--    O registro não pode ser alterado nem apagado pelo sistema.
-- 3) Último acesso de cada usuário (profiles.last_seen_at).
-- 4) Troca de senha obrigatória no primeiro acesso e depois de
--    uma senha redefinida pelo admin/gestor.
--
-- Pré-requisito: v3.0 a v3.3 aplicadas. Pode rodar mais de uma vez.
-- No final, troque o e-mail em "DEFINIR MASTER" se precisar.
-- =====================================================

-- -----------------------------------------------------
-- 1) Colunas novas
-- -----------------------------------------------------
alter table public.profiles add column if not exists is_master boolean not null default false;
alter table public.profiles add column if not exists last_seen_at timestamptz;
alter table public.profiles add column if not exists must_change_password boolean not null default false;

-- Só pode existir UM master.
create unique index if not exists profiles_single_master on public.profiles ((true)) where is_master;

-- -----------------------------------------------------
-- 2) Funções auxiliares
-- -----------------------------------------------------
create or replace function public.current_user_is_master()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select coalesce(
    (select p.is_master from public.profiles p where p.id = auth.uid()),
    false
  ) and public.current_user_is_active();
$$;

create or replace function public.is_master_user(p_user uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select coalesce((select p.is_master from public.profiles p where p.id = p_user), false);
$$;

-- Edição de SQL direto no Supabase (SQL Editor).
create or replace function public.nacar_is_sql_editor()
returns boolean
language sql
stable
as $$
  select session_user in ('postgres', 'supabase_admin');
$$;

revoke all on function public.current_user_is_master() from public, anon;
revoke all on function public.is_master_user(uuid) from public, anon, authenticated;
revoke all on function public.nacar_is_sql_editor() from public, anon;
grant execute on function public.current_user_is_master() to authenticated;
grant execute on function public.nacar_is_sql_editor() to authenticated;

-- O master fica invisível para todos, menos para ele mesmo.
create or replace function public.can_see_user(p_user uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select
    p_user = auth.uid()
    or (
      not public.is_master_user(p_user)
      and (
        (public.current_user_is_active() and public.current_user_role() in ('admin', 'instrutor'))
        or (
          public.current_user_is_active()
          and public.current_user_role() = 'gestor'
          and exists (
            select 1 from public.profiles t
            where t.id = p_user
              and t.store_id is not null
              and t.store_id = public.current_user_store_id()
          )
        )
      )
    );
$$;

revoke all on function public.can_see_user(uuid) from public, anon;
grant execute on function public.can_see_user(uuid) to authenticated;

-- A exclusão de perfil passa a respeitar a mesma visibilidade.
drop policy if exists "v2_profiles_delete" on public.profiles;
drop policy if exists "v3_profiles_delete" on public.profiles;
create policy "v3_profiles_delete" on public.profiles for delete to authenticated
using (public.is_admin() and public.can_see_user(id) and id <> auth.uid());

-- -----------------------------------------------------
-- 3) Trava do master e dos administradores
--    (roda antes de nacar_protect_profiles: ordem alfabética)
-- -----------------------------------------------------
create or replace function public.nacar_protect_master()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_is_master boolean := public.current_user_is_master();
begin
  -- SQL Editor do Supabase: liberado (é por onde se define o master).
  if public.nacar_is_sql_editor() then
    return coalesce(new, old);
  end if;

  -- A marca de master só muda pelo SQL Editor, nem a API do servidor muda.
  if tg_op = 'INSERT' and new.is_master then
    raise exception 'Operação não permitida.' using errcode = '42501';
  end if;
  if tg_op = 'UPDATE' and new.is_master is distinct from old.is_master then
    raise exception 'Operação não permitida.' using errcode = '42501';
  end if;

  -- A API do servidor (service role) faz as próprias checagens.
  if coalesce(auth.role(), '') = 'service_role' then
    if tg_op = 'DELETE' and old.is_master then
      raise exception 'Este perfil é protegido.' using errcode = '42501';
    end if;
    return coalesce(new, old);
  end if;

  if tg_op = 'INSERT' then
    if new.role = 'admin' and not v_is_master then
      raise exception 'Só o administrador master pode criar administradores.' using errcode = '42501';
    end if;
    return new;
  end if;

  if tg_op = 'DELETE' then
    if old.is_master then
      raise exception 'Este perfil é protegido.' using errcode = '42501';
    end if;
    if old.role = 'admin' and not v_is_master then
      raise exception 'Só o administrador master pode excluir administradores.' using errcode = '42501';
    end if;
    return old;
  end if;

  -- UPDATE
  if old.is_master then
    if auth.uid() is distinct from old.id then
      raise exception 'Este perfil é protegido.' using errcode = '42501';
    end if;
    if new.role <> 'admin' or new.is_active is false
       or lower(coalesce(new.situation, 'active')) in ('inactive', 'inativo', 'blocked', 'bloqueado') then
      raise exception 'O administrador master não pode ser rebaixado nem inativado.' using errcode = '42501';
    end if;
    return new;
  end if;

  if (old.role = 'admin' or new.role = 'admin')
     and auth.uid() is distinct from old.id
     and not v_is_master then
    raise exception 'Só o administrador master pode alterar administradores.' using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke all on function public.nacar_protect_master() from public, anon, authenticated;

drop trigger if exists nacar_protect_master on public.profiles;
create trigger nacar_protect_master
before insert or update or delete on public.profiles
for each row execute function public.nacar_protect_master();

-- -----------------------------------------------------
-- 4) Tabela de auditoria
-- -----------------------------------------------------
create table if not exists public.audit_log (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  actor_id uuid,
  actor_name text,
  actor_email text,
  action text not null,
  entity text,
  entity_id text,
  target_name text,
  details jsonb not null default '{}'::jsonb
);

create index if not exists audit_log_created_idx on public.audit_log (created_at desc);
create index if not exists audit_log_actor_idx on public.audit_log (actor_id, created_at desc);
create index if not exists audit_log_action_idx on public.audit_log (action, created_at desc);

alter table public.audit_log enable row level security;

revoke all on public.audit_log from public, anon, authenticated;
grant select on public.audit_log to authenticated;
grant select, insert on public.audit_log to service_role;

drop policy if exists "v3_audit_select" on public.audit_log;
create policy "v3_audit_select" on public.audit_log for select to authenticated
using (public.current_user_is_master());

-- Registro imutável: ninguém altera nem apaga (só o SQL Editor).
create or replace function public.nacar_audit_immutable()
returns trigger
language plpgsql
as $$
begin
  if public.nacar_is_sql_editor() then
    return coalesce(new, old);
  end if;
  raise exception 'O registro de auditoria não pode ser alterado.' using errcode = '42501';
end;
$$;

drop trigger if exists nacar_audit_immutable on public.audit_log;
create trigger nacar_audit_immutable
before update or delete on public.audit_log
for each row execute function public.nacar_audit_immutable();

-- Grava um evento com o autor atual.
create or replace function public.nacar_audit_write(
  p_action text,
  p_entity text,
  p_entity_id text,
  p_target text,
  p_details jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_name text;
  v_email text;
begin
  if v_uid is not null then
    select full_name, email into v_name, v_email from public.profiles where id = v_uid;
  elsif public.nacar_is_sql_editor() then
    v_name := 'SQL Editor (Supabase)';
  else
    v_name := 'Sistema';
  end if;

  insert into public.audit_log (actor_id, actor_name, actor_email, action, entity, entity_id, target_name, details)
  values (v_uid, v_name, v_email, p_action, p_entity, p_entity_id, left(p_target, 200), coalesce(p_details, '{}'::jsonb));
end;
$$;

revoke all on function public.nacar_audit_write(text, text, text, text, jsonb) from public, anon, authenticated;

-- -----------------------------------------------------
-- 5) Gatilhos de auditoria
--    A API do servidor (service role) grava os próprios eventos,
--    com o autor certo; por isso os gatilhos ignoram a service role.
-- -----------------------------------------------------
create or replace function public.nacar_audit_trigger()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row jsonb := to_jsonb(coalesce(new, old));
  v_old jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) else null end;
  v_new jsonb := case when tg_op in ('UPDATE', 'INSERT') then to_jsonb(new) else null end;
  v_id text := v_row ->> 'id';
  v_name text;
  v_internal boolean := coalesce(current_setting('nacar.internal', true), '') = 'on';
begin
  if coalesce(auth.role(), '') = 'service_role' then
    return null;
  end if;

  if tg_table_name = 'profiles' then
    v_name := coalesce(v_row ->> 'full_name', v_row ->> 'email');
    if tg_op = 'INSERT' then
      perform public.nacar_audit_write('usuario.criado', 'usuario', v_id, v_name,
        jsonb_build_object('perfil', v_new ->> 'role', 'email', v_new ->> 'email'));
    elsif tg_op = 'DELETE' then
      perform public.nacar_audit_write('usuario.excluido', 'usuario', v_id, v_name,
        jsonb_build_object('perfil', v_old ->> 'role', 'email', v_old ->> 'email'));
    else
      if v_internal then return null; end if;
      if (v_old ->> 'role') is distinct from (v_new ->> 'role') then
        perform public.nacar_audit_write('usuario.perfil_alterado', 'usuario', v_id, v_name,
          jsonb_build_object('de', v_old ->> 'role', 'para', v_new ->> 'role'));
      end if;
      if (v_old ->> 'is_active') is distinct from (v_new ->> 'is_active')
         or (v_old ->> 'situation') is distinct from (v_new ->> 'situation') then
        perform public.nacar_audit_write('usuario.situacao_alterada', 'usuario', v_id, v_name,
          jsonb_build_object('de', v_old ->> 'situation', 'para', v_new ->> 'situation'));
      end if;
      if (v_old ->> 'store_id') is distinct from (v_new ->> 'store_id') then
        perform public.nacar_audit_write('usuario.loja_alterada', 'usuario', v_id, v_name,
          jsonb_build_object(
            'de', (select name from public.stores where id::text = v_old ->> 'store_id'),
            'para', (select name from public.stores where id::text = v_new ->> 'store_id')));
      end if;
      if (v_old - array['role','is_active','situation','store_id','updated_at','last_seen_at','must_change_password'])
         is distinct from (v_new - array['role','is_active','situation','store_id','updated_at','last_seen_at','must_change_password'])
         and auth.uid() is distinct from (v_new ->> 'id')::uuid then
        perform public.nacar_audit_write('usuario.editado', 'usuario', v_id, v_name, '{}'::jsonb);
      end if;
    end if;
    return null;
  end if;

  if tg_table_name = 'enrollments' then
    select coalesce(p.full_name, p.email) || ' · ' || coalesce(c.title, 'curso')
      into v_name
      from public.profiles p, public.courses c
     where p.id = (v_row ->> 'user_id')::uuid and c.id = (v_row ->> 'course_id')::uuid;
    if tg_op = 'INSERT' then
      perform public.nacar_audit_write('matricula.criada', 'matricula', v_id, v_name,
        jsonb_build_object('prazo', v_new ->> 'due_date', 'status', v_new ->> 'status'));
    elsif tg_op = 'DELETE' then
      perform public.nacar_audit_write('matricula.removida', 'matricula', v_id, v_name,
        jsonb_build_object('status', v_old ->> 'status', 'progresso', v_old ->> 'progress'));
    elsif not v_internal
          and auth.uid() is distinct from (v_new ->> 'user_id')::uuid
          and ((v_old ->> 'status') is distinct from (v_new ->> 'status')
               or (v_old ->> 'due_date') is distinct from (v_new ->> 'due_date')) then
      perform public.nacar_audit_write('matricula.alterada', 'matricula', v_id, v_name,
        jsonb_build_object('status_de', v_old ->> 'status', 'status_para', v_new ->> 'status',
                           'prazo_de', v_old ->> 'due_date', 'prazo_para', v_new ->> 'due_date'));
    end if;
    return null;
  end if;

  if tg_table_name = 'courses' then
    v_name := v_row ->> 'title';
    if tg_op = 'INSERT' then
      perform public.nacar_audit_write('curso.criado', 'curso', v_id, v_name, '{}'::jsonb);
    elsif tg_op = 'DELETE' then
      perform public.nacar_audit_write('curso.excluido', 'curso', v_id, v_name, '{}'::jsonb);
    elsif (v_old ->> 'status') is distinct from (v_new ->> 'status') then
      perform public.nacar_audit_write('curso.status_alterado', 'curso', v_id, v_name,
        jsonb_build_object('de', v_old ->> 'status', 'para', v_new ->> 'status'));
    elsif (v_old - 'updated_at') is distinct from (v_new - 'updated_at') then
      perform public.nacar_audit_write('curso.editado', 'curso', v_id, v_name, '{}'::jsonb);
    end if;
    return null;
  end if;

  if tg_table_name = 'lessons' then
    perform public.nacar_audit_write('aula.excluida', 'aula', v_id, v_row ->> 'title',
      jsonb_build_object('curso', (select title from public.courses where id::text = v_row ->> 'course_id')));
    return null;
  end if;

  if tg_table_name = 'exams' then
    v_name := v_row ->> 'title';
    if tg_op = 'DELETE' then
      perform public.nacar_audit_write('prova.excluida', 'prova', v_id, v_name, '{}'::jsonb);
    elsif tg_op = 'INSERT' then
      perform public.nacar_audit_write('prova.criada', 'prova', v_id, v_name, '{}'::jsonb);
    elsif (v_old ->> 'minimum_score') is distinct from (v_new ->> 'minimum_score')
       or (v_old ->> 'max_attempts') is distinct from (v_new ->> 'max_attempts') then
      perform public.nacar_audit_write('prova.regras_alteradas', 'prova', v_id, v_name,
        jsonb_build_object('nota_minima', v_new ->> 'minimum_score', 'tentativas', v_new ->> 'max_attempts'));
    end if;
    return null;
  end if;

  if tg_table_name = 'question_options' then
    -- Mudança de gabarito em prova (inclusão, troca ou remoção de alternativa correta).
    if (tg_op = 'UPDATE' and (v_old ->> 'is_correct') is distinct from (v_new ->> 'is_correct'))
       or (tg_op = 'INSERT' and (v_new ->> 'is_correct')::boolean)
       or (tg_op = 'DELETE' and (v_old ->> 'is_correct')::boolean) then
      select e.title || ' · ' || left(q.question_text, 80)
        into v_name
        from public.questions q join public.exams e on e.id = q.exam_id
       where q.id = (v_row ->> 'question_id')::uuid;
      perform public.nacar_audit_write('prova.gabarito_alterado', 'prova', v_row ->> 'question_id', v_name,
        jsonb_build_object('alternativa', left(v_row ->> 'option_text', 120), 'correta', coalesce(v_new ->> 'is_correct', 'removida')));
    end if;
    return null;
  end if;

  if tg_table_name = 'materials' then
    perform public.nacar_audit_write('material.removido', 'material', v_id, v_row ->> 'title', '{}'::jsonb);
    return null;
  end if;

  if tg_table_name = 'certificates' then
    select coalesce(p.full_name, p.email) into v_name from public.profiles p where p.id = (v_row ->> 'user_id')::uuid;
    perform public.nacar_audit_write(
      case when tg_op = 'INSERT' then 'certificado.emitido' else 'certificado.excluido' end,
      'certificado', v_id, v_name,
      jsonb_build_object('codigo', v_row ->> 'verification_code',
                         'curso', (select title from public.courses where id::text = v_row ->> 'course_id')));
    return null;
  end if;

  if tg_table_name = 'notifications' then
    if v_row ->> 'kind' = 'announcement' then
      perform public.nacar_audit_write(
        case when tg_op = 'INSERT' then 'aviso.enviado' else 'aviso.removido' end,
        'aviso', v_id, v_row ->> 'title',
        jsonb_build_object('para', coalesce((select full_name from public.profiles where id::text = v_row ->> 'user_id'), 'Todos')));
    end if;
    return null;
  end if;

  if tg_table_name = 'stores' then
    perform public.nacar_audit_write('loja.' || lower(tg_op), 'loja', v_id, v_row ->> 'name', '{}'::jsonb);
    return null;
  end if;

  if tg_table_name = 'training_paths' then
    perform public.nacar_audit_write('trilha.' || lower(tg_op), 'trilha', v_id, v_row ->> 'name', '{}'::jsonb);
    return null;
  end if;

  return null;
end;
$$;

revoke all on function public.nacar_audit_trigger() from public, anon, authenticated;

do $$
declare
  t record;
begin
  for t in
    select * from (values
      ('profiles',         'insert or update or delete'),
      ('enrollments',      'insert or update or delete'),
      ('courses',          'insert or update or delete'),
      ('lessons',          'delete'),
      ('exams',            'insert or update or delete'),
      ('question_options', 'insert or update or delete'),
      ('materials',        'delete'),
      ('certificates',     'insert or delete'),
      ('notifications',    'insert or delete'),
      ('stores',           'insert or update or delete'),
      ('training_paths',   'insert or update or delete')
    ) as x(tbl, ops)
  loop
    if to_regclass('public.' || t.tbl) is not null then
      execute format('drop trigger if exists nacar_audit on public.%I', t.tbl);
      execute format(
        'create trigger nacar_audit after %s on public.%I for each row execute function public.nacar_audit_trigger()',
        t.ops, t.tbl);
    end if;
  end loop;
end;
$$;

-- -----------------------------------------------------
-- 6) Registro de acesso (chamado pelo app ao entrar)
--    Grava no máximo um "acesso" a cada 30 minutos por pessoa.
-- -----------------------------------------------------
create or replace function public.nacar_register_access()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_last timestamptz;
begin
  if v_uid is null then
    return;
  end if;

  select last_seen_at into v_last from public.profiles where id = v_uid;
  if not found then
    return;
  end if;

  perform set_config('nacar.internal', 'on', true);
  update public.profiles set last_seen_at = now() where id = v_uid;
  perform set_config('nacar.internal', '', true);

  if v_last is null or v_last < now() - interval '30 minutes' then
    perform public.nacar_audit_write('acesso.entrou', 'usuario', v_uid::text,
      (select coalesce(full_name, email) from public.profiles where id = v_uid), '{}'::jsonb);
  end if;
end;
$$;

revoke all on function public.nacar_register_access() from public, anon;
grant execute on function public.nacar_register_access() to authenticated;

-- -----------------------------------------------------
-- 7) Senha trocada pelo próprio usuário
-- -----------------------------------------------------
create or replace function public.nacar_password_changed()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    return;
  end if;

  perform set_config('nacar.internal', 'on', true);
  update public.profiles set must_change_password = false where id = v_uid and must_change_password;
  perform set_config('nacar.internal', '', true);

  perform public.nacar_audit_write('senha.trocada', 'usuario', v_uid::text,
    (select coalesce(full_name, email) from public.profiles where id = v_uid), '{}'::jsonb);
end;
$$;

revoke all on function public.nacar_password_changed() from public, anon;
grant execute on function public.nacar_password_changed() to authenticated;

-- -----------------------------------------------------
-- 8) DEFINIR MASTER
--    Troque o e-mail abaixo se o master for outra pessoa.
-- -----------------------------------------------------
update public.profiles set is_master = false
 where is_master and lower(email) <> lower('rodrigo.franco@nacar.com.br');

update public.profiles
   set is_master = true, role = 'admin', is_active = true, situation = 'active'
 where lower(email) = lower('rodrigo.franco@nacar.com.br');

select id, full_name, email, role, is_master
  from public.profiles
 where is_master;
