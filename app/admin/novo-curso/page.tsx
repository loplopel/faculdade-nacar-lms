'use client';

import { useEffect, useState } from 'react';
import { supabase } from '../../../lib/supabaseClient';

type Category = {
  id: string;
  name: string;
};

function createSlug(text: string) {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

export default function NovoCursoPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loadingCategories, setLoadingCategories] = useState(true);

  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [courseType, setCourseType] = useState('Obrigatório');
  const [description, setDescription] = useState('');
  const [minimumScore, setMinimumScore] = useState('80');
  const [maxAttempts, setMaxAttempts] = useState('3');
  const [certificateEnabled, setCertificateEnabled] = useState('Sim');

  const [saving, setSaving] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    async function loadCategories() {
      const { data, error } = await supabase
        .from('course_categories')
        .select('id, name')
        .order('name', { ascending: true });

      if (!error && data) {
        setCategories(data);
        setCategoryId(data[0]?.id || '');
      }

      setLoadingCategories(false);
    }

    loadCategories();
  }, []);

  async function handleSaveCourse() {
    setSuccessMessage('');
    setErrorMessage('');

    if (!title.trim()) {
      setErrorMessage('Informe o nome do curso.');
      return;
    }

    if (!categoryId) {
      setErrorMessage('Selecione uma categoria.');
      return;
    }

    if (!description.trim()) {
      setErrorMessage('Informe a descrição do curso.');
      return;
    }

    setSaving(true);

    const slug = createSlug(title);

    const { error } = await supabase.from('courses').insert({
      title,
      slug,
      description,
      category_id: categoryId,
      status: 'published',
      is_required: courseType === 'Obrigatório',
      minimum_score: Number(minimumScore) || 80,
      certificate_enabled: certificateEnabled === 'Sim',
    });

    setSaving(false);

    if (error) {
      setErrorMessage(`Erro ao salvar curso: ${error.message}`);
      return;
    }

    setSuccessMessage('Curso salvo com sucesso no Supabase.');

    setTitle('');
    setDescription('');
    setMinimumScore('80');
    setMaxAttempts('3');
    setCourseType('Obrigatório');
    setCertificateEnabled('Sim');
  }

  return (
    <main className="min-h-screen p-6 text-ink md:p-10">
      <div className="mx-auto max-w-7xl">
        <section className="mb-8 rounded-[2rem] border border-line bg-surface p-8 shadow-sm">
          <p className="text-sm uppercase tracking-[0.35em] text-brand">
            Administração
          </p>

          <h1 className="mt-4 text-4xl font-bold md:text-5xl">
            Criar novo curso
          </h1>

          <p className="mt-3 max-w-3xl text-ink-soft">
            Cadastre treinamentos com vídeos, textos, PDFs, imagens, provas e
            regras de aprovação para os colaboradores da Nacar.
          </p>
        </section>

        {successMessage && (
          <div className="mb-6 rounded-3xl border border-green-200 bg-green-50 p-5 text-green-800">
            {successMessage}
          </div>
        )}

        {errorMessage && (
          <div className="mb-6 rounded-3xl border border-red-200 bg-red-50 p-5 text-red-700">
            {errorMessage}
          </div>
        )}

        <div className="grid gap-6 xl:grid-cols-3">
          <section className="xl:col-span-2">
            <div className="rounded-3xl border border-line bg-surface p-6 shadow-xl">
              <h2 className="text-2xl font-bold">Informações do curso</h2>

              <div className="mt-6 grid gap-5">
                <div>
                  <label className="mb-2 block text-sm font-bold text-ink-soft">
                    Nome do curso
                  </label>
                  <input
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    className="w-full rounded-2xl border border-line bg-surface-muted px-5 py-4 text-ink outline-none placeholder:text-ink-faint focus:border-brand focus:ring-2 focus:ring-brand/15"
                    placeholder="Ex: Atendimento Nacar"
                  />
                </div>

                <div className="grid gap-5 md:grid-cols-2">
                  <div>
                    <label className="mb-2 block text-sm font-bold text-ink-soft">
                      Categoria
                    </label>
                    <select
                      value={categoryId}
                      onChange={(event) => setCategoryId(event.target.value)}
                      className="w-full rounded-2xl border border-line bg-surface-muted px-5 py-4 text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                    >
                      {loadingCategories && (
                        <option>Carregando categorias...</option>
                      )}

                      {!loadingCategories &&
                        categories.map((category) => (
                          <option key={category.id} value={category.id}>
                            {category.name}
                          </option>
                        ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-bold text-ink-soft">
                      Tipo do curso
                    </label>
                    <select
                      value={courseType}
                      onChange={(event) => setCourseType(event.target.value)}
                      className="w-full rounded-2xl border border-line bg-surface-muted px-5 py-4 text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                    >
                      <option>Obrigatório</option>
                      <option>Opcional</option>
                      <option>Somente gestores</option>
                      <option>Somente vendas</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-bold text-ink-soft">
                    Descrição
                  </label>
                  <textarea
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                    rows={5}
                    className="w-full rounded-2xl border border-line bg-surface-muted px-5 py-4 text-ink outline-none placeholder:text-ink-faint focus:border-brand focus:ring-2 focus:ring-brand/15"
                    placeholder="Descreva o objetivo do curso..."
                  />
                </div>
              </div>
            </div>

            <div className="mt-6 rounded-3xl border border-line bg-surface p-6 shadow-xl">
              <h2 className="text-2xl font-bold">Conteúdo do curso</h2>
              <p className="mt-2 text-sm text-ink-muted">
                No próximo passo vamos salvar aulas, PDFs, vídeos e imagens no
                Supabase Storage.
              </p>

              <div className="mt-6 grid gap-5 md:grid-cols-3">
                <div className="rounded-3xl border border-dashed border-line bg-surface-muted p-6 text-center hover:border-brand">
                  <p className="text-4xl font-bold text-brand">+</p>
                  <h3 className="mt-3 font-bold">Adicionar vídeo</h3>
                  <p className="mt-2 text-xs leading-5 text-ink-muted">
                    MP4, link externo ou vídeo de treinamento.
                  </p>
                </div>

                <div className="rounded-3xl border border-dashed border-line bg-surface-muted p-6 text-center hover:border-brand">
                  <p className="text-4xl font-bold text-brand">+</p>
                  <h3 className="mt-3 font-bold">Adicionar PDF</h3>
                  <p className="mt-2 text-xs leading-5 text-ink-muted">
                    Manuais, apostilas, catálogos e checklists.
                  </p>
                </div>

                <div className="rounded-3xl border border-dashed border-line bg-surface-muted p-6 text-center hover:border-brand">
                  <p className="text-4xl font-bold text-brand">+</p>
                  <h3 className="mt-3 font-bold">Adicionar imagem</h3>
                  <p className="mt-2 text-xs leading-5 text-ink-muted">
                    Capa do curso, banners ou material visual.
                  </p>
                </div>
              </div>
            </div>
          </section>

          <aside className="space-y-6">
            <div className="rounded-3xl border border-line bg-surface p-6 shadow-xl">
              <h2 className="text-2xl font-bold">Configuração da prova</h2>

              <div className="mt-6 space-y-5">
                <div>
                  <label className="mb-2 block text-sm font-bold text-ink-soft">
                    Nota mínima
                  </label>
                  <input
                    value={minimumScore}
                    onChange={(event) => setMinimumScore(event.target.value)}
                    className="w-full rounded-2xl border border-line bg-surface-muted px-5 py-4 text-ink outline-none placeholder:text-ink-faint focus:border-brand focus:ring-2 focus:ring-brand/15"
                    placeholder="Ex: 80"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-bold text-ink-soft">
                    Tentativas permitidas
                  </label>
                  <select
                    value={maxAttempts}
                    onChange={(event) => setMaxAttempts(event.target.value)}
                    className="w-full rounded-2xl border border-line bg-surface-muted px-5 py-4 text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                  >
                    <option value="1">1 tentativa</option>
                    <option value="2">2 tentativas</option>
                    <option value="3">3 tentativas</option>
                    <option value="999">Ilimitado</option>
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-bold text-ink-soft">
                    Liberar certificado
                  </label>
                  <select
                    value={certificateEnabled}
                    onChange={(event) =>
                      setCertificateEnabled(event.target.value)
                    }
                    className="w-full rounded-2xl border border-line bg-surface-muted px-5 py-4 text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                  >
                    <option>Sim</option>
                    <option>Não</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="rounded-3xl border border-accent/40 bg-accent-soft p-6 shadow-xl">
              <h2 className="text-xl font-bold text-accent-ink">
                Publicação
              </h2>
              <p className="mt-3 text-sm leading-6 text-ink-soft">
                Agora o curso será salvo diretamente na tabela courses do
                Supabase.
              </p>

              <button
                type="button"
                onClick={handleSaveCourse}
                disabled={saving}
                className="mt-6 w-full rounded-2xl bg-brand px-5 py-4 text-lg font-bold text-white shadow-sm hover:bg-brand-strong disabled:cursor-not-allowed disabled:opacity-60"
              >
                {saving ? 'Salvando...' : 'Salvar curso'}
              </button>

              <a
                href="/admin"
                className="mt-3 block text-center text-sm font-bold text-ink-muted hover:text-brand"
              >
                Voltar para administração
              </a>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}