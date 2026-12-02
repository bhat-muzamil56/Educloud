"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

type Assignment = {
  id: string;
  course_id: string;
  title: string;
  description: string | null;
  instructions: string | null;
  due_date: string | null;
  max_marks: number;
};

type Submission = {
  id: string;
  assignment_id: string;
  submission_text: string | null;
  file_path: string | null;
  marks: number | null;
  feedback: string | null;
  submitted_at: string;
};

type Course = {
  id: string;
  title: string;
};

function errorMessage(err: unknown) {
  return err && typeof err === "object" && "message" in err
    ? String(err.message)
    : "Something went wrong.";
}

export default function StudentAssignmentsPage() {
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [studentId, setStudentId] = useState("");
  const [userId, setUserId] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [answer, setAnswer] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [filter, setFilter] = useState("all");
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

      setUserId(user.id);

      const { data: student, error: studentError } =
        await supabase.from("students")
          .select("id")
          .eq("user_id", user.id)
          .maybeSingle();

      if (studentError) throw studentError;
      if (!student) throw new Error("Student access required.");

      setStudentId(student.id);

      const { data: enrollments, error: enrollmentError } =
        await supabase.from("enrollments")
          .select("course_id")
          .eq("student_id", student.id);

      if (enrollmentError) throw enrollmentError;

      const ids = [...new Set(
        (enrollments ?? []).map(e => e.course_id)
      )];

      if (ids.length) {
        const { data: courseData, error: courseError } =
          await supabase.from("courses")
            .select("id,title")
            .in("id", ids);

        if (courseError) throw courseError;
        setCourses(courseData ?? []);

        const { data, error } =
          await supabase.from("assignments")
            .select("*")
            .in("course_id", ids)
            .eq("is_published", true)
            .order("due_date", { ascending: true });

        if (error) throw error;
        setAssignments((data ?? []) as Assignment[]);
      } else {
        setAssignments([]);
        setCourses([]);
      }

      const { data: submissionData, error: submissionError } =
        await supabase.from("assignment_submissions")
          .select("*")
          .eq("student_id", student.id);

      if (submissionError) throw submissionError;

      setSubmissions((submissionData ?? []) as Submission[]);
      setAuthorized(true);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function expired(a: Assignment) {
    return !!a.due_date &&
      new Date(a.due_date).getTime() < Date.now();
  }

  function startSubmission(id: string) {
    setSelected(id);
    setAnswer("");
    setFile(null);
    setError("");
    setSuccess("");
  }

  async function submit(a: Assignment) {
    if (busy || !authorized || !studentId || !userId) return;

    setError("");
    setSuccess("");

    if (expired(a)) {
      setError("The submission deadline has passed.");
      return;
    }

    if (submissions.some(s => s.assignment_id === a.id)) {
      setError("You have already submitted this assignment.");
      return;
    }

    if (!answer.trim() && !file) {
      setError("Enter an answer or upload a PDF.");
      return;
    }

    if (file && (
      file.type !== "application/pdf" ||
      file.size === 0 ||
      file.size > 10 * 1024 * 1024
    )) {
      setError("Please select a valid PDF under 10 MB.");
      return;
    }

    if (!window.confirm(
      "Submit this assignment? You cannot edit it after submission."
    )) return;

    setBusy(true);

    let uploadedPath: string | null = null;

    try {
      if (file) {
        const path = `${userId}/${a.id}.pdf`;

        const { error: uploadError } =
          await supabase.storage
            .from("assignment-submissions")
            .upload(path, file, {
              contentType: "application/pdf",
              upsert: false
            });

        if (uploadError) throw uploadError;

        uploadedPath = path;
      }

      const { error } =
        await supabase.from("assignment_submissions")
          .insert({
            assignment_id: a.id,
            student_id: studentId,
            submission_text: answer.trim() || null,
            file_path: uploadedPath
          });

      if (error) throw error;

      setSuccess("Assignment submitted successfully!");
      setSelected(null);
      setAnswer("");
      setFile(null);
      await load();
    } catch (err) {
      setError(
        errorMessage(err) +
        (uploadedPath
          ? " Your PDF was uploaded, but submission could not be confirmed. Contact your teacher before retrying."
          : "")
      );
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

  const pending = assignments.filter(a =>
    !expired(a) &&
    !submissions.some(s => s.assignment_id === a.id)
  ).length;

  const graded = submissions.filter(s => s.marks !== null).length;

  const visible = assignments.filter(a => {
    const sub = submissions.find(s => s.assignment_id === a.id);

    if (filter === "pending") return !sub && !expired(a);
    if (filter === "submitted") return !!sub;
    if (filter === "graded") return !!sub && sub.marks !== null;
    if (filter === "closed") return !sub && expired(a);

    return true;
  });

  const stats = [
    ["Available Assignments", assignments.length],
    ["Pending", pending],
    ["Submitted", submissions.length],
    ["Graded", graded]
  ];

  return (
    <main className="min-h-screen bg-slate-50 px-5 py-10 text-slate-900">
      <div className="mx-auto max-w-6xl">

        <Link href="/dashboard"
          className="mb-6 inline-block rounded-lg bg-slate-900 px-5 py-3 text-white">
          Back to Dashboard
        </Link>

        <section className="rounded-3xl bg-gradient-to-r from-blue-950 to-blue-700 p-9 text-white">
          <p className="text-sm font-bold tracking-widest text-blue-200">
            EDUCLOUD STUDENT PORTAL
          </p>

          <h1 className="mt-3 text-4xl font-bold">
            My Assignments
          </h1>

          <p className="mt-3 text-blue-100">
            Complete coursework, submit assignments and track your grades.
          </p>
        </section>

        {error && (
          <p className="mt-5 rounded-lg bg-red-50 p-4 text-red-700">
            {error}
          </p>
        )}

        {success && (
          <p className="mt-5 rounded-lg bg-green-50 p-4 text-green-700">
            {success}
          </p>
        )}

        {loading && (
          <p className="py-10 text-center">Loading assignments...</p>
        )}

        {!loading && authorized && (
          <>
            <section className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {stats.map(([label, value]) => (
                <div key={label}
                  className="rounded-2xl border bg-white p-6 shadow-sm">
                  <p className="text-sm text-slate-500">{label}</p>
                  <h2 className="mt-3 text-3xl font-bold">{value}</h2>
                </div>
              ))}
            </section>

            <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
              <h2 className="text-2xl font-bold">Coursework</h2>

              <select value={filter}
                onChange={e => setFilter(e.target.value)}
                className="rounded-lg border bg-white px-4 py-3">
                <option value="all">All Assignments</option>
                <option value="pending">Pending</option>
                <option value="submitted">Submitted</option>
                <option value="graded">Graded</option>
                <option value="closed">Deadline Passed</option>
              </select>
            </div>

            {!visible.length && (
              <div className="mt-6 rounded-2xl border bg-white p-12 text-center">
                <h3 className="text-xl font-bold">No assignments found</h3>
                <p className="mt-2 text-slate-500">
                  Published assignments from your enrolled courses will appear here.
                </p>
              </div>
            )}

            <div className="mt-6 space-y-5">
              {visible.map(a => {
                const sub = submissions.find(s => s.assignment_id === a.id);
                const closed = expired(a);

                const status = sub
                  ? sub.marks !== null ? "Graded" : "Submitted"
                  : closed ? "Deadline Passed" : "Pending";

                return (
                  <section key={a.id}
                    className="rounded-2xl border bg-white p-7 shadow-sm">

                    <span className={`rounded-full px-3 py-1 text-xs font-bold ${
                      sub
                        ? "bg-green-100 text-green-700"
                        : closed
                          ? "bg-red-100 text-red-700"
                          : "bg-amber-100 text-amber-700"
                    }`}>
                      {status}
                    </span>

                    <h3 className="mt-4 text-2xl font-bold">{a.title}</h3>

                    <p className="mt-2 font-medium text-blue-700">
                      {courses.find(c => c.id === a.course_id)?.title}
                    </p>

                    <p className="mt-4 text-slate-600">{a.description}</p>

                    {a.instructions && (
                      <div className="mt-4 rounded-xl bg-slate-50 p-5">
                        <h4 className="font-bold">Instructions</h4>
                        <p className="mt-2 whitespace-pre-wrap">
                          {a.instructions}
                        </p>
                      </div>
                    )}

                    <div className="mt-5 flex flex-wrap gap-6 text-sm">
                      <p>Maximum Marks: <strong>{a.max_marks}</strong></p>
                      <p>Due Date: <strong>
                        {a.due_date
                          ? new Date(a.due_date).toLocaleString("en-IN")
                          : "No deadline"}
                      </strong></p>
                    </div>

                    {!sub && !closed && selected !== a.id && (
                      <button disabled={busy}
                        onClick={() => startSubmission(a.id)}
                        className="mt-6 rounded-lg bg-blue-700 px-5 py-3 font-semibold text-white">
                        Start Assignment
                      </button>
                    )}

                    {selected === a.id && !sub && !closed && (
                      <div className="mt-6 space-y-4 rounded-xl border bg-slate-50 p-6">
                        <h4 className="text-lg font-bold">
                          Submit Your Assignment
                        </h4>

                        <label className="block">
                          <span className="mb-2 block font-medium">
                            Written Answer
                          </span>
                          <textarea rows={6}
                            value={answer}
                            disabled={busy}
                            onChange={e => setAnswer(e.target.value)}
                            placeholder="Write your answer here..."
                            className="w-full rounded-lg border bg-white p-4" />
                        </label>

                        <label className="block rounded-xl border border-dashed bg-white p-5">
                          <span className="block font-bold">
                            Upload Assignment PDF
                          </span>

                          <span className="mt-1 block text-sm text-slate-500">
                            Optional attachment. Maximum 10 MB.
                          </span>

                          <input type="file"
                            accept="application/pdf,.pdf"
                            disabled={busy}
                            onChange={e => setFile(e.target.files?.[0] ?? null)}
                            className="mt-4 block w-full text-sm" />
                        </label>

                        {file && (
                          <p className="text-sm text-blue-700">
                            Selected: {file.name}
                          </p>
                        )}

                        <div className="flex gap-3">
                          <button disabled={busy}
                            onClick={() => submit(a)}
                            className="rounded-lg bg-blue-700 px-5 py-3 font-semibold text-white disabled:opacity-50">
                            {busy ? "Submitting..." : "Submit Assignment"}
                          </button>

                          <button disabled={busy}
                            onClick={() => setSelected(null)}
                            className="rounded-lg border px-5 py-3">
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}

                    {sub && (
                      <div className="mt-6 rounded-xl border border-green-200 bg-green-50 p-6">
                        <h4 className="font-bold text-green-700">
                          Assignment Submitted
                        </h4>

                        <p className="mt-2 text-sm">
                          Submitted on: {new Date(sub.submitted_at).toLocaleString("en-IN")}
                        </p>

                        {sub.submission_text && (
                          <p className="mt-4 whitespace-pre-wrap rounded-lg bg-white p-4">
                            {sub.submission_text}
                          </p>
                        )}

                        {sub.file_path && (
                          <button onClick={() => openPDF(sub.file_path!)}
                            className="mt-4 rounded-lg border bg-white px-4 py-2 text-blue-700">
                            View Submitted PDF
                          </button>
                        )}

                        {sub.marks !== null ? (
                          <div className="mt-5 rounded-xl bg-white p-5">
                            <p className="text-sm text-slate-500">
                              Your Grade
                            </p>

                            <h3 className="mt-2 text-4xl font-bold text-green-700">
                              {sub.marks}/{a.max_marks}
                            </h3>

                            <p className="mt-2 font-semibold">
                              {a.max_marks > 0
                                ? (sub.marks / a.max_marks * 100).toFixed(1)
                                : "0"}%
                            </p>

                            <h4 className="mt-5 font-bold">Teacher Feedback</h4>

                            <p className="mt-2 whitespace-pre-wrap">
                              {sub.feedback || "No feedback provided."}
                            </p>
                          </div>
                        ) : (
                          <p className="mt-4 font-medium text-amber-700">
                            Awaiting teacher evaluation.
                          </p>
                        )}
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          </>
        )}

        <footer className="mt-10 text-center text-sm text-slate-500">
          EduCloud | Cloud-Based Assignment Submission System
        </footer>

      </div>
    </main>
  );
}
