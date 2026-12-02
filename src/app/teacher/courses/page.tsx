"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

type Course = { id: string; title: string; description: string | null; category: string | null; level: string | null; thumbnail_url: string | null; price: number | null; is_published: boolean | null };
const empty = { title: "", description: "", category: "", level: "Beginner", thumbnail_url: "", price: "0" };
const fields = "id,title,description,category,level,thumbnail_url,price,is_published";
export default function CourseManagementPage() {
  const [teacher, setTeacher] = useState("");
  const [courses, setCourses] = useState<Course[]>([]);
  const [form, setForm] = useState(empty);
  const [editing, setEditing] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  async function load(id: string) {
    const { data, error } = await supabase.from("courses").select(fields).eq("teacher_id", id).order("created_at", { ascending: false });
    if (error) throw error;
    setCourses(data ?? []);
  }
  useEffect(() => {
    async function init() {
      try {
        const { data, error } = await supabase.auth.getUser();
        if (error || !data.user) throw new Error("Please log in as a teacher.");
        const result = await supabase.from("teachers").select("id").eq("user_id", data.user.id).single();
        if (result.error || !result.data) throw new Error("Teacher profile not found.");
        await load(result.data.id);
        setTeacher(result.data.id);
      } catch (e) { setError(e instanceof Error ? e.message : (e as {message?: string})?.message ?? "Unable to load courses."); }
      finally { setLoading(false); }
    }
    void init();
  }, []);
  function show(course?: Course) {
    setEditing(course?.id ?? null);
    setForm(course ? { title: course.title, description: course.description ?? "", category: course.category ?? "", level: course.level ?? "Beginner", thumbnail_url: course.thumbnail_url ?? "", price: String(course.price ?? 0) } : empty);
    setOpen(true); setError(""); setMessage("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); if (!teacher || busy) return;
    const price = Number(form.price);
    if (!form.title.trim() || !Number.isFinite(price) || price < 0) { setError("Enter a title and valid non-negative price."); return; }
    setBusy(true); setError(""); setMessage("");
    try {
      const payload = { title: form.title.trim(), description: form.description.trim() || null, category: form.category.trim() || null, level: form.level, thumbnail_url: form.thumbnail_url.trim() || null, price, updated_at: new Date().toISOString() };
      const result = editing ? await supabase.from("courses").update(payload).eq("id", editing).eq("teacher_id", teacher).select("id").single() : await supabase.from("courses").insert({ ...payload, teacher_id: teacher, is_published: false }).select("id").single();
      if (result.error) throw result.error;
      setOpen(false); setMessage("Course saved successfully."); await load(teacher);
    } catch (e) { setError((e as {message?: string})?.message ?? "Unable to save course."); }
    finally { setBusy(false); }
  }
  async function publish(course: Course) {
    if (!teacher || busy) return;
    if (!window.confirm(course.is_published ? "Unpublish this course?" : "Publish this course for students?")) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const { error } = await supabase.from("courses").update({ is_published: !course.is_published, updated_at: new Date().toISOString() }).eq("id", course.id).eq("teacher_id", teacher).select("id").single();
      if (error) throw error;
      setMessage("Course visibility updated."); await load(teacher);
    } catch (e) { setError((e as {message?: string})?.message ?? "Unable to update course."); }
    finally { setBusy(false); }
  }
  const btn = "rounded-lg bg-blue-600 px-4 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-50";
  const input = "mt-1 w-full rounded-lg border border-slate-300 p-3 text-slate-900";
  return <main className="min-h-screen bg-slate-100 p-6 text-slate-900"><div className="mx-auto max-w-6xl space-y-6">
    <Link href="/teacher/dashboard" className="inline-block rounded-lg bg-slate-900 px-4 py-3 text-white">← Back to Dashboard</Link>
    <div className="flex flex-wrap items-center justify-between gap-4"><div><h1 className="text-3xl font-bold text-blue-600">Manage Courses</h1><p>Create and manage your own courses.</p></div><button className={btn} disabled={!teacher || busy} onClick={() => show()}>+ Create Course</button></div>
    {error && <p role="alert" className="rounded-lg bg-red-100 p-4 text-red-700">{error}</p>}{message && <p role="status" className="rounded-lg bg-green-100 p-4 text-green-800">{message}</p>}
    {open && <form onSubmit={save} className="space-y-4 rounded-xl bg-white p-6 shadow"><h2 className="text-xl font-bold">{editing ? "Edit Course" : "Create New Course"}</h2>
      {([ ["title", "Course Title"], ["description", "Description"], ["category", "Category"], ["thumbnail_url", "Thumbnail URL"], ["price", "Price"] ] as const).map(([key,label]) => <label key={key} className="block font-medium">{label}{key === "description" ? <textarea className={input} value={form[key]} onChange={e => setForm(f => ({...f,[key]:e.target.value}))}/> : <input className={input} required={key === "title" || key === "price"} type={key === "price" ? "number" : key === "thumbnail_url" ? "url" : "text"} min={key === "price" ? 0 : undefined} step={key === "price" ? "0.01" : undefined} value={form[key]} onChange={e => setForm(f => ({...f,[key]:e.target.value}))}/>}</label>)}
      <label className="block font-medium">Difficulty<select className={input} value={form.level} onChange={e => setForm(f => ({...f,level:e.target.value}))}>{Array.from(new Set(["Beginner","Intermediate","Advanced",form.level])).map(l => <option key={l}>{l}</option>)}</select></label>
      <div className="flex gap-3"><button className={btn} disabled={busy} type="submit">{busy ? "Saving..." : "Save Course"}</button><button type="button" disabled={busy} onClick={() => setOpen(false)} className="rounded-lg bg-slate-200 px-4 py-3">Cancel</button></div>
    </form>}
    {loading ? <p>Loading courses...</p> : <section className="grid gap-4 md:grid-cols-2">{teacher && courses.length === 0 && <p>No courses yet.</p>}{courses.map(c => <article key={c.id} className="space-y-3 rounded-xl bg-white p-6 shadow"><h2 className="text-xl font-bold">{c.title}</h2><p>{c.description || "No description"}</p><p className="text-blue-700">{c.category || "Uncategorized"} · {c.level || "Beginner"}</p><p>{c.is_published ? "Published" : "Draft"} · Price: {c.price ?? 0}</p><div className="flex flex-wrap gap-2"><Link className={btn} href={`/teacher/courses/${c.id}/lessons`}>Manage Lessons</Link><button className={btn} disabled={busy} onClick={() => show(c)}>Edit Course</button><button className="rounded-lg bg-slate-800 px-4 py-3 text-white disabled:opacity-50" disabled={busy} onClick={() => publish(c)}>{c.is_published ? "Unpublish" : "Publish"}</button></div></article>)}</section>}
  </div></main>;
}
