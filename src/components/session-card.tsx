import Link from "next/link";
import { pick, type Locale } from "@/lib/i18n";
import type { Attendee, Branch, Course, TrainingSession } from "@/lib/types";
import { Icon } from "./icons";

export const TZ = "Asia/Riyadh";
export const dayKey = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date(iso));
export const timeRange = (s: TrainingSession, locale: Locale) => {
  const f = new Intl.DateTimeFormat(locale, { timeZone: TZ, hour: "numeric", minute: "2-digit" });
  return `${f.format(new Date(s.starts_at))} – ${f.format(new Date(s.ends_at))}`;
};

export function SessionCard({ s, locale, attendees, mine, courses, branches }: {
  s: TrainingSession; locale: Locale; attendees: Attendee[]; mine?: Attendee; courses: Course[]; branches: Branch[];
}) {
  const course = courses.find((c) => c.id === s.course_id), branch = branches.find((b) => b.id === s.branch_id);
  const d = new Date(s.starts_at);
  const n = attendees.filter((a) => a.session_id === s.id).length;
  return (
    <Link href={`/${locale}/sessions/${s.id}`} className="card group flex items-stretch gap-4 transition hover:-translate-y-0.5 hover:shadow-lg">
      <div className="grid w-16 shrink-0 place-items-center rounded-2xl bg-navy py-2 text-center text-white">
        <div><p className="text-xs uppercase text-white/70">{new Intl.DateTimeFormat(locale, { timeZone: TZ, month: "short" }).format(d)}</p>
          <p className="text-2xl font-bold leading-none"><bdi>{new Intl.DateTimeFormat("en", { timeZone: TZ, day: "numeric" }).format(d)}</bdi></p></div>
      </div>
      <div className="min-w-0 flex-1 space-y-1">
        <p className="font-bold">{pick(locale, s.title_ar, s.title_en)}</p>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-600">
          <span className="inline-flex items-center gap-1"><Icon name="clock" className="size-4" /><bdi>{timeRange(s, locale)}</bdi></span>
          {(s.location || branch) && <span className="inline-flex items-center gap-1"><Icon name="pin" className="size-4" />{[s.location, branch && pick(locale, branch.name_ar, branch.name_en)].filter(Boolean).join(" · ")}</span>}
          {course && <span className="inline-flex items-center gap-1"><Icon name="book" className="size-4" />{pick(locale, course.title_ar, course.title_en)}</span>}
        </p>
      </div>
      <div className="flex flex-col items-end justify-center gap-1 text-sm">
        {mine && <span className={`badge ${mine.status === "attended" ? "bg-green-100 text-royal" : mine.status === "absent" ? "bg-red-100 text-red-800" : "bg-milk"}`}>{mine.status}</span>}
        <span className="inline-flex items-center gap-1 text-slate-500"><Icon name="users" className="size-4" /><bdi>{n}{s.capacity ? ` / ${s.capacity}` : ""}</bdi></span>
      </div>
    </Link>
  );
}

