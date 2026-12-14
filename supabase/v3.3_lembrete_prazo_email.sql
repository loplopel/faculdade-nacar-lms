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
