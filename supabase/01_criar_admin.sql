-- =====================================================
-- FACULDADE NACAR LMS — cria o perfil do administrador
--
-- ANTES: no painel do Supabase, vá em Authentication > Users > Add user
--        > Create new user, informe o e-mail abaixo e uma senha forte,
--        e marque "Auto Confirm User".
-- DEPOIS: rode este SQL no SQL Editor.
-- =====================================================

insert into public.profiles (id, full_name, email, role, situation, is_active)
select u.id, 'Rodrigo Franco', lower(u.email), 'admin', 'active', true
from auth.users u
where lower(u.email) = 'rodrigo.franco@nacar.com.br'
on conflict (id) do update
set role = 'admin', situation = 'active', is_active = true, updated_at = now();

-- Administrador master (v3.4): invisível para os outros e só ele mexe no próprio cadastro.
update public.profiles set is_master = true
where lower(email) = 'rodrigo.franco@nacar.com.br'
  and not exists (select 1 from public.profiles where is_master);

-- Deve retornar 1 linha com role = admin e is_master = true
select id, full_name, email, role, situation, is_master from public.profiles where role = 'admin';
