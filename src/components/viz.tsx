import type { ReactNode } from "react";

/** Circular gauge with a tick at the pass mark. Decorative: the value is also printed as text. */
export function Ring({ value, pass, size = 120, stroke = 10, tone = "light", children }: {
  value: number | null; pass?: number; size?: number; stroke?: number; tone?: "light" | "dark"; children?: ReactNode;
}) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, v = Math.max(0, Math.min(100, value ?? 0));
  const ok = value !== null && pass !== undefined && value >= pass;
  const color = value === null ? (tone === "dark" ? "#ffffff55" : "#cbd5e1") : pass === undefined ? "#7584f7" : ok ? (tone === "dark" ? "#7ee2a0" : "#234e31") : tone === "dark" ? "#ff9d8f" : "#b42318";
  const track = tone === "dark" ? "#ffffff26" : "#e4ded4";
  const to = c * (1 - v / 100);
  const a = ((pass ?? 0) / 100) * 2 * Math.PI - Math.PI / 2;
  return (
    <div className="relative inline-grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        {value !== null && (
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
            strokeDasharray={c} strokeDashoffset={to} className="animate-draw" style={{ ["--full" as string]: c, ["--to" as string]: to }} />
        )}
      </svg>
      {pass !== undefined && (
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden className="absolute inset-0">
          <line x1={size / 2 + (r - stroke * 0.9) * Math.cos(a)} y1={size / 2 + (r - stroke * 0.9) * Math.sin(a)}
            x2={size / 2 + (r + stroke * 0.9) * Math.cos(a)} y2={size / 2 + (r + stroke * 0.9) * Math.sin(a)}
            stroke={tone === "dark" ? "#fff" : "#07014f"} strokeWidth={2} strokeLinecap="round" />
        </svg>
      )}
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
}

/** One dot per course day: done, today, or still ahead. */
export function Journey({ day, days, label }: { day: number; days: number; label: string }) {
  if (days > 42) {
    return <div role="img" aria-label={label} className="h-2 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-corn" style={{ width: `${Math.min(100, (day / days) * 100)}%` }} /></div>;
  }
  return (
    <ol role="img" aria-label={label} className="flex flex-wrap gap-1.5">
      {Array.from({ length: days }, (_, i) => {
        const n = i + 1;
        const cls = n < day ? "bg-royal" : n === day ? "bg-corn animate-pulse-ring" : "bg-line";
        return <li key={n} className={`grid size-6 place-items-center rounded-full text-[10px] font-bold ${cls} ${n <= day ? "text-white" : "text-slate-500"}`}><bdi>{n}</bdi></li>;
      })}
    </ol>
  );
}

/** Radar over the domains A–H; a null value is drawn at the centre and listed as not assessed. */
export function Radar({ values, size = 280 }: { values: Record<string, number | null>; size?: number }) {
  const keys = Object.keys(values).sort(), n = keys.length, c = size / 2, R = size / 2 - 38;
  const pt = (i: number, f: number) => [c + R * f * Math.sin((2 * Math.PI * i) / n), c - R * f * Math.cos((2 * Math.PI * i) / n)] as const;
  const poly = (f: (i: number) => number) => keys.map((_, i) => pt(i, f(i)).join(",")).join(" ");
  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="mx-auto w-full max-w-xs" role="img" aria-label={keys.map((k) => `${k}: ${values[k] ?? "-"}`).join(", ")}>
      {[0.25, 0.5, 0.75, 1].map((f) => <polygon key={f} points={poly(() => f)} fill="none" stroke="#e4ded4" />)}
      {keys.map((k, i) => <line key={k} x1={c} y1={c} x2={pt(i, 1)[0]} y2={pt(i, 1)[1]} stroke="#e4ded4" />)}
      <polygon points={poly((i) => (values[keys[i]] ?? 0) / 100)} fill="#7584f7" fillOpacity={0.3} stroke="#07014f" strokeWidth={2} strokeLinejoin="round" className="rise" />
      {keys.map((k, i) => {
        const [x, y] = pt(i, 1.16), v = values[k];
        return (
          <g key={k}>
            {v !== null && <circle cx={pt(i, v / 100)[0]} cy={pt(i, v / 100)[1]} r={3.5} fill="#07014f" />}
            <text x={x} y={y} textAnchor="middle" dominantBaseline="middle" className="fill-navy text-[13px] font-bold">{k}</text>
          </g>
        );
      })}
    </svg>
  );
}

/** Stacked horizontal bar from labelled parts. */
export function Segments({ parts }: { parts: { label: string; n: number; cls: string }[] }) {
  const total = parts.reduce((a, p) => a + p.n, 0);
  return (
    <div>
      <div className="flex h-3 overflow-hidden rounded-full bg-line" role="img" aria-label={parts.map((p) => `${p.label}: ${p.n}`).join(", ")}>
        {total > 0 && parts.map((p) => <div key={p.label} className={p.cls} style={{ width: `${(p.n / total) * 100}%` }} />)}
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {parts.map((p) => <li key={p.label} className="flex items-center gap-2"><span className={`size-2.5 rounded-full ${p.cls}`} />{p.label} <bdi className="font-bold">{p.n}</bdi></li>)}
      </ul>
    </div>
  );
}
