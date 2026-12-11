'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { supabase } from '../../../lib/supabaseClient';
import { getCurrentUserId } from '../../../lib/auth';

type CourseInfo = {
  title: string;
  slug: string;
};

type ProfileInfo = {
  full_name: string;
  email: string;
  position: string | null;
};

type Certificate = {
  id: string;
  user_id: string;
  course_id: string;
  issued_at: string | null;
  verification_code?: string | null;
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

export default function CertificateDetailPage() {
  const params = useParams();
  const certificateId = String(params.certificateId);

  const [certificate, setCertificate] = useState<Certificate | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    async function loadCertificate() {
      const userId = await getCurrentUserId();

      if (!userId) {
        window.location.href = '/login';
        return;
      }

      const { data, error } = await supabase
        .from('certificates')
        .select(`
          *,
          courses (
            title,
            slug
          ),
          profiles (
            full_name,
            email,
            position
          )
        `)
        .eq('id', certificateId)
        .eq('user_id', userId)
        .single();

      if (error) {
        setErrorMessage(error.message);
        setLoading(false);
        return;
      }

      setCertificate(data as Certificate);
      setLoading(false);
    }

    loadCertificate();
  }, [certificateId]);

  if (loading) {
    return (
      <main className="min-h-screen p-6 text-ink md:p-10">
        <div className="rounded-3xl border border-line bg-surface p-6">
          Carregando certificado...
        </div>
      </main>
    );
  }

  if (errorMessage || !certificate) {
    return (
      <main className="min-h-screen p-6 text-ink md:p-10">
        <div className="rounded-3xl border border-red-200 bg-red-50 p-6 text-red-700">
          Certificado não encontrado ou você não tem permissão para visualizar este certificado.
          {errorMessage ? ` Detalhe: ${errorMessage}` : ''}
        </div>
      </main>
    );
  }

  const course = getCourse(certificate);
  const profile = getProfile(certificate);

  const issuedDate = certificate.issued_at
    ? new Date(certificate.issued_at).toLocaleDateString('pt-BR')
    : 'Data não registrada';

  return (
    <main className="certificate-page min-h-screen p-6 text-ink md:p-10">
      <div className="mx-auto max-w-7xl">
        <div className="no-print mb-6 flex flex-wrap gap-3">
          <a
            href="/certificados"
            className="rounded-full border border-line bg-surface-muted px-5 py-3 text-sm font-bold text-ink-soft hover:border-brand hover:text-brand"
          >
            Voltar para certificados
          </a>

          {course?.slug && (
            <a
              href={`/cursos/${course.slug}`}
              className="rounded-full border border-line bg-surface-muted px-5 py-3 text-sm font-bold text-ink-soft hover:border-brand hover:text-brand"
            >
              Ver curso
            </a>
          )}

          <button
            type="button"
            onClick={() => window.print()}
            className="rounded-full bg-brand px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-brand-strong"
          >
            Imprimir certificado
          </button>
        </div>

        <section
          id="certificate-print"
          className="certificate-sheet relative overflow-hidden rounded-[2.5rem] border border-line bg-surface p-8 text-ink shadow-sm md:p-12"
        >
          <div className="certificate-glow-left absolute left-0 top-0 h-40 w-40 rounded-full bg-accent-soft blur-3xl" />
          <div className="certificate-glow-right absolute bottom-0 right-0 h-56 w-56 rounded-full bg-accent-soft blur-3xl" />

          <div className="certificate-inner relative z-10 border border-line p-8 md:p-12">
            <div className="certificate-header flex flex-col justify-between gap-8 md:flex-row md:items-start">
              <div className="certificate-brand">
                <h1 className="sr-only">Grupo Nacar</h1>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/logo-grupo-nacar.png" alt="Grupo Nacar" width={968} height={258} className="certificate-logo-img h-14 w-auto md:h-16" />

                <p className="certificate-subtitle mt-2 text-sm font-bold text-ink-soft">
                  Faculdade Corporativa
                </p>
              </div>

              <div className="certificate-number rounded-3xl border border-accent/40 bg-accent-soft p-5 text-left">
                <p className="text-xs uppercase tracking-[0.25em] text-ink-muted">
                  Código de validação
                </p>
                <p className="mt-2 break-all font-mono text-lg font-bold tracking-widest text-ink">
                  {certificate.verification_code || certificate.id.slice(0, 8).toUpperCase()}
                </p>
                {certificate.verification_code && (
                  <p className="mt-2 text-[11px] leading-4 text-ink-muted">
                    Confira a autenticidade em
                    <br />
                    <span className="font-semibold text-brand">
                      {(typeof window !== 'undefined' ? window.location.host : 'faculdade.nacar.com.br')}/validar
                    </span>
                  </p>
                )}
              </div>
            </div>

            <div className="certificate-content mt-16 text-center">
              <p className="certificate-kicker text-sm uppercase tracking-[0.45em] text-brand">
                Certificado de conclusão
              </p>

              <h2 className="certificate-name mt-8 text-3xl font-bold md:text-5xl">
                {profile?.full_name || 'Colaborador Nacar'}
              </h2>

              <p className="certificate-text mx-auto mt-8 max-w-4xl text-lg leading-8 text-ink-soft">
                Concluiu com aprovação o treinamento
              </p>

              <h3 className="certificate-course mx-auto mt-5 max-w-5xl text-3xl font-bold text-brand md:text-5xl">
                {course?.title || 'Curso sem título'}
              </h3>

              <p className="certificate-description mx-auto mt-8 max-w-4xl text-base leading-8 text-ink-soft">
                Este certificado comprova que o colaborador realizou o conteúdo
                obrigatório, concluiu a trilha de aprendizagem e foi aprovado na
                avaliação da Faculdade Nacar.
              </p>
            </div>

            <div className="certificate-info mt-16 grid gap-6 md:grid-cols-3">
              <div className="certificate-info-card rounded-3xl border border-line bg-surface-muted p-5 text-center">
                <p className="text-xs uppercase tracking-[0.25em] text-ink-muted">
                  Data de emissão
                </p>
                <p className="mt-2 text-lg font-bold">
                  {issuedDate}
                </p>
              </div>

              <div className="certificate-info-card rounded-3xl border border-line bg-surface-muted p-5 text-center">
                <p className="text-xs uppercase tracking-[0.25em] text-ink-muted">
                  Aluno
                </p>
                <p className="mt-2 text-lg font-bold">
                  {profile?.email || 'E-mail não informado'}
                </p>
              </div>

              <div className="certificate-info-card rounded-3xl border border-line bg-surface-muted p-5 text-center">
                <p className="text-xs uppercase tracking-[0.25em] text-ink-muted">
                  Status
                </p>
                <p className="mt-2 text-lg font-bold text-green-700">
                  Aprovado
                </p>
              </div>
            </div>

            <div className="certificate-footer mt-16 flex flex-col justify-between gap-10 md:flex-row md:items-end">
              <div>
                <p className="text-sm font-bold text-ink-soft">
                  Faculdade Nacar
                </p>
                <p className="mt-1 text-xs text-ink-muted">
                  Portal corporativo de treinamento e conhecimento
                </p>
              </div>

              <div className="certificate-signature w-full max-w-sm text-center">
                <div className="h-0.5 bg-accent" />
                <p className="mt-3 text-sm font-bold">
                  Grupo Nacar
                </p>
                <p className="mt-1 text-xs text-ink-muted">
                  Validação corporativa
                </p>
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
