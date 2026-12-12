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
