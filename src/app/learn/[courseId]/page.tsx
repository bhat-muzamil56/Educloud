
"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type Course = {
  id: string;
  title: string;
  description: string | null;
};

type Lesson = {
  id: string;
  course_id: string;
  title: string;
  description: string | null;
  content: string | null;
  video_url: string | null;
  pdf_url: string | null;
  lesson_order: number;
  duration_minutes: number | null;
};

function LearnPageContent() {
  const params = useParams();
  const router = useRouter();

  const courseId = params.courseId as string;

  const [course, setCourse] = useState<Course | null>(null);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [activeLesson, setActiveLesson] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [studentId, setStudentId] = useState<string | null>(null);
  const [completedLessonIds, setCompletedLessonIds] = useState<string[]>([]);
  const [savingLesson, setSavingLesson] = useState(false);
  const [saveError, setSaveError] = useState("");

  useEffect(() => {
    async function loadLearningPage() {
      try {
        setLoading(true);
        setError("");
        setStudentId(null);
        setCompletedLessonIds([]);
        setSaveError("");

        // Check student login
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError || !user) {
          router.replace("/login");
          return;
        }

        // Fetch selected course
        const { data: courseData, error: courseError } =
          await supabase
            .from("courses")
            .select("id, title, description")
            .eq("id", courseId)
            .single();

        if (courseError || !courseData) {
          throw new Error("Course not found.");
        }

        // Fetch student record
        const { data: studentData, error: studentError } =
          await supabase
            .from("students")
            .select("id")
            .eq("user_id", user.id)
            .maybeSingle();

        if (studentError) {
          throw studentError;
        }

        if (!studentData) {
          throw new Error(
            "Student profile not found. Please check your registration."
          );
        }

        // Verify course enrollment
        const { data: enrollment, error: enrollmentError } =
          await supabase
            .from("enrollments")
            .select("id")
            .eq("student_id", studentData.id)
            .eq("course_id", courseId)
            .maybeSingle();

        if (enrollmentError) {
          throw enrollmentError;
        }

        if (!enrollment) {
          throw new Error(
            "You must enroll in this course before starting lessons."
          );
        }

        // Fetch lessons in correct order
        const { data: lessonData, error: lessonError } =
          await supabase
            .from("lessons")
            .select(
              "id, course_id, title, description, content, video_url, pdf_url, lesson_order, duration_minutes"
            )
            .eq("course_id", courseId)
            .order("lesson_order", { ascending: true });

        if (lessonError) {
          throw lessonError;
        }

        // Read only this student's saved lesson completions.
        const { data: progressData, error: progressError } = await supabase
          .from("lesson_progress")
          .select("lesson_id")
          .eq("student_id", studentData.id)
          .eq("completed", true);

        if (progressError) {
          throw new Error(`Unable to load lesson progress: ${progressError.message}`);
        }

        setStudentId(studentData.id);
        setCompletedLessonIds((progressData || []).map((row) => row.lesson_id));
        setCourse(courseData);
        setLessons(lessonData || []);
        const finished = new Set((progressData || []).map((row) => row.lesson_id));
        const firstUnfinished = (lessonData || []).findIndex((lesson) => !finished.has(lesson.id));
        setActiveLesson(Math.max(0, firstUnfinished));
      } catch (err) {
        console.error("Learning page error:", err);

        setError(
          err instanceof Error
            ? err.message
            : "Unable to load the learning page."
        );
      } finally {
        setLoading(false);
      }
    }

    if (courseId) {
      loadLearningPage();
    }
  }, [courseId, router]);

  async function markLessonCompleted() {
    const lesson = lessons[activeLesson];
    if (!studentId || !lesson || savingLesson || completedLessonIds.includes(lesson.id)) {
      return;
    }

    setSavingLesson(true);
    setSaveError("");

    try {
      const { error: completionError } = await supabase
        .from("lesson_progress")
        .upsert(
          {
            student_id: studentId,
            lesson_id: lesson.id,
            completed: true,
            completed_at: new Date().toISOString(),
          },
          { onConflict: "student_id,lesson_id" }
        );

      if (completionError) throw completionError;
      setCompletedLessonIds((previous) =>
        previous.includes(lesson.id) ? previous : [...previous, lesson.id]
      );
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : "Could not save lesson completion."
      );
    } finally {
      setSavingLesson(false);
    }
  }

  const currentLesson = lessons[activeLesson];

  const completedCount = lessons.filter((lesson) =>
    completedLessonIds.includes(lesson.id)
  ).length;
  const progress = lessons.length > 0
    ? Math.round((completedCount / lessons.length) * 100)
    : 0;

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-slate-900">
        <p className="text-lg">Loading your learning dashboard...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-5 bg-slate-50 px-6 text-center text-slate-900">
        <h1 className="text-3xl font-bold text-red-700">
          Unable to Open Course
        </h1>

        <p className="max-w-lg text-slate-600">{error}</p>

        <button
          onClick={() => router.push("/dashboard")}
          className="rounded-xl bg-blue-600 px-6 py-3 font-semibold text-white hover:bg-blue-700"
        >
          Back to Dashboard
        </button>
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      {/* Header */}
      <header className="border-b border-slate-200 bg-white px-6 py-5">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-blue-700">
              EduCloud Learning
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              {course?.title}
            </p>
          </div>

          <button
            onClick={() => router.push("/dashboard")}
            className="rounded-lg border border-slate-200 px-4 py-2 text-sm hover:bg-slate-100"
          >
            ← Dashboard
          </button>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-6 p-4 lg:grid-cols-[320px_minmax(0,1fr)] md:p-6">
        {/* Lessons Sidebar */}
        <aside className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:self-start">
          <p className="mb-2 text-xs font-bold uppercase tracking-widest text-blue-700">Your classroom</p>
          <h2 className="mb-2 text-xl font-bold">
            Course Lessons
          </h2>

          <p className="mb-5 text-sm text-slate-500">
            {lessons.length} lessons available
          </p>

          <div className="space-y-3">
            {lessons.map((lesson, index) => (
              <button
                key={lesson.id}
                onClick={() => setActiveLesson(index)}
                className={`w-full rounded-xl border p-4 text-left transition ${
                  activeLesson === index
                    ? "border-blue-500 bg-blue-50"
                    : "border-slate-200 bg-slate-50 hover:bg-slate-100"
                }`}
              >
                <div className="flex items-start gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-600 text-sm font-bold text-white">
                    {completedLessonIds.includes(lesson.id) ? "✓" : index + 1}
                  </span>

                  <div>
                    <p className="font-medium">{lesson.title}</p>
                    {completedLessonIds.includes(lesson.id) && (
                      <p className="mt-1 text-xs font-semibold text-emerald-700">
                        ✓ Completed
                      </p>
                    )}

                    {lesson.duration_minutes != null && (
                      <p className="mt-1 text-xs text-slate-500">
                        ⏱ {lesson.duration_minutes} minutes
                      </p>
                    )}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </aside>

        {/* Main Lesson Content */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-8">
          {currentLesson ? (
            <>
              <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                <span className="rounded-full bg-blue-50 px-4 py-2 text-sm font-medium text-blue-700">
                  Lesson {activeLesson + 1} of {lessons.length}
                </span>

                <span className="text-sm text-slate-500">
                  Completed: {completedCount}/{lessons.length} ({progress}%)
                </span>
              </div>

              <div role="progressbar" aria-label="Course progress" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} className="mb-8 h-2 overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-blue-500 transition-all"
                  style={{ width: `${progress}%` }}
                />
              </div>

              {progress === 100 && (
                <div role="status" className="mb-6 rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-800">
                  <h3 className="font-bold">Congratulations! Course completed.</h3>
                  <p className="mt-1 text-sm">You have completed every lesson in this course.</p>
                </div>
              )}
              <h2 className="mb-4 text-3xl font-bold">
                {currentLesson.title}
              </h2>

              {currentLesson.description && (
                <p className="mb-6 text-lg text-slate-600">
                  {currentLesson.description}
                </p>
              )}

              <div className="mb-8 rounded-xl border border-slate-200 bg-slate-50 p-6">
                <h3 className="mb-4 text-xl font-semibold text-blue-700">
                  Lesson reading
                </h3>

                <div className="whitespace-pre-wrap break-words leading-8 text-slate-700">
                  {currentLesson.content ||
                    "Lesson content will be added soon."}
                </div>
              </div>

              {/* Cloud-hosted resources */}
              {(currentLesson.video_url ||
                currentLesson.pdf_url) && (
                <div className="mb-8 rounded-xl border border-slate-200 bg-slate-50 p-6">
                  <h3 className="mb-4 text-xl font-semibold">
                    Learning resources
                  </h3>

                  <div className="flex flex-wrap gap-3">
                    {currentLesson.video_url && (
                      <a
                        href={currentLesson.video_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-lg bg-blue-600 text-white px-5 py-3 font-medium hover:bg-blue-700"
                      >
                        ▶ Watch Video
                      </a>
                    )}

                    {currentLesson.pdf_url && (
                      <a
                        href={currentLesson.pdf_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-lg bg-emerald-600 text-white px-5 py-3 font-medium hover:bg-emerald-700"
                      >
                        📄 Open PDF
                      </a>
                    )}
                  </div>
                </div>
              )}

              {/* Save lesson completion to Supabase */}
              <div className="mb-6">
                <button
                  onClick={markLessonCompleted}
                  disabled={savingLesson || completedLessonIds.includes(currentLesson.id)}
                  className="rounded-xl bg-emerald-600 text-white px-6 py-3 font-semibold hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {completedLessonIds.includes(currentLesson.id)
                    ? "✓ Lesson Completed"
                    : savingLesson
                    ? "Saving..."
                    : "✓ Mark as Completed"}
                </button>
                {saveError && (
                  <p role="alert" className="mt-3 text-sm text-red-700">
                    Could not save progress: {saveError}
                  </p>
                )}
              </div>

              {/* Navigation */}
              <div className="flex flex-wrap justify-between gap-3 border-t border-slate-200 pt-6">
                <button
                  onClick={() =>
                    setActiveLesson((previous) =>
                      Math.max(0, previous - 1)
                    )
                  }
                  disabled={activeLesson === 0}
                  className="rounded-xl bg-slate-200 px-5 py-3 font-semibold hover:bg-slate-300 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  ← Previous Lesson
                </button>

                {activeLesson < lessons.length - 1 ? (
                  <button
                    onClick={() =>
                      setActiveLesson((previous) =>
                        Math.min(lessons.length - 1, previous + 1)
                      )
                    }
                    className="rounded-xl bg-blue-600 text-white px-5 py-3 font-semibold hover:bg-blue-700"
                  >
                    Next Lesson →
                  </button>
                ) : (
                  <button
                    onClick={() => router.push("/dashboard")}
                    className="rounded-xl bg-emerald-600 text-white px-5 py-3 font-semibold hover:bg-emerald-700"
                  >
                    Back to Dashboard ✓
                  </button>
                )}
              </div>
            </>
          ) : (
            <div className="py-16 text-center">
              <h2 className="text-2xl font-bold">
                No Lessons Available
              </h2>

              <p className="mt-3 text-slate-500">
                Your instructor has not published any lessons yet.
              </p>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

export default function LearnPage() {
  return <Suspense fallback={<div>Loading course...</div>}><LearnPageContent /></Suspense>;
}

