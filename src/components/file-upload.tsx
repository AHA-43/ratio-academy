"use client";
import { createBrowserClient } from "@supabase/ssr";
import { useState } from "react";
import { Icon } from "./icons";

const ACCEPT = "application/pdf,video/mp4,video/webm,image/png,image/jpeg,image/webp";
const MAX = 50 * 1024 * 1024;

/** Uploads straight from the browser to the private lesson-files bucket, then hands the path to the form. */
export function FileUpload({ courseId, enabled, labels }: {
  courseId: string; enabled: boolean;
  labels: { choose: string; uploading: string; done: string; tooBig: string; failed: string; demo: string };
}) {
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  const [msg, setMsg] = useState("");
  const [path, setPath] = useState("");
  if (!enabled) return <p className="rounded-xl bg-milk p-3 text-sm text-slate-600">{labels.demo}</p>;
  return (
    <div className="space-y-2">
      <input type="hidden" name="file_path" value={path} />
      <label className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl border-2 border-dashed px-4 transition ${state === "done" ? "border-royal bg-green-50" : "border-line hover:border-navy hover:bg-milk"}`}>
        <Icon name={state === "done" ? "check" : "upload"} className={state === "done" ? "text-royal" : ""} />
        <span className="min-w-0 flex-1 truncate">{state === "busy" ? labels.uploading : state === "done" ? `${labels.done}: ${msg}` : labels.choose}</span>
        {state === "busy" && <span className="size-5 animate-spin rounded-full border-2 border-navy border-t-transparent" />}
        <input type="file" accept={ACCEPT} className="sr-only" disabled={state === "busy"} onChange={async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          if (file.size > MAX) { setState("error"); setMsg(labels.tooBig); return; }
          setState("busy");
          const safe = file.name.replace(/[^A-Za-z0-9._-]+/g, "_").slice(-80) || "file";
          const p = `lessons/${courseId}/${Date.now()}-${safe}`;
          const sb = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
          const { error } = await sb.storage.from("lesson-files").upload(p, file, { contentType: file.type, upsert: false });
          if (error) { setState("error"); setMsg(labels.failed); return; }
          setPath(p); setMsg(file.name); setState("done");
        }} />
      </label>
      {state === "error" && <p className="text-sm font-semibold text-red-700" role="alert">{msg}</p>}
    </div>
  );
}
