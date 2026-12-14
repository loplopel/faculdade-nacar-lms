"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { supabase } from "../../../lib/supabaseClient";
import { getCurrentUserId } from "../../../lib/auth";
import { friendlyError } from '../../../lib/errors';

type CourseInfo = {
  title: string;
  slug: string;
};

type Exam = {
  id: string;
  title: string;
  description: string | null;
  course_id: string;
  minimum_score: number | null;
  max_attempts: number | null;
  courses: CourseInfo | CourseInfo[] | null;
};

type QuestionOption = {
  id: string;
  option_text: string;
  order_index: number;
};

type Question = {
  id: string;
  question_text: string;
  points: number | null;
  order_index: number;
  question_options: QuestionOption[];
};

type ExamResult = {
  score: number;
  status: string;
  correct: number;
  total: number;
};

function getCourse(exam: Exam | null) {
  if (!exam?.courses) return null;
  return Array.isArray(exam.courses) ? exam.courses[0] : exam.courses;
}

export default function ExamPage() {
  const params = useParams();
  const examId = String(params.examId);

  const [userId, setUserId] = useState<string | null>(null);
  const [exam, setExam] = useState<Exam | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<ExamResult | null>(null);
  const [attemptsUsed, setAttemptsUsed] = useState(0);
  const [alreadyPassed, setAlreadyPassed] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [gateMessage, setGateMessage] = useState("");

  useEffect(() => {
    async function loadExam() {
      setLoading(true);
      setErrorMessage("");
      setGateMessage("");

      const currentUserId = await getCurrentUserId();

      if (!currentUserId) {
        window.location.href = "/login";
        return;
      }

      setUserId(currentUserId);

      const { data: profileData, error: profileError } = await supabase
        .from("profiles")
        .select("id, role, is_active")
        .eq("id", currentUserId)
        .single();

      if (profileError || !profileData) {
        setErrorMessage(profileError?.message || "Seu perfil não foi encontrado.");
        setLoading(false);
        return;
      }

      const currentRole = String(profileData.role || "funcionario");
      const isAdminView =
        currentRole === "admin" || currentRole === "gestor" || currentRole === "instrutor";

      const { data: examData, error: examError } = await supabase
        .from("exams")
        .select(
          `
          id,
          title,
          description,
          course_id,
          minimum_score,
          max_attempts,
          courses (
            title,
            slug
          )
        `,
        )
        .eq("id", examId)
        .single();

      if (examError || !examData) {
        setErrorMessage(
          `Erro ao buscar prova: ${examError?.message || "prova não encontrada"}`,
        );
        setLoading(false);
        return;
      }

      const normalizedExam = examData as Exam;

      const { data: enrollmentData } = await supabase
        .from("enrollments")
        .select("id, status, progress")
        .eq("user_id", currentUserId)
        .eq("course_id", normalizedExam.course_id)
        .maybeSingle();

      if (!isAdminView && !enrollmentData) {
        setGateMessage("Você ainda não está matriculado neste curso. Peça liberação para um administrador.");
        setExam(normalizedExam);
        setLoading(false);
        return;
      }

      const { data: courseLessonsData, error: courseLessonsError } = await supabase
        .from("lessons")
        .select("id")
        .eq("course_id", normalizedExam.course_id);

      if (courseLessonsError) {
        setErrorMessage(`Erro ao validar aulas do curso: ${friendlyError(courseLessonsError.message)}`);
        setLoading(false);
        return;
      }

      const lessonIds = (courseLessonsData || []).map((lesson) => lesson.id);

      if (lessonIds.length > 0) {
        const { data: completedLessonsData, error: completedLessonsError } = await supabase
          .from("lesson_progress")
          .select("lesson_id")
          .eq("user_id", currentUserId)
          .eq("is_completed", true)
          .in("lesson_id", lessonIds);

        if (completedLessonsError) {
          setErrorMessage(`Erro ao validar progresso: ${friendlyError(completedLessonsError.message)}`);
          setLoading(false);
          return;
        }

        const completedCount = completedLessonsData?.length || 0;
        const courseProgress = Math.round((completedCount / lessonIds.length) * 100);

        if (enrollmentData) {
          await supabase
            .from("enrollments")
            .update({
              progress: courseProgress,
              status: courseProgress >= 100 ? "completed" : courseProgress > 0 ? "in_progress" : enrollmentData.status,
              completed_at: courseProgress >= 100 ? new Date().toISOString() : null,
            })
            .eq("id", enrollmentData.id);
        }

        if (completedCount < lessonIds.length) {
          setGateMessage(
            `A prova só será liberada após concluir todas as aulas. Progresso atual: ${completedCount} de ${lessonIds.length} aulas.`,
          );
          setExam(normalizedExam);
          setLoading(false);
          return;
        }
      }

      // v3.0: perguntas chegam SEM gabarito, via função segura no banco.
      const { data: questionsData, error: questionsError } = await supabase.rpc(
        "get_exam_questions",
        { p_exam_id: examId },
      );

      if (questionsError) {
        setGateMessage(questionsError.message || "Não foi possível carregar a prova.");
        setExam(normalizedExam);
        setLoading(false);
        return;
      }

      const normalizedQuestions = ((questionsData || []) as Question[]).map(
        (question) => ({
          ...question,
          question_options: [...(question.question_options || [])].sort(
            (a, b) => Number(a.order_index || 0) - Number(b.order_index || 0),
          ),
        }),
      );

      const { data: attemptsData, error: attemptsError } = await supabase
        .from("exam_attempts")
        .select("id, score, status, finished_at")
        .eq("user_id", currentUserId)
        .eq("exam_id", examId)
        .order("finished_at", { ascending: false });

      if (attemptsError) {
        setErrorMessage(`Erro ao buscar tentativas: ${friendlyError(attemptsError.message)}`);
        setLoading(false);
        return;
      }

      const attempts = attemptsData || [];
      const passedAttempt = attempts.find(
        (attempt) => attempt.status === "passed",
      );

      setAttemptsUsed(attempts.length);

      if (passedAttempt) {
        setAlreadyPassed(true);
        setResult({
          score: Number(passedAttempt.score || 0),
          status: "passed",
          correct: 0,
          total: normalizedQuestions.length,
        });
      }

      setExam(normalizedExam);
      setQuestions(normalizedQuestions);
      setLoading(false);
    }

    loadExam();
  }, [examId]);

  async function handleSubmitExam() {
    setErrorMessage("");

    if (!exam) return;

    const currentUserId = userId || (await getCurrentUserId());

    if (!currentUserId) {
      window.location.href = "/login";
      return;
    }

    if (alreadyPassed) {
      setErrorMessage(
        "Você já foi aprovado nesta prova. Não é necessário refazer.",
      );
      return;
    }

    const maxAttempts = Number(exam.max_attempts || 3);

    if (attemptsUsed >= maxAttempts) {
      setErrorMessage("Você atingiu o limite de tentativas desta prova.");
      return;
    }

    const unanswered = questions.find((question) => !answers[question.id]);

    if (unanswered) {
      setErrorMessage("Responda todas as perguntas antes de enviar.");
      return;
    }

    setSending(true);

    // v3.0: a correção, a nota, o certificado e a matrícula são gravados
    // pelo banco (função submit_exam). O navegador nunca vê o gabarito.
    const { data: submitData, error: submitError } = await supabase.rpc(
      "submit_exam",
      { p_exam_id: exam.id, p_answers: answers },
    );

    if (submitError || !submitData) {
      setSending(false);
      setErrorMessage(submitError?.message || "Não foi possível enviar a prova. Tente novamente.");
      return;
    }

    const submitted = submitData as {
      score: number;
      status: string;
      correct: number;
      total: number;
      attempts_used: number;
    };

    setAttemptsUsed(Number(submitted.attempts_used || attemptsUsed + 1));

    if (submitted.status === "passed") {
      setAlreadyPassed(true);
    }

    setResult({
      score: Number(submitted.score || 0),
      status: submitted.status,
      correct: Number(submitted.correct || 0),
      total: Number(submitted.total || questions.length),
    });

    setSending(false);
  }

  const course = getCourse(exam);
  const maxAttempts = Number(exam?.max_attempts || 3);
  const minimumScore = Number(exam?.minimum_score || 80);
  const blocked = alreadyPassed || attemptsUsed >= maxAttempts;

  return (
    <main className="min-h-screen bg-surface-muted px-6 py-10 text-ink">
      <div className="mx-auto max-w-5xl">
        <a
          href={course?.slug ? `/cursos/${course.slug}` : "/cursos"}
          className="text-sm font-bold text-brand hover:text-brand"
        >
          ← Voltar para o curso
        </a>

        <section className="mt-8 rounded-3xl border border-line bg-surface p-8 shadow-sm">
          {loading && <p className="text-ink-soft">Carregando prova...</p>}

          {!loading && errorMessage && !exam && (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-red-700">
              {errorMessage}
            </div>
          )}

          {!loading && gateMessage && exam && (
            <div className="rounded-3xl border border-accent/50 bg-accent-soft p-6 text-accent-ink">
              <p className="text-sm font-bold uppercase tracking-[0.25em]">Prova bloqueada</p>
              <h1 className="mt-3 text-2xl font-bold text-ink">Conclua a etapa anterior antes de fazer a avaliação.</h1>
              <p className="mt-3 text-sm leading-6 text-ink-soft">{gateMessage}</p>
              <a
                href={getCourse(exam)?.slug ? `/cursos/${getCourse(exam)?.slug}` : "/cursos"}
                className="mt-6 inline-block rounded-full bg-brand px-5 py-3 text-sm font-bold text-white hover:bg-brand-strong"
              >
                Voltar para o curso
              </a>
            </div>
          )}

          {!loading && exam && !gateMessage && (
            <>
              <div className="flex flex-col gap-5 md:flex-row md:items-start md:justify-between">
                <div>
                  <p className="text-sm font-bold uppercase tracking-[0.25em] text-brand">
                    Prova
                  </p>
                  <h1 className="mt-3 text-3xl font-bold md:text-4xl">
                    {exam.title}
                  </h1>
                  <p className="mt-3 text-sm text-ink-muted">
                    Curso: {course?.title || "Sem curso"}
                  </p>
                  {exam.description && (
                    <p className="mt-4 max-w-3xl text-sm leading-6 text-ink-soft">
                      {exam.description}
                    </p>
                  )}
                </div>

                <div className="rounded-2xl border border-line bg-surface-muted p-5 text-sm text-ink-soft">
                  <p>
                    Nota mínima:{" "}
                    <strong className="text-brand">{minimumScore}%</strong>
                  </p>
                  <p className="mt-2">
                    Tentativas:{" "}
                    <strong className="text-ink">
                      {attemptsUsed}/{maxAttempts}
                    </strong>
                  </p>
                  <p className="mt-2">
                    Perguntas:{" "}
                    <strong className="text-ink">{questions.length}</strong>
                  </p>
                </div>
              </div>

              {errorMessage && (
                <div className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-5 text-red-700">
                  {errorMessage}
                </div>
              )}

              {result && (
                <div
                  className={`mt-6 rounded-3xl border p-6 ${
                    result.status === "passed"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border-red-200 bg-red-50 text-red-700"
                  }`}
                >
                  <p className="text-sm font-bold uppercase tracking-[0.2em]">
                    Resultado
                  </p>
                  <h2 className="mt-2 text-3xl font-bold">
                    {result.score}% —{" "}
                    {result.status === "passed" ? "Aprovado" : "Reprovado"}
                  </h2>
                  <p className="mt-2 text-sm opacity-90">
                    {result.status === "passed"
                      ? "Parabéns! Seu certificado já foi liberado na área de certificados."
                      : "Você pode revisar o conteúdo e tentar novamente, se ainda houver tentativas disponíveis."}
                  </p>
                  {result.correct > 0 && (
                    <p className="mt-2 text-sm opacity-90">
                      Acertos: {result.correct} de {result.total}
                    </p>
                  )}
                </div>
              )}

              {questions.length === 0 && (
                <div className="mt-8 rounded-2xl border border-accent/40 bg-accent-soft p-5 text-accent-ink">
                  Esta prova ainda não possui perguntas cadastradas.
                </div>
              )}

              {questions.length > 0 && (
                <div className="mt-8 space-y-5">
                  {questions.map((question, index) => (
                    <article
                      key={question.id}
                      className="rounded-3xl border border-line bg-surface p-6"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <h2 className="text-lg font-bold">
                          {index + 1}. {question.question_text}
                        </h2>
                        <span className="rounded-full bg-surface-muted px-3 py-1 text-xs font-bold text-ink-soft">
                          {Number(question.points || 1)} ponto(s)
                        </span>
                      </div>

                      <div className="mt-5 space-y-3">
                        {question.question_options.map((option) => (
                          <label
                            key={option.id}
                            className={`flex cursor-pointer items-center gap-3 rounded-2xl border p-4 transition ${
                              answers[question.id] === option.id
                                ? "border-brand bg-accent-soft"
                                : "border-line bg-surface-muted hover:border-brand/60"
                            } ${blocked ? "cursor-not-allowed opacity-70" : ""}`}
                          >
                            <input
                              type="radio"
                              name={question.id}
                              value={option.id}
                              disabled={blocked || Boolean(result)}
                              checked={answers[question.id] === option.id}
                              onChange={() =>
                                setAnswers((current) => ({
                                  ...current,
                                  [question.id]: option.id,
                                }))
                              }
                              className="h-4 w-4 accent-brand"
                            />
                            <span className="text-sm text-ink">
                              {option.option_text}
                            </span>
                          </label>
                        ))}
                      </div>
                    </article>
                  ))}
                </div>
              )}

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={
                    sending ||
                    questions.length === 0 ||
                    blocked ||
                    Boolean(result)
                  }
                  onClick={handleSubmitExam}
                  className="rounded-full bg-brand px-7 py-3 text-sm font-bold text-white shadow-sm hover:bg-brand-strong disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {sending ? "Enviando..." : "Finalizar prova"}
                </button>

                <a
                  href="/provas"
                  className="rounded-full border border-line bg-surface-muted px-7 py-3 text-sm font-bold text-ink-soft hover:border-brand hover:text-brand"
                >
                  Ver histórico de provas
                </a>

                {alreadyPassed && (
                  <a
                    href="/certificados"
                    className="rounded-full border border-emerald-200 bg-emerald-50 px-7 py-3 text-sm font-bold text-emerald-800 hover:bg-emerald-100"
                  >
                    Ver certificado
                  </a>
                )}
              </div>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
