'use client';

import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabaseClient';
import { getCurrentUserId } from '../../lib/auth';

type ExamInfo = {
  title: string;
  minimum_score: number | null;
};

type CourseInfo = {
  title: string;
  slug: string;
};

type Attempt = {
  id: string;
  score: number | null;
  status: string;
  finished_at: string | null;
  exams: ExamInfo | ExamInfo[] | null;
  courses: CourseInfo | CourseInfo[] | null;
};

function getExam(attempt: Attempt) {
  if (Array.isArray(attempt.exams)) {
    return attempt.exams[0];
  }

  return attempt.exams;
}

function getCourse(attempt: Attempt) {
  if (Array.isArray(attempt.courses)) {
    return attempt.courses[0];
  }

  return attempt.courses;
}

export default function ProvasPage() {
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    async function loadAttempts() {
      const userId = await getCurrentUserId();

      if (!userId) {
        window.location.href = '/login';
        return;
      }

      const { data, error } = await supabase
        .from('exam_attempts')
        .select(`
          id,
          score,
          status,
          finished_at,
          exams (
            title,
            minimum_score
          ),
          courses (
            title,
            slug
          )
        `)
        .eq('user_id', userId)
        .order('finished_at', { ascending: false });

      if (error) {
        setErrorMessage(error.message);
        setLoading(false);
        return;
      }

      setAttempts((data || []) as Attempt[]);
      setLoading(false);
    }

    loadAttempts();
  }, []);

  return (
    <main className="min-h-screen p-6 text-ink md:p-10">
      <div className="mx-auto max-w-7xl">
        <section className="mb-8 rounded-[2rem] border border-line bg-surface p-8 shadow-sm">
          <p className="text-sm uppercase tracking-[0.35em] text-brand">
            Provas e notas
          </p>

          <h1 className="mt-4 text-4xl font-bold md:text-5xl">
            Histórico de avaliações
          </h1>

          <p className="mt-3 max-w-3xl text-ink-soft">
            Consulte as provas realizadas, notas, aprovação e evolução do colaborador.
          </p>
        </section>

        {loading && (
          <div className="rounded-3xl border border-line bg-surface p-6">
            Carregando provas...
          </div>
        )}

        {errorMessage && (
          <div className="rounded-3xl border border-red-200 bg-red-50 p-6 text-red-700">
            Erro ao buscar provas: {errorMessage}
          </div>
        )}

        {!loading && !errorMessage && attempts.length === 0 && (
          <div className="rounded-3xl border border-accent/40 bg-accent-soft p-6">
            <p className="text-lg font-bold text-accent-ink">
              Nenhuma prova realizada ainda.
            </p>
            <p className="mt-2 text-sm text-ink-soft">
              Acesse um curso, faça a avaliação e o resultado aparecerá aqui.
            </p>
          </div>
        )}

        {!loading && !errorMessage && attempts.length > 0 && (
          <>
            <div className="mb-5 rounded-2xl border border-line bg-surface-muted p-4 text-sm text-ink-soft">
              Total de avaliações realizadas:{' '}
              <strong className="text-brand">{attempts.length}</strong>
            </div>

            <div className="grid gap-5">
              {attempts.map((attempt) => {
                const approved = attempt.status === 'passed';
                const exam = getExam(attempt);
                const course = getCourse(attempt);

                return (
                  <article
                    key={attempt.id}
                    className="rounded-3xl border border-line bg-surface p-6 shadow-xl"
                  >
                    <div className="flex flex-col justify-between gap-5 md:flex-row md:items-center">
                      <div>
                        <span
                          className={`rounded-full border px-3 py-1 text-xs font-bold ${
                            approved
                              ? 'border-green-200 bg-green-50 text-green-800'
                              : 'border-red-200 bg-red-50 text-red-700'
                          }`}
                        >
                          {approved ? 'Aprovado' : 'Reprovado'}
                        </span>

                        <h2 className="mt-4 text-2xl font-bold">
                          {exam?.title || 'Prova sem título'}
                        </h2>

                        <p className="mt-2 text-sm text-ink-muted">
                          Curso: {course?.title || 'Sem curso'}
                        </p>

                        <p className="mt-1 text-sm text-ink-muted">
                          Realizada em:{' '}
                          {attempt.finished_at
                            ? new Date(attempt.finished_at).toLocaleString('pt-BR')
                            : 'Data não registrada'}
                        </p>
                      </div>

                      <div className="rounded-3xl border border-line bg-surface-muted p-5 text-center">
                        <p className="text-sm text-ink-muted">Nota</p>
                        <p className="mt-1 text-4xl font-bold text-brand">
                          {attempt.score || 0}%
                        </p>
                        <p className="mt-1 text-xs text-ink-muted">
                          Mínima: {exam?.minimum_score || 80}%
                        </p>
                      </div>
                    </div>

                    {course?.slug && (
                      <a
                        href={`/cursos/${course.slug}`}
                        className="mt-5 inline-block rounded-full bg-brand px-5 py-3 text-sm font-bold shadow-sm hover:bg-brand-strong text-white"
                      >
                        Voltar para o curso
                      </a>
                    )}
                  </article>
                );
              })}
            </div>
          </>
        )}
      </div>
    </main>
  );
}
