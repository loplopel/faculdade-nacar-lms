# Scripts SQL do Supabase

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
| 9 | **`v3.0_security_hardening.sql`** | **Rodar agora** — trava de perfis, prova corrigida no servidor, certificados |
| 10 | **`v3.1_experiencia_relatorios.sql`** | **Rodar agora** — prazos, notificações, validação de certificado |

> `v2.0_rollback_dev_permissions.sql` **desliga a segurança**. Use só em emergência e rode o `v2.0` e o `v3.0` de novo logo depois.

Se for montar um banco do zero, rode todos na ordem de 1 a 10.
