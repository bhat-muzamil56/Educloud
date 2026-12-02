
"use client";

import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import CourseCover from "@/components/CourseCover";
import { supabase } from "@/lib/supabase";

type Course = {
  id: string;
  title: string;
  description: string | null;
  category: string | null;
  level: string | null;
  price: number | null;
};

export default function CoursesPage() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [level, setLevel] = useState("");
  const [courses, setCourses] = useState<Course[]>([]);
  const [enrolledIds, setEnrolledIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [enrollingIds, setEnrollingIds] = useState<string[]>([]);
  const pendingEnrollments = useRef(new Set<string>());
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    async function loadCourses() {
      try {
        const { data, error: courseError } = await supabase
          .from("courses")
          .select("id, title, description, category, level, price")
          .eq("is_published", true)
          .order("title");

        if (courseError) throw courseError;

        setCourses(data ?? []);

        const {
          data: { user },
        } = await supabase.auth.getUser();

        setIsLoggedIn(!!user);

        if (user) {
          const { data: student, error: studentError } =
            await supabase
              .from("students")
              .select("id")
              .eq("user_id", user.id)
              .maybeSingle();

          if (studentError) throw studentError;

          if (student) {
            const { data: enrollments, error: enrollmentError } =
              await supabase
                .from("enrollments")
                .select("course_id")
                .eq("student_id", student.id);

            if (enrollmentError) throw enrollmentError;

            setEnrolledIds(
              (enrollments ?? []).map((item) => item.course_id)
            );
          }
        }
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load courses."
        );
      } finally {
        setLoading(false);
      }
    }

    setQuery(new URLSearchParams(window.location.search).get("q") ?? "");
    loadCourses();
  }, []);

  async function handleEnroll(course: Course) {
    setMessage("");
    setError("");
    if (pendingEnrollments.current.has(course.id)) return;
    pendingEnrollments.current.add(course.id);
    setEnrollingIds(previous => [...previous, course.id]);

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError && user) throw authError;

      if (!user) {
        window.location.href = "/login";
        return;
      }

      if (Number(course.price ?? 0) !== 0) {
        setMessage("Paid course enrollment is not available yet.");
        return;
      }

      const { data: student, error: studentError } =
        await supabase
          .from("students")
          .select("id")
          .eq("user_id", user.id)
          .maybeSingle();

      if (studentError) throw studentError;

      if (!student) {
        setMessage(
          "Student profile not found. Please complete your student profile first."
        );
        return;
      }

      const { data: existing, error: existingError } =
        await supabase
          .from("enrollments")
          .select("id")
          .eq("student_id", student.id)
          .eq("course_id", course.id)
          .maybeSingle();

      if (existingError) throw existingError;

      if (existing) {
        setEnrolledIds((previous) =>
          previous.includes(course.id)
            ? previous
            : [...previous, course.id]
        );
        setMessage("You are already enrolled in this course.");
        return;
      }

      const { error: enrollmentError } = await supabase
        .from("enrollments")
        .insert({
          student_id: student.id,
          course_id: course.id,
        });

      if (enrollmentError) throw enrollmentError;

      setEnrolledIds((previous) => [...previous, course.id]);
      setMessage(`Successfully enrolled in ${course.title}!`);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Enrollment failed. Please try again."
      );
    } finally {
      pendingEnrollments.current.delete(course.id);
      setEnrollingIds(previous => previous.filter(id => id !== course.id));
    }
  }

  const filtered = courses.filter(c => `${c.title} ${c.description ?? ""} ${c.category ?? ""}`.toLowerCase().includes(query.toLowerCase()) && (!category || c.category === category) && (!level || (c.level || "Beginner") === level));
  const categories = [...new Set(courses.map(c=>c.category).filter((c): c is string=>!!c))];
  const levels = [...new Set(courses.map(c=>c.level || "Beginner"))];
  return <main className="min-h-screen bg-slate-50 text-slate-900">
    <header className="border-b border-slate-200 bg-white"><nav className="mx-auto flex max-w-7xl flex-wrap items-center gap-6 px-6 py-5"><Link href="/" className="text-3xl font-extrabold text-blue-700">EduCloud</Link><span className="font-semibold text-blue-700">Explore</span><Link href="/dashboard" className="ml-auto font-semibold text-blue-700">My Learning</Link>{isLoggedIn ? <Link href="/dashboard" className="font-semibold text-slate-700">My Account</Link> : <Link href="/login">Log in</Link>}</nav></header>
    <section className="bg-blue-950 px-6 py-12 text-white"><div className="mx-auto max-w-7xl"><p className="text-blue-200">EduCloud / Explore</p><h1 className="mt-3 text-4xl font-bold">Discover your next skill</h1><p className="mt-3 text-blue-100">Explore our cloud-powered learning catalogue.</p></div></section>
    <section className="mx-auto max-w-7xl px-6 py-8"><div className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 md:grid-cols-3"><input aria-label="Search courses" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search courses or skills" className="rounded-lg border border-slate-300 p-3"/><select aria-label="Category" value={category} onChange={e=>setCategory(e.target.value)} className="rounded-lg border border-slate-300 p-3"><option value="">All categories</option>{categories.map(c=><option key={c}>{c}</option>)}</select><select aria-label="Level" value={level} onChange={e=>setLevel(e.target.value)} className="rounded-lg border border-slate-300 p-3"><option value="">All levels</option>{levels.map(c=><option key={c}>{c}</option>)}</select></div>
    {message && <p role="status" className="mt-4 rounded-lg bg-blue-100 p-4 text-blue-900">{message}</p>}{error && <p role="alert" className="mt-4 rounded-lg bg-red-100 p-4 text-red-800">{error}</p>}
    <div className="my-6 flex justify-between"><h2 className="text-xl font-bold">{loading?"Loading courses…":`${filtered.length} courses`}</h2><button className="text-blue-700" onClick={()=>{setQuery("");setCategory("");setLevel("");}}>Clear filters</button></div>
    {!loading && !filtered.length && <p>No matching courses found.</p>}
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{filtered.map(course=>{const enrolled=enrolledIds.includes(course.id);const paid=Number(course.price??0)>0;return <article key={course.id} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-3 shadow-sm hover:shadow-md"><CourseCover category={course.category} title={course.title}/><div className="flex flex-1 flex-col p-3"><p className="text-xs font-semibold text-slate-500">EduCloud · {course.category||"General"}</p><h3 className="mt-2 text-lg font-bold">{course.title}</h3><p className="mt-2 line-clamp-3 text-sm text-slate-600">{course.description||"Explore this course and develop your skills."}</p><p className="mt-4 text-sm text-slate-600">{course.level||"Beginner"} · {paid?`₹${course.price}`:"Free"}</p><div className="mt-auto pt-5">{enrolled?<Link href={`/learn/${course.id}`} className="block rounded-lg bg-blue-700 p-3 text-center font-semibold text-white">Continue learning</Link>:<button disabled={paid||enrollingIds.includes(course.id)} onClick={()=>handleEnroll(course)} className="w-full rounded-lg bg-blue-700 p-3 font-semibold text-white disabled:bg-slate-400">{paid?"Paid enrollment unavailable":enrollingIds.includes(course.id)?"Enrolling…":"Enroll for free"}</button>}</div></div></article>})}</div></section></main>;
}

