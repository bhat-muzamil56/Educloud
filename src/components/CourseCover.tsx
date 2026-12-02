"use client";

import Image from "next/image";
import { useState } from "react";

export default function CourseCover({
  category,
  title,
}: {
  category: string | null;
  title: string;
}) {
  const c = (category || "").toLowerCase();
  const t = title.toLowerCase();

  let image = "programming";

  if (t.includes("python")) {
    image = "python";
  } else if (
    t.includes("artificial intelligence") ||
    t.includes("machine learning")
  ) {
    image = "ai";
  } else if (
    c.includes("cloud") ||
    t.includes("aws")
  ) {
    image = "cloud";
  } else if (c.includes("web")) {
    image = "web";
  } else if (
    c.includes("security") ||
    t.includes("networking")
  ) {
    image = "security";
  } else if (
    c.includes("database") ||
    t.includes("sql")
  ) {
    image = "database";
  } else if (c.includes("data")) {
    image = "data";
  }

  const [failed, setFailed] = useState(false);

  return (
    <div className="group relative h-44 overflow-hidden rounded-xl bg-gradient-to-br from-blue-950 to-blue-600">

      {!failed && (
        <Image
          src={`/images/courses/${image}.jpg`}
          alt={title}
          fill
          sizes="(max-width: 640px) 100vw, 350px"
          className="object-cover transition-transform duration-500 group-hover:scale-110"
          onError={() => setFailed(true)}
        />
      )}

      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/20 to-transparent" />

      <div className="absolute left-3 top-3 rounded-lg bg-white px-3 py-1 text-xs font-extrabold text-blue-700 shadow">
        EduCloud
      </div>

      <div className="absolute right-3 top-3 rounded-full bg-black/40 px-3 py-1 text-[10px] font-semibold text-white">
        ONLINE COURSE
      </div>

      <div className="absolute bottom-4 left-4 right-4 text-white">
        <p className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-blue-200">
          {category || "Technology"}
        </p>

        <h3 className="text-lg font-bold leading-tight">
          {title}
        </h3>
      </div>

    </div>
  );
}
