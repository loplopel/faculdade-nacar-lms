'use client';

import { useEffect, useState } from 'react';
import { supabase } from '../../../lib/supabaseClient';

type Category = {
  id: string;
  name: string;
  description: string | null;
};

export default function CategoriasPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    async function loadCategories() {
      setLoading(true);

      const { data, error } = await supabase
        .from('course_categories')
        .select('id, name, description')
        .order('name', { ascending: true });

      if (error) {
        setErrorMessage(error.message);
        setLoading(false);
        return;
      }

      setCategories(data || []);
      setLoading(false);
    }

    loadCategories();
  }, []);

  return (
    <main className="min-h-screen p-6 text-ink md:p-10">
      <div className="mx-auto max-w-7xl">
        <section className="mb-8 rounded-[2rem] border border-line bg-surface p-8 shadow-sm">
          <p className="text-sm uppercase tracking-[0.35em] text-brand">
            Conteúdo
          </p>

          <h1 className="mt-4 text-4xl font-bold md:text-5xl">
            Categorias de cursos
          </h1>

          <p className="mt-3 max-w-3xl text-ink-soft">
            Temas usados para organizar os cursos da Faculdade Nacar.
          </p>
        </section>

        {loading && (
          <div className="rounded-3xl border border-line bg-surface p-6">
            Carregando categorias...
          </div>
        )}

        {errorMessage && (
          <div className="rounded-3xl border border-red-200 bg-red-50 p-6 text-red-700">
            Não foi possível carregar as categorias. Tente novamente.
          </div>
        )}

        {!loading && !errorMessage && categories.length === 0 && (
          <div className="rounded-3xl border border-accent/40 bg-accent-soft p-6">
            <p className="text-lg font-bold text-accent-ink">
              Nenhuma categoria cadastrada ainda.
            </p>
            <p className="mt-2 text-sm text-ink-soft">
              As categorias aparecem aqui assim que forem cadastradas.
            </p>
          </div>
        )}

        {!loading && !errorMessage && categories.length > 0 && (
          <>
            <div className="mb-5 rounded-2xl border border-line bg-surface-muted p-4 text-sm text-ink-soft">
              Total de categorias:{' '}
              <strong className="text-brand">{categories.length}</strong>
            </div>

            <div className="grid gap-5 md:grid-cols-2">
              {categories.map((category) => (
                <article
                  key={category.id}
                  className="rounded-3xl border border-line bg-surface p-6 shadow-xl"
                >
                  <h2 className="text-2xl font-bold">{category.name}</h2>
                  <p className="mt-3 text-sm leading-6 text-ink-muted">
                    {category.description || 'Sem descrição cadastrada.'}
                  </p>
                </article>
              ))}
            </div>
          </>
        )}
      </div>
    </main>
  );
}