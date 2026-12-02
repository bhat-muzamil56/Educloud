"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

type Resource = {
  name: string;
  path: string;
  bucket: string;
  course: string;
  size: number;
  created: string;
};

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(2)} KB`;
  return `${(bytes / 1048576).toFixed(2)} MB`;
}

export default function CloudStoragePage() {
  const [files, setFiles] = useState<Resource[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [courseFilter, setCourseFilter] = useState("all");
  const [preview, setPreview] = useState<{
    url: string;
    bucket: string;
  } | null>(null);

  const loadFiles = useCallback(async () => {
    setLoading(true);
    setError("");
    setFiles([]);
    setPreview(null);

    try {
      const { data: { user }, error: authError } =
        await supabase.auth.getUser();

      if (authError || !user) {
        window.location.href = "/login";
        return;
      }

      const { data: teacher, error: teacherError } =
        await supabase
          .from("teachers")
          .select("id")
          .eq("user_id", user.id)
          .maybeSingle();

      if (teacherError) throw teacherError;
      if (!teacher) throw new Error("Teacher access required.");

      const { data: courses, error: courseError } =
        await supabase
          .from("courses")
          .select("id, title")
          .eq("teacher_id", teacher.id);

      if (courseError) throw courseError;

      const resources: Resource[] = [];

      for (const course of courses ?? []) {
        for (const bucket of ["course-pdfs", "course-videos"]) {
          let offset = 0;

          while (true) {
            const { data, error } = await supabase.storage
              .from(bucket)
              .list(course.id, {
                limit: 100,
                offset,
                sortBy: { column: "name", order: "asc" }
              });

            if (error) throw error;

            for (const file of data ?? []) {
              if (!file.id) continue;

              resources.push({
                name: file.name,
                path: `${course.id}/${file.name}`,
                bucket,
                course: course.title,
                size: Number(file.metadata?.size ?? 0),
                created: file.created_at ?? ""
              });
            }

            if (!data || data.length < 100) break;
            offset += 100;
          }
        }
      }

      setFiles(resources);
    } catch (err) {
      setError(
        err && typeof err === "object" && "message" in err
          ? String(err.message)
          : "Unable to load cloud resources."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadFiles();
  }, [loadFiles]);

  async function openFile(file: Resource, download = false) {
    setError("");

    const { data, error } = await supabase.storage
      .from(file.bucket)
      .createSignedUrl(
        file.path,
        600,
        download ? { download: true } : undefined
      );

    if (error || !data) {
      setError(error?.message ?? "Unable to access file.");
      return;
    }

    if (download) {
      const link = document.createElement("a");
      link.href = data.signedUrl;
      link.click();
    } else {
      setPreview({
        url: data.signedUrl,
        bucket: file.bucket
      });
    }
  }

  const totalSize = files.reduce((sum, file) => sum + file.size, 0);
  const pdfCount = files.filter(f => f.bucket === "course-pdfs").length;
  const videoCount = files.filter(f => f.bucket === "course-videos").length;

  const courseNames = [...new Set(files.map(f => f.course))];

  const filtered = files.filter(file =>
    (filter === "all" || file.bucket === filter) &&
    (courseFilter === "all" || file.course === courseFilter) &&
    `${file.name} ${file.course}`.toLowerCase().includes(search.toLowerCase())
  );

  const stats = [
    { label: "Cloud Storage Used", value: formatSize(totalSize), icon: "Cloud" },
    { label: "Total Resources", value: files.length, icon: "Files" },
    { label: "PDF Documents", value: pdfCount, icon: "PDF" },
    { label: "Video Resources", value: videoCount, icon: "Video" }
  ];

  return (
    <main className="min-h-screen bg-slate-50 px-5 py-10 text-slate-900">
      <div className="mx-auto max-w-7xl">

        <Link href="/teacher/dashboard"
          className="mb-6 inline-block rounded-lg bg-slate-900 px-5 py-3 text-white">
          Back to Dashboard
        </Link>

        <section className="rounded-3xl bg-gradient-to-r from-blue-950 to-blue-700 p-9 text-white">
          <p className="text-sm font-semibold tracking-widest text-blue-200">
            EDUCLOUD INFRASTRUCTURE
          </p>
          <h1 className="mt-3 text-4xl font-bold">
            Cloud Storage Manager
          </h1>
          <p className="mt-3 text-blue-100">
            Monitor and manage your cloud-hosted learning resources.
          </p>
          <div className="mt-5 inline-block rounded-full bg-white/15 px-4 py-2 text-sm">
            Powered by Supabase Cloud Storage
          </div>
        </section>

        <section className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {stats.map(stat => (
            <div key={stat.label}
              className="rounded-2xl border bg-white p-6 shadow-sm">
              <span className="rounded-lg bg-blue-50 px-3 py-2 text-sm font-bold text-blue-700">
                {stat.icon}
              </span>
              <p className="mt-5 text-sm text-slate-500">{stat.label}</p>
              <h2 className="mt-2 text-3xl font-bold">
                {loading || error ? "--" : stat.value}
              </h2>
            </div>
          ))}
        </section>

        <section className="mt-7 rounded-2xl border bg-white p-6 shadow-sm">
          <h2 className="text-xl font-bold">Storage Usage by Course</h2>

          {!loading && !error && courseNames.length === 0 && (
            <p className="mt-4 text-slate-500">No uploaded resources yet.</p>
          )}

          {!loading && !error && courseNames.map(course => {
            const size = files.filter(f => f.course === course)
              .reduce((sum, f) => sum + f.size, 0);

            return (
              <div key={course} className="mt-5">
                <div className="mb-2 flex justify-between gap-4 text-sm">
                  <span>{course}</span>
                  <strong>{formatSize(size)}</strong>
                </div>
                <div className="h-3 rounded-full bg-slate-100">
                  <div className="h-3 rounded-full bg-blue-600"
                    style={{ width: `${totalSize ? size / totalSize * 100 : 0}%` }} />
                </div>
              </div>
            );
          })}
        </section>

        <section className="mt-7 rounded-2xl border bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="text-2xl font-bold">Cloud Resources</h2>
            <button onClick={loadFiles} disabled={loading}
              className="rounded-lg bg-blue-700 px-5 py-3 text-white disabled:opacity-50">
              {loading ? "Loading..." : "Refresh Storage"}
            </button>
          </div>

          <div className="mt-5 grid gap-3 md:grid-cols-3">
            <input value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search resources..."
              className="rounded-lg border bg-white p-3" />

            <select value={filter}
              onChange={e => setFilter(e.target.value)}
              className="rounded-lg border bg-white p-3">
              <option value="all">All file types</option>
              <option value="course-pdfs">PDF documents</option>
              <option value="course-videos">Videos</option>
            </select>

            <select value={courseFilter}
              onChange={e => setCourseFilter(e.target.value)}
              className="rounded-lg border bg-white p-3">
              <option value="all">All courses</option>
              {courseNames.map(course => (
                <option key={course} value={course}>{course}</option>
              ))}
            </select>
          </div>

          {error && (
            <p className="mt-5 rounded-lg bg-red-50 p-4 text-red-700">
              {error}
            </p>
          )}

          {loading && <p className="py-10 text-center">Loading cloud resources...</p>}

          {!loading && !error && filtered.length === 0 && (
            <div className="py-12 text-center">
              <h3 className="text-xl font-bold">No resources found</h3>
              <p className="mt-2 text-slate-500">
                Upload videos or PDFs through your course lesson manager.
              </p>
              <Link href="/teacher/courses"
                className="mt-5 inline-block rounded-lg bg-blue-700 px-5 py-3 text-white">
                Manage Courses
              </Link>
            </div>
          )}

          <div className="mt-5 space-y-3">
            {!loading && filtered.map(file => (
              <div key={`${file.bucket}/${file.path}`}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border p-4">
                <div className="min-w-0 flex-1">
                  <span className="text-xs font-bold text-blue-700">
                    {file.bucket === "course-pdfs" ? "PDF DOCUMENT" : "VIDEO"}
                  </span>
                  <p className="mt-1 break-all font-semibold">{file.name}</p>
                  <p className="mt-1 text-sm text-slate-500">
                    {file.course} | {formatSize(file.size)}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => openFile(file)}
                    className="rounded-lg border px-4 py-2 text-blue-700">
                    Preview
                  </button>
                  <button onClick={() => openFile(file, true)}
                    className="rounded-lg bg-blue-700 px-4 py-2 text-white">
                    Download
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {preview && (
          <section className="mt-7 rounded-2xl border bg-white p-6">
            <div className="mb-4 flex justify-between">
              <h2 className="text-xl font-bold">Resource Preview</h2>
              <button onClick={() => setPreview(null)}
                className="rounded-lg bg-slate-900 px-4 py-2 text-white">
                Close
              </button>
            </div>
            {preview.bucket === "course-pdfs" ? (
              <iframe src={preview.url} title="PDF Preview"
                className="h-[600px] w-full rounded-xl" />
            ) : (
              <video src={preview.url} controls
                className="w-full rounded-xl bg-black" />
            )}
          </section>
        )}

        <footer className="mt-8 text-center text-sm text-slate-500">
          EduCloud | Cloud-Based Learning Infrastructure
        </footer>

      </div>
    </main>
  );
}
