const permissions = [
  {
    role: 'Admin',
    access: 'Acesso total ao LMS, usuários, conteúdos, trilhas, matrículas, relatórios e configurações.',
  },
  {
    role: 'Gestor',
    access: 'Acompanha relatórios, usuários, matrículas, lojas, cargos e grupos. Ideal para liderança.',
  },
  {
    role: 'Instrutor',
    access: 'Gerencia conteúdos, cursos, aulas, provas, biblioteca e trilhas de treinamento.',
  },
  {
    role: 'Funcionário',
    access: 'Acessa somente os próprios cursos liberados, provas, progresso e certificados.',
  },
];

const checklist = [
  'Build local aprovado antes de rodar o SQL de RLS.',
  'Deploy publicado na Vercel com a v2.0.',
  'Login admin testado antes de ativar segurança no banco.',
  'SQL v2.0_security_rls.sql rodado no Supabase.',
  'Admin consegue acessar telas administrativas.',
  'Funcionário não consegue acessar /admin.',
  'Funcionário vê apenas seus cursos, provas e certificados.',
  'Upload e leitura de materiais testados.',
];

export default function SecurityPage() {
  return (
    <main className="min-h-screen p-6 text-ink md:p-10">
      <div className="mx-auto max-w-7xl">
        <section className="rounded-[2rem] border border-line bg-surface p-8 shadow-sm">
          <p className="text-sm uppercase tracking-[0.35em] text-brand">
            v2.0 Segurança
          </p>
          <h1 className="mt-4 text-4xl font-bold md:text-5xl">
            Segurança e produção
          </h1>
          <p className="mt-4 max-w-4xl leading-7 text-ink-soft">
            Esta área resume as regras de acesso da Faculdade Nacar. A proteção visual fica no código e a proteção real dos dados fica no Supabase com RLS e policies.
          </p>
        </section>

        <section className="mt-6 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
          {permissions.map((item) => (
            <article key={item.role} className="rounded-3xl border border-line bg-surface p-6 shadow-xl">
              <h2 className="text-2xl font-bold text-brand">{item.role}</h2>
              <p className="mt-3 text-sm leading-6 text-ink-soft">{item.access}</p>
            </article>
          ))}
        </section>

        <section className="mt-6 rounded-[2rem] border border-line bg-surface p-8 shadow-xl">
          <h2 className="text-3xl font-bold">Checklist obrigatório</h2>
          <div className="mt-6 grid gap-3 md:grid-cols-2">
            {checklist.map((item) => (
              <div key={item} className="rounded-2xl border border-line bg-surface-muted p-4 text-sm text-ink-soft">
                <span className="mr-2 text-brand">✓</span>
                {item}
              </div>
            ))}
          </div>
        </section>

        <section className="mt-6 rounded-[2rem] border border-amber-200 bg-amber-50 p-6 shadow-xl">
          <h2 className="text-2xl font-bold text-amber-800">Ordem correta</h2>
          <p className="mt-3 leading-7 text-ink-soft">
            Primeiro aplique o ZIP, rode build e faça deploy. Só depois rode o SQL de segurança no Supabase. Assim, se algum ajuste for necessário, o sistema não fica travado no meio do caminho.
          </p>
        </section>
      </div>
    </main>
  );
}
