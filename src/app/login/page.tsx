
"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);

  async function handleLogin(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (loading) return;

    setLoading(true);
    setMessage("");
    setSuccess(false);

    let signedIn = false;

    try {
      const { data, error } =
        await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

      if (error) throw error;

      if (!data.session || !data.user) {
        throw new Error("Login session could not be created.");
      }

      signedIn = true;

      const userId = data.user.id;

      // 1. Check administrator account
      const { data: admin, error: adminError } =
        await supabase
          .from("admins")
          .select("id")
          .eq("user_id", userId)
          .maybeSingle();

      if (adminError) throw adminError;

      if (admin) {
        setSuccess(true);
        setMessage("Admin login successful! Redirecting...");
        router.replace("/admin/dashboard");
        return;
      }

      // 2. Check teacher account
      const { data: teacher, error: teacherError } =
        await supabase
          .from("teachers")
          .select("id")
          .eq("user_id", userId)
          .maybeSingle();

      if (teacherError) throw teacherError;

      if (teacher) {
        setSuccess(true);
        setMessage("Teacher login successful! Redirecting...");
        router.replace("/teacher/dashboard");
        return;
      }

      // 3. Check student account
      const { data: student, error: studentError } =
        await supabase
          .from("students")
          .select("id")
          .eq("user_id", userId)
          .maybeSingle();

      if (studentError) throw studentError;

      if (student) {
        setSuccess(true);
        setMessage("Student login successful! Redirecting...");
        router.replace("/dashboard");
        return;
      }

      throw new Error(
        "Account profile not found. Please contact the administrator."
      );

    } catch (error) {
      if (signedIn) {
        await supabase.auth.signOut();
      }

      setSuccess(false);

      setMessage(
        error &&
        typeof error === "object" &&
        "message" in error
          ? String(error.message)
          : "Login failed. Please try again."
      );

    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-lg">

        <h1 className="text-center text-3xl font-bold text-blue-600">
          EduCloud
        </h1>

        <p className="mt-2 text-center text-slate-600">
          Sign in to your EduCloud account
        </p>

        <form onSubmit={handleLogin} className="mt-8 space-y-5">

          <div>
            <label
              htmlFor="email"
              className="mb-2 block text-sm font-medium text-slate-700"
            >
              Email Address
            </label>

            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email"
              autoComplete="email"
              disabled={loading}
              className="w-full rounded-lg border border-slate-300 px-4 py-3 text-slate-900 outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="mb-2 block text-sm font-medium text-slate-700"
            >
              Password
            </label>

            <input
              id="password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              autoComplete="current-password"
              disabled={loading}
              className="w-full rounded-lg border border-slate-300 px-4 py-3 text-slate-900 outline-none focus:border-blue-500"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-blue-600 py-3 font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Verifying account..." : "Login"}
          </button>

        </form>

        {message && (
          <p
            role="status"
            className={`mt-4 text-center text-sm ${
              success ? "text-green-600" : "text-red-600"
            }`}
          >
            {message}
          </p>
        )}

        <p className="mt-6 text-center text-sm text-slate-600">
          Don&apos;t have an account?{" "}
          <Link
            href="/register"
            className="font-semibold text-blue-600 hover:underline"
          >
            Create Account
          </Link>
        </p>

        <div className="mt-6 rounded-lg bg-blue-50 p-4 text-center text-sm text-blue-700">
          Your dashboard is automatically selected based on your account role.
        </div>

        <p className="mt-6 text-center text-xs text-slate-400">
          &copy; 2026 EduCloud. All rights reserved.
        </p>

      </div>
    </main>
  );
}
































































































































































































































































