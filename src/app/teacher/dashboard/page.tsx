"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import CourseCover from "@/components/CourseCover";
import { supabase } from "@/lib/supabase";

type Course = { id: string; title: string; description: string | null; level: string | null; category: string | null; is_published: boolean };
function errorText(e: unknown) { return typeof e === "object" && e !== null && "message" in e ? String(e.message) : "Unable to load dashboard."; }
export default function TeacherDashboardPage() {
 const router = useRouter();
 const [courses,setCourses] = useState<Course[]>([]);
 const [name,setName] = useState("Teacher");
 const [students,setStudents] = useState<number|null>(null);
 const [lessons,setLessons] = useState<number|null>(null);
 const [storage,setStorage] = useState<{pdf:number;video:number;bytes:number}|null>(null);
 const [verified,setVerified] = useState(false);
 const [loading,setLoading] = useState(true);
 const [error,setError] = useState("");
 const [storageError,setStorageError] = useState("");
 const [sessionVersion,setSessionVersion] = useState(0);
 useEffect(()=>{ const {data:{subscription}}=supabase.auth.onAuthStateChange((event)=>{if(event==="SIGNED_OUT" || event==="SIGNED_IN"){setVerified(false);setLoading(true);setCourses([]);setSessionVersion(v=>v+1);}});return ()=>subscription.unsubscribe();},[]);
 useEffect(()=>{
 let active=true;
 setVerified(false);setLoading(true);setCourses([]);setStudents(null);setLessons(null);setStorage(null);setError("");setStorageError("");
 async function load(){try{
 const {data:{user},error:authError}=await supabase.auth.getUser();
 if(!active)return;
 if(authError||!user){router.replace("/login");return;}
 const {data:teacher,error:teacherError}=await supabase.from("teachers").select("id").eq("user_id",user.id).maybeSingle();
 if(teacherError)throw teacherError;
 if(!teacher)throw new Error("Teacher account not found. Please sign in with an approved teacher account.");
 if(!active)return;
 setName(String(user.user_metadata?.full_name || user.email || "Teacher"));setVerified(true);
 const {data,error:courseError}=await supabase.from("courses").select("id,title,description,level,category,is_published").eq("teacher_id",teacher.id).order("title");
 if(courseError)throw courseError;
 const rows:Course[]=data??[];if(!active)return;setCourses(rows);
 const ids=rows.map(c=>c.id);
 if(!ids.length){setStudents(0);setLessons(0);setStorage({pdf:0,video:0,bytes:0});return;}
 const [enroll,lesson]=await Promise.all([supabase.from("enrollments").select("student_id").in("course_id",ids),supabase.from("lessons").select("id",{count:"exact",head:true}).in("course_id",ids)]);
 if(!active)return;
 if(!enroll.error)setStudents(new Set((enroll.data??[]).map(e=>e.student_id)).size);
 if(!lesson.error)setLessons(lesson.count??0);
 if(enroll.error||lesson.error)setError(errorText(enroll.error||lesson.error));
 setLoading(false);
 try{
 const totals={pdf:0,video:0,bytes:0};
 for(const bucket of ["course-pdfs","course-videos"] as const){
 for(const id of ids){
 const folders=[id];
 while(folders.length){if(!active)return;const folder=folders.pop()!;let offset=0;
 while(true){const {data:files,error:listError}=await supabase.storage.from(bucket).list(folder,{limit:100,offset,sortBy:{column:"name",order:"asc"}});if(listError)throw listError;
 for(const file of files??[]){if(!file.id){folders.push(`${folder}/${file.name}`);continue;}if(bucket==="course-pdfs")totals.pdf++;else totals.video++;totals.bytes+=Number(file.metadata?.size??0)||0;}
 if(!files||files.length<100)break;offset+=100;
 }
 }
 }
 }
 if(active)setStorage(totals);
 }catch(e){if(active)setStorageError(errorText(e));}
 }catch(e){if(active)setError(errorText(e));}finally{if(active)setLoading(false);}}
 void load();return()=>{active=false;};
 },[router,sessionVersion]);
 async function logout(){const {error:e}=await supabase.auth.signOut();if(e){setError(e.message);return;}setVerified(false);setCourses([]);router.replace("/login");}
 const stats=[{label:"My courses",value:courses.length},{label:"Published courses",value:courses.filter(c=>c.is_published).length},{label:"Total students",value:students??"—"},{label:"Total lessons",value:lessons??"—"}];
 return <main className="min-h-screen bg-slate-50 text-slate-900"><header className="border-b bg-white"><nav className="mx-auto flex max-w-7xl flex-wrap items-center gap-5 px-6 py-5"><Link href="/" className="text-2xl font-extrabold text-blue-700">EduCloud</Link><span className="text-sm text-slate-600">Teacher workspace</span><button onClick={logout} className="ml-auto rounded-lg border px-4 py-2 font-semibold">Logout</button></nav></header><div className="mx-auto max-w-7xl space-y-6 px-6 py-8">
 {error&&<p role="alert" className="rounded-xl bg-red-100 p-4 text-red-800">{error}</p>}
 {loading?<p>Loading teacher dashboard...</p>:!verified?<section className="rounded-xl border bg-white p-8"><h1 className="text-2xl font-bold">Teacher access required</h1><p className="my-4">Sign out and use your approved teacher account.</p><button onClick={logout} className="rounded-lg bg-blue-700 px-5 py-3 text-white">Sign out and log in</button><Link href="/dashboard" className="ml-4 text-blue-700">Student dashboard</Link></section>:<>
 <section className="rounded-2xl bg-blue-950 p-8 text-white"><p className="text-xs font-semibold tracking-widest text-blue-200">YOUR TEACHING SPACE</p><h1 className="mt-3 text-3xl font-bold">Welcome, {name}!</h1><p className="mt-3 text-blue-100">Manage your courses, learners and cloud resources.</p><Link href="/teacher/courses" className="mt-6 inline-block rounded-lg bg-white px-5 py-3 font-semibold text-blue-900">Manage courses →</Link></section>
 <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{stats.map(s=><div key={s.label} className="rounded-xl border bg-white p-6 shadow-sm"><p className="text-slate-600">{s.label}</p><p className="mt-3 text-3xl font-bold">{s.value}</p></div>)}</div>
 <section className="rounded-2xl border bg-white p-6"><h2 className="text-xl font-bold">Cloud storage</h2><p className="mt-2 text-sm text-slate-600">Supabase Storage · resources visible in your course folders</p>{storage?<div className="mt-4 grid gap-4 sm:grid-cols-3">{[{label:"PDF files",value:storage.pdf},{label:"Video files",value:storage.video},{label:"Visible storage used",value:`${(storage.bytes/1048576).toFixed(2)} MB`}].map(s=><div key={s.label} className="rounded-xl bg-slate-50 p-4"><p className="text-sm text-slate-600">{s.label}</p><p className="mt-2 text-2xl font-bold">{s.value}</p></div>)}</div>:<p className="mt-4 text-sm text-slate-600">{storageError?`Storage statistics unavailable: ${storageError}`:"Checking cloud resources…"}</p>}</section>
 <section className="rounded-2xl border bg-white p-6"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-bold">Course management</h2><Link href="/teacher/courses" className="font-semibold text-blue-700">Manage courses →</Link></div>{!courses.length?<p className="mt-5 text-slate-600">No courses available.</p>:<div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{courses.map(c=><article key={c.id} className="flex flex-col rounded-xl border p-3"><CourseCover category={c.category} title={c.title}/><div className="flex flex-1 flex-col p-3"><p className={c.is_published?"text-sm font-semibold text-emerald-700":"text-sm font-semibold text-slate-500"}>{c.is_published?"Published":"Unpublished"}</p><h3 className="mt-2 text-lg font-bold">{c.title}</h3><p className="my-2 line-clamp-3 text-sm text-slate-600">{c.description||"No description available."}</p><p className="mb-4 text-sm text-blue-700">{c.level||"Beginner"}</p><Link href={`/teacher/courses/${c.id}/lessons`} className="mt-auto rounded-lg bg-blue-700 p-3 text-center font-semibold text-white">Manage Lessons</Link></div></article>)}</div>}</section></>}
 </div></main>;
}
