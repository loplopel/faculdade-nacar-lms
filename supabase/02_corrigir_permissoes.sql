-- =====================================================
-- FACULDADE NACAR LMS — permissões da API (projetos Supabase novos)
--
-- Projetos Supabase criados recentemente não liberam automaticamente
-- tabelas e funções para a API. Este script libera o acesso para
-- usuários logados; quem decide o que cada um vê continuam sendo as
-- regras de segurança (RLS) criadas pelo setup.
-- Pode rodar mais de uma vez.
-- =====================================================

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

select 'permissões aplicadas' as status;
