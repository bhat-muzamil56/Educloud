"use client";

import { useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

type Certificate = {
  certificate_number: string;
  course_title: string;
  issued_at: string;
};

export default function VerifyCertificatePage() {
  const [number, setNumber] = useState("");
  const [certificate, setCertificate] = useState<Certificate | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setCertificate(null);

    if (!number.trim()) {
      setError("Please enter a certificate number.");
      return;
    }

    setLoading(true);

    try {
      const { data, error } = await supabase.rpc(
        "verify_certificate",
        {
          p_certificate_number: number.trim().toUpperCase(),
        }
      );

      if (error) throw error;

      if (!data || data.length === 0) {
        setError("No valid certificate found. Please check the certificate number.");
      } else {
        setCertificate(data[0]);
      }
    } catch {
      setError("Verification failed. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
          <Link href="/" className="text-2xl font-bold text-blue-700">
            EduCloud
          </Link>

          <Link href="/" className="rounded-lg border px-5 py-2 text-sm">
            Back to Home
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-5 py-12">
        <section className="rounded-2xl bg-[#15234c] p-10 text-center text-white">
          <div className="mb-4 text-5xl">&#128737;</div>

          <p className="mb-3 text-xs font-semibold tracking-widest text-blue-200">
            EDUCLOUD DIGITAL CREDENTIALS
          </p>

          <h1 className="text-3xl font-bold">
            Certificate Verification
          </h1>

          <p className="mt-4 text-blue-100">
            Verify the authenticity of certificates issued by EduCloud.
          </p>
        </section>

        <form
          onSubmit={verify}
          className="mt-6 rounded-2xl border bg-white p-7 shadow-sm"
        >
          <label className="mb-3 block font-semibold">
            Certificate Number
          </label>

          <input
            value={number}
            onChange={(e) => setNumber(e.target.value)}
            placeholder="EDU-XXXXXXXXXXXXXXXX"
            className="w-full rounded-lg border border-slate-300 px-4 py-4 outline-none focus:border-blue-600"
            required
          />

          <p className="mt-3 text-sm text-slate-500">
            Enter the unique certificate number printed on your certificate.
          </p>

          <button
            type="submit"
            disabled={loading}
            className="mt-5 w-full rounded-lg bg-blue-700 px-5 py-4 font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
          >
            {loading ? "Verifying..." : "Verify Certificate"}
          </button>
        </form>

        {error && (
          <section className="mt-6 rounded-xl border border-red-200 bg-red-50 p-6 text-red-700">
            <h2 className="font-bold">Verification Unsuccessful</h2>
            <p className="mt-2">{error}</p>
          </section>
        )}

        {certificate && (
          <section className="mt-6 rounded-2xl border border-green-200 bg-white p-8 shadow-sm">
            <div className="text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-green-100 text-3xl text-green-700">
                &#10003;
              </div>

              <h2 className="mt-4 text-2xl font-bold text-green-700">
                Valid Certificate
              </h2>

              <p className="mt-2 text-slate-500">
                This certificate has been verified successfully.
              </p>
            </div>

            <div className="mt-7 space-y-5 rounded-xl bg-slate-50 p-6">
              <div>
                <p className="text-sm text-slate-500">Course</p>
                <p className="text-xl font-bold">
                  {certificate.course_title}
                </p>
              </div>

              <div>
                <p className="text-sm text-slate-500">Issued By</p>
                <p className="font-semibold">EduCloud</p>
              </div>

              <div>
                <p className="text-sm text-slate-500">Issue Date</p>
                <p className="font-semibold">
                  {certificate.issued_at
                    ? new Date(certificate.issued_at).toLocaleDateString("en-IN")
                    : "Not available"}
                </p>
              </div>

              <div>
                <p className="text-sm text-slate-500">Certificate ID</p>
                <p className="break-all font-mono text-sm">
                  {certificate.certificate_number}
                </p>
              </div>
            </div>
          </section>
        )}

        <footer className="mt-10 text-center text-sm text-slate-500">
          Secure certificate verification powered by Supabase Cloud Database.
          <p className="mt-2">EduCloud Digital Credential System</p>
        </footer>
      </main>
    </div>
  );
}
