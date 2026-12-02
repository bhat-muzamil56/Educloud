"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

type Course = {
  id: string;
  title: string;
};

type Assignment = {
  id: string;
  course_id: string;
  title: string;
  description: string | null;
  instructions: string | null;
  due_date: string | null;
  max_marks: number;
  is_published: boolean;
};

type Submission = {
  id: string;
  assignment_id: string;
  student_id: string;
  submission_text: string | null;
  file_path: string | null;
  marks: number | null;
  feedback: string | null;
  submitted_at: string;
};

const emptyForm = {
  course_id: "",
  title: "",
  description: "",
  instructions: "",
  due_date: "",
  max_marks: 100
};

function message(err: unknown) {
  return err && typeof err === "object" && "message" in err
    ? String(err.message)
    : "Something went wrong.";
}

function localDate(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString().slice(0, 16);
}

export default function TeacherAssignmentsPage() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [grading, setGrading] = useState<string | null>(null);
  const [marks, setMarks] = useState("");
  const [feedback, setFeedback] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [authorized, setAuthorized] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setAuthorized(false);
    setError("");

    try {
      const { data: { user }, error: authError } =
        await supabase.auth.getUser();

      if (authError || !user) {
        window.location.href = "/login";
        return;
      }

      const { data: teacher, error: teacherError } =
        await supabase.from("teachers")
          .select("id")
          .eq("user_id", user.id)
          .maybeSingle();

      if (teacherError) throw teacherError;
      if (!teacher) throw new Error("Teacher access required.");

      const { data: courseData, error: courseError } =
        await supabase.from("courses")
          .select("id,title")
          .eq("teacher_id", teacher.id);

      if (courseError) throw courseError;

      const list = courseData ?? [];
      setCourses(list);

      if (!list.length) {
        setAssignments([]);
        setSubmissions([]);
        setAuthorized(true);
        return;
      }

      const { data: assignmentData, error: assignmentError } =
        await supabase.from("assignments")
          .select("*")
          .in("course_id", list.map(c => c.id))
          .order("created_at", { ascending: false });

      if (assignmentError) throw assignmentError;

      const items = (assignmentData ?? []) as Assignment[];
      setAssignments(items);

      if (items.length) {
        const { data, error } =
          await supabase.from("assignment_submissions")
            .select("*")
            .in("assignment_id", items.map(a => a.id))
            .order("submitted_at", { ascending: false });

        if (error) throw error;
        setSubmissions((data ?? []) as Submission[]);
      } else {
        setSubmissions([]);
      }

      setAuthorized(true);
    } catch (err) {
      setError(message(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function newAssignment() {
    setEditing(null);
    setForm({ ...emptyForm, course_id: courses[0]?.id ?? "" });
    setShowForm(true);
    setError("");
    setSuccess("");
  }

  function editAssignment(a: Assignment) {
    setEditing(a.id);
    setForm({
      course_id: a.course_id,
      title: a.title,
      description: a.description ?? "",
      instructions: a.instructions ?? "",
      due_date: localDate(a.due_date),
      max_marks: a.max_marks
    });
    setShowForm(true);
    setError("");
    setSuccess("");
  }

  async function saveAssignment(e: React.FormEvent) {
    e.preventDefault();
    if (busy || !authorized) return;

    setError("");
    setSuccess("");

    if (!form.title.trim() || !courses.some(c => c.id === form.course_id)) {
      setError("Select a course and enter an assignment title.");
      return;
    }

    if (!Number.isInteger(form.max_marks) || form.max_marks < 1) {
      setError("Maximum marks must be a positive whole number.");
      return;
    }

    setBusy(true);

    try {
      const payload = {
        course_id: form.course_id,
        title: form.title.trim(),
        description: form.description.trim() || null,
        instructions: form.instructions.trim() || null,
        due_date: form.due_date
          ? new Date(form.due_date).toISOString()
          : null,
        max_marks: form.max_marks,
        updated_at: new Date().toISOString()
      };

      const result = editing
        ? await supabase.from("assignments")
            .update(payload).eq("id", editing).select("id").single()
        : await supabase.from("assignments")
            .insert({ ...payload, is_published: false })
            .select("id").single();

      if (result.error) throw result.error;

      setSuccess(editing ? "Assignment updated!" : "Assignment created!");
      setShowForm(false);
      setEditing(null);
      await load();
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }

  async function publish(a: Assignment) {
    if (busy || !authorized) return;
    setBusy(true);
    setError("");
    setSuccess("");

    try {
      const { error } = await supabase.from("assignments")
        .update({
          is_published: !a.is_published,
          updated_at: new Date().toISOString()
        })
        .eq("id", a.id).select("id").single();

      if (error) throw error;

      setSuccess(a.is_published
        ? "Assignment unpublished."
        : "Assignment published successfully!");

      await load();
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }

  async function openPDF(path: string) {
    setError("");

    const { data, error } = await supabase.storage
      .from("assignment-submissions")
      .createSignedUrl(path, 600);

    if (error || !data) {
      setError(error?.message ?? "Unable to open PDF.");
      return;
    }

    const link = document.createElement("a");
    link.href = data.signedUrl;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.click();
  }

  async function saveGrade(sub: Submission) {
    if (busy || !authorized) return;

    const assignment = assignments.find(a => a.id === sub.assignment_id);
    const score = Number(marks);

    if (!assignment || !marks.trim() ||
        !Number.isInteger(score) || score < 0 ||
        score > assignment.max_marks) {
      setError("Enter valid marks within the allowed maximum.");
      return;
    }

    setBusy(true);
    setError("");
    setSuccess("");

    try {
      const { error } = await supabase.rpc("grade_assignment", {
        p_submission_id: sub.id,
        p_marks: score,
        p_feedback: feedback.trim()
      });

      if (error) throw error;

      setSuccess("Assignment graded successfully!");
      setGrading(null);
      await load();
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }

  const input = "w-full rounded-lg border border-slate-300 bg-white px-4 py-3";
  const button = "rounded-lg bg-blue-700 px-4 py-3 font-semibold text-white disabled:opacity-50";

  const stats = [
    ["Total Assignments", assignments.length],
    ["Published", assignments.filter(a => a.is_published).length],
    ["Submissions", submissions.length],
    ["Pending Grading", submissions.filter(s => s.marks === null).length]
  ];

  return (
    <main className="min-h-screen bg-slate-50 px-5 py-10 text-slate-900">
      <div className="mx-auto max-w-7xl">

        <Link href="/teacher/dashboard"
          className="mb-6 inline-block rounded-lg bg-slate-900 px-5 py-3 text-white">
          Back to Dashboard
        </Link>

        <section className="rounded-3xl bg-gradient-to-r from-blue-950 to-blue-700 p-9 text-white">
          <p className="text-sm font-bold tracking-widest text-blue-200">
            EDUCLOUD TEACHER PORTAL
          </p>
          <h1 className="mt-3 text-4xl font-bold">
            Assignment Management
          </h1>
          <p className="mt-3 text-blue-100">
            Create coursework, review submissions and provide feedback.
          </p>
        </section>

        {error && (
          <p className="mt-5 rounded-lg bg-red-50 p-4 text-red-700">{error}</p>
        )}

        {success && (
          <p className="mt-5 rounded-lg bg-green-50 p-4 text-green-700">{success}</p>
        )}

        {loading && <p className="py-10 text-center">Loading assignments...</p>}

        {!loading && authorized && (
          <>
            <section className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {stats.map(([label, value]) => (
                <div key={label} className="rounded-2xl border bg-white p-6 shadow-sm">
                  <p className="text-sm text-slate-500">{label}</p>
                  <h2 className="mt-3 text-3xl font-bold">{value}</h2>
                </div>
              ))}
            </section>

            <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
              <h2 className="text-2xl font-bold">Your Assignments</h2>
              <button onClick={newAssignment}
                disabled={!courses.length || busy}
                className={button}>
                + Create Assignment
              </button>
            </div>

            {showForm && (
              <form onSubmit={saveAssignment}
                className="mt-5 space-y-4 rounded-2xl border bg-white p-7">
                <h2 className="text-xl font-bold">
                  {editing ? "Edit Assignment" : "Create New Assignment"}
                </h2>

                <label className="block">
                  <span className="mb-2 block font-medium">Course</span>
                  <select className={input}
                    value={form.course_id}
                    disabled={!!editing}
                    onChange={e => setForm({ ...form, course_id: e.target.value })}>
                    {courses.map(c => (
                      <option key={c.id} value={c.id}>{c.title}</option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="mb-2 block font-medium">Assignment Title</span>
                  <input required className={input} value={form.title}
                    onChange={e => setForm({ ...form, title: e.target.value })} />
                </label>

                <label className="block">
                  <span className="mb-2 block font-medium">Description</span>
                  <textarea className={input} rows={3} value={form.description}
                    onChange={e => setForm({ ...form, description: e.target.value })} />
                </label>

                <label className="block">
                  <span className="mb-2 block font-medium">Instructions</span>
                  <textarea className={input} rows={4} value={form.instructions}
                    onChange={e => setForm({ ...form, instructions: e.target.value })} />
                </label>

                <div className="grid gap-4 md:grid-cols-2">
                  <label>
                    <span className="mb-2 block font-medium">Due Date</span>
                    <input type="datetime-local" className={input}
                      value={form.due_date}
                      onChange={e => setForm({ ...form, due_date: e.target.value })} />
                  </label>

                  <label>
                    <span className="mb-2 block font-medium">Maximum Marks</span>
                    <input type="number" min="1" required className={input}
                      disabled={!!editing}
                      value={form.max_marks}
                      onChange={e => setForm({ ...form, max_marks: Number(e.target.value) })} />
                  </label>
                </div>

                <div className="flex gap-3">
                  <button disabled={busy} className={button}>
                    {busy ? "Saving..." : "Save Assignment"}
                  </button>
                  <button type="button" onClick={() => setShowForm(false)}
                    className="rounded-lg border px-5 py-3">
                    Cancel
                  </button>
                </div>
              </form>
            )}

            {!assignments.length && (
              <div className="mt-6 rounded-2xl border bg-white p-12 text-center">
                <h3 className="text-xl font-bold">No assignments yet</h3>
                <p className="mt-2 text-slate-500">
                  Create your first assignment to get started.
                </p>
              </div>
            )}

            <div className="mt-6 space-y-5">
              {assignments.map(a => {
                const items = submissions.filter(s => s.assignment_id === a.id);

                return (
                  <section key={a.id} className="rounded-2xl border bg-white p-6 shadow-sm">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <span className={`rounded-full px-3 py-1 text-xs font-bold ${
                          a.is_published
                            ? "bg-green-100 text-green-700"
                            : "bg-amber-100 text-amber-700"
                        }`}>
                          {a.is_published ? "Published" : "Draft"}
                        </span>

                        <h3 className="mt-3 text-xl font-bold">{a.title}</h3>

                        <p className="mt-1 text-sm text-blue-700">
                          {courses.find(c => c.id === a.course_id)?.title}
                        </p>

                        <p className="mt-3 text-slate-600">{a.description}</p>

                        <p className="mt-3 text-sm text-slate-500">
                          Maximum Marks: {a.max_marks} | Submissions: {items.length}
                        </p>

                        <p className="mt-2 text-sm text-slate-500">
                          Due: {a.due_date
                            ? new Date(a.due_date).toLocaleString("en-IN")
                            : "No deadline"}
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <button disabled={busy} onClick={() => editAssignment(a)}
                          className="rounded-lg border px-4 py-2">
                          Edit
                        </button>

                        <button disabled={busy} onClick={() => publish(a)}
                          className="rounded-lg bg-green-700 px-4 py-2 text-white">
                          {a.is_published ? "Unpublish" : "Publish"}
                        </button>

                        <button onClick={() => setSelected(selected === a.id ? null : a.id)}
                          className="rounded-lg bg-blue-700 px-4 py-2 text-white">
                          View Submissions ({items.length})
                        </button>
                      </div>
                    </div>

                    {selected === a.id && (
                      <div className="mt-6 border-t pt-5">
                        <h3 className="mb-4 text-lg font-bold">Student Submissions</h3>

                        {!items.length && (
                          <p className="text-slate-500">No submissions received yet.</p>
                        )}

                        {items.map(s => (
                          <div key={s.id} className="mb-4 rounded-xl border bg-slate-50 p-5">
                            <p className="break-all font-semibold">
                              Student ID: {s.student_id}
                            </p>

                            <p className="mt-1 text-sm text-slate-500">
                              Submitted: {new Date(s.submitted_at).toLocaleString("en-IN")}
                            </p>

                            {s.submission_text && (
                              <p className="mt-4 whitespace-pre-wrap rounded-lg bg-white p-4">
                                {s.submission_text}
                              </p>
                            )}

                            {s.file_path && (
                              <button onClick={() => openPDF(s.file_path!)}
                                className="mt-4 rounded-lg border px-4 py-2 text-blue-700">
                                Open Submitted PDF
                              </button>
                            )}

                            <p className="mt-4 font-bold">
                              {s.marks === null
                                ? "Pending Grading"
                                : `Marks: ${s.marks}/${a.max_marks}`}
                            </p>

                            {s.feedback && <p className="mt-2">{s.feedback}</p>}

                            <button disabled={busy} onClick={() => {
                              setGrading(s.id);
                              setMarks(s.marks === null ? "" : String(s.marks));
                              setFeedback(s.feedback ?? "");
                            }} className="mt-3 rounded-lg bg-blue-700 px-4 py-2 text-white">
                              {s.marks === null ? "Grade Submission" : "Update Grade"}
                            </button>

                            {grading === s.id && (
                              <div className="mt-4 space-y-3">
                                <input type="number" min="0" max={a.max_marks}
                                  placeholder={`Marks out of ${a.max_marks}`}
                                  value={marks} className={input}
                                  onChange={e => setMarks(e.target.value)} />

                                <textarea placeholder="Teacher feedback"
                                  className={input} value={feedback}
                                  onChange={e => setFeedback(e.target.value)} />

                                <button disabled={busy}
                                  onClick={() => saveGrade(s)} className={button}>
                                  Save Grade
                                </button>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          </>
        )}

        <footer className="mt-10 text-center text-sm text-slate-500">
          EduCloud | Cloud-Based Assignment Management
        </footer>
      </div>
    </main>
  );
}
