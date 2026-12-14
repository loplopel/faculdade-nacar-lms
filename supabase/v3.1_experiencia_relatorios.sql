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
