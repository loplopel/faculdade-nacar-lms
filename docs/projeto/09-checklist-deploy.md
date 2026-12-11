# Checklist GitHub, Vercel e Supabase

## GitHub

1. Criar repositório: faculdade-nacar-lms
2. Subir a pasta `next-app`
3. Branch principal: main

Comandos:

```bash
cd next-app
git init
git add .
git commit -m "inicio faculdade nacar lms"
git branch -M main
git remote add origin URL_DO_REPOSITORIO
git push -u origin main
```

## Supabase

1. Criar projeto Supabase.
2. Rodar `/supabase/schema.sql` no SQL Editor.
3. Rodar `/supabase/seed.sql`.
4. Criar buckets:
   - course-videos
   - course-images
   - course-pdfs
   - certificates
   - library-files
5. Copiar URL e anon key.
6. Guardar service role key apenas no Vercel/server.

## Vercel

1. Importar repositório do GitHub.
2. Configurar framework Next.js.
3. Adicionar variáveis:
   - NEXT_PUBLIC_SUPABASE_URL
   - NEXT_PUBLIC_SUPABASE_ANON_KEY
   - SUPABASE_SERVICE_ROLE_KEY
   - NEXT_PUBLIC_APP_URL=https://faculdade.nacar.com.br
4. Fazer deploy.
5. Configurar domínio faculdade.nacar.com.br.

## DNS

Criar apontamento conforme instrução da Vercel para o domínio/subdomínio.
