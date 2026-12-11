'use client';

import { useEffect } from 'react';
import { useParams } from 'next/navigation';

export default function CourseLessonsRedirectPage() {
  const params = useParams();
  const courseId = String(params.id);

  useEffect(() => {
    window.location.href = `/cursos/${courseId}`;
  }, [courseId]);

  return (
    <main className="min-h-screen p-6 text-ink md:p-10">
      <div className="rounded-3xl border border-line bg-surface p-6">
        Redirecionando para o curso...
      </div>
    </main>
  );
}
