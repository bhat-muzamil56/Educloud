"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

export default function RegisterPage() {
  const [role, setRole] = useState<"student" | "teacher">("student");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [specialization, setSpecialization] = useState("");
  const [qualification, setQualification] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);

  async function handleRegister(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setMessage("");
    setSuccess(false);

    try {
      if (!fullName.trim()) {
        throw new Error("Please enter your full name.");
      }

      if (
        role === "teacher" &&
        (!specialization.trim() || !qualification.trim())
      ) {
        throw new Error("Please complete your teacher details.");
      }

      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            full_name: fullName.trim(),
            role,
            ...(role === "teacher"
              ? {
                  specialization: specialization.trim(),
                  qualification: qualification.trim(),
                }
              : {}),
          },
          emailRedirectTo: `${window.location.origin}/login`,
        },
      });

      if (error) throw error;

      setSuccess(true);

      if (role === "teacher") {
        setMessage(
          "Registration submitted! Please verify your email. Your teacher account will be automatically approved after email verification."
        );
      } else if (data.session) {
        setMessage("Registration successful! You can now continue to login.");
      } else {
        setMessage(
          "Registration submitted. Please check your email for confirmation."
        );
      }
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Registration failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  const inputClass =
    "w-full rounded-lg border border-slate-300 p-3 text-slate-900 outline-none focus:border-blue-500";

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
      <div className="w-full max-w-lg rounded-2xl bg-white p-8 shadow-lg">
        <h1 className="text-center text-3xl font-bold text-blue-600">
          EduCloud
        </h1>

        <p className="mt-2 text-center text-slate-600">
          Start your journey with EduCloud
        </p>

        <div className="mt-6">
          <p className="mb-3 text-sm font-semibold text-slate-700">
            Register as
          </p>

          <div className="grid grid-cols-2 gap-4">
            <button
              type="button"
              disabled={loading}
              onClick={() => {
                setRole("student");
                setMessage("");
              }}
              className={`rounded-xl border-2 p-4 text-center transition ${
                role === "student"
                  ? "border-blue-600 bg-blue-50 text-blue-700"
                  : "border-slate-200 text-slate-600"
              }`}
            >
              <div className="text-3xl">🎓</div>
              <div className="mt-2 font-bold">Student</div>
              <div className="mt-1 text-xs">Learn new skills</div>
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={() => {
                setRole("teacher");
                setMessage("");
              }}
              className={`rounded-xl border-2 p-4 text-center transition ${
                role === "teacher"
                  ? "border-blue-600 bg-blue-50 text-blue-700"
                  : "border-slate-200 text-slate-600"
              }`}
            >
              <div className="text-3xl">👨‍🏫</div>
              <div className="mt-2 font-bold">Teacher</div>
              <div className="mt-1 text-xs">Teach and inspire</div>
            </button>
          </div>
        </div>

        <form onSubmit={handleRegister} className="mt-6 space-y-5">
          <div>
            <label htmlFor="name" className="mb-2 block text-sm font-medium text-slate-700">
              Full Name
            </label>

            <input
              id="name"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Enter your full name"
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="email" className="mb-2 block text-sm font-medium text-slate-700">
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
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="password" className="mb-2 block text-sm font-medium text-slate-700">
              Password
            </label>

            <input
              id="password"
              type="password"
              minLength={6}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Create a password"
              autoComplete="new-password"
              className={inputClass}
            />
          </div>

          {role === "teacher" && (
            <>
              <div>
                <label htmlFor="specialization" className="mb-2 block text-sm font-medium text-slate-700">
                  Specialization
                </label>

                <input
                  id="specialization"
                  type="text"
                  required
                  value={specialization}
                  onChange={(e) => setSpecialization(e.target.value)}
                  placeholder="e.g. Python, Cloud Computing"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="qualification" className="mb-2 block text-sm font-medium text-slate-700">
                  Qualification
                </label>

                <input
                  id="qualification"
                  type="text"
                  required
                  value={qualification}
                  onChange={(e) => setQualification(e.target.value)}
                  placeholder="e.g. B.Tech, M.Tech, MCA"
                  className={inputClass}
                />
              </div>

              <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                Teacher accounts require email verification
                before accessing the Teacher Dashboard.
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-blue-600 p-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {loading
              ? "Submitting..."
              : role === "student"
              ? "Create Student Account"
              : "Create Teacher Account"}
          </button>
        </form>

        {message && (
          <div
            role="status"
            className={`mt-4 rounded-lg p-4 text-sm ${
              success
                ? "bg-green-100 text-green-800"
                : "bg-red-100 text-red-700"
            }`}
          >
            {message}
          </div>
        )}

        <p className="mt-6 text-center text-sm text-slate-600">
          Already have an account?{" "}
          <Link
            href="/login"
            className="font-semibold text-blue-600 hover:underline"
          >
            Login
          </Link>
        </p>

        <p className="mt-6 text-center text-xs text-slate-400">
          © 2026 EduCloud. All rights reserved.
        </p>
      </div>
    </main>
  );
}
