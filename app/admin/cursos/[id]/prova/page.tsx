'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { supabase } from '../../../../../lib/supabaseClient';
import { friendlyError } from '../../../../../lib/errors';

type Course = {
  id: string;
  title: string;
  slug: string;
};

type Exam = {
  id: string;
  title: string;
  description: string | null;
  minimum_score: number | null;
  max_attempts: number | null;
  is_active: boolean | null;
};

export default function AdminCourseExamPage() {
  const params = useParams();
  const courseId = String(params.id);

  const [course, setCourse] = useState<Course | null>(null);
  const [exam, setExam] = useState<Exam | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [minimumScore, setMinimumScore] = useState('80');
  const [maxAttempts, setMaxAttempts] = useState('3');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  async function loadData() {
    setLoading(true);
    setErrorMessage('');

    const { data: courseData, error: courseError } = await supabase
      .from('courses')
      .select('id, title, slug')
      .eq('id', courseId)
      .single();

    if (courseError) {
      setErrorMessage(`Erro ao buscar curso: ${friendlyError(courseError.message)}`);
      setLoading(false);
      return;
    }

    const { data: examData, error: examError } = await supabase
      .from('exams')
      .select('id, title, description, minimum_score, max_attempts, is_active')
      .eq('course_id', courseId)
      .maybeSingle();

    setCourse(courseData as Course);

    if (!examError && examData) {
      const currentExam = examData as Exam;
      setExam(currentExam);
      setTitle(currentExam.title);
      setDescription(currentExam.description || '');
      setMinimumScore(String(currentExam.minimum_score || 80));
      setMaxAttempts(String(currentExam.max_attempts || 3));
    }

    setLoading(false);
  }

  useEffect(() => {
    loadData();
  }, [courseId]);

  async function handleSaveExam() {
    setSuccessMessage('');
    setErrorMessage('');

    if (!title.trim()) {
      setErrorMessage('Informe o título da prova.');
      return;
    }

    setSaving(true);

    const payload = {
      course_id: courseId,
      title,
      description,
      minimum_score: Number(minimumScore) || 80,
      max_attempts: Number(maxAttempts) || 3,
      is_active: true,
    };

    const { error } = exam
      ? await supabase.from('exams').update(payload).eq('id', exam.id)
      : await supabase.from('exams').insert(payload);

    setSaving(false);

    if (error) {
      setErrorMessage(`Erro ao salvar prova: ${friendlyError(error.message)}`);
      return;
    }

    setSuccessMessage('Prova salva com sucesso.');
    await loadData();
  }

  if (loading) {
    return (
      <main className="min-h-screen p-6 text-ink md:p-10">
        <div className="rounded-3xl border border-line bg-surface p-6">
          Carregando prova...
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen p-6 text-ink md:p-10">
      <div className="mx-auto max-w-7xl">
        <section className="mb-8 rounded-[2rem] border border-line bg-surface p-8 shadow-sm">
          <p className="text-sm uppercase tracking-[0.35em] text-brand">
            Administração de prova
          </p>

          <h1 className="mt-4 text-4xl font-bold md:text-5xl">
            {course?.title}
          </h1>

          <p className="mt-3 max-w-3xl text-ink-soft">
            Configure a avaliação final deste curso, nota mínima e quantidade de tentativas.
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <a
              href="/cursos"
              className="rounded-full border border-line bg-surface-muted px-5 py-3 text-sm font-bold text-ink-soft hover:border-brand hover:text-brand"
            >
              Voltar para cursos
            </a>

            <a
              href={`/cursos/${course?.slug}`}
              className="rounded-full bg-brand px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-brand-strong"
            >
              Ver página do curso
            </a>
          </div>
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
              <h2 className="text-2xl font-bold">Dados da prova</h2>

              <div className="mt-6 grid gap-5">
                <div>
                  <label className="mb-2 block text-sm font-bold text-ink-soft">
                    Título da prova
                  </label>
                  <input
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    className="w-full rounded-2xl border border-line bg-surface-muted px-5 py-4 text-ink outline-none placeholder:text-ink-faint focus:border-brand focus:ring-2 focus:ring-brand/15"
                    placeholder="Ex: Prova Final - Atendimento Nacar"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-bold text-ink-soft">
                    Descrição da prova
                  </label>
                  <textarea
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                    rows={5}
                    className="w-full rounded-2xl border border-line bg-surface-muted px-5 py-4 text-ink outline-none placeholder:text-ink-faint focus:border-brand focus:ring-2 focus:ring-brand/15"
                    placeholder="Explique o objetivo da avaliação..."
                  />
                </div>

                <div className="grid gap-5 md:grid-cols-2">
                  <div>
                    <label className="mb-2 block text-sm font-bold text-ink-soft">
                      Nota mínima
                    </label>
                    <input
                      value={minimumScore}
                      onChange={(event) => setMinimumScore(event.target.value)}
                      className="w-full rounded-2xl border border-line bg-surface-muted px-5 py-4 text-ink outline-none placeholder:text-ink-faint focus:border-brand focus:ring-2 focus:ring-brand/15"
                      placeholder="80"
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
                </div>

                <button
                  type="button"
                  onClick={handleSaveExam}
                  disabled={saving}
                  className="rounded-2xl bg-brand px-5 py-4 text-lg font-bold text-white shadow-sm hover:bg-brand-strong disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving ? 'Salvando...' : exam ? 'Atualizar prova' : 'Salvar prova'}
                </button>
              </div>
            </div>
          </section>

          <aside className="rounded-3xl border border-line bg-surface p-6 shadow-xl">
            <h2 className="text-2xl font-bold">Status da prova</h2>

            {exam ? (
              <div className="mt-5 rounded-2xl border border-green-200 bg-green-50 p-4">
                <p className="font-bold text-green-800">Prova cadastrada</p>
                <p className="mt-2 text-sm text-ink-soft">
                  Agora podemos cadastrar perguntas e alternativas para esta avaliação.
                </p>
              </div>
            ) : (
              <div className="mt-5 rounded-2xl border border-accent/40 bg-accent-soft p-4">
                <p className="font-bold text-accent-ink">Sem prova</p>
                <p className="mt-2 text-sm text-ink-soft">
                  Este curso ainda não possui avaliação cadastrada.
                </p>
              </div>
            )}

            {exam && (
              <a
                href={`/admin/provas/${exam.id}/perguntas`}
                className="mt-6 block rounded-2xl bg-brand px-5 py-4 text-center text-sm font-bold text-white shadow-sm hover:bg-brand-strong"
              >
                Gerenciar perguntas
              </a>
            )}
          </aside>
        </div>
      </div>
    </main>
  );
}