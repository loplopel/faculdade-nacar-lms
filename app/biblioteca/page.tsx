'use client';

import { useEffect, useMemo, useState } from 'react';
import { BookOpen, ExternalLink, FileText, Image as ImageIcon, Link2, Library, PlayCircle, Search, Trash2, type LucideIcon } from 'lucide-react';
import { supabase } from '../../lib/supabaseClient';
import { getCurrentProfile, type UserRole } from '../../lib/auth';
import { signItems } from '../../lib/storageUrl';
import { Alert, Card, EmptyState, LoadingBlock, PageContainer, PageHeader, StatTile } from '../../components/ui';

type CourseInfo = { title: string; slug: string };
type LessonInfo = { title: string; id: string };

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

const one = <T,>(value: T | T[] | null) => (Array.isArray(value) ? value[0] ?? null : value);

const TYPES: Record<string, { label: string; icon: LucideIcon; badge: string; tile: string }> = {
  video: { label: 'Vídeo', icon: PlayCircle, badge: 'bg-red-50 text-red-700', tile: 'bg-red-50 text-red-600' },
  pdf: { label: 'PDF', icon: FileText, badge: 'bg-brand-soft text-brand', tile: 'bg-brand-soft text-brand' },
  image: { label: 'Imagem', icon: ImageIcon, badge: 'bg-green-50 text-green-800', tile: 'bg-green-50 text-green-700' },
  link: { label: 'Link', icon: Link2, badge: 'bg-violet-50 text-violet-700', tile: 'bg-violet-50 text-violet-600' },
  text: { label: 'Texto', icon: BookOpen, badge: 'bg-accent-soft text-accent-ink', tile: 'bg-accent-soft text-accent' },
};

function typeInfo(type: string) {
  return TYPES[String(type || '').toLowerCase()] || { label: 'Material', icon: Library, badge: 'bg-surface-muted text-ink-soft', tile: 'bg-surface-muted text-ink-muted' };
}

function isImageUrl(url: string | null) {
  const clean = String(url || '').toLowerCase().split('?')[0];
  return /\.(jpe?g|png|webp|gif)$/.test(clean);
}

export default function BibliotecaPage() {
  const [materials, setMaterials] = useState<Material[]>([]);
  const [role, setRole] = useState<UserRole>('funcionario');
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');

  async function loadMaterials() {
    setLoading(true);
    setErrorMessage('');

    const profile = await getCurrentProfile();
    if (!profile) {
      window.location.href = '/login';
      return;
    }
    setRole(profile.role);

    const { data, error } = await supabase
      .from('materials')
      .select('id, course_id, lesson_id, title, file_type, file_url, description, created_at, courses ( title, slug ), lessons ( id, title )')
      .order('created_at', { ascending: false });

    if (error) {
      setErrorMessage('Não foi possível carregar a biblioteca. Tente novamente.');
      setLoading(false);
      return;
    }

    setMaterials(await signItems((data || []) as Material[], 'file_url'));
    setLoading(false);
  }

  useEffect(() => {
    loadMaterials();
  }, []);

  async function handleRemove(material: Material) {
    const ok = window.confirm(
      `Remover "${material.title}" da Biblioteca?\n\nA aula e o curso continuam normalmente. Só sai da lista de materiais.`,
    );
    if (!ok) return;

    const { error } = await supabase.from('materials').delete().eq('id', material.id);
    if (error) {
      setErrorMessage('Não foi possível remover. Apenas o administrador pode remover materiais.');
      return;
    }
    setMaterials((current) => current.filter((item) => item.id !== material.id));
  }

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return materials.filter((material) => {
      const haystack = [material.title, material.description, material.file_type, one(material.courses)?.title, one(material.lessons)?.title]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return (!term || haystack.includes(term)) && (typeFilter === 'all' || material.file_type === typeFilter);
    });
  }, [materials, search, typeFilter]);

  const count = (type: string) => materials.filter((material) => material.file_type === type).length;
  const canRemove = role === 'admin';

  return (
    <PageContainer>
      <PageHeader
        kicker="Conhecimento Nacar"
        title="Biblioteca"
        description="Vídeos, PDFs, imagens e materiais de apoio dos cursos da Faculdade Nacar."
      />

      {errorMessage && (
        <div className="mb-6">
          <Alert>{errorMessage}</Alert>
        </div>
      )}

      {loading ? (
        <LoadingBlock />
      ) : (
        <>
          <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatTile label="Materiais" value={materials.length} icon={Library} />
            <StatTile label="Vídeos" value={count('video')} icon={PlayCircle} tone="red" />
            <StatTile label="PDFs" value={count('pdf')} icon={FileText} tone="brand" />
            <StatTile label="Imagens" value={count('image')} icon={ImageIcon} tone="green" />
          </div>

          <Card className="mb-6">
            <div className="flex flex-col gap-3 md:flex-row">
              <label className="relative flex-1">
                <span className="sr-only">Buscar</span>
                <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-faint" aria-hidden="true" />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Buscar por material, curso ou aula..."
                  className="w-full rounded-xl border border-line bg-surface-muted py-3 pl-11 pr-4 text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                />
              </label>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por tipo">
                {[['all', 'Todos'], ['video', 'Vídeos'], ['pdf', 'PDFs'], ['image', 'Imagens'], ['link', 'Links']].map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setTypeFilter(value)}
                    aria-pressed={typeFilter === value}
                    className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                      typeFilter === value ? 'bg-brand text-white' : 'bg-surface-muted text-ink-soft hover:bg-brand-soft hover:text-brand'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </Card>

          {filtered.length === 0 ? (
            <EmptyState
              title={materials.length ? 'Nenhum material encontrado' : 'A biblioteca ainda está vazia'}
              description={materials.length ? 'Tente outra busca ou outro filtro.' : 'Os materiais cadastrados nas aulas aparecem aqui.'}
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {filtered.map((material) => {
                const course = one(material.courses);
                const lesson = one(material.lessons);
                const info = typeInfo(material.file_type);
                const Icon = info.icon;
                const showImage = material.file_url && material.file_type === 'image' && isImageUrl(material.file_url);

                return (
                  <article key={material.id} className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-sm transition hover:border-brand/40 hover:shadow-md">
                    {showImage ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img src={material.file_url!} alt={material.title} className="h-40 w-full object-cover" />
                    ) : (
                      <div className={`flex h-24 items-center justify-center ${info.tile}`}>
                        <Icon size={36} aria-hidden="true" />
                      </div>
                    )}

                    <div className="flex flex-1 flex-col p-5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${info.badge}`}>{info.label}</span>
                        {course?.title && (
                          <span className="truncate rounded-full bg-surface-muted px-2.5 py-1 text-xs font-semibold text-ink-muted">{course.title}</span>
                        )}
                      </div>

                      <h2 className="mt-3 text-lg font-bold text-ink">{material.title}</h2>
                      {lesson?.title && lesson.title !== material.title && <p className="mt-1 text-sm text-ink-muted">Aula: {lesson.title}</p>}
                      {material.description && material.description !== 'Conteúdo principal da aula' && (
                        <p className="mt-2 text-sm leading-6 text-ink-muted">{material.description}</p>
                      )}

                      <div className="mt-auto flex flex-wrap items-center gap-2 pt-5">
                        {material.file_url && (
                          <a
                            href={material.file_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-strong"
                          >
                            <ExternalLink size={15} aria-hidden="true" /> Abrir
                          </a>
                        )}
                        {course?.slug && lesson?.id && (
                          <a
                            href={`/cursos/${course.slug}/aulas/${lesson.id}`}
                            className="rounded-xl border border-line px-4 py-2 text-sm font-semibold text-brand hover:border-brand"
                          >
                            Ver aula
                          </a>
                        )}
                        {canRemove && (
                          <button
                            type="button"
                            onClick={() => handleRemove(material)}
                            className="ml-auto rounded-lg p-2 text-ink-muted hover:bg-red-50 hover:text-red-700"
                            aria-label={`Remover ${material.title} da biblioteca`}
                            title="Remover da biblioteca"
                          >
                            <Trash2 size={17} aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}
    </PageContainer>
  );
}
