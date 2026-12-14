'use client';

import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import { supabase } from '../../../../../lib/supabaseClient';
import { getCurrentUserId } from '../../../../../lib/auth';
import { useSignedUrl } from '../../../../../lib/storageUrl';
import PrivateLink from '../../../../../components/PrivateLink';
import { friendlyError } from '../../../../../lib/errors';

type Course = {
  id: string;
  title: string;
  slug: string;
};

type Lesson = {
  id: string;
  title: string;
  description: string | null;
  content_type: string;
  content_url: string | null;
  text_content: string | null;
  duration_minutes: number | null;
  order_index: number;
};

type ContentType = 'text' | 'video' | 'pdf' | 'image' | 'link' | 'mixed';

const contentTypes: { value: ContentType; label: string; helper: string }[] = [
  {
    value: 'text',
    label: 'Texto',
    helper: 'Use para aulas com conteúdo escrito, orientações, processos e comunicados.',
  },
  {
    value: 'video',
    label: 'Vídeo',
    helper: 'Envie o arquivo abaixo ou cole um link do Vimeo, YouTube (não listado) ou MP4.',
  },
  {
    value: 'pdf',
    label: 'PDF',
    helper: 'Use para apostilas, manuais, políticas internas e materiais de apoio.',
  },
  {
    value: 'image',
    label: 'Imagem',
    helper: 'Use para banners, fluxogramas, checklists visuais e prints explicativos.',
  },
  {
    value: 'link',
    label: 'Link externo',
    helper: 'Use para links de Google Drive, páginas internas, formulários ou materiais externos.',
  },
  {
    value: 'mixed',
    label: 'Misto',
    helper: 'Use quando a aula tiver texto e também link externo de apoio.',
  },
];

const emptyForm = {
  title: '',
  description: '',
  contentType: 'text' as ContentType,
  contentUrl: '',
  textContent: '',
  durationMinutes: '10',
  orderIndex: '1',
};

function getContentTypeLabel(contentType: string) {
  return contentTypes.find((type) => type.value === contentType)?.label || contentType;
}

function normalizeContentType(contentType: string): ContentType {
  if (contentTypes.some((type) => type.value === contentType)) {
    return contentType as ContentType;
  }

  return 'text';
}

function extractYouTubeId(url: string) {
  const patterns = [
    /youtube\.com\/watch\?v=([^&]+)/,
    /youtu\.be\/([^?&]+)/,
    /youtube\.com\/embed\/([^?&]+)/,
  ];

  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match?.[1]) return match[1];
  }

  return null;
}

function isMp4(url: string) {
  return url.toLowerCase().split('?')[0].endsWith('.mp4');
}

function getBucketByContentType(contentType: ContentType) {
  if (contentType === 'video') return 'course-videos';
  if (contentType === 'pdf') return 'course-pdfs';
  if (contentType === 'image') return 'course-images';
  return 'course-materials';
}

function getMaterialType(contentType: ContentType) {
  if (contentType === 'video') return 'video';
  if (contentType === 'pdf') return 'pdf';
  if (contentType === 'image') return 'image';
  if (contentType === 'text') return 'text';
  return 'link';
}

function sanitizeFileName(fileName: string) {
  const extension = fileName.includes('.') ? fileName.split('.').pop() : '';
  const baseName = fileName
    .replace(/\.[^/.]+$/, '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 80);

  return `${baseName || 'arquivo'}-${Date.now()}${extension ? `.${extension}` : ''}`;
}

function AdminContentPreview({
  contentType,
  contentUrl: rawContentUrl,
  textContent,
}: {
  contentType: string;
  contentUrl: string;
  textContent: string;
}) {
  // v3.2: arquivo privado do Storage -> link temporário para a prévia
  const contentUrl = useSignedUrl(rawContentUrl) || '';
  const youtubeId = contentUrl ? extractYouTubeId(contentUrl) : null;

  if (!contentUrl && !textContent) {
    return (
      <div className="rounded-3xl border border-dashed border-line bg-surface-muted p-5 text-sm text-ink-muted">
        A prévia aparece aqui quando você preencher texto ou link.
      </div>
    );
  }

  if (contentType === 'video' && contentUrl) {
    if (youtubeId) {
      return (
        <div className="overflow-hidden rounded-3xl border border-line bg-black">
          <iframe
            src={`https://www.youtube.com/embed/${youtubeId}`}
            title="Prévia do vídeo"
            className="aspect-video w-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      );
    }

    if (isMp4(contentUrl)) {
      return (
        <div className="overflow-hidden rounded-3xl border border-line bg-black">
          <video
            key={contentUrl}
            controls
            playsInline
            preload="metadata"
            className="aspect-video w-full bg-black"
          >
            <source src={contentUrl} type="video/mp4" />
            Seu navegador não conseguiu reproduzir este vídeo.
          </video>
        </div>
      );
    }
  }

  if (contentType === 'pdf' && contentUrl) {
    return (
      <div className="overflow-hidden rounded-3xl border border-line bg-surface-muted">
        <iframe
          src={contentUrl}
          title="Prévia do PDF"
          className="h-[420px] w-full"
        />
      </div>
    );
  }

  if (contentType === 'image' && contentUrl) {
    return (
      <div className="overflow-hidden rounded-3xl border border-line bg-surface-muted">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={contentUrl}
          alt="Prévia da imagem da aula"
          className="max-h-[420px] w-full object-contain"
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {contentUrl && (
        <a
          href={contentUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex rounded-full border border-accent/50 bg-accent-soft px-5 py-3 text-sm font-bold text-brand hover:bg-brand-soft"
        >
          Abrir link do conteúdo
        </a>
      )}

      {textContent && (
        <div className="max-h-[420px] overflow-auto whitespace-pre-wrap rounded-3xl border border-line bg-surface-muted p-5 text-sm leading-7 text-ink-soft">
          {textContent}
        </div>
      )}
    </div>
  );
}

export default function AdminCourseLessonsPage() {
  const params = useParams();
  const courseId = String(params.id);

  const [course, setCourse] = useState<Course | null>(null);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [editingLessonId, setEditingLessonId] = useState<string | null>(null);

  const [title, setTitle] = useState(emptyForm.title);
  const [description, setDescription] = useState(emptyForm.description);
  const [contentType, setContentType] = useState<ContentType>(emptyForm.contentType);
  const [contentUrl, setContentUrl] = useState(emptyForm.contentUrl);
  const [textContent, setTextContent] = useState(emptyForm.textContent);
  const [durationMinutes, setDurationMinutes] = useState(emptyForm.durationMinutes);
  const [orderIndex, setOrderIndex] = useState(emptyForm.orderIndex);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [movingLessonId, setMovingLessonId] = useState<string | null>(null);
  const [deletingLessonId, setDeletingLessonId] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const selectedType = useMemo(
    () => contentTypes.find((type) => type.value === contentType),
    [contentType]
  );

  async function loadData(options?: { keepForm?: boolean }) {
    setLoading(true);
    setErrorMessage('');

    const userId = await getCurrentUserId();

    if (!userId) {
      window.location.href = '/login';
      return;
    }

    const { data: courseData, error: courseError } = await supabase
      .from('courses')
      .select('id, title, slug')
      .eq('id', courseId)
      .single();

    if (courseError || !courseData) {
      setErrorMessage(courseError?.message || 'Curso não encontrado.');
      setLoading(false);
      return;
    }

    const { data: lessonsData, error: lessonsError } = await supabase
      .from('lessons')
      .select(
        'id, title, description, content_type, content_url, text_content, duration_minutes, order_index'
      )
      .eq('course_id', courseId)
      .order('order_index', { ascending: true })
      .order('created_at', { ascending: true });

    if (lessonsError) {
      setErrorMessage(`Erro ao buscar aulas: ${friendlyError(lessonsError.message)}`);
      setLoading(false);
      return;
    }

    const normalizedLessons = ((lessonsData || []) as Lesson[]).map((lesson, index) => ({
      ...lesson,
      order_index: Number(lesson.order_index || index + 1),
    }));

    setCourse(courseData as Course);
    setLessons(normalizedLessons);

    if (!options?.keepForm && !editingLessonId) {
      setOrderIndex(String(normalizedLessons.length + 1));
    }

    setLoading(false);
  }

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseId]);

  function resetForm(nextOrder?: number) {
    setEditingLessonId(null);
    setTitle('');
    setDescription('');
    setContentType('text');
    setContentUrl('');
    setTextContent('');
    setDurationMinutes('10');
    setOrderIndex(String(nextOrder || lessons.length + 1));
    setUploadFile(null);
  }

  function handleEditLesson(lesson: Lesson) {
    setSuccessMessage('');
    setErrorMessage('');
    setEditingLessonId(lesson.id);
    setTitle(lesson.title || '');
    setDescription(lesson.description || '');
    setContentType(normalizeContentType(lesson.content_type || 'text'));
    setContentUrl(lesson.content_url || '');
    setTextContent(lesson.text_content || '');
    setDurationMinutes(String(lesson.duration_minutes ?? 0));
    setOrderIndex(String(lesson.order_index || lessons.length + 1));
    setUploadFile(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleUploadFile() {
    setSuccessMessage('');
    setErrorMessage('');

    if (!uploadFile) {
      setErrorMessage('Selecione um arquivo para enviar.');
      return;
    }

    if (contentType === 'text') {
      setErrorMessage('Para upload de arquivo, selecione Vídeo, PDF, Imagem, Link externo ou Misto.');
      return;
    }

    setUploading(true);

    const bucket = getBucketByContentType(contentType);
    const filePath = `${courseId}/${sanitizeFileName(uploadFile.name)}`;

    const { error: uploadError } = await supabase.storage
      .from(bucket)
      .upload(filePath, uploadFile, {
        cacheControl: '3600',
        upsert: false,
        contentType: uploadFile.type || undefined,
      });

    if (uploadError) {
      setUploading(false);
      setErrorMessage(`Erro ao enviar arquivo: ${friendlyError(uploadError.message)}`);
      return;
    }

    const { data } = supabase.storage.from(bucket).getPublicUrl(filePath);

    setContentUrl(data.publicUrl);
    setUploadFile(null);
    setUploading(false);
    setSuccessMessage('Arquivo enviado com sucesso. O link foi preenchido automaticamente. Salve a aula para gravar.');
  }

  async function handleSaveLesson() {
    setSuccessMessage('');
    setErrorMessage('');

    if (!title.trim()) {
      setErrorMessage('Informe o título da aula.');
      return;
    }

    if ((contentType === 'video' || contentType === 'pdf' || contentType === 'image' || contentType === 'link') && !contentUrl.trim()) {
      setErrorMessage('Para este tipo de conteúdo, informe o link do conteúdo ou envie um arquivo.');
      return;
    }

    setSaving(true);

    const payload = {
      course_id: courseId,
      title: title.trim(),
      description: description.trim() || null,
      content_type: contentType,
      content_url: contentUrl.trim() || null,
      text_content: textContent.trim() || null,
      duration_minutes: Number(durationMinutes) || 0,
      order_index: Number(orderIndex) || lessons.length + 1,
      is_required: true,
    };

    const saveResult = editingLessonId
      ? await supabase.from('lessons').update(payload).eq('id', editingLessonId).select('id').single()
      : await supabase.from('lessons').insert(payload).select('id').single();

    setSaving(false);

    if (saveResult.error) {
      setErrorMessage(`Erro ao salvar aula: ${friendlyError(saveResult.error.message)}`);
      return;
    }

    const savedLessonId = editingLessonId || saveResult.data?.id;

    // Biblioteca: só entram arquivos de verdade (vídeo, PDF, imagem). Links e textos ficam só na aula.
    if (savedLessonId) {
      await supabase
        .from('materials')
        .delete()
        .eq('lesson_id', savedLessonId)
        .eq('description', 'Conteúdo principal da aula');
    }

    if (savedLessonId && payload.content_url && ['video', 'pdf', 'image'].includes(contentType)) {
      await supabase.from('materials').insert({
        course_id: courseId,
        lesson_id: savedLessonId,
        title: payload.title,
        file_type: getMaterialType(contentType),
        file_url: payload.content_url,
        description: 'Conteúdo principal da aula',
      });
    }

    setSuccessMessage(editingLessonId ? 'Aula atualizada com sucesso.' : 'Aula criada com sucesso.');
    resetForm(lessons.length + 1);
    await loadData();
  }

  async function handleDeleteLesson(lesson: Lesson) {
    const confirmed = window.confirm(
      `Tem certeza que deseja excluir a aula "${lesson.title}"? Essa ação também remove o progresso dessa aula.`
    );

    if (!confirmed) return;

    setSuccessMessage('');
    setErrorMessage('');
    setDeletingLessonId(lesson.id);

    const { error } = await supabase.from('lessons').delete().eq('id', lesson.id);

    setDeletingLessonId(null);

    if (error) {
      setErrorMessage(`Erro ao excluir aula: ${friendlyError(error.message)}`);
      return;
    }

    setSuccessMessage('Aula excluída com sucesso.');

    if (editingLessonId === lesson.id) {
      resetForm(Math.max(lessons.length, 1));
    }

    await loadData();
  }

  async function handleMoveLesson(lesson: Lesson, direction: 'up' | 'down') {
    const currentIndex = lessons.findIndex((item) => item.id === lesson.id);
    const targetIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1;
    const targetLesson = lessons[targetIndex];

    if (!targetLesson) return;

    setSuccessMessage('');
    setErrorMessage('');
    setMovingLessonId(lesson.id);

    const firstUpdate = supabase
      .from('lessons')
      .update({ order_index: targetLesson.order_index })
      .eq('id', lesson.id);

    const secondUpdate = supabase
      .from('lessons')
      .update({ order_index: lesson.order_index })
      .eq('id', targetLesson.id);

    const [firstResult, secondResult] = await Promise.all([firstUpdate, secondUpdate]);

    setMovingLessonId(null);

    const error = firstResult.error || secondResult.error;

    if (error) {
      setErrorMessage(`Erro ao reordenar aulas: ${friendlyError(error.message)}`);
      return;
    }

    setSuccessMessage('Ordem das aulas atualizada.');
    await loadData({ keepForm: true });
  }

  if (loading) {
    return (
      <main className="min-h-screen p-6 text-ink md:p-10">
        <div className="rounded-3xl border border-line bg-surface p-6">
          Carregando curso e aulas...
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen p-6 text-ink md:p-10">
      <div className="mx-auto max-w-7xl">
        <section className="mb-8 rounded-[2rem] border border-line bg-surface p-8 shadow-sm">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-start">
            <div>
              <p className="text-sm uppercase tracking-[0.35em] text-brand">
                Administração de aulas
              </p>

              <h1 className="mt-4 text-4xl font-bold md:text-5xl">
                {course?.title}
              </h1>

              <p className="mt-4 text-ink-muted">
                Crie, edite, exclua, organize e visualize as aulas deste curso.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <a
                href="/admin/cursos"
                className="rounded-full border border-line bg-surface-muted px-5 py-3 text-sm font-bold text-ink-soft hover:border-brand hover:text-brand"
              >
                Cursos admin
              </a>

              <a
                href="/cursos"
                className="rounded-full border border-line bg-surface-muted px-5 py-3 text-sm font-bold text-ink-soft hover:border-brand hover:text-brand"
              >
                Meus cursos
              </a>

              {course?.slug && (
                <a
                  href={`/cursos/${course.slug}`}
                  className="rounded-full border border-line bg-surface-muted px-5 py-3 text-sm font-bold text-ink-soft hover:border-brand hover:text-brand"
                >
                  Ver curso
                </a>
              )}
            </div>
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

        <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_minmax(360px,460px)]">
          <section className="rounded-[2rem] border border-line bg-surface p-8 shadow-sm">
            <div className="mb-6 flex flex-col justify-between gap-3 md:flex-row md:items-center">
              <div>
                <h2 className="text-2xl font-bold">
                  {editingLessonId ? 'Editar aula' : 'Nova aula'}
                </h2>

                <p className="mt-2 text-sm text-ink-muted">
                  {editingLessonId
                    ? 'Atualize os dados da aula selecionada.'
                    : 'Preencha os dados para criar uma nova aula.'}
                </p>
              </div>

              {editingLessonId && (
                <button
                  type="button"
                  onClick={() => {
                    resetForm(lessons.length + 1);
                    setSuccessMessage('');
                    setErrorMessage('');
                  }}
                  className="rounded-full border border-line bg-surface-muted px-5 py-3 text-sm font-bold text-ink-soft hover:border-brand hover:text-brand"
                >
                  Cancelar edição
                </button>
              )}
            </div>

            <div className="grid gap-5">
              <label className="grid gap-2">
                <span className="text-sm font-bold text-ink-soft">Título da aula</span>
                <input
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  className="rounded-2xl border border-line bg-surface-muted px-4 py-3 text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                  placeholder="Ex.: Aula 1 - Introdução"
                />
              </label>

              <label className="grid gap-2">
                <span className="text-sm font-bold text-ink-soft">Descrição da aula</span>
                <textarea
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  rows={3}
                  className="rounded-2xl border border-line bg-surface-muted px-4 py-3 text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                  placeholder="Resumo breve da aula"
                />
              </label>

              <div className="grid gap-5 md:grid-cols-3">
                <label className="grid gap-2">
                  <span className="text-sm font-bold text-ink-soft">Tipo de conteúdo</span>
                  <select
                    value={contentType}
                    onChange={(event) => setContentType(event.target.value as ContentType)}
                    className="rounded-2xl border border-line bg-surface-muted px-4 py-3 text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                  >
                    {contentTypes.map((type) => (
                      <option key={type.value} value={type.value}>
                        {type.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="grid gap-2">
                  <span className="text-sm font-bold text-ink-soft">Duração em minutos</span>
                  <input
                    value={durationMinutes}
                    onChange={(event) => setDurationMinutes(event.target.value)}
                    type="number"
                    min="0"
                    className="rounded-2xl border border-line bg-surface-muted px-4 py-3 text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                  />
                </label>

                <label className="grid gap-2">
                  <span className="text-sm font-bold text-ink-soft">Ordem</span>
                  <input
                    value={orderIndex}
                    onChange={(event) => setOrderIndex(event.target.value)}
                    type="number"
                    min="1"
                    className="rounded-2xl border border-line bg-surface-muted px-4 py-3 text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                  />
                </label>
              </div>

              {selectedType?.helper && (
                <div className="rounded-3xl border border-line bg-surface-muted p-4 text-sm leading-6 text-ink-muted">
                  <strong className="text-ink">{selectedType.label}:</strong> {selectedType.helper}
                </div>
              )}

              {contentType !== 'text' && (
                <div className="rounded-3xl border border-line bg-surface-muted p-5">
                  <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                    <div>
                      <p className="text-sm font-bold text-ink">Enviar arquivo</p>
                      <p className="mt-1 text-sm leading-6 text-ink-muted">
                        Envie vídeo, PDF ou imagem. O arquivo fica protegido e só abre para quem está logado.
                      </p>
                      <p className="mt-2 text-xs font-bold text-accent-ink">
                        Bucket: {getBucketByContentType(contentType)}
                      </p>
                    </div>

                    <div className="grid gap-3 md:min-w-[300px]">
                      <input
                        type="file"
                        onChange={(event) => setUploadFile(event.target.files?.[0] || null)}
                        accept={
                          contentType === 'video'
                            ? 'video/*'
                            : contentType === 'pdf'
                              ? 'application/pdf'
                              : contentType === 'image'
                                ? 'image/*'
                                : undefined
                        }
                        className="rounded-2xl border border-line bg-surface-muted px-4 py-3 text-sm text-ink-soft file:mr-4 file:rounded-full file:border-0 file:bg-brand file:px-4 file:py-2 file:text-sm file:font-bold file:text-white"
                      />

                      <button
                        type="button"
                        onClick={handleUploadFile}
                        disabled={uploading || !uploadFile}
                        className="rounded-full border border-accent/50 bg-accent-soft px-5 py-3 text-sm font-bold text-accent-ink hover:bg-brand-soft disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {uploading ? 'Enviando...' : 'Enviar arquivo'}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              <label className="grid gap-2">
                <span className="text-sm font-bold text-ink-soft">Link do conteúdo</span>
                <input
                  value={contentUrl}
                  onChange={(event) => setContentUrl(event.target.value)}
                  className="rounded-2xl border border-line bg-surface-muted px-4 py-3 text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                  placeholder="Link de vídeo, PDF, imagem ou material"
                />
              </label>

              <label className="grid gap-2">
                <span className="text-sm font-bold text-ink-soft">Texto da aula</span>
                <textarea
                  value={textContent}
                  onChange={(event) => setTextContent(event.target.value)}
                  rows={10}
                  className="rounded-2xl border border-line bg-surface-muted px-4 py-3 text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                  placeholder="Conteúdo textual da aula"
                />
              </label>

              <div>
                <p className="mb-3 text-sm font-bold text-ink-soft">Prévia do conteúdo</p>
                <AdminContentPreview
                  contentType={contentType}
                  contentUrl={contentUrl.trim()}
                  textContent={textContent.trim()}
                />
              </div>

              <div className="flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={handleSaveLesson}
                  disabled={saving}
                  className="rounded-full bg-brand px-6 py-4 text-sm font-bold text-white shadow-sm hover:bg-brand-strong disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving
                    ? 'Salvando...'
                    : editingLessonId
                      ? 'Salvar alterações'
                      : 'Salvar aula'}
                </button>

                <button
                  type="button"
                  onClick={() => resetForm(lessons.length + 1)}
                  className="rounded-full border border-line bg-surface-muted px-6 py-4 text-sm font-bold text-ink-soft hover:border-brand hover:text-brand"
                >
                  Limpar formulário
                </button>
              </div>
            </div>
          </section>

          <section className="rounded-[2rem] border border-line bg-surface p-6 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-2xl font-bold">Aulas cadastradas</h2>
                <p className="mt-1 text-sm text-ink-muted">
                  {lessons.length} aula(s) neste curso
                </p>
              </div>
            </div>

            <div className="mt-6 space-y-4">
              {lessons.length === 0 && (
                <div className="rounded-3xl border border-dashed border-line p-6 text-ink-muted">
                  Nenhuma aula cadastrada ainda.
                </div>
              )}

              {lessons.map((lesson, index) => (
                <div
                  key={lesson.id}
                  className={`rounded-3xl border p-5 ${
                    editingLessonId === lesson.id
                      ? 'border-brand bg-accent-soft'
                      : 'border-line bg-surface-muted'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs uppercase tracking-[0.25em] text-brand">
                        Aula {lesson.order_index}
                      </p>

                      <h3 className="mt-2 font-bold">{lesson.title}</h3>

                      <p className="mt-2 text-sm text-ink-muted">
                        Tipo: {getContentTypeLabel(lesson.content_type)} • {lesson.duration_minutes || 0} min
                      </p>
                    </div>

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleMoveLesson(lesson, 'up')}
                        disabled={index === 0 || movingLessonId === lesson.id}
                        className="rounded-full border border-line bg-surface-muted px-3 py-2 text-xs font-bold text-ink-soft hover:border-brand disabled:cursor-not-allowed disabled:opacity-40"
                        title="Mover para cima"
                      >
                        ↑
                      </button>

                      <button
                        type="button"
                        onClick={() => handleMoveLesson(lesson, 'down')}
                        disabled={index === lessons.length - 1 || movingLessonId === lesson.id}
                        className="rounded-full border border-line bg-surface-muted px-3 py-2 text-xs font-bold text-ink-soft hover:border-brand disabled:cursor-not-allowed disabled:opacity-40"
                        title="Mover para baixo"
                      >
                        ↓
                      </button>
                    </div>
                  </div>

                  {lesson.description && (
                    <p className="mt-3 text-sm leading-6 text-ink-muted">
                      {lesson.description}
                    </p>
                  )}

                  {lesson.content_url && (
                    <PrivateLink
                      href={lesson.content_url}
                      className="mt-4 inline-flex text-sm font-bold text-brand hover:text-brand-strong"
                    >
                      Abrir conteúdo
                    </PrivateLink>
                  )}

                  <div className="mt-5 grid gap-3 sm:grid-cols-3">
                    {course?.slug && (
                      <a
                        href={`/cursos/${course.slug}/aulas/${lesson.id}`}
                        className="rounded-full border border-line bg-surface-muted px-4 py-3 text-center text-sm font-bold text-ink hover:border-brand hover:text-brand"
                      >
                        Visualizar
                      </a>
                    )}

                    <button
                      type="button"
                      onClick={() => handleEditLesson(lesson)}
                      className="rounded-full border border-line bg-surface-muted px-4 py-3 text-sm font-bold text-ink hover:border-brand hover:text-brand"
                    >
                      Editar
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeleteLesson(lesson)}
                      disabled={deletingLessonId === lesson.id}
                      className="rounded-full border border-red-200 bg-red-50 px-4 py-3 text-sm font-bold text-red-700 hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {deletingLessonId === lesson.id ? 'Excluindo...' : 'Excluir'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
