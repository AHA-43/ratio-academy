"use client";
import { useEffect, useRef, useState } from "react";
import { Icon } from "./icons";

/** Sticky progress bar for a long form of radio groups: counts answered groups live and holds the submit button. */
export function QuizBar({ total, prefix, label, submit }: { total: number; prefix: string; label: string; submit: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    const form = ref.current?.closest("form");
    if (!form) return;
    const count = () => {
      const names = new Set<string>();
      form.querySelectorAll<HTMLInputElement>(`input[type=radio][name^="${prefix}"]:checked`).forEach((i) => names.add(i.name));
      setN(names.size);
    };
    count();
    form.addEventListener("change", count);
    return () => form.removeEventListener("change", count);
  }, [prefix]);
  const pct = total ? Math.round((100 * n) / total) : 0, done = total > 0 && n >= total;
  return (
    <div ref={ref} className="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-20 lg:bottom-4">
      <div className="flex items-center gap-4 rounded-3xl border border-line bg-white/95 p-3 ps-5 shadow-2xl shadow-navy/15 backdrop-blur">
        <div className="min-w-0 flex-1 space-y-1.5">
          <p className="flex items-center justify-between text-sm font-semibold"><span>{label}</span><bdi className="tabular">{n} / {total}</bdi></p>
          <div className="h-2 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuenow={n} aria-valuemin={0} aria-valuemax={total} aria-label={label}>
            <div className={`h-full rounded-full transition-all duration-500 ${done ? "bg-royal" : "bg-corn"}`} style={{ width: `${pct}%` }} />
          </div>
        </div>
        <button className={`btn gap-2 ${done ? "bg-royal! shadow-royal/30" : ""}`}><Icon name={done ? "check" : "arrow"} flip={!done} className="size-[18px]" />{submit}</button>
      </div>
    </div>
  );
}

/** A one-time burst of brand-coloured confetti. Skipped for reduced motion; shown once per key per browser session. */
export function Confetti({ storageKey }: { storageKey: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    try { if (sessionStorage.getItem(storageKey)) return; sessionStorage.setItem(storageKey, "1"); } catch { /* storage blocked: show anyway */ }
    const c = ref.current, ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = innerWidth * dpr; c.height = innerHeight * dpr; ctx.scale(dpr, dpr);
    const colors = ["#07014f", "#7584f7", "#b66f4a", "#234e31", "#bf9bde", "#dbd4ca"];
    const parts = Array.from({ length: 140 }, () => ({
      x: innerWidth / 2 + (Math.random() - 0.5) * 120, y: innerHeight * 0.35, vx: (Math.random() - 0.5) * 13, vy: -Math.random() * 13 - 4,
      r: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.3, w: 6 + Math.random() * 6, h: 8 + Math.random() * 8,
      color: colors[Math.floor(Math.random() * colors.length)],
    }));
    let frame = 0, raf = 0;
    const tick = () => {
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      for (const p of parts) {
        p.vy += 0.32; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.r += p.vr;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.globalAlpha = Math.max(0, 1 - frame / 170);
        ctx.fillStyle = p.color; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore();
      }
      if (++frame < 170) raf = requestAnimationFrame(tick); else ctx.clearRect(0, 0, innerWidth, innerHeight);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [storageKey]);
  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 z-[60] size-full" />;
}
