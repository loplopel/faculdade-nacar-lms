# Faculdade Nacar — LMS

Portal de treinamento do Grupo Nacar: cursos, trilhas obrigatórias, provas, certificados e relatórios.

- **Stack:** Next.js 16 (App Router) + React 19 + Tailwind CSS 4 + Supabase (Auth, Postgres com RLS, Storage)
- **Hospedagem:** Vercel (deploy automático a cada push na branch `main`)
- **Repositório:** https://github.com/loplopel/faculdade-nacar-lms

## Estrutura

```
LMS Nacar/
├── app/                 # páginas (cada pasta = uma rota)
│   ├── admin/           # área administrativa
│   ├── api/admin/       # APIs seguras (criar usuário, redefinir senha)
│   ├── cursos/ provas/ certificados/ biblioteca/
│   ├── validar/         # validação pública de certificado (sem login)
│   └── login/
├── components/          # menu, sino de notificações, logo, componentes de UI
├── lib/                 # Supabase, autenticação, formatação
├── public/              # logo, favicon, manifest
├── supabase/            # scripts SQL (ver supabase/README.md)
├── docs/                # instruções da versão atual, roadmap e documentação
│   ├── projeto/         # blueprint, requisitos, arquitetura
│   └── historico/       # instruções das versões antigas (v1.1 a v2.2.1)
├── .env.local           # chaves do Supabase (NÃO vai para o GitHub)
└── package.json
```

## Rodar no computador

Abra o terminal **dentro da pasta `LMS Nacar`** (no VS Code: *File > Open Folder > LMS Nacar*, depois *Terminal > New Terminal*):

```powershell
npm.cmd install      # só na primeira vez ou quando o package.json mudar
npm.cmd run dev      # abre em http://localhost:3000
```

Antes de publicar, confira se compila:

```powershell
npm.cmd run build
```

## Publicar (Vercel)

```powershell
git add .
git commit -m "descrição da mudança"
git push
```

O push na `main` publica sozinho na Vercel. Mudanças de banco (arquivos em `supabase/`) são rodadas à mão no **SQL Editor do Supabase**, sempre **depois** do deploy.

## Variáveis de ambiente

Copie `.env.example` para `.env.local` e preencha. Na Vercel, cadastre as mesmas em *Settings > Environment Variables*.

| Variável | Onde pegar |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase > Project Settings > API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase > Project Settings > API (anon/public) |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase > Project Settings > API (service_role) — **segredo, só no servidor** |
| `NEXT_PUBLIC_APP_URL` | `https://faculdade.nacar.com.br` (ou `http://localhost:3000`) |

## Versão atual

Veja `docs/INSTRUCOES_V3_0.txt` e `supabase/README.md` para o que mudou na v3.0 e o checklist de testes.
