'use client';

import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabaseClient';
import { getCurrentUserId } from '../../lib/auth';
import { friendlyError } from '../../lib/errors';

type CourseInfo = {
  title: string;
  slug: string;
};

type ProfileInfo = {
  full_name: string | null;
  email: string | null;
};

type Certificate = {
  id: string;
  user_id: string;
  course_id: string;
  certificate_url: string | null;
  issued_at: string | null;
  courses: CourseInfo | CourseInfo[] | null;
  profiles: ProfileInfo | ProfileInfo[] | null;
};

function getCourse(certificate: Certificate) {
  if (Array.isArray(certificate.courses)) {
    return certificate.courses[0];
  }

  return certificate.courses;
}

function getProfile(certificate: Certificate) {
  if (Array.isArray(certificate.profiles)) {
    return certificate.profiles[0];
  }

  return certificate.profiles;
}

function formatDate(date: string | null) {
  if (!date) {
    return 'Data não informada';
  }

  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date(date));
}

export default function CertificadosPage() {
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    async function loadCertificates() {
      setLoading(true);
      setErrorMessage('');

      const userId = await getCurrentUserId();

      if (!userId) {
        window.location.href = '/login';
        return;
      }

      const { data, error } = await supabase
        .from('certificates')
        .select(
          `
          id,
          user_id,
          course_id,
          certificate_url,
          issued_at,
          courses (
            title,
            slug
          ),
          profiles (
            full_name,
            email
          )
        `
        )
        .eq('user_id', userId)
        .order('issued_at', { ascending: false });

      if (error) {
        setErrorMessage(`Erro ao buscar certificados: ${friendlyError(error.message)}`);
        setLoading(false);
        return;
      }

      setCertificates((data || []) as Certificate[]);
      setLoading(false);
    }

    loadCertificates();
  }, []);

  if (loading) {
    return (
      <main className="min-h-screen p-6 text-ink md:p-10">
        <div className="rounded-3xl border border-line bg-surface p-6">
          Carregando certificados...
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen p-6 text-ink md:p-10">
      <div className="mx-auto max-w-7xl">
        <section className="mb-8 rounded-[2rem] border border-line bg-surface p-8 shadow-sm">
          <p className="text-sm uppercase tracking-[0.35em] text-brand">
            Faculdade Nacar
          </p>

          <h1 className="mt-4 text-4xl font-bold md:text-5xl">
            Meus certificados
          </h1>

          <p className="mt-3 max-w-3xl text-ink-soft">
            Consulte os certificados emitidos após a conclusão e aprovação nos
            treinamentos da Faculdade Nacar.
          </p>
        </section>

        {errorMessage && (
          <div className="mb-6 rounded-3xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
            {errorMessage}
          </div>
        )}

        <section className="rounded-3xl border border-line bg-surface p-6 shadow-xl">
          <div className="mb-6 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="text-2xl font-bold">Certificados emitidos</h2>
              <p className="mt-1 text-sm text-ink-muted">
                Total encontrado: {certificates.length}
              </p>
            </div>

            <a
              href="/cursos"
              className="rounded-2xl border border-line bg-surface-muted px-5 py-3 text-center text-sm font-bold text-ink-soft hover:border-brand hover:text-brand"
            >
              Ver cursos
            </a>
          </div>

          {certificates.length === 0 ? (
            <div className="rounded-3xl border border-accent/40 bg-accent-soft p-6">
              <p className="font-bold text-accent-ink">
                Nenhum certificado encontrado ainda.
              </p>
              <p className="mt-2 text-sm leading-6 text-ink-soft">
                Para gerar um certificado, conclua as aulas do curso e seja
                aprovado na prova final.
              </p>
            </div>
          ) : (
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {certificates.map((certificate) => {
                const course = getCourse(certificate);
                const profile = getProfile(certificate);

                return (
                  <article
                    key={certificate.id}
                    className="rounded-3xl border border-line bg-surface-muted p-6 shadow-xl"
                  >
                    <div className="mb-5 flex items-start justify-between gap-4">
                      <div>
                        <p className="text-xs font-bold uppercase tracking-[0.25em] text-brand">
                          Certificado
                        </p>

                        <h3 className="mt-3 text-xl font-bold">
                          {course?.title || 'Curso não encontrado'}
                        </h3>
                      </div>

                      <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
                        Emitido
                      </span>
                    </div>

                    <div className="space-y-3 rounded-2xl border border-line bg-surface-muted p-4 text-sm text-ink-soft">
                      <p>
                        <span className="font-bold text-ink">
                          Colaborador:
                        </span>{' '}
                        {profile?.full_name || profile?.email || 'Usuário logado'}
                      </p>

                      <p>
                        <span className="font-bold text-ink">
                          Emissão:
                        </span>{' '}
                        {formatDate(certificate.issued_at)}
                      </p>
                    </div>

                    <div className="mt-6 flex flex-col gap-3">
                      <a
                        href={`/certificados/${certificate.id}`}
                        className="rounded-2xl bg-brand px-5 py-3 text-center text-sm font-bold text-white shadow-sm hover:bg-brand-strong"
                      >
                        Ver certificado
                      </a>

                      {course?.slug && (
                        <a
                          href={`/cursos/${course.slug}`}
                          className="rounded-2xl border border-line bg-surface-muted px-5 py-3 text-center text-sm font-bold text-ink-soft hover:border-brand hover:text-brand"
                        >
                          Ver curso
                        </a>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
