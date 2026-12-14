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
