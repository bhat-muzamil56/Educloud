"use client";

import { useEffect, useState, useRef } from "react";
import { supabase } from "@/lib/supabase";
import Link from "next/link";

type Question = {
  id: number;
  question: string;
  options: string[];
};

type Quiz = {
  id: string;
  title: string;
  description: string;
  time_limit_minutes: number;
  total_marks: number;
  passing_marks: number;
  questions: Question[];
};

type Course = {
  id: string;
  title: string;
};

type HistoryResult = {
  id: string;
  quiz_id: string;
  score: number;
  total_marks: number;
  percentage: number;
  passed: boolean;
  submitted_at: string;
};

type Result = {
  result_id: string;
  score: number;
  total_marks: number;
  percentage: number;
  passed: boolean;
  correct_answers: number;
  total_questions: number;
};

export default function StudentQuizzesPage() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [result, setResult] = useState<Result | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [courseId, setCourseId] = useState("");
  const [history, setHistory] = useState<HistoryResult[]>([]);
  const [historyError, setHistoryError] = useState("");
  const [quizTitles, setQuizTitles] = useState<Record<string, string>>({});
  const studentId = useRef("");
  const submitting = useRef(false);

  async function loadHistory(id: string) {
    setHistoryError("");

    const { data, error } = await supabase
      .from("results")
      .select("id, quiz_id, score, total_marks, percentage, passed, submitted_at")
      .eq("student_id", id)
      .order("submitted_at", { ascending: false });

    if (error) {
      setHistoryError(error.message);
      return;
    }

    const rows = (data || []) as HistoryResult[];
    setHistory(rows);

    const ids = [...new Set(rows.map(r => r.quiz_id))];

    if (ids.length) {
      const { data: titles } = await supabase
        .from("quizzes")
        .select("id, title")
        .in("id", ids);

      setQuizTitles(Object.fromEntries(
        (titles || []).map(q => [q.id, q.title])
      ));
    }
  }
  const deadline = useRef(0);
  const autoSubmitted = useRef(false);

  useEffect(() => {
    async function load() {
      try {
        const { data: { user } } = await supabase.auth.getUser();

        if (!user) {
          window.location.href = "/login";
          return;
        }

        const { data: student, error: studentError } = await supabase
          .from("students")
          .select("id")
          .eq("user_id", user.id)
          .maybeSingle();

        if (studentError) throw studentError;
        if (!student) throw new Error("Student account required.");

        studentId.current = student.id;
        await loadHistory(student.id);

        const { data: enrollments, error: enrollmentError } = await supabase
          .from("enrollments")
          .select("course_id")
          .eq("student_id", student.id);

        if (enrollmentError) throw enrollmentError;

        const ids = (enrollments || []).map(e => e.course_id);

        if (ids.length) {
          const { data, error } = await supabase
            .from("courses")
            .select("id, title")
            .in("id", ids);

          if (error) throw error;
          setCourses(data || []);
        }
      } catch (e) {
        setError((e as Error).message || "Unable to load courses.");
      } finally {
        setLoading(false);
      }
    }

    load();
  }, []);

  async function loadQuizzes(id: string) {
    setCourseId(id);
    setQuizzes([]);
    setError("");
    setResult(null);

    if (!id) return;

    setBusy(true);

    const { data, error } = await supabase.rpc(
      "get_student_quizzes",
      { p_course_id: id }
    );

    if (error) setError(error.message);
    else setQuizzes(data || []);

    setBusy(false);
  }

  function startQuiz(item: Quiz) {
    setQuiz(item);
    setAnswers({});
    setResult(null);
    setError("");
    autoSubmitted.current = false;

    const duration = Math.max(1, item.time_limit_minutes || 30) * 60;
    deadline.current = Date.now() + duration * 1000;
    setSeconds(duration);
  }

  async function submitQuiz() {
    if (!quiz || submitting.current || result) return;

    submitting.current = true;
    setBusy(true);
    setError("");

    try {
      const { data, error } = await supabase.rpc("submit_quiz", {
        p_quiz_id: quiz.id,
        p_answers: answers
      });

      if (error) throw error;

      setResult(data as Result);
      if (studentId.current) {
        await loadHistory(studentId.current);
      }
      setQuiz(null);
    } catch (e) {
      setError((e as Error).message || "Submission failed.");
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  useEffect(() => {
    if (!quiz || result) return;

    const timer = setInterval(() => {
      setSeconds(Math.max(0, Math.ceil(
        (deadline.current - Date.now()) / 1000
      )));
    }, 500);

    return () => clearInterval(timer);
  }, [quiz, result]);

  useEffect(() => {
    if (quiz && seconds === 0 && !result && !autoSubmitted.current) {
      autoSubmitted.current = true;
      void submitQuiz();
    }
  }, [seconds, quiz, result]);

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between p-5">
          <Link href="/" className="text-2xl font-bold text-blue-700">
            EduCloud
          </Link>
          <Link href="/dashboard" className="rounded-lg border px-4 py-2">
            My Learning
          </Link>
        </div>
      </header>

      <div className="mx-auto max-w-5xl space-y-6 p-6">
        <section className="rounded-2xl bg-[#16234f] p-8 text-white">
          <p className="text-sm tracking-widest">STUDENT WORKSPACE</p>
          <h1 className="mt-3 text-3xl font-bold">Examination Center</h1>
          <p className="mt-3">Test your knowledge and track your performance.</p>
        </section>

        {error && (
          <div className="rounded-xl bg-red-100 p-4 text-red-700">
            {error}
          </div>
        )}

        {loading && <p>Loading your courses...</p>}

        {!loading && !quiz && !result && (
          <>
            <section className="rounded-xl border bg-white p-6">
              <label className="font-semibold">Select enrolled course</label>
              <select
                value={courseId}
                disabled={busy}
                onChange={e => loadQuizzes(e.target.value)}
                className="mt-3 w-full rounded-lg border p-3"
              >
                <option value="">Choose a course</option>
                {courses.map(c => (
                  <option key={c.id} value={c.id}>{c.title}</option>
                ))}
              </select>
            </section>

            {busy && <p>Loading quizzes...</p>}

            {!busy && courseId && quizzes.length === 0 && (
              <p className="rounded-xl bg-white p-6">
                No published quizzes available for this course.
              </p>
            )}

            <div className="grid gap-5 md:grid-cols-2">
              {quizzes.map(q => (
                <article key={q.id} className="rounded-xl border bg-white p-6 shadow-sm">
                  <h2 className="text-xl font-bold">{q.title}</h2>
                  <p className="mt-2 text-slate-600">{q.description}</p>
                  <p className="mt-4 text-sm">
                    {q.questions.length} questions | {q.time_limit_minutes} min
                  </p>
                  <p className="mt-2 text-sm">
                    Total marks: {q.total_marks} | Pass marks: {q.passing_marks}
                  </p>
                  <button
                    disabled={!q.questions.length}
                    onClick={() => startQuiz(q)}
                    className="mt-5 w-full rounded-lg bg-blue-700 p-3 font-semibold text-white disabled:opacity-50"
                  >
                    Start Examination
                  </button>
                </article>
              ))}
            </div>
          </>
        )}

        {!loading && !quiz && !result && (
          <section className="rounded-2xl border bg-white p-6 shadow-sm">
            <h2 className="text-2xl font-bold">Examination History</h2>
            <p className="mt-2 text-slate-600">
              Track your previous attempts and academic performance.
            </p>

            <div className="mt-6 grid gap-4 sm:grid-cols-3">
              <div className="rounded-xl bg-blue-50 p-5">
                <p>Total Attempts</p>
                <p className="mt-2 text-3xl font-bold text-blue-700">
                  {history.length}
                </p>
              </div>

              <div className="rounded-xl bg-green-50 p-5">
                <p>Passed</p>
                <p className="mt-2 text-3xl font-bold text-green-700">
                  {history.filter(r => r.passed).length}
                </p>
              </div>

              <div className="rounded-xl bg-slate-100 p-5">
                <p>Average Score</p>
                <p className="mt-2 text-3xl font-bold">
                  {history.length
                    ? Math.round(history.reduce((sum, r) =>
                        sum + Number(r.percentage), 0) / history.length)
                    : 0}%
                </p>
              </div>
            </div>

            {historyError ? (
              <p className="mt-6 text-red-600">{historyError}</p>
            ) : history.length === 0 ? (
              <p className="mt-6 rounded-xl bg-slate-50 p-5 text-slate-600">
                No examination attempts yet.
              </p>
            ) : (
              <div className="mt-6 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-100">
                    <tr>
                      <th className="p-3">Examination</th>
                      <th className="p-3">Score</th>
                      <th className="p-3">Percentage</th>
                      <th className="p-3">Status</th>
                      <th className="p-3">Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.map(r => (
                      <tr key={r.id} className="border-b">
                        <td className="p-3 font-semibold">
                          {quizTitles[r.quiz_id] || "Examination"}
                        </td>
                        <td className="p-3">
                          {r.score}/{r.total_marks}
                        </td>
                        <td className="p-3">{r.percentage}%</td>
                        <td className="p-3">
                          <span className={`rounded-full px-3 py-1 font-semibold ${
                            r.passed
                              ? "bg-green-100 text-green-700"
                              : "bg-red-100 text-red-700"
                          }`}>
                            {r.passed ? "Passed" : "Failed"}
                          </span>
                        </td>
                        <td className="p-3 whitespace-nowrap">
                          {new Date(r.submitted_at).toLocaleDateString("en-IN")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <p className="mt-6 text-xs text-slate-500">
              Examination records retrieved from Supabase Cloud Database.
            </p>
          </section>
        )}

        {quiz && (
          <>
            <section className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-4 rounded-xl bg-[#16234f] p-5 text-white">
              <div>
                <h2 className="text-xl font-bold">{quiz.title}</h2>
                <p className="mt-1 text-sm">
                  {Object.keys(answers).length} / {quiz.questions.length} answered
                </p>
              </div>
              <div className="text-2xl font-bold">
                {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
              </div>
            </section>

            {quiz.questions.map((q, index) => (
              <section key={q.id} className="rounded-xl border bg-white p-6">
                <p className="text-sm font-semibold text-blue-700">
                  Question {index + 1}
                </p>
                <h3 className="mt-3 text-lg font-bold">{q.question}</h3>

                <div className="mt-4 space-y-3">
                  {q.options.map((option, i) => (
                    <button
                      key={i}
                      disabled={busy || seconds === 0}
                      onClick={() => setAnswers(old => ({
                        ...old,
                        [String(q.id)]: i
                      }))}
                      className={`block w-full rounded-lg border p-4 text-left ${
                        answers[String(q.id)] === i
                          ? "border-blue-600 bg-blue-50 text-blue-700"
                          : "border-slate-200"
                      }`}
                    >
                      {String.fromCharCode(65 + i)}. {option}
                    </button>
                  ))}
                </div>
              </section>
            ))}

            <button
              disabled={busy}
              onClick={() => {
                if (seconds === 0 || window.confirm("Submit your examination?")) {
                  void submitQuiz();
                }
              }}
              className="w-full rounded-xl bg-blue-700 p-4 font-bold text-white disabled:opacity-50"
            >
              {busy ? "Submitting..." : "Submit Examination"}
            </button>
          </>
        )}

        {result && (
          <section className="rounded-2xl border bg-white p-8 text-center shadow-sm">
            <p className="text-5xl">{result.passed ? "🏆" : "📚"}</p>
            <h2 className="mt-4 text-3xl font-bold">Examination Result</h2>
            <p className={`mt-4 text-xl font-bold ${
              result.passed ? "text-green-700" : "text-red-600"
            }`}>
              {result.passed ? "Congratulations! You Passed" : "Not Passed"}
            </p>

            <div className="mt-8 grid gap-4 sm:grid-cols-3">
              <div className="rounded-xl bg-slate-50 p-5">
                <p>Score</p>
                <p className="mt-2 text-2xl font-bold">
                  {result.score}/{result.total_marks}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-5">
                <p>Percentage</p>
                <p className="mt-2 text-2xl font-bold">{result.percentage}%</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-5">
                <p>Correct Answers</p>
                <p className="mt-2 text-2xl font-bold">
                  {result.correct_answers}/{result.total_questions}
                </p>
              </div>
            </div>

            <p className="mt-6 text-green-700">
              Your result has been saved successfully.
            </p>

            <button
              onClick={() => setResult(null)}
              className="mt-6 rounded-lg bg-blue-700 px-6 py-3 text-white"
            >
              Back to Examinations
            </button>
          </section>
        )}
      </div>
    </main>
  );
}

