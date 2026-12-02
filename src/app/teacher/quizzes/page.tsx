"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

type Course = {
  id: string;
  title: string;
};

type Question = {
  question: string;
  options: string[];
  correct_index: number;
};

type Quiz = {
  id: string;
  course_id: string;
  title: string;
  description: string | null;
  questions: Question[];
  time_limit_minutes: number;
  total_marks: number;
  passing_marks: number;
  is_published: boolean;
};

const newQuestion = (): Question => ({
  question: "",
  options: ["", "", "", ""],
  correct_index: 0,
});

export default function TeacherQuizzesPage() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [courseId, setCourseId] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [minutes, setMinutes] = useState(30);
  const [marks, setMarks] = useState(100);
  const [passing, setPassing] = useState(40);
  const [questions, setQuestions] = useState<Question[]>([newQuestion()]);
  const [editing, setEditing] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [authorized, setAuthorized] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function load() {
    try {
      const { data: { user } } = await supabase.auth.getUser();

      if (!user) {
        window.location.href = "/login";
        return;
      }

      const { data: teacher, error: te } = await supabase
        .from("teachers")
        .select("id")
        .eq("user_id", user.id)
        .maybeSingle();

      if (te) throw te;
      if (!teacher) throw new Error("Teacher access required.");

      setAuthorized(true);

      const { data: list, error: ce } = await supabase
        .from("courses")
        .select("id,title")
        .eq("teacher_id", teacher.id)
        .order("title");

      if (ce) throw ce;

      setCourses(list ?? []);
      setCourseId(old => old || list?.[0]?.id || "");

      if (!list?.length) {
        setQuizzes([]);
        return;
      }

      const { data, error: qe } = await supabase
        .from("quizzes")
        .select("*")
        .in("course_id", list.map(c => c.id))
        .order("created_at", { ascending: false });

      if (qe) throw qe;
      setQuizzes(data ?? []);
    } catch (e) {
      setError((e as { message?: string }).message || "Unable to load quizzes.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  function reset() {
    setEditing(null);
    setTitle("");
    setDescription("");
    setMinutes(30);
    setMarks(100);
    setPassing(40);
    setQuestions([newQuestion()]);
    setCourseId(courses[0]?.id || "");
    setOpen(false);
  }

  function updateQuestion(index: number, patch: Partial<Question>) {
    setQuestions(old =>
      old.map((q, i) => i === index ? { ...q, ...patch } : q)
    );
  }

  async function save() {
    setError("");
    setMessage("");

    if (!courseId || !title.trim()) {
      setError("Select a course and enter a quiz title.");
      return;
    }

    if (!Number.isInteger(minutes) || minutes < 1 ||
        !Number.isInteger(marks) || marks < 1 ||
        !Number.isInteger(passing) || passing < 0 || passing > marks) {
      setError("Enter valid time and marks.");
      return;
    }

    if (!questions.length || questions.some(q =>
      !q.question.trim() ||
      q.options.length !== 4 ||
      q.options.some(o => !o.trim()) ||
      new Set(q.options.map(o => o.trim().toLowerCase())).size !== 4 ||
      !Number.isInteger(q.correct_index) ||
      q.correct_index < 0 || q.correct_index > 3
    )) {
      setError("Complete every question with four different options.");
      return;
    }

    setBusy(true);

    try {
      const payload = {
        course_id: courseId,
        title: title.trim(),
        description: description.trim(),
        time_limit_minutes: minutes,
        total_marks: marks,
        passing_marks: passing,
        questions,
        is_published: false,
      };

      const { error: err } = editing
        ? await supabase.from("quizzes").update(payload).eq("id", editing).select("id").single()
        : await supabase.from("quizzes").insert(payload).select("id").single();

      if (err) throw err;

      reset();
      await load();
      setMessage("Quiz saved successfully as a draft.");
    } catch (e) {
      setError((e as { message?: string }).message || "Unable to save quiz.");
    } finally {
      setBusy(false);
    }
  }

  function edit(q: Quiz) {
    setEditing(q.id);
    setCourseId(q.course_id);
    setTitle(q.title);
    setDescription(q.description || "");
    setMinutes(q.time_limit_minutes);
    setMarks(q.total_marks);
    setPassing(q.passing_marks);
    setQuestions(q.questions?.length ? q.questions : [newQuestion()]);
    setOpen(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function publish(q: Quiz) {
    setBusy(true);
    setError("");
    setMessage("");

    try {
      const { error: err } = await supabase
        .from("quizzes")
        .update({ is_published: !q.is_published })
        .eq("id", q.id)
        .select("id")
        .single();

      if (err) throw err;

      await load();
      setMessage(q.is_published ? "Quiz unpublished." : "Quiz published successfully.");
    } catch (e) {
      setError((e as { message?: string }).message || "Unable to update quiz.");
    } finally {
      setBusy(false);
    }
  }

  const field = "w-full rounded-lg border border-slate-300 bg-white p-3 text-slate-900";

  return (
    <main className="min-h-screen bg-slate-50 p-6 text-slate-900">
      <div className="mx-auto max-w-6xl">
        <Link href="/teacher/dashboard" className="font-semibold text-blue-700">
          Back to Dashboard
        </Link>

        <section className="my-6 rounded-2xl bg-blue-950 p-8 text-white">
          <p className="text-sm tracking-widest text-blue-200">EDUCLOUD ASSESSMENTS</p>
          <h1 className="mt-3 text-3xl font-bold">Quiz Management</h1>
          <p className="mt-3 text-blue-100">
            Create assessments and evaluate student knowledge.
          </p>
          {authorized && (
            <button disabled={busy} onClick={() => { reset(); setOpen(true); }}
              className="mt-5 rounded-lg bg-white px-5 py-3 font-bold text-blue-900">
              + Create Quiz
            </button>
          )}
        </section>

        {error && <p role="alert" className="my-4 rounded-lg bg-red-100 p-4 text-red-800">{error}</p>}
        {message && <p role="status" className="my-4 rounded-lg bg-green-100 p-4 text-green-800">{message}</p>}

        {loading && <p>Loading quizzes...</p>}

        {authorized && (
          <>
            <div className="grid gap-4 md:grid-cols-3">
              {[
                ["Total Quizzes", quizzes.length],
                ["Published", quizzes.filter(q => q.is_published).length],
                ["Drafts", quizzes.filter(q => !q.is_published).length],
              ].map(([label, value]) => (
                <div key={label} className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                  <p className="text-slate-600">{label}</p>
                  <p className="mt-2 text-3xl font-bold">{value}</p>
                </div>
              ))}
            </div>

            {open && (
              <section className="mt-6 space-y-5 rounded-2xl border border-slate-200 bg-white p-6">
                <h2 className="text-2xl font-bold">{editing ? "Edit Quiz" : "Create New Quiz"}</h2>

                <label className="block">Course
                  <select className={field} value={courseId} onChange={e => setCourseId(e.target.value)}>
                    <option value="">Select course</option>
                    {courses.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
                  </select>
                </label>

                <label className="block">Quiz title
                  <input className={field} value={title} onChange={e => setTitle(e.target.value)} />
                </label>

                <label className="block">Description
                  <textarea className={field} value={description} onChange={e => setDescription(e.target.value)} />
                </label>

                <div className="grid gap-4 md:grid-cols-3">
                  <label>Time limit (minutes)
                    <input type="number" min="1" className={field} value={minutes} onChange={e => setMinutes(Number(e.target.value))} />
                  </label>
                  <label>Total marks
                    <input type="number" min="1" className={field} value={marks} onChange={e => setMarks(Number(e.target.value))} />
                  </label>
                  <label>Passing marks
                    <input type="number" min="0" className={field} value={passing} onChange={e => setPassing(Number(e.target.value))} />
                  </label>
                </div>

                {questions.map((q, i) => (
                  <div key={i} className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-5">
                    <div className="flex justify-between">
                      <h3 className="font-bold">Question {i + 1}</h3>
                      <button disabled={questions.length === 1}
                        className="text-red-600 disabled:opacity-30"
                        onClick={() => setQuestions(old => old.filter((_, j) => j !== i))}>
                        Remove
                      </button>
                    </div>

                    <input className={field} placeholder="Enter question"
                      value={q.question}
                      onChange={e => updateQuestion(i, { question: e.target.value })} />

                    {q.options.map((option, j) => (
                      <div key={j} className="flex items-center gap-3">
                        <input type="radio" name={`correct-${i}`}
                          aria-label={`Mark option ${j + 1} as correct`}
                          checked={q.correct_index === j}
                          onChange={() => updateQuestion(i, { correct_index: j })} />
                        <input className={field} placeholder={`Option ${j + 1}`}
                          value={option}
                          onChange={e => updateQuestion(i, {
                            options: q.options.map((o, k) => k === j ? e.target.value : o)
                          })} />
                      </div>
                    ))}

                    <p className="text-sm text-green-700">Select the radio button beside the correct answer.</p>
                  </div>
                ))}

                <button className="rounded-lg bg-blue-100 px-5 py-3 font-semibold text-blue-800"
                  onClick={() => setQuestions(old => [...old, newQuestion()])}>
                  + Add Question
                </button>

                <div className="flex gap-3">
                  <button disabled={busy} onClick={save}
                    className="rounded-lg bg-blue-700 px-6 py-3 font-bold text-white disabled:opacity-50">
                    {busy ? "Saving..." : "Save Quiz"}
                  </button>
                  <button disabled={busy} onClick={reset} className="rounded-lg bg-slate-200 px-6 py-3">
                    Cancel
                  </button>
                </div>
              </section>
            )}

            <section className="mt-8">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
  <h2 className="text-2xl font-bold">My Quizzes</h2>
  <Link href="/teacher/performance"
    className="rounded-lg bg-blue-700 px-5 py-3 font-semibold text-white">
    View Student Performance
  </Link>
</div>

              {!quizzes.length && <p>No quizzes created yet.</p>}

              <div className="grid gap-5 md:grid-cols-2">
                {quizzes.map(q => (
                  <article key={q.id} className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                    <p className="text-sm font-semibold text-blue-700">
                      {courses.find(c => c.id === q.course_id)?.title}
                    </p>
                    <h3 className="mt-2 text-xl font-bold">{q.title}</h3>
                    <p className="mt-2 text-slate-600">{q.description}</p>
                    <p className="mt-4 text-sm">
                      {q.questions?.length || 0} questions | {q.time_limit_minutes} min | {q.total_marks} marks
                    </p>
                    <p className="mt-3 font-semibold text-green-700">
                      {q.is_published ? "Published" : "Draft"}
                    </p>
                    <div className="mt-5 flex gap-3">
                      <button disabled={busy} onClick={() => edit(q)}
                        className="rounded-lg bg-blue-700 px-4 py-2 text-white">
                        Edit Quiz
                      </button>
                      <button disabled={busy} onClick={() => publish(q)}
                        className="rounded-lg bg-slate-900 px-4 py-2 text-white">
                        {q.is_published ? "Unpublish" : "Publish"}
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          </>
        )}
      </div>
    </main>
  );
}

