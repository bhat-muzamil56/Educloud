"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import CourseCover from "@/components/CourseCover";
import { supabase } from "@/lib/supabase";

type Enrollment = {
  id: string;
  course_id: string;
  progress: number | null;
  status: string | null;
};
type Course = {
  id: string;
  title: string;
  description: string | null;
  level: string | null;
  category: string | null;
};
type LessonRow = { id: string; course_id: string };
type Certificate = {
  id: string;
  course_id: string;
  certificate_number: string;
  issued_at: string;
};

export default function DashboardPage() {
  const router = useRouter();
  const [name, setName] = useState("Student");
  const [email, setEmail] = useState("");
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [lessons, setLessons] = useState<LessonRow[]>([]);
  const [completedIds, setCompletedIds] = useState<string[]>([]);
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [certificateError, setCertificateError] = useState("");
  const [busyCourse, setBusyCourse] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadDashboard() {
      try {
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (!active) return;
        if (authError || !user) {
          router.replace("/login");
          return;
        }
        setName(user.user_metadata?.full_name || user.email?.split("@")[0] || "Student");
        setEmail(user.email || "");
        const { data: student, error: studentError } = await supabase
          .from("students").select("id").eq("user_id", user.id).maybeSingle();
        if (studentError) throw studentError;
        if (!student) throw new Error("Student profile not found.");

        const { data: enrollmentData, error: enrollmentError } = await supabase
          .from("enrollments")
          .select("id, course_id, progress, status")
          .eq("student_id", student.id);
        if (enrollmentError) throw enrollmentError;
        const enrolled = (enrollmentData ?? []) as Enrollment[];
        const courseIds = enrolled.map((item) => item.course_id);
        if (!active) return;
        setEnrollments(enrolled);
        if (courseIds.length === 0) {
          setCourses([]);
          setLessons([]);
          setCompletedIds([]);
          setCertificates([]);
          return;
        }

        const [courseResult, lessonResult, progressResult, certificateResult] = await Promise.all([
          supabase.from("courses").select("id, title, description, level, category").in("id", courseIds),
          supabase.from("lessons").select("id, course_id").in("course_id", courseIds),
          supabase.from("lesson_progress").select("lesson_id").eq("student_id", student.id).eq("completed", true),
          supabase.from("certificates").select("id, course_id, certificate_number, issued_at").eq("student_id", student.id).in("course_id", courseIds),
        ]);
        if (courseResult.error) throw courseResult.error;
        if (lessonResult.error) throw lessonResult.error;
        if (progressResult.error) throw progressResult.error;
        if (certificateResult.error) setCertificateError(certificateResult.error.message);
        if (!active) return;
        setCourses((courseResult.data ?? []) as Course[]);
        setLessons((lessonResult.data ?? []) as LessonRow[]);
        setCompletedIds((progressResult.data ?? []).map((row) => row.lesson_id));
        setCertificates((certificateResult.data ?? []) as Certificate[]);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Unable to load your dashboard.");
      } finally {
        if (active) setLoading(false);
      }
    }
    loadDashboard();
    return () => { active = false; };
  }, [router]);

  function getCourseProgress(courseId: string) {
    const courseLessons = lessons.filter((lesson) => lesson.course_id === courseId);
    const completed = courseLessons.filter((lesson) => completedIds.includes(lesson.id)).length;
    return {
      completed,
      total: courseLessons.length,
      percent: courseLessons.length ? Math.round((completed / courseLessons.length) * 100) : 0,
    };
  }

  async function claimCertificate(courseId: string) {
    if (busyCourse) return;
    setBusyCourse(courseId);
    setCertificateError("");
    try {
      const { error: issueError } = await supabase.rpc("issue_course_certificate", {
        p_course_id: courseId,
      });
      if (issueError) throw issueError;
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) throw new Error("Please log in again.");
      const { data: student, error: studentError } = await supabase
        .from("students").select("id").eq("user_id", user.id).single();
      if (studentError || !student) throw new Error("Unable to find student profile.");
      const { data: cert, error: certError } = await supabase
        .from("certificates")
        .select("id, course_id, certificate_number, issued_at")
        .eq("student_id", student.id).eq("course_id", courseId).single();
      if (certError || !cert) throw new Error("Certificate was issued but could not be loaded. Refresh the page.");
      setCertificates((prev) => [...prev.filter((c) => c.course_id !== courseId), cert as Certificate]);
    } catch (err) {
      setCertificateError(err instanceof Error ? err.message : "Unable to claim certificate.");
    } finally {
      setBusyCourse(null);
    }
  }

  async function downloadCertificate(course: Course, certificate: Certificate) {
    setBusyCourse(course.id);
    setCertificateError("");
    try {
      const { jsPDF } = await import("jspdf");
      const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
      const width = 297;
      const height = 210;
      doc.setFillColor(247, 250, 255);
      doc.rect(0, 0, width, height, "F");
      doc.setDrawColor(37, 99, 235);
      doc.setLineWidth(2.5);
      doc.rect(10, 10, width - 20, height - 20);
      doc.setLineWidth(0.6);
      doc.rect(15, 15, width - 30, height - 30);
      doc.setTextColor(37, 99, 235);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(20);
      doc.text("EduCloud", width / 2, 39, { align: "center" });
      doc.setTextColor(15, 23, 42);
      doc.setFontSize(30);
      doc.text("CERTIFICATE OF COMPLETION", width / 2, 64, { align: "center" });
      doc.setFont("helvetica", "normal");
      doc.setFontSize(13);
      doc.text("This certifies that", width / 2, 83, { align: "center" });
      doc.setFont("helvetica", "bold");
      doc.setFontSize(25);
      doc.text(doc.splitTextToSize(name, 245), width / 2, 101, { align: "center" });
      doc.setFont("helvetica", "normal");
      doc.setFontSize(13);
      doc.text("has successfully completed the course", width / 2, 117, { align: "center" });
      doc.setFont("helvetica", "bold");
      doc.setFontSize(20);
      doc.text(doc.splitTextToSize(course.title, 240), width / 2, 134, { align: "center" });
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.text(`Issued: ${new Date(certificate.issued_at).toLocaleDateString()}`, width / 2, 158, { align: "center" });
      doc.text(`Certificate No: ${certificate.certificate_number}`, width / 2, 169, { align: "center" });
      doc.setTextColor(100, 116, 139);
      doc.text("Issued by EduCloud", width / 2, 185, { align: "center" });
      doc.save(`EduCloud-Certificate-${course.title.replace(/[^a-z0-9]+/gi, "-")}.pdf`);
    } catch (err) {
      setCertificateError(err instanceof Error ? err.message : "Unable to download certificate.");
    } finally {
      setBusyCourse(null);
    }
  }

  async function handleLogout() {
    const { error: logoutError } = await supabase.auth.signOut();
    if (logoutError) { alert(logoutError.message); return; }
    router.replace("/login");
  }

  if (loading) {
    return <main className="flex min-h-screen items-center justify-center"><p className="text-slate-600">Loading your dashboard...</p></main>;
  }

  const completedLessonCount = lessons.filter((lesson) => completedIds.includes(lesson.id)).length;
  const stats = [
    { title: "Completed Courses", value: courses.filter(c => { const p = getCourseProgress(c.id); return p.total > 0 && p.completed === p.total; }).length, icon: "✓" },
    { title: "Enrolled Courses", value: enrollments.length, icon: "📚" },
    { title: "Completed Lessons", value: completedLessonCount, icon: "✅" },
    { title: "Certificates", value: certificates.length, icon: "🏆" },
  ];

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <header className="flex items-center justify-between bg-white px-8 py-5 shadow-sm">
        <h1 className="text-2xl font-bold text-blue-600">EduCloud</h1>
        <button type="button" onClick={handleLogout} className="rounded-lg border border-slate-300 px-5 py-2 text-slate-700 hover:bg-slate-100">Logout</button>
      </header>
      <div className="mx-auto max-w-6xl px-6 py-10">
        <section className="rounded-2xl bg-blue-950 p-8 text-white md:p-10"><p className="mb-3 text-xs font-semibold tracking-widest text-blue-200">YOUR LEARNING SPACE</p><h2 className="text-3xl font-bold">Welcome back, {name}!</h2>
        <p className="mt-2 text-blue-200">{email}</p>
        <p className="mt-3 text-blue-100">Continue your learning journey with EduCloud.</p><button onClick={() => router.push("/courses")} className="mt-6 rounded-lg bg-white px-5 py-3 font-semibold text-blue-900">Explore courses →</button></section>
        {error && <p role="alert" className="mt-6 rounded-lg bg-red-100 p-4 text-red-700">{error}</p>}
        {certificateError && <p role="alert" className="mt-6 rounded-lg bg-red-100 p-4 text-red-700">Certificate error: {certificateError}</p>}
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {stats.map((item) => (
            <div key={item.title} className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="text-3xl">{item.icon}</div>
              <h3 className="mt-4 text-slate-600">{item.title}</h3>
              <p className="mt-2 text-3xl font-bold text-slate-900">{item.value}</p>
            </div>
          ))}
        </div>
        <section className="mt-10 rounded-xl bg-white p-8 shadow-sm">
          <h3 className="text-xl font-bold text-slate-900">My Learning</h3>
          {courses.length === 0 ? (
            <p className="mt-3 text-slate-600">
              {error ? "Your learning information could not be loaded." : enrollments.length > 0 ? "Your enrolled course details are unavailable." : "You have not enrolled in any courses yet."}
            </p>
          ) : (
            <div className="mt-6 grid gap-4 md:grid-cols-2">
              {courses.map((course) => {
                
                const progress = getCourseProgress(course.id);
                const certificate = certificates.find((item) => item.course_id === course.id);
                const busy = busyCourse === course.id;
                const finished = progress.total > 0 && progress.completed === progress.total;
                return (
                  <div key={course.id} className="rounded-xl border border-slate-200 p-5">
                    <CourseCover category={course.category} title={course.title}/><h4 className="mt-4 text-lg font-semibold text-slate-900">{course.title}</h4>
                    <p className="mt-2 text-sm text-slate-600">{course.description || "Start your learning journey."}</p>
                    <p className="mt-3 text-sm font-medium text-blue-600">{course.level || "Beginner"}</p>
                    <div className="mt-4 flex justify-between text-sm text-slate-600">
                      <span>Course Progress ({progress.completed}/{progress.total} lessons)</span>
                      <span>{progress.percent}%</span>
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200">
                      <div className="h-full rounded-full bg-blue-600 transition-all" style={{ width: `${progress.percent}%` }} />
                    </div>
                    <p className="mt-3 text-sm text-green-700">{finished ? "Completed" : progress.completed > 0 ? "In progress" : "Not started"}</p>
                    <button type="button" onClick={() => router.push(`/learn/${course.id}`)} className="mt-5 w-full rounded-lg bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700">{finished ? "Review Course" : progress.completed > 0 ? "Continue Learning" : "Start Learning"}</button>
                    {certificate ? (
                      <button type="button" disabled={busyCourse !== null} onClick={() => downloadCertificate(course, certificate)} className="mt-3 w-full rounded-lg bg-emerald-600 px-5 py-3 font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">
                        {busy ? "Preparing PDF..." : "🎓 Download Certificate (PDF)"}
                      </button>
                    ) : progress.total > 0 && progress.completed === progress.total ? (
                      <button type="button" disabled={busyCourse !== null} onClick={() => claimCertificate(course.id)} className="mt-3 w-full rounded-lg bg-emerald-600 px-5 py-3 font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">
                        {busy ? "Issuing certificate..." : "🎓 Claim Certificate"}
                      </button>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
          <button type="button" onClick={() => router.push("/courses")} className="mt-6 rounded-lg bg-blue-600 px-6 py-3 font-semibold text-white hover:bg-blue-700">Explore Courses</button>
        </section>
        <section className="mt-8 rounded-xl border border-blue-200 bg-blue-50 p-6"><h3 className="font-bold text-blue-950">Cloud-powered learning</h3><p className="mt-2 text-sm text-blue-900">Your course enrollments, lesson progress and certificate records are stored in Supabase. Access your learning account from another device by signing in.</p></section>
      </div>
    </main>
  );
}
