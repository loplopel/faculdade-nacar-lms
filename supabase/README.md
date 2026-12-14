# Scripts SQL do Supabase

## Banco NOVO (projeto Supabase recém-criado)

1. **SQL Editor** → cole e rode `00_setup_banco_novo.sql` (cria tudo de uma vez: tabelas, segurança v3.0 e v3.1).
2. **Authentication → Users → Add user → Create new user**: e-mail `rodrigo.franco@nacar.com.br`, uma senha forte, marque **Auto Confirm User**.
3. **SQL Editor** → rode `01_criar_admin.sql` (transforma esse usuário em admin).
4. **Project Settings → API**: copie a URL, a chave `anon` e a `service_role` para o `.env.local` e para a Vercel.

## Banco que já existia (histórico)

Rode no **SQL Editor** do Supabase, na ordem abaixo. Os itens 1 a 8 são das versões anteriores e já devem estar no seu banco. **Não rode de novo os scripts v1.x num banco em produção**: alguns deles abrem permissões de desenvolvimento (desativam RLS). Se rodar algum por engano, rode `v2.0_security_rls.sql` e `v3.0_security_hardening.sql` logo em seguida.

| Ordem | Arquivo | Observação |
|---|---|---|
| 1 | `schema.sql` | Estrutura inicial |
| 2 | `v1.4_profiles_upgrade.sql` | Versão anterior |
| 3 | `v1.5_enrollments_upgrade.sql` | Versão anterior |
| 4 | `v1.6_reports_permissions.sql` | Versão anterior |
| 5 | `v1.7_storage_materials.sql` | Versão anterior |
| 6 | `v1.8_organization_mobile.sql` | Versão anterior |
| 7 | `v1.9_training_paths.sql` | Versão anterior |
| 8 | `v2.0_security_rls.sql` | RLS por perfil |
| 9 | `v3.0_security_hardening.sql` | Trava de perfis, prova corrigida no servidor, certificados |
| 10 | `v3.1_experiencia_relatorios.sql` | Prazos, notificações, validação de certificado |
| 11 | `v3.2_gestor_loja_arquivos_privados.sql` | Gestor vê só a própria loja; vídeos e PDFs privados |
| 12 | `v3.3_lembrete_prazo_email.sql` | Lembrete de prazo por e-mail |
| 13 | **`v3.4_master_auditoria.sql`** | **Rodar agora** — admin master protegido, auditoria, último acesso e troca de senha obrigatória |

> `v2.0_rollback_dev_permissions.sql` **desliga a segurança**. Use só em emergência e rode o `v2.0` e o `v3.0` de novo logo depois.

Se for montar um banco do zero, use o `00_setup_banco_novo.sql`.
