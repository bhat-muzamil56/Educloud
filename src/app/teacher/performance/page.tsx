"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

type Result = {
  result_id: string;
  student_name: string;
  course_id: string;
  course_title: string;
  quiz_id: string;
  quiz_title: string;
  score: number;
  total_marks: number;
  percentage: number;
  passed: boolean;
  submitted_at: string;
};

export default function TeacherPerformancePage() {
  const [results, setResults] = useState<Result[]>([]);
  const [course, setCourse] = useState("");
  const [quiz, setQuiz] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [authorized, setAuthorized] = useState(false);
  const [error, setError] = useState("");

  async function load() {
    setLoading(true);
    setError("");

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

      const { data, error: re } = await supabase
        .rpc("get_teacher_performance");

      if (re) throw re;

      setResults((data || []) as Result[]);
    } catch (e) {
      setError((e as { message?: string }).message ||
        "Unable to load performance records.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  const courses = [...new Map(
    results.map(r => [r.course_id, r.course_title])
  ).entries()];

  const quizzes = [...new Map(
    results
      .filter(r => !course || r.course_id === course)
      .map(r => [r.quiz_id, r.quiz_title])
  ).entries()];

  const filtered = results.filter(r =>
    (!course || r.course_id === course) &&
    (!quiz || r.quiz_id === quiz) &&
    (r.student_name || "").toLowerCase()
      .includes(search.toLowerCase())
  );

  const passed = filtered.filter(r => r.passed).length;
  const failed = filtered.length - passed;

  const average = filtered.length
    ? Math.round(filtered.reduce(
        (sum, r) => sum + Number(r.percentage), 0
      ) / filtered.length)
    : 0;

  const passRate = filtered.length
    ? Math.round(passed / filtered.length * 100)
    : 0;

  function downloadCSV() {
    const escape = (value: unknown) => {
      let text = String(value ?? "");
      if (/^[\s]*[=+\-@]/.test(text)) text = "'" + text;
      return '"' + text.replace(/"/g, '""') + '"';
    };

    const rows = [
      ["Student", "Course", "Examination", "Score",
       "Total Marks", "Percentage", "Status", "Date"],
      ...filtered.map(r => [
        r.student_name,
        r.course_title,
        r.quiz_title,
        r.score,
        r.total_marks,
        r.percentage,
        r.passed ? "Passed" : "Failed",
        r.submitted_at
      ])
    ];

    const csv = rows.map(row =>
      row.map(escape).join(",")
    ).join("\r\n");

    const url = URL.createObjectURL(
      new Blob(["\uFEFF", csv], {
        type: "text/csv;charset=utf-8;"
      })
    );

    const a = document.createElement("a");
    a.href = url;
    a.download = "EduCloud-Performance-Report.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const field =
    "w-full rounded-lg border border-slate-300 bg-white p-3";

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 p-6">
          <Link href="/teacher/dashboard"
            className="text-2xl font-extrabold text-blue-700">
            EduCloud
          </Link>
          <Link href="/teacher/quizzes"
            className="rounded-lg border px-4 py-2 font-semibold">
            Quiz Management
          </Link>
        </div>
      </header>

      <div className="mx-auto max-w-7xl space-y-6 p-6">

        <section className="rounded-2xl bg-blue-950 p-8 text-white">
          <p className="text-sm tracking-widest text-blue-200">
            TEACHER ANALYTICS
          </p>
          <h1 className="mt-3 text-3xl font-bold">
            Student Performance Dashboard
          </h1>
          <p className="mt-3 text-blue-100">
            Monitor examination results and student achievements.
          </p>
        </section>

        {loading && <p>Loading cloud examination records...</p>}

        {error && (
          <p role="alert" className="rounded-xl bg-red-100 p-4 text-red-700">
            {error}
          </p>
        )}

        {authorized && !loading && !error && (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                ["Total Attempts", filtered.length, "text-blue-700"],
                ["Passed Attempts", passed, "text-green-700"],
                ["Failed Attempts", failed, "text-red-600"],
                ["Average Score", average + "%", "text-indigo-700"]
              ].map(([label, value, color]) => (
                <div key={label}
                  className="rounded-xl border bg-white p-6 shadow-sm">
                  <p className="text-slate-600">{label}</p>
                  <p className={`mt-3 text-3xl font-bold ${color}`}>
                    {value}
                  </p>
                </div>
              ))}
            </div>

            <section className="rounded-2xl border bg-white p-6">
              <div className="flex justify-between">
                <h2 className="text-xl font-bold">Examination Pass Rate</h2>
                <span className="font-bold text-green-700">
                  {filtered.length ? passRate + "%" : "N/A"}
                </span>
              </div>
              <div className="mt-5 h-4 overflow-hidden rounded-full bg-slate-200">
                <div className="h-full rounded-full bg-green-600"
                  style={{ width: `${passRate}%` }} />
              </div>
              <p className="mt-3 text-sm text-slate-600">
                {passed} of {filtered.length} examination attempts passed.
              </p>
            </section>

            <section className="rounded-2xl border bg-white p-6">
              <h2 className="text-xl font-bold">Filter Results</h2>

              <div className="mt-4 grid gap-4 md:grid-cols-3">
                <select aria-label="Filter course"
                  className={field} value={course}
                  onChange={e => {
                    setCourse(e.target.value);
                    setQuiz("");
                  }}>
                  <option value="">All Courses</option>
                  {courses.map(([id, title]) =>
                    <option key={id} value={id}>{title}</option>
                  )}
                </select>

                <select aria-label="Filter examination"
                  className={field} value={quiz}
                  onChange={e => setQuiz(e.target.value)}>
                  <option value="">All Examinations</option>
                  {quizzes.map(([id, title]) =>
                    <option key={id} value={id}>{title}</option>
                  )}
                </select>

                <input className={field}
                  placeholder="Search student name..."
                  value={search}
                  onChange={e => setSearch(e.target.value)} />
              </div>
            </section>

            <section className="rounded-2xl border bg-white p-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <h2 className="text-xl font-bold">Student Results</h2>

                <div className="flex gap-3">
                  <button onClick={load}
                    className="rounded-lg border px-4 py-2">
                    Refresh
                  </button>
                  <button onClick={downloadCSV}
                    disabled={!filtered.length}
                    className="rounded-lg bg-blue-700 px-5 py-3 font-semibold text-white disabled:opacity-40">
                    Download CSV
                  </button>
                </div>
              </div>

              {!filtered.length ? (
                <p className="mt-6 rounded-xl bg-slate-50 p-6 text-slate-600">
                  No matching examination results.
                </p>
              ) : (
                <div className="mt-6 overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-100">
                      <tr>
                        {["Student", "Course", "Examination",
                          "Score", "Percentage", "Status", "Date"]
                          .map(h => <th key={h} className="p-4">{h}</th>)}
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.map(r => (
                        <tr key={r.result_id} className="border-b">
                          <td className="p-4 font-semibold">{r.student_name}</td>
                          <td className="p-4">{r.course_title}</td>
                          <td className="p-4">{r.quiz_title}</td>
                          <td className="p-4">{r.score}/{r.total_marks}</td>
                          <td className="p-4">{r.percentage}%</td>
                          <td className="p-4">
                            <span className={`rounded-full px-3 py-1 font-semibold ${
                              r.passed
                                ? "bg-green-100 text-green-700"
                                : "bg-red-100 text-red-700"
                            }`}>
                              {r.passed ? "Passed" : "Failed"}
                            </span>
                          </td>
                          <td className="whitespace-nowrap p-4">
                            {new Date(r.submitted_at).toLocaleDateString("en-IN")}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <p className="mt-6 text-xs text-slate-500">
                Powered by Supabase Cloud Database.
                Results are restricted to your own courses.
              </p>
            </section>
          </>
        )}
      </div>
    </main>
  );
}
