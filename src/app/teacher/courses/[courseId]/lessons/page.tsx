"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type Lesson = {
  id: string;
  course_id: string;
  title: string;
  description: string | null;
  content: string | null;
  video_url: string | null;
  pdf_url: string | null;
  lesson_order: number | null;
  duration_minutes: number | null;
  is_free: boolean | null;
};

const emptyForm = {
  title: "",
  description: "",
  content: "",
  video_url: "",
  pdf_url: "",
  lesson_order: 1,
  duration_minutes: 0,
  is_free: false,
};

function errorMessage(err: unknown) {
  if (
    err &&
    typeof err === "object" &&
    "message" in err
  ) {
    return String(err.message);
  }
  return "Something went wrong.";
}

export default function ManageLessonsPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center">
          <p>Loading lessons...</p>
        </main>
      }
    >
      <ManageLessonsContent />
    </Suspense>
  );
}

function ManageLessonsContent() {
  const router = useRouter();
  const { courseId } = useParams<{ courseId: string }>();

  const [courseTitle, setCourseTitle] = useState("");
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [loading, setLoading] = useState(true);
  const [authorized, setAuthorized] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [uploadStatus, setUploadStatus] = useState("");
  const [preview, setPreview] = useState<{url: string; kind: "pdf" | "video"} | null>(null);

  function validResource(value: string) {
    if (!value.trim()) return true;
    if (value.startsWith(`${courseId}/`) && /^[-a-zA-Z0-9]+\/[-a-zA-Z0-9.]+$/.test(value)) return true;
    try { return ["https:", "http:"].includes(new URL(value).protocol); }
    catch { return false; }
  }

  async function uploadFile(file: File, kind: "pdf" | "video") {
    const extensions: Record<string, string> = kind === "pdf"
      ? { "application/pdf": "pdf" }
      : { "video/mp4": "mp4", "video/webm": "webm" };
    const extension = extensions[file.type];
    const limit = kind === "pdf" ? 10 : 50;
    if (!extension || !file.size || file.size > limit * 1024 * 1024) {
      throw new Error(`Invalid ${kind} file. Maximum size: ${limit} MB.`);
    }
    const bucket = kind === "pdf" ? "course-pdfs" : "course-videos";
    const path = `${courseId}/${crypto.randomUUID()}.${extension}`;
    setUploadStatus(`Uploading ${kind.toUpperCase()} to cloud storage...`);
    const { error } = await supabase.storage.from(bucket).upload(path, file, { contentType: file.type, upsert: false });
    if (error) throw error;
    return { bucket, path };
  }

  async function viewResource(value: string, kind: "pdf" | "video") {
    setError(""); setPreview(null);
    try {
      if (!validResource(value)) throw new Error("Invalid resource path.");
      let url = value;
      if (value.startsWith(`${courseId}/`)) {
        const { data, error } = await supabase.storage.from(kind === "pdf" ? "course-pdfs" : "course-videos").createSignedUrl(value, 600);
        if (error) throw error;
        url = data.signedUrl;
      }
      setPreview({ url, kind });
    } catch (err) { setError(errorMessage(err)); }
  }


  const inputClass =
    "w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-blue-500";

  useEffect(() => {
    let active = true;

    async function loadPage() {
      setLoading(true);
      setAuthorized(false);
      setError("");
      setShowForm(false);
      setLessons([]);

      try {
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (!active) return;

        if (authError || !user) {
          router.replace("/login");
          return;
        }

        const { data: teacher, error: teacherError } =
          await supabase
            .from("teachers")
            .select("id")
            .eq("user_id", user.id)
            .maybeSingle();

        if (teacherError) throw teacherError;

        if (!teacher) {
          throw new Error("Teacher profile not found.");
        }

        const { data: course, error: courseError } =
          await supabase
            .from("courses")
            .select("id, title")
            .eq("id", courseId)
            .eq("teacher_id", teacher.id)
            .maybeSingle();

        if (courseError) throw courseError;

        if (!course) {
          throw new Error(
            "You are not authorized to manage this course."
          );
        }

        const { data, error: lessonError } =
          await supabase
            .from("lessons")
            .select("*")
            .eq("course_id", courseId)
            .order("lesson_order", { ascending: true });

        if (lessonError) throw lessonError;

        if (active) {
          setCourseTitle(course.title);
          setLessons((data ?? []) as Lesson[]);
          setAuthorized(true);
        }
      } catch (err) {
        if (active) setError(errorMessage(err));
      } finally {
        if (active) setLoading(false);
      }
    }

    if (courseId) void loadPage();

    return () => {
      active = false;
    };
  }, [courseId, router]);

  async function refreshLessons() {
    const { data, error } = await supabase
      .from("lessons")
      .select("*")
      .eq("course_id", courseId)
      .order("lesson_order", { ascending: true });

    if (error) throw error;

    setLessons((data ?? []) as Lesson[]);
  }

  function openAddForm() {
    setPdfFile(null); setVideoFile(null); setPreview(null);
    setEditingId(null);
    setError("");
    setSuccess("");

    const nextOrder =
      Math.max(
        0,
        ...lessons.map((lesson) => lesson.lesson_order ?? 0)
      ) + 1;

    setForm({
      ...emptyForm,
      lesson_order: nextOrder,
    });

    setShowForm(true);
  }

  function openEditForm(lesson: Lesson) {
    setPdfFile(null); setVideoFile(null); setPreview(null);
    setEditingId(lesson.id);
    setError("");
    setSuccess("");

    setForm({
      title: lesson.title,
      description: lesson.description ?? "",
      content: lesson.content ?? "",
      video_url: lesson.video_url ?? "",
      pdf_url: lesson.pdf_url ?? "",
      lesson_order: lesson.lesson_order ?? 1,
      duration_minutes: lesson.duration_minutes ?? 0,
      is_free: lesson.is_free ?? false,
    });

    setShowForm(true);
  }

  function closeForm() {
    setPdfFile(null); setVideoFile(null); setPreview(null);
    setShowForm(false);
    setEditingId(null);
    setForm(emptyForm);
  }

  async function saveLesson() {
    if (!authorized || saving) return;

    setError("");
    setSuccess("");

    if (!form.title.trim()) {
      setError("Please enter a lesson title.");
      return;
    }

    if (
      !Number.isInteger(form.lesson_order) ||
      form.lesson_order < 1 ||
      !Number.isInteger(form.duration_minutes) ||
      form.duration_minutes < 0
    ) {
      setError("Please enter valid order and duration values.");
      return;
    }

    if ((!videoFile && !validResource(form.video_url)) || (!pdfFile && !validResource(form.pdf_url))) {
      setError("Enter a valid resource URL or select a file."); return;
    }
    setSaving(true);
    const uploaded: {bucket: string; path: string}[] = [];
    let committed = false;
    try {
      if (pdfFile) uploaded.push(await uploadFile(pdfFile, "pdf"));
      if (videoFile) uploaded.push(await uploadFile(videoFile, "video"));
      setUploadStatus("Saving lesson...");
      const lessonData = {
        course_id: courseId,
        title: form.title.trim(),
        description: form.description.trim() || null,
        content: form.content.trim() || null,
        video_url: uploaded.find(f => f.bucket === "course-videos")?.path ?? (form.video_url.trim() || null),
        pdf_url: uploaded.find(f => f.bucket === "course-pdfs")?.path ?? (form.pdf_url.trim() || null),
        lesson_order: form.lesson_order,
        duration_minutes: form.duration_minutes,
        is_free: form.is_free,
        updated_at: new Date().toISOString(),
      };

      if (editingId) {
        const { error } = await supabase
          .from("lessons")
          .update(lessonData)
          .eq("id", editingId)
          .eq("course_id", courseId)
          .select("id")
          .single();

        if (error) throw error;

        setSuccess("Lesson updated successfully!");
      } else {
        const { error } = await supabase
          .from("lessons")
          .insert(lessonData)
          .select("id")
          .single();

        if (error) throw error;

        setSuccess("Lesson added successfully!");
      }

      committed = true;
      closeForm();
      await refreshLessons();
    } catch (err) {
      // Retain uploaded files if the database outcome is uncertain.
      setError(errorMessage(err) + (!committed && uploaded.length ? " Uploaded files may remain in cloud storage; check before retrying." : ""));
    } finally {
      setSaving(false);
      setUploadStatus("");
    }
  }

  async function deleteLesson(lesson: Lesson) {
    if (!authorized || saving) return;

    const confirmed = window.confirm(
      `Delete "${lesson.title}" permanently? This may also affect student progress.`
    );

    if (!confirmed) return;

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const { error } = await supabase
        .from("lessons")
        .delete()
        .eq("id", lesson.id)
        .eq("course_id", courseId)
        .select("id")
        .single();

      if (error) throw error;

      if (editingId === lesson.id) closeForm();

      setSuccess("Lesson deleted successfully!");
      await refreshLessons();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p>Loading lessons...</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 px-6 py-10 text-slate-900">
      <div className="mx-auto max-w-6xl">

        <button
          onClick={() => router.push("/teacher/dashboard")}
          className="mb-6 rounded-lg bg-slate-900 px-5 py-3 text-white"
        >
          ← Back to Dashboard
        </button>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-blue-600">
              Manage Lessons
            </h1>

            <p className="mt-2 text-slate-600">
              {courseTitle}
            </p>
          </div>

          {authorized && (
            <button
              onClick={openAddForm}
              disabled={saving}
              className="rounded-lg bg-blue-600 px-6 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              + Add Lesson
            </button>
          )}
        </div>

        {error && (
          <div role="alert" className="mt-6 rounded-lg bg-red-100 p-4 text-red-700">
            {error}
          </div>
        )}

        {success && (
          <div role="status" className="mt-6 rounded-lg bg-green-100 p-4 text-green-700">
            {success}
          </div>
        )}

        {authorized && (
          <>
            <div className="mt-8 grid gap-4 sm:grid-cols-3">

              <div className="rounded-xl bg-white p-6 shadow-sm">
                <p className="text-slate-600">Total Lessons</p>
                <h2 className="mt-2 text-3xl font-bold">
                  {lessons.length}
                </h2>
              </div>

              <div className="rounded-xl bg-white p-6 shadow-sm">
                <p className="text-slate-600">Free Lessons</p>
                <h2 className="mt-2 text-3xl font-bold">
                  {lessons.filter((l) => l.is_free).length}
                </h2>
              </div>

              <div className="rounded-xl bg-white p-6 shadow-sm">
                <p className="text-slate-600">Total Duration</p>
                <h2 className="mt-2 text-3xl font-bold">
                  {lessons.reduce(
                    (sum, l) => sum + (l.duration_minutes ?? 0),
                    0
                  )} min
                </h2>
              </div>

            </div>

            {showForm && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void saveLesson();
                }}
                className="mt-8 rounded-xl bg-white p-6 shadow-sm"
              >
                <h2 className="mb-6 text-xl font-bold">
                  {editingId ? "Edit Lesson" : "Add New Lesson"}
                </h2>

                <fieldset disabled={saving} className="space-y-4">

                  <label className="block">
                    <span className="mb-2 block font-medium">
                      Lesson Title *
                    </span>
                    <input
                      required
                      className={inputClass}
                      value={form.title}
                      onChange={(e) =>
                        setForm({ ...form, title: e.target.value })
                      }
                    />
                  </label>

                  <label className="block">
                    <span className="mb-2 block font-medium">
                      Description
                    </span>
                    <textarea
                      className={inputClass}
                      rows={3}
                      value={form.description}
                      onChange={(e) =>
                        setForm({ ...form, description: e.target.value })
                      }
                    />
                  </label>

                  <label className="block">
                    <span className="mb-2 block font-medium">
                      Lesson Content
                    </span>
                    <textarea
                      className={inputClass}
                      rows={6}
                      value={form.content}
                      onChange={(e) =>
                        setForm({ ...form, content: e.target.value })
                      }
                    />
                  </label>

                  <label className="block">
                    <span className="mb-2 block font-medium">
                      Video URL
                    </span>
                    <input
                      type="text"
                      className={inputClass}
                      placeholder="https://..."
                      value={form.video_url}
                      onChange={(e) =>
                        setForm({ ...form, video_url: e.target.value })
                      }
                    />
                  </label>

                  <label className="block rounded-lg border border-dashed border-blue-300 p-4">
                    <span className="block font-medium">Upload VIDEO to Cloud (max 50 MB)</span>
                    <input type="file" accept="video/mp4,video/webm" className="mt-2 w-full" onChange={e => setVideoFile(e.target.files?.[0] ?? null)} />
                    <p className="mt-2 text-sm text-slate-600">Selected file replaces the resource URL when you save.</p>
                  </label>

                  <label className="block">
                    <span className="mb-2 block font-medium">
                      PDF URL
                    </span>
                    <input
                      type="text"
                      className={inputClass}
                      placeholder="https://..."
                      value={form.pdf_url}
                      onChange={(e) =>
                        setForm({ ...form, pdf_url: e.target.value })
                      }
                    />
                  </label>

                  <label className="block rounded-lg border border-dashed border-blue-300 p-4">
                    <span className="block font-medium">Upload PDF to Cloud (max 10 MB)</span>
                    <input type="file" accept="application/pdf" className="mt-2 w-full" onChange={e => setPdfFile(e.target.files?.[0] ?? null)} />
                    <p className="mt-2 text-sm text-slate-600">Selected file replaces the resource URL when you save.</p>
                  </label>

                  <div className="grid gap-4 sm:grid-cols-2">

                    <label className="block">
                      <span className="mb-2 block font-medium">
                        Lesson Order
                      </span>
                      <input
                        type="number"
                        min={1}
                        required
                        className={inputClass}
                        value={form.lesson_order}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            lesson_order: Number(e.target.value),
                          })
                        }
                      />
                    </label>

                    <label className="block">
                      <span className="mb-2 block font-medium">
                        Duration (Minutes)
                      </span>
                      <input
                        type="number"
                        min={0}
                        required
                        className={inputClass}
                        value={form.duration_minutes}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            duration_minutes: Number(e.target.value),
                          })
                        }
                      />
                    </label>

                  </div>

                  <label className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      checked={form.is_free}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          is_free: e.target.checked,
                        })
                      }
                    />
                    Make this a free preview lesson
                  </label>

                  <div className="flex flex-wrap gap-3">

                    <button
                      type="submit"
                      className="rounded-lg bg-blue-600 px-6 py-3 font-semibold text-white"
                    >
                      {saving ? uploadStatus || "Saving..." : "Save Lesson"}
                    </button>

                    <button
                      type="button"
                      onClick={closeForm}
                      className="rounded-lg bg-slate-200 px-6 py-3"
                    >
                      Cancel
                    </button>

                  </div>
                </fieldset>
              </form>
            )}

            {preview && <section className="mt-6 rounded-xl bg-white p-5 shadow">
              <button className="mb-3 rounded bg-slate-200 px-3 py-2" onClick={() => setPreview(null)}>Close resource</button>
              <a className="ml-3 text-blue-700 underline" href={preview.url} target="_blank" rel="noopener noreferrer">Open resource</a>
              {preview.kind === "video" && <video key={preview.url} controls className="mt-3 w-full" src={preview.url} />}
              <p className="mt-2 text-sm text-slate-600">Cloud links expire after 10 minutes. Select View again to renew.</p>
            </section>}
            <section className="mt-8 rounded-xl bg-white p-6 shadow-sm">

              <h2 className="mb-6 text-xl font-bold">
                Course Lessons
              </h2>

              {lessons.length === 0 ? (
                <p className="text-slate-600">
                  No lessons are visible for this course.
                </p>
              ) : (
                <div className="space-y-4">

                  {lessons.map((lesson) => (
                    <div
                      key={lesson.id}
                      className="rounded-xl border border-slate-200 p-5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-4">

                        <div>
                          <h3 className="text-lg font-semibold">
                            {lesson.lesson_order}. {lesson.title}
                          </h3>

                          <p className="mt-2 text-sm text-slate-600">
                            {lesson.description || "No description"}
                          </p>

                          <div className="mt-3 flex flex-wrap gap-2 text-sm">

                            <span className="rounded bg-blue-100 px-3 py-1 text-blue-700">
                              {lesson.duration_minutes ?? 0} min
                            </span>

                            <span className="rounded bg-green-100 px-3 py-1 text-green-700">
                              {lesson.is_free ? "Free Preview" : "Enrolled Students"}
                            </span>

                            {lesson.video_url && (
                              <span className="rounded bg-purple-100 px-3 py-1 text-purple-700">
                                Video
                              </span>
                            )}

                            {lesson.pdf_url && (
                              <span className="rounded bg-orange-100 px-3 py-1 text-orange-700">
                                PDF
                              </span>
                            )}

                          </div>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          {lesson.pdf_url && <button disabled={saving} onClick={() => void viewResource(lesson.pdf_url!, "pdf")} className="rounded-lg bg-orange-600 px-4 py-2 text-white">View PDF</button>}
                          {lesson.video_url && <button disabled={saving} onClick={() => void viewResource(lesson.video_url!, "video")} className="rounded-lg bg-purple-600 px-4 py-2 text-white">View Video</button>}

                          <button
                            disabled={saving}
                            onClick={() => openEditForm(lesson)}
                            className="rounded-lg bg-blue-600 px-4 py-2 text-white disabled:opacity-50"
                          >
                            Edit
                          </button>

                          <button
                            disabled={saving}
                            onClick={() => void deleteLesson(lesson)}
                            className="rounded-lg bg-red-600 px-4 py-2 text-white disabled:opacity-50"
                          >
                            Delete
                          </button>

                        </div>
                      </div>
                    </div>
                  ))}

                </div>
              )}
            </section>
          </>
        )}
      </div>
    </main>
  );
}
