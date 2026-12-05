import { Icon, type IconName } from "./icons";
import { dicts, type Locale } from "@/lib/i18n";

/** Milestones computed from the trainee's own activity; locked ones stay visible as goals. */
export function Achievements({ locale, lessons, coursesDone, attended, ready, certified }: {
  locale: Locale; lessons: number; coursesDone: number; attended: number; ready: boolean; certified: boolean;
}) {
  const t = dicts[locale];
  const list: [string, IconName, boolean, string][] = [
    [t.achFirstLesson, "book", lessons >= 1, "from-corn to-[#4b5be0]"],
    [t.achFiveLessons, "flame", lessons >= 5, "from-camel to-[#8a4a2c]"],
    [t.achCourse, "trophy", coursesDone >= 1, "from-violet to-[#7a55a8]"],
    [t.achSession, "calendar", attended >= 1, "from-navy to-[#2a2fa8]"],
    [t.achReady, "spark", ready, "from-royal to-[#14301e]"],
    [t.achCertificate, "award", certified, "from-camel to-[#2d1919]"],
  ];
  const earned = list.filter((x) => x[2]).length;
  return (
    <section className="card reveal space-y-4">
      <div className="flex items-center gap-3">
        <h2 className="flex items-center gap-2 text-xl font-bold"><Icon name="trophy" className="text-camel" />{t.achievements}</h2>
        <bdi className="tabular ms-auto rounded-full bg-milk px-3 py-1 text-sm font-bold">{earned} / {list.length}</bdi>
      </div>
      <ul className="grid grid-cols-3 gap-3 sm:grid-cols-6">
        {list.map(([label, icon, on, tone], i) => (
          <li key={label} className="rise flex flex-col items-center gap-2 text-center" style={{ ["--i" as string]: i }}>
            <span className={`relative grid size-16 place-items-center rounded-full transition duration-300 ${on ? `bg-linear-to-br ${tone} text-white shadow-lg shadow-navy/20 hover:scale-110 hover:-rotate-6` : "bg-milk text-slate-400"}`}>
              <Icon name={icon} className="size-7" />
              {on && <span className="absolute -end-0.5 -bottom-0.5 grid size-6 place-items-center rounded-full bg-white text-royal shadow"><Icon name="check" className="size-3.5" /></span>}
            </span>
            <span className={`text-xs leading-tight font-semibold ${on ? "" : "text-slate-400"}`}>{label}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
