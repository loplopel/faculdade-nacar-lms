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
