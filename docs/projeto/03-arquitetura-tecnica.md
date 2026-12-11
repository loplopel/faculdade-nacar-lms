# Arquitetura técnica

## Stack

Frontend e backend fullstack:
- Next.js App Router
- TypeScript
- Tailwind CSS
- Server Components
- Server Actions/API Routes

Banco e serviços:
- Supabase Postgres
- Supabase Auth
- Supabase Storage
- Supabase Row Level Security

Deploy:
- GitHub
- Vercel
- Domínio: faculdade.nacar.com.br

## Motivo da escolha

Essa stack combina bem com o padrão atual do Grupo Nacar, pois já existe uso de Vercel e Supabase. O Supabase entrega Postgres, autenticação, storage e realtime no mesmo ecossistema, reduzindo complexidade. A Vercel simplifica deploy de aplicações Next.js com variáveis de ambiente por ambiente.

## Buckets Supabase Storage

- course-videos
- course-images
- course-pdfs
- certificates
- library-files

## Ambientes

### Local

- `.env.local`
- Supabase projeto de desenvolvimento ou o mesmo projeto com prefixos de teste.

### Produção

- Vercel Production
- Supabase Production
- Domínio faculdade.nacar.com.br

## Variáveis de ambiente

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

## Segurança

- Usar RLS em todas as tabelas sensíveis.
- Aluno vê apenas seus dados.
- Gestor vê apenas usuários da própria loja.
- RH/Admin vê todas as lojas.
- Service Role só no servidor, nunca no client.
- Arquivos privados via URLs assinadas.

## Escalabilidade

- Vídeos podem começar no Supabase Storage, mas se o volume crescer muito, migrar vídeos pesados para serviço especializado como Mux, Vimeo Enterprise ou Cloudflare Stream.
- PDFs/imagens continuam no Supabase Storage.
- Banco Postgres com índices em user_id, course_id, store_id e status.
