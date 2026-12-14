'use client';

import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../../lib/supabaseClient';
import { getCurrentUserId } from '../../lib/auth';
import { signItems } from '../../lib/storageUrl';

type CourseInfo = {
  title: string;
  slug: string;
};

type LessonInfo = {
  title: string;
  id: string;
};

type Material = {
  id: string;
  course_id: string | null;
  lesson_id: string | null;
  title: string;
  file_type: string;
  file_url: string | null;
  description: string | null;
  created_at: string | null;
  courses: CourseInfo | CourseInfo[] | null;
  lessons: LessonInfo | LessonInfo[] | null;
};

function getCourse(material: Material) {
  if (Array.isArray(material.courses)) return material.courses[0];
  return material.courses;
}

function getLesson(material: Material) {
  if (Array.isArray(material.lessons)) return material.lessons[0];
  return material.lessons;
}

function getTypeLabel(type: string) {
  const labels: Record<string, string> = {
    pdf: 'PDF',
    video: 'Vídeo',
    image: 'Imagem',
    text: 'Texto',
    link: 'Link',
  };

  return labels[String(type || '').toLowerCase()] || 'Material';
}

function getTypeColor(type: string) {
  const normalized = String(type || '').toLowerCase();

  if (normalized === 'video') return 'border-red-200 bg-red-50 text-red-700';
  if (normalized === 'pdf') return 'border-brand/20 bg-brand-soft text-brand';
  if (normalized === 'image') return 'border-green-200 bg-green-50 text-green-800';
  if (normalized === 'link') return 'border-purple-400/30 bg-purple-500/10 text-purple-200';

  return 'border-accent/40 bg-accent-soft text-accent-ink';
}

function isImageUrl(url: string | null) {
  const clean = String(url || '').toLowerCase().split('?')[0];
  return clean.endsWith('.jpg') || clean.endsWith('.jpeg') || clean.endsWith('.png') || clean.endsWith('.webp') || clean.endsWith('.gif');
}

export default function BibliotecaPage() {
  const [materials, setMaterials] = useState<Material[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');

  async function loadMaterials() {
    setLoading(true);
    setErrorMessage('');

    const userId = await getCurrentUserId();

    if (!userId) {
      window.location.href = '/login';
      return;
    }

    const { data, error } = await supabase
      .from('materials')
      .select(`
        id,
        course_id,
        lesson_id,
        title,
        file_type,
        file_url,
        description,
        created_at,
        courses (
          title,
          slug
        ),
        lessons (
          id,
          title
        )
      `)
      .order('created_at', { ascending: false });

    if (error) {
      setErrorMessage(`Erro ao carregar biblioteca: ${error.message}`);
      setLoading(false);
      return;
    }

    setMaterials(await signItems((data || []) as Material[], 'file_url'));
    setLoading(false);
  }

  useEffect(() => {
    loadMaterials();
  }, []);

  const filteredMaterials = useMemo(() => {
    const term = search.trim().toLowerCase();

    return materials.filter((material) => {
      const course = getCourse(material);
      const lesson = getLesson(material);
      const haystack = [
        material.title,
        material.description,
        material.file_type,
        course?.title,
        lesson?.title,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      const matchesSearch = !term || haystack.includes(term);
      const matchesType = typeFilter === 'all' || material.file_type === typeFilter;

      return matchesSearch && matchesType;
    });
  }, [materials, search, typeFilter]);

  const totalVideos = materials.filter((material) => material.file_type === 'video').length;
  const totalPdfs = materials.filter((material) => material.file_type === 'pdf').length;
  const totalImages = materials.filter((material) => material.file_type === 'image').length;

  if (loading) {
    return (
      <main className="min-h-screen p-6 text-ink md:p-10">
        <div className="rounded-3xl border border-line bg-surface p-6">
          Carregando biblioteca...
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen p-6 text-ink md:p-10">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8 rounded-[2rem] border border-line bg-surface p-8 shadow-sm">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-start">
            <div>
              <p className="text-sm uppercase tracking-[0.35em] text-brand">
                Conhecimento Nacar
              </p>
              <h1 className="mt-4 text-4xl font-bold md:text-5xl">Biblioteca</h1>
              <p className="mt-3 max-w-3xl text-ink-soft">
                Consulte vídeos, PDFs, imagens, links e materiais de apoio cadastrados nos cursos da Faculdade Nacar.
              </p>
            </div>

            <a
              href="/admin/cursos"
              className="rounded-full border border-line bg-surface-muted px-5 py-3 text-sm font-bold text-ink-soft hover:border-brand hover:text-brand"
            >
              Gerenciar cursos
            </a>
          </div>
        </div>

        {errorMessage && (
          <div className="mb-6 rounded-3xl border border-red-200 bg-red-50 p-5 text-red-700">
            {errorMessage}
          </div>
        )}

        <div className="mb-6 grid gap-4 md:grid-cols-4">
          <div className="rounded-3xl border border-line bg-surface p-5">
            <p className="text-sm text-ink-muted">Materiais</p>
            <p className="mt-2 text-3xl font-bold text-brand">{materials.length}</p>
          </div>
          <div className="rounded-3xl border border-line bg-surface p-5">
            <p className="text-sm text-ink-muted">Vídeos</p>
            <p className="mt-2 text-3xl font-bold text-brand">{totalVideos}</p>
          </div>
          <div className="rounded-3xl border border-line bg-surface p-5">
            <p className="text-sm text-ink-muted">PDFs</p>
            <p className="mt-2 text-3xl font-bold text-brand">{totalPdfs}</p>
          </div>
          <div className="rounded-3xl border border-line bg-surface p-5">
            <p className="text-sm text-ink-muted">Imagens</p>
            <p className="mt-2 text-3xl font-bold text-brand">{totalImages}</p>
          </div>
        </div>

        <div className="mb-6 grid gap-4 rounded-3xl border border-line bg-surface-muted p-4 md:grid-cols-[1fr_240px]">
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="w-full rounded-2xl border border-line bg-surface px-4 py-3 text-ink outline-none placeholder:text-ink-faint focus:border-brand focus:ring-2 focus:ring-brand/15"
            placeholder="Pesquisar por curso, aula, material, tipo ou palavra-chave..."
          />

          <select
            value={typeFilter}
            onChange={(event) => setTypeFilter(event.target.value)}
            className="rounded-2xl border border-line bg-surface px-4 py-3 text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
          >
            <option value="all">Todos os tipos</option>
            <option value="video">Vídeos</option>
            <option value="pdf">PDFs</option>
            <option value="image">Imagens</option>
            <option value="link">Links</option>
            <option value="text">Textos</option>
          </select>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          {filteredMaterials.length === 0 && (
            <div className="rounded-3xl border border-dashed border-line bg-surface-muted p-8 text-ink-muted md:col-span-2">
              Nenhum material encontrado. Cadastre ou envie arquivos pelo admin de aulas.
            </div>
          )}

          {filteredMaterials.map((material) => {
            const course = getCourse(material);
            const lesson = getLesson(material);

            return (
              <article
                key={material.id}
                className="rounded-3xl border border-line bg-surface p-6 shadow-xl"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`rounded-full border px-3 py-1 text-xs font-bold ${getTypeColor(material.file_type)}`}>
                    {getTypeLabel(material.file_type)}
                  </span>

                  {course?.title && (
                    <span className="rounded-full border border-line bg-surface-muted px-3 py-1 text-xs font-bold text-ink-muted">
                      {course.title}
                    </span>
                  )}
                </div>

                {material.file_url && material.file_type === 'image' && isImageUrl(material.file_url) && (
                  <div className="mt-5 overflow-hidden rounded-2xl border border-line bg-surface-muted">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={material.file_url}
                      alt={material.title}
                      className="h-52 w-full object-cover"
                    />
                  </div>
                )}

                <h2 className="mt-5 text-2xl font-bold">{material.title}</h2>

                {lesson?.title && (
                  <p className="mt-2 text-sm text-ink-muted">Aula: {lesson.title}</p>
                )}

                {material.description && material.description !== 'Conteúdo principal da aula' && (
                  <p className="mt-3 text-sm leading-6 text-ink-muted">{material.description}</p>
                )}

                <div className="mt-6 flex flex-wrap gap-3">
                  {material.file_url && (
                    <a
                      href={material.file_url}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-full bg-brand px-5 py-3 text-sm font-bold shadow-sm hover:bg-brand-strong text-white"
                    >
                      Abrir material
                    </a>
                  )}

                  {course?.slug && lesson?.id && (
                    <a
                      href={`/cursos/${course.slug}/aulas/${lesson.id}`}
                      className="rounded-full border border-line bg-surface-muted px-5 py-3 text-sm font-bold text-ink-soft hover:border-brand hover:text-brand"
                    >
                      Ver aula
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </main>
  );
}
