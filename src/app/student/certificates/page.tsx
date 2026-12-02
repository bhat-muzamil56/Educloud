"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { jsPDF } from "jspdf";

type Course = {
  id: string;
  title: string;
};

type Certificate = {
  id: string;
  course_id: string;
  certificate_number: string;
  issued_at: string;
};

export default function CertificatesPage() {
  const router = useRouter();

  const [studentName, setStudentName] = useState("");
  const [courses, setCourses] = useState<Course[]>([]);
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [selected, setSelected] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function loadData() {
    setLoading(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();

      if (!user) {
        router.replace("/login");
        return;
      }

      const { data: student, error: studentError } = await supabase
        .from("students")
        .select("id, full_name")
        .eq("user_id", user.id)
        .single();

      if (studentError || !student) {
        throw new Error("Student profile not found.");
      }

      setStudentName(student.full_name || "Student");

      const { data: enrollments, error: enrollmentError } = await supabase
        .from("enrollments")
        .select("course_id")
        .eq("student_id", student.id);

      if (enrollmentError) throw enrollmentError;

      const { data: records, error: certificateError } = await supabase
        .from("certificates")
        .select("id, course_id, certificate_number, issued_at")
        .eq("student_id", student.id)
        .order("issued_at", { ascending: false });

      if (certificateError) throw certificateError;

      setCertificates(records || []);

      const ids = Array.from(new Set([
        ...(enrollments || []).map(e => e.course_id),
        ...(records || []).map(c => c.course_id)
      ]));

      if (ids.length > 0) {
        const { data, error: courseError } = await supabase
          .from("courses")
          .select("id, title")
          .in("id", ids);

        if (courseError) throw courseError;

        setCourses(data || []);
      } else {
        setCourses([]);
      }

    } catch (err) {
      setError((err as { message?: string }).message || "Unable to load certificates.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function claimCertificate() {
    if (!selected || busy) return;

    setBusy(true);
    setMessage("");
    setError("");

    try {
      const { error: claimError } = await supabase.rpc(
        "issue_course_certificate",
        { p_course_id: selected }
      );

      if (claimError) throw claimError;

      setMessage("Your certificate is ready!");
      await loadData();

    } catch (err) {
      setError((err as { message?: string }).message || "Unable to issue certificate.");
    } finally {
      setBusy(false);
    }
  }

  function courseTitle(id: string) {
    return courses.find(c => c.id === id)?.title || "Completed Course";
  }

  function downloadCertificate(cert: Certificate) {
    const doc = new jsPDF({
      orientation: "landscape",
      unit: "mm",
      format: "a4"
    });

    const w = 297;
    const h = 210;

    doc.setFillColor(255, 254, 249);
    doc.rect(0, 0, w, h, "F");

    doc.setDrawColor(23, 37, 84);
    doc.setLineWidth(3);
    doc.rect(6, 6, w - 12, h - 12);

    doc.setDrawColor(185, 154, 81);
    doc.setLineWidth(0.7);
    doc.rect(11, 11, w - 22, h - 22);

    doc.setFillColor(23, 37, 84);
    doc.triangle(6, 6, 65, 6, 6, 65, "F");
    doc.triangle(291, 204, 232, 204, 291, 145, "F");

    doc.setTextColor(29, 78, 216);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(24);
    doc.text("EduCloud", w / 2, 30, { align: "center" });

    doc.setTextColor(23, 37, 84);
    doc.setFont("times", "bold");
    doc.setFontSize(34);
    doc.text("CERTIFICATE OF COMPLETION", w / 2, 53, { align: "center" });

    doc.setFont("helvetica", "normal");
    doc.setFontSize(13);
    doc.text("This certificate is proudly presented to", w / 2, 72, { align: "center" });

    doc.setFont("times", "bold");
    doc.setFontSize(28);
    doc.text(studentName, w / 2, 92, {
      align: "center",
      maxWidth: 240
    });

    doc.setDrawColor(185, 154, 81);
    doc.line(65, 104, 232, 104);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(13);
    doc.text("For successfully completing the course", w / 2, 117, { align: "center" });

    doc.setFont("helvetica", "bold");
    doc.setFontSize(21);
    doc.text(courseTitle(cert.course_id), w / 2, 132, {
      align: "center",
      maxWidth: 240
    });

    doc.setFillColor(185, 154, 81);
    doc.circle(w / 2, 163, 14, "F");

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(11);
    doc.text("EDU", w / 2, 164, { align: "center" });

    doc.setTextColor(23, 37, 84);
    doc.setFontSize(10);
    doc.text("EduCloud Learning Platform", 25, 168);
    doc.text(
      "Issued: " + new Date(cert.issued_at).toLocaleDateString("en-IN"),
      272, 168, { align: "right" }
    );

    doc.setFontSize(9);
    doc.text(
      "Certificate ID: " + cert.certificate_number,
      w / 2, 188, { align: "center" }
    );

    doc.save("EduCloud-" + cert.certificate_number + ".pdf");
  }

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">

      <header className="border-b bg-white px-6 py-5">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <h1 className="text-2xl font-bold text-blue-700">EduCloud</h1>
          <a href="/dashboard" className="rounded-lg border px-5 py-2">
            My Learning
          </a>
        </div>
      </header>

      <div className="mx-auto max-w-6xl space-y-8 px-5 py-8">

        <section className="rounded-2xl bg-[#16234f] p-8 text-white">
          <p className="text-sm uppercase tracking-widest">
            Student Achievements
          </p>
          <h2 className="mt-3 text-4xl font-bold">My Certificates</h2>
          <p className="mt-3 text-blue-100">
            Celebrate your achievements and download your course certificates.
          </p>
        </section>

        <div className="grid gap-5 md:grid-cols-2">
          <div className="rounded-xl border bg-white p-6 shadow-sm">
            <p className="text-slate-600">Certificates Earned</p>
            <p className="mt-2 text-4xl font-bold text-blue-700">
              {certificates.length}
            </p>
          </div>

          <div className="rounded-xl border bg-white p-6 shadow-sm">
            <p className="text-slate-600">Certificate Issuer</p>
            <p className="mt-2 text-2xl font-bold">EduCloud</p>
            <p className="mt-1 text-sm text-slate-500">
              Cloud-based certificate records
            </p>
          </div>
        </div>

        {message && (
          <div className="rounded-xl bg-green-100 p-4 text-green-800">
            {message}
          </div>
        )}

        {error && (
          <div role="alert" className="rounded-xl bg-red-100 p-4 text-red-800">
            {error}
          </div>
        )}

        <section className="rounded-2xl border bg-white p-6">
          <h2 className="text-2xl font-bold">Claim Certificate</h2>

          <p className="mb-5 mt-2 text-slate-600">
            Select a course and claim your certificate if you meet its
            completion requirements.
          </p>

          <select
            value={selected}
            onChange={e => setSelected(e.target.value)}
            className="w-full rounded-lg border bg-white p-3"
          >
            <option value="">Select your course</option>
            {courses.map(course => (
              <option key={course.id} value={course.id}>
                {course.title}
              </option>
            ))}
          </select>

          <button
            disabled={!selected || busy || loading}
            onClick={claimCertificate}
            className="mt-4 rounded-lg bg-blue-700 px-6 py-3 font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
          >
            {busy ? "Checking eligibility..." : "Claim Certificate"}
          </button>
        </section>

        <h2 className="text-2xl font-bold">Earned Certificates</h2>

        {loading ? (
          <p>Loading certificates...</p>
        ) : certificates.length === 0 ? (
          <div className="rounded-xl border bg-white p-10 text-center">
            <h3 className="text-xl font-semibold">No certificates yet</h3>
            <p className="mt-2 text-slate-500">
              Complete your course to earn your first certificate.
            </p>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2">
            {certificates.map(cert => (
              <article key={cert.id} className="rounded-2xl border bg-white p-5 shadow-sm">

                <div className="border-4 border-[#16234f] bg-amber-50 p-3">
                  <div className="border border-amber-500 p-6 text-center">

                    <p className="text-xl font-bold text-blue-700">EduCloud</p>

                    <h3 className="mt-4 font-serif text-2xl font-bold">
                      Certificate of Completion
                    </h3>

                    <p className="mt-4 text-sm text-slate-500">
                      Proudly presented to
                    </p>

                    <p className="mt-2 font-serif text-2xl font-bold">
                      {studentName}
                    </p>

                    <p className="mt-4 text-sm">For completing</p>

                    <p className="mt-2 text-lg font-semibold">
                      {courseTitle(cert.course_id)}
                    </p>

                    <div className="mx-auto my-5 flex h-14 w-14 items-center justify-center rounded-full bg-amber-600 font-bold text-white">
                      EDU
                    </div>

                    <p className="break-all text-xs text-slate-500">
                      {cert.certificate_number}
                    </p>

                  </div>
                </div>

                <p className="mt-4 text-sm text-slate-500">
                  Issued: {new Date(cert.issued_at).toLocaleDateString("en-IN")}
                </p>

                <button
                  onClick={() => downloadCertificate(cert)}
                  className="mt-4 w-full rounded-lg bg-blue-700 py-3 font-semibold text-white hover:bg-blue-800"
                >
                  Download Certificate PDF
                </button>

              </article>
            ))}
          </div>
        )}

        <footer className="text-center text-sm text-slate-500">
          EduCloud | Powered by Supabase Cloud Database
        </footer>

      </div>
    </main>
  );
}
