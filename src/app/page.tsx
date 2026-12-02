"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import CourseCover from "@/components/CourseCover";

type Course = {
  id: string;
  title: string;
  category: string | null;
  level: string | null;
  price: number | null;
};

const categories = [
  ["01", "Programming"],
  ["02", "Web Development"],
  ["03", "Cloud Computing"],
  ["04", "Data Science"],
  ["05", "Cybersecurity"],
  ["06", "Database"],
];

const features = [
  ["01", "Flexible Learning", "Access structured lessons and learn at your own pace."],
  ["02", "Online Assessments", "Test your knowledge through quizzes and assignments."],
  ["03", "Track Your Progress", "Monitor your learning journey through your personal dashboard."],
  ["04", "Earn Certificates", "Receive downloadable certificates after completing eligible courses."],
];

export default function Home() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    async function loadCourses() {
      try {
        const { data, error } = await supabase
          .from("courses")
          .select("id,title,category,level,price")
          .eq("is_published", true)
          .order("title")
          .limit(8);

        if (error) throw error;
        setCourses(data ?? []);
      } catch {
        setError(true);
      } finally {
        setLoading(false);
      }
    }

    void loadCourses();
  }, []);

  return (
    <main className="min-h-screen bg-white text-slate-900">

      <div className="bg-blue-950 px-4 py-2 text-center text-sm text-white">
        Your digital classroom, accessible anytime and anywhere.
      </div>

      <header className="sticky top-0 z-50 border-b border-slate-200 bg-white shadow-sm">
        <nav className="mx-auto flex max-w-7xl flex-wrap items-center gap-5 px-6 py-5">

          <Link href="/" className="text-3xl font-extrabold tracking-tight text-blue-700">
            EduCloud<span className="text-cyan-500">.</span>
          </Link>

          <Link href="/courses" className="rounded-lg border border-blue-700 px-4 py-2 font-semibold text-blue-700">
            Explore Courses
          </Link>

          <form action="/courses" className="hidden flex-1 lg:block">
            <input
              name="q"
              aria-label="Search courses"
              placeholder="What do you want to learn?"
              className="w-full max-w-sm rounded-full border border-slate-300 px-5 py-3 outline-none focus:border-blue-600"
            />
          </form>

          <div className="ml-auto flex flex-wrap items-center gap-5 text-sm font-semibold">
            <Link href="/dashboard">My Learning</Link>
            <Link href="/login" className="text-blue-700">Log in</Link>
            <Link href="/register" className="rounded-lg bg-blue-700 px-5 py-3 text-white hover:bg-blue-800">
              Join for Free
            </Link>
          </div>
        </nav>
      </header>

            <section className="overflow-hidden bg-gradient-to-br from-blue-50 via-white to-cyan-50">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-6 py-12 lg:grid-cols-2 lg:py-16">

          <div>
            <span className="inline-block rounded-full bg-blue-100 px-4 py-2 text-xs font-bold tracking-wider text-blue-700">
              YOUR FUTURE STARTS HERE
            </span>

            <h1 className="mt-6 text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl lg:text-6xl">
              Learn Anywhere.
              <span className="block text-blue-700">
                Achieve Everything.
              </span>
            </h1>

            <p className="mt-6 max-w-lg text-lg leading-relaxed text-slate-600">
              Build your future with EduCloud. Discover expert-led courses,
              develop practical skills and earn digital certificates
              through our cloud-powered learning platform.
            </p>

            <div className="mt-8 flex flex-wrap gap-4">
              <Link href="/register" className="rounded-xl bg-blue-700 px-7 py-4 font-bold text-white shadow-lg transition hover:bg-blue-800">
                Start Learning
              </Link>

              <Link href="/courses" className="rounded-xl border border-blue-700 px-7 py-4 font-bold text-blue-700 transition hover:bg-blue-50">
                Explore Courses
              </Link>
            </div>

            <div className="mt-8 flex flex-wrap gap-4 text-sm font-semibold text-slate-600">
              <span>Flexible Learning</span>
              <span>Online Assessments</span>
              <span>Digital Certificates</span>
            </div>
          </div>

          <div className="relative mx-auto flex h-[380px] w-full max-w-[540px] items-center justify-center sm:h-[460px]">

            <div className="absolute h-[90%] w-[85%] rounded-full border-2 border-blue-200"></div>

            <div className="absolute h-[82%] w-[76%] rounded-full bg-blue-200"></div>

            <div className="absolute h-[73%] w-[67%] rounded-full bg-gradient-to-br from-blue-500 to-blue-800"></div>

            <div className="relative h-[76%] w-[66%] overflow-hidden rounded-full border-8 border-white shadow-xl">
              <Image
                src="/images/educloud-student.jpg"
                alt="Student learning with EduCloud"
                fill
                priority
                sizes="400px"
                className="object-cover object-center"
              />
            </div>

            <div className="absolute right-0 top-10 rounded-2xl border border-blue-100 bg-white px-5 py-4 shadow-xl">
              <p className="text-xs font-bold text-blue-600">CLOUD POWERED</p>
              <p className="mt-1 font-bold text-slate-900">Learn Anytime</p>
            </div>

            <div className="absolute bottom-8 left-0 rounded-2xl border border-blue-100 bg-white px-5 py-4 shadow-xl">
              <p className="text-xs font-bold text-blue-600">YOUR ACHIEVEMENTS</p>
              <p className="mt-1 font-bold text-slate-900">Earn Certificates</p>
              <p className="mt-1 text-xs text-slate-500">Learn. Practice. Achieve.</p>
            </div>

            <span className="absolute left-8 top-10 text-4xl font-bold text-cyan-500">+</span>
            <span className="absolute bottom-12 right-8 text-4xl font-bold text-blue-400">+</span>

          </div>
        </div>
      </section>

      <section className="border-y border-slate-200 bg-white">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-6 px-6 py-8 text-center md:grid-cols-4">
          {[
            ["24/7", "Learning Access"],
            ["3", "User Portals"],
            ["Online", "Quizzes & Assignments"],
            ["Cloud", "Powered Platform"],
          ].map(([value, label]) => (
            <div key={label}>
              <h2 className="text-3xl font-extrabold text-blue-700">{value}</h2>
              <p className="mt-2 text-sm text-slate-600">{label}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-16">

        <p className="text-sm font-bold uppercase tracking-widest text-blue-700">
          Discover your potential
        </p>

        <h2 className="mt-3 text-4xl font-bold tracking-tight">
          Explore learning categories
        </h2>

        <p className="mt-3 text-slate-600">
          Choose a subject and take the next step towards your goals.
        </p>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map(([number, category]) => (
            <Link
              key={category}
              href={`/courses?q=${encodeURIComponent(category)}`}
              className="flex items-center gap-4 rounded-2xl border border-slate-200 p-6 transition hover:border-blue-600 hover:bg-blue-50 hover:shadow-md"
            >
              <span className="rounded-xl bg-blue-100 p-4 font-bold text-blue-700">
                {number}
              </span>
              <span className="font-bold">{category}</span>
              <span className="ml-auto text-blue-700">&rarr;</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="bg-slate-50">
        <div className="mx-auto max-w-7xl px-6 py-16">

          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-sm font-bold uppercase tracking-widest text-blue-700">
                Start your journey
              </p>
              <h2 className="mt-3 text-4xl font-bold">Discover our courses</h2>
              <p className="mt-3 text-slate-600">
                Develop practical skills through our published courses.
              </p>
            </div>

            <Link href="/courses" className="rounded-lg border border-blue-700 px-5 py-3 font-bold text-blue-700">
              View All Courses &rarr;
            </Link>
          </div>

          {loading ? (
            <p className="py-10 text-slate-500">Loading courses...</p>
          ) : error ? (
            <p className="py-10 text-slate-500">Unable to load courses. Please visit the course catalogue.</p>
          ) : courses.length === 0 ? (
            <p className="py-10 text-slate-500">New courses are coming soon.</p>
          ) : (
            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {courses.map(course => (
                <Link
                  key={course.id}
                  href={`/courses?q=${encodeURIComponent(course.title)}`}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-3 shadow-sm transition hover:-translate-y-1 hover:shadow-xl"
                >
                  <CourseCover category={course.category} title={course.title} />

                  <div className="p-4">
                    <p className="text-xs font-bold uppercase text-blue-700">
                      {course.category || "EduCloud"}
                    </p>

                    <h3 className="mt-3 text-lg font-bold">{course.title}</h3>

                    <p className="mt-3 text-sm text-slate-500">
                      {course.level || "Beginner"} Level
                    </p>

                    <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                      <span className="font-bold text-blue-700">
                        {Number(course.price ?? 0) === 0
                          ? "Free"
                          : `INR ${course.price}`}
                      </span>

                      <span className="text-sm font-semibold text-blue-700">
                        Explore &rarr;
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-20">
        <div className="text-center">
          <p className="text-sm font-bold uppercase tracking-widest text-blue-700">
            Built for your success
          </p>
          <h2 className="mt-3 text-4xl font-bold">Why choose EduCloud?</h2>
          <p className="mt-4 text-slate-600">
            Everything you need for a complete digital learning experience.
          </p>
        </div>

        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {features.map(([number, title, description]) => (
            <div key={title} className="rounded-2xl border border-slate-200 p-7 shadow-sm">
              <div className="inline-block rounded-xl bg-blue-100 p-4 font-bold text-blue-700">
                {number}
              </div>
              <h3 className="mt-5 text-xl font-bold">{title}</h3>
              <p className="mt-3 leading-relaxed text-slate-600">{description}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-blue-950 text-white">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-6 py-16 lg:grid-cols-2">

          <div>
            <p className="text-sm font-bold uppercase tracking-widest text-cyan-300">
              Powered by cloud computing
            </p>

            <h2 className="mt-4 text-4xl font-bold">
              Your classroom. In the cloud.
            </h2>

            <p className="mt-5 leading-relaxed text-blue-100">
              EduCloud integrates cloud authentication, PostgreSQL database
              services and cloud storage to support a connected digital
              education environment.
            </p>

            <p className="mt-5 text-sm text-cyan-300">
              Built with Next.js, TypeScript and Supabase.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {[
              ["Cloud Authentication", "Role-based account access"],
              ["Cloud Database", "Courses and learning records"],
              ["Cloud Storage", "Educational files and resources"],
              ["Digital Learning", "Connected student and teacher portals"],
            ].map(([title, description]) => (
              <div key={title} className="rounded-2xl border border-white/20 bg-white/10 p-6">
                <h3 className="font-bold text-cyan-300">{title}</h3>
                <p className="mt-3 text-sm text-blue-100">{description}</p>
              </div>
            ))}
          </div>

        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-16">
        <div className="rounded-3xl bg-blue-50 p-10 text-center md:p-16">
          <h2 className="text-4xl font-bold">Share your knowledge.</h2>
          <p className="mx-auto mt-4 max-w-xl text-slate-600">
            Become an EduCloud instructor, create courses, manage lessons,
            conduct assessments and help students achieve their goals.
          </p>

          <Link href="/register" className="mt-7 inline-block rounded-xl bg-blue-700 px-7 py-4 font-bold text-white">
            Become an Instructor
          </Link>
        </div>
      </section>

      <footer className="bg-slate-950 text-slate-300">
        <div className="mx-auto grid max-w-7xl gap-10 px-6 py-12 sm:grid-cols-2 lg:grid-cols-4">

          <div>
            <Link href="/" className="text-3xl font-extrabold text-white">
              EduCloud<span className="text-cyan-400">.</span>
            </Link>
            <p className="mt-4 text-sm leading-relaxed">
              Smart E-Learning Platform Using Cloud Computing.
              Empowering education through technology.
            </p>
          </div>

          <div className="space-y-3 text-sm">
            <h3 className="mb-4 font-bold text-white">Learning</h3>
            <Link className="block hover:text-white" href="/courses">Explore Courses</Link>
            <Link className="block hover:text-white" href="/dashboard">My Learning</Link>
            <Link className="block hover:text-white" href="/student/certificates">Certificates</Link>
          </div>

          <div className="space-y-3 text-sm">
            <h3 className="mb-4 font-bold text-white">EduCloud</h3>
            <Link className="block hover:text-white" href="/register">Create Account</Link>
            <Link className="block hover:text-white" href="/login">Student Login</Link>
            <Link className="block hover:text-white" href="/login">Instructor Login</Link>
            <Link className="block hover:text-white" href="/login">Administrator Login</Link>
          </div>

          <div className="space-y-3 text-sm">
            <h3 className="mb-4 font-bold text-white">Technology</h3>
            <p>Next.js & TypeScript</p>
            <p>Supabase Cloud</p>
            <p>PostgreSQL Database</p>
            <p>Cloud Storage</p>
          </div>

        </div>

        <div className="border-t border-white/10 px-6 py-6 text-center text-sm">
          &copy; 2026 EduCloud. All rights reserved.
        </div>
      </footer>

    </main>
  );
}

