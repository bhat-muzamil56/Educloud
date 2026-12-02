"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type Application = {
  id: string;
  full_name: string;
  email: string;
  specialization: string;
  qualification: string;
  status: "pending" | "approved" | "rejected";
  created_at: string;
};

export default function AdminDashboardPage() {
  const router = useRouter();

  const [adminName, setAdminName] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function loadApplications() {
    const { data, error } = await supabase
      .from("teacher_applications")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) throw error;

    setApplications(data ?? []);
  }

  useEffect(() => {
    async function initialize() {
      try {
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError || !user) {
          router.replace("/login");
          return;
        }

        const { data: admin, error: adminError } =
          await supabase
            .from("admins")
            .select("id, full_name")
            .eq("user_id", user.id)
            .maybeSingle();

        if (adminError) throw adminError;

        if (!admin) {
          throw new Error(
            "Access denied. Administrator account required."
          );
        }

        setAdminName(admin.full_name);
        setIsAdmin(true);

        await loadApplications();
      } catch (err) {
        setError(
          (err as { message?: string })?.message ??
            "Unable to load administrator dashboard."
        );
      } finally {
        setLoading(false);
      }
    }

    void initialize();
  }, [router]);

  async function reviewApplication(
    id: string,
    action: "approve" | "reject"
  ) {
    if (!isAdmin || busy) return;

    if (!window.confirm(`Are you sure you want to ${action} this application?`)) {
      return;
    }

    setBusy(true);
    setError("");
    setMessage("");

    try {
      const functionName =
        action === "approve"
          ? "approve_teacher_application"
          : "reject_teacher_application";

      const { error } = await supabase.rpc(functionName, {
        application_id: id,
      });

      if (error) throw error;

      setMessage(
        action === "approve"
          ? "Teacher application approved successfully!"
          : "Teacher application rejected successfully."
      );

      await loadApplications();
    } catch (err) {
      setError(
        (err as { message?: string })?.message ??
          "Unable to review application."
      );
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    const { error } = await supabase.auth.signOut();

    if (error) {
      setError(error.message);
      return;
    }

    router.replace("/login");
  }

  const pending = applications.filter(
    (item) => item.status === "pending"
  ).length;

  const approved = applications.filter(
    (item) => item.status === "approved"
  ).length;

  const rejected = applications.filter(
    (item) => item.status === "rejected"
  ).length;

  const stats = [
    {
      title: "Total Applications",
      value: applications.length,
      icon: "📋",
    },
    {
      title: "Pending Applications",
      value: pending,
      icon: "⏳",
    },
    {
      title: "Approved Applications",
      value: approved,
      icon: "✅",
    },
    {
      title: "Rejected Applications",
      value: rejected,
      icon: "❌",
    },
  ];

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900">
      <div className="mx-auto max-w-7xl">

        <header className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-white p-6 shadow">
          <div>
            <h1 className="text-3xl font-bold text-blue-600">
              EduCloud Admin Dashboard
            </h1>

            <p className="mt-2 text-slate-600">
              Manage teacher applications and platform access.
            </p>
          </div>

          <div className="flex gap-3">
            <button
              onClick={() => router.push("/")}
              className="rounded-lg bg-slate-800 px-5 py-3 text-white"
            >
              Home
            </button>

            <button
              onClick={logout}
              className="rounded-lg bg-red-600 px-5 py-3 text-white hover:bg-red-700"
            >
              Logout
            </button>
          </div>
        </header>

        {error && (
          <p
            role="alert"
            className="mt-6 rounded-lg bg-red-100 p-4 text-red-700"
          >
            {error}
          </p>
        )}

        {message && (
          <p
            role="status"
            className="mt-6 rounded-lg bg-green-100 p-4 text-green-800"
          >
            {message}
          </p>
        )}

        {loading ? (
          <p className="mt-10 text-center text-slate-600">
            Loading administrator dashboard...
          </p>
        ) : isAdmin ? (
          <>
            <section className="mt-8 rounded-xl bg-blue-600 p-6 text-white">
              <h2 className="text-2xl font-bold">
                Welcome, {adminName}! 👋
              </h2>

              <p className="mt-2">
                Monitor and manage your EduCloud platform.
              </p>
            </section>

            <section className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {stats.map((stat) => (
                <div
                  key={stat.title}
                  className="rounded-xl bg-white p-6 shadow"
                >
                  <div className="text-3xl">{stat.icon}</div>

                  <p className="mt-4 text-sm text-slate-600">
                    {stat.title}
                  </p>

                  <p className="mt-2 text-3xl font-bold">
                    {stat.value}
                  </p>
                </div>
              ))}
            </section>

            <section className="mt-8 rounded-xl bg-white p-6 shadow">
              <h2 className="text-2xl font-bold">
                Teacher Applications
              </h2>

              <p className="mt-2 text-slate-600">
                Review and approve qualified teacher applicants.
              </p>

              {applications.length === 0 ? (
                <div className="mt-6 rounded-xl border border-dashed border-slate-300 p-10 text-center">
                  <div className="text-4xl">📭</div>

                  <h3 className="mt-4 font-bold">
                    No teacher applications yet
                  </h3>

                  <p className="mt-2 text-sm text-slate-500">
                    New teacher applications will appear here.
                  </p>
                </div>
              ) : (
                <div className="mt-6 grid gap-5 md:grid-cols-2">
                  {applications.map((application) => (
                    <article
                      key={application.id}
                      className="rounded-xl border border-slate-200 p-5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-xl font-bold">
                          {application.full_name}
                        </h3>

                        <span
                          className={`rounded-full px-3 py-1 text-xs font-semibold ${
                            application.status === "approved"
                              ? "bg-green-100 text-green-700"
                              : application.status === "rejected"
                              ? "bg-red-100 text-red-700"
                              : "bg-amber-100 text-amber-700"
                          }`}
                        >
                          {application.status.toUpperCase()}
                        </span>
                      </div>

                      <p className="mt-3 text-sm text-slate-600">
                        {application.email}
                      </p>

                      <p className="mt-4">
                        <strong>Specialization:</strong>{" "}
                        {application.specialization}
                      </p>

                      <p className="mt-2">
                        <strong>Qualification:</strong>{" "}
                        {application.qualification}
                      </p>

                      <p className="mt-3 text-xs text-slate-500">
                        Applied:{" "}
                        {new Date(
                          application.created_at
                        ).toLocaleDateString()}
                      </p>

                      {application.status === "pending" && (
                        <div className="mt-5 grid grid-cols-2 gap-3">
                          <button
                            disabled={busy}
                            onClick={() =>
                              reviewApplication(
                                application.id,
                                "approve"
                              )
                            }
                            className="rounded-lg bg-green-600 px-4 py-3 font-semibold text-white hover:bg-green-700 disabled:opacity-50"
                          >
                            Approve
                          </button>

                          <button
                            disabled={busy}
                            onClick={() =>
                              reviewApplication(
                                application.id,
                                "reject"
                              )
                            }
                            className="rounded-lg bg-red-600 px-4 py-3 font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                          >
                            Reject
                          </button>
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </section>
          </>
        ) : null}
      </div>
    </main>
  );
}