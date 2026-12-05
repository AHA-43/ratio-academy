"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Icon } from "./icons";

const calm = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const buzz = (ms: number) => { try { navigator.vibrate?.(ms); } catch { /* not supported */ } };

/**
 * Page-wide interaction layer, mounted once in the shell. Event delegation keeps it to one listener per event:
 * - `.spotlight`: a soft light follows the pointer inside the card (fine pointers only).
 * - `.tilt`: a gentle 3D tilt toward the pointer (fine pointers only).
 * - `.btn`, `.btn-soft`, `[data-ripple]`: a ripple from the touch point, plus a short haptic tap on phones.
 * Also shows a back-to-top button after a long scroll, and a brand splash once per session.
 */
export function Interactions({ topLabel }: { topLabel: string }) {
  const [top, setTop] = useState(false);
  const [splash, setSplash] = useState(false);
  useEffect(() => {
    const quiet = calm(), fine = window.matchMedia("(pointer: fine)").matches;
    try { if (!quiet && !sessionStorage.getItem("ratio-splash")) { sessionStorage.setItem("ratio-splash", "1"); setSplash(true); setTimeout(() => setSplash(false), 1100); } } catch { /* storage blocked */ }
    const move = (e: PointerEvent) => {
      if (!fine) return;
      const el = e.target instanceof Element ? e.target.closest<HTMLElement>(".spotlight, .tilt") : null;
      if (!el) return;
      const r = el.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      el.style.setProperty("--mx", `${x}px`); el.style.setProperty("--my", `${y}px`);
      if (el.classList.contains("tilt") && !quiet) {
        el.style.setProperty("--rx", `${((y / r.height) - 0.5) * -6}deg`); el.style.setProperty("--ry", `${((x / r.width) - 0.5) * 6}deg`);
      }
    };
    const leave = (e: PointerEvent) => {
      const el = e.target instanceof HTMLElement && e.target.classList.contains("tilt") ? e.target : null;
      if (el) { el.style.setProperty("--rx", "0deg"); el.style.setProperty("--ry", "0deg"); }
    };
    const down = (e: PointerEvent) => {
      const el = e.target instanceof Element ? e.target.closest<HTMLElement>(".btn, .btn-soft, [data-ripple]") : null;
      if (!el || quiet) return;
      if (e.pointerType === "touch") buzz(8);
      const r = el.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2;
      const dot = document.createElement("span");
      dot.className = "ripple";
      dot.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
      el.appendChild(dot);
      setTimeout(() => dot.remove(), 650);
    };
    const scroll = () => setTop(window.scrollY > 700);
    document.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerout", leave, { passive: true });
    document.addEventListener("pointerdown", down, { passive: true });
    window.addEventListener("scroll", scroll, { passive: true });
    return () => {
      document.removeEventListener("pointermove", move); document.removeEventListener("pointerout", leave);
      document.removeEventListener("pointerdown", down); window.removeEventListener("scroll", scroll);
    };
  }, []);
  return (
    <>
      {splash && (
        <div className="splash fixed inset-0 z-[100] grid place-items-center bg-navy" aria-hidden>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/mark-white.png" alt="" className="splash-mark w-24" />
        </div>
      )}
      <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: calm() ? "auto" : "smooth" })} aria-label={topLabel}
        className={`fixed end-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-30 grid size-12 place-items-center rounded-full bg-navy text-white shadow-xl transition duration-300 hover:-translate-y-0.5 lg:bottom-6 ${top ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0"}`}>
        <Icon name="arrow" className="size-5 -rotate-90" />
      </button>
    </>
  );
}

/** Counts up to a number the first time it scrolls into view. The final value is in the markup for screen readers and no-JS. */
export function CountUp({ value, suffix = "" }: { value: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState(value);
  useEffect(() => {
    const el = ref.current;
    if (!el || calm() || value === 0) return;
    setShown(0);
    let raf = 0;
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      io.disconnect();
      const start = performance.now(), dur = 900;
      const step = (now: number) => {
        const k = Math.min(1, (now - start) / dur), eased = 1 - Math.pow(1 - k, 3);
        setShown(Math.round(value * eased));
        if (k < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [value]);
  return <span ref={ref} aria-label={`${value}${suffix}`}><span aria-hidden>{shown}{suffix}</span></span>;
}

/**
 * Press and hold to confirm a consequential action. A ring fills while held; letting go early cancels.
 * Works with touch, mouse and keyboard (hold Enter or Space). Submits the surrounding form when complete.
 */
export function HoldButton({ children, hint, className = "", ms = 900 }: { children: ReactNode; hint: string; className?: string; ms?: number }) {
  const ref = useRef<HTMLButtonElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [holding, setHolding] = useState(false);
  const start = () => {
    if (holding) return;
    setHolding(true);
    timer.current = setTimeout(() => { setHolding(false); buzz(25); ref.current?.closest("form")?.requestSubmit(); }, ms);
  };
  const stop = () => { clearTimeout(timer.current); setHolding(false); };
  return (
    <button ref={ref} type="button" title={hint} aria-description={hint}
      onPointerDown={start} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop} onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => { if ((e.key === "Enter" || e.key === " ") && !e.repeat) { e.preventDefault(); start(); } }}
      onKeyUp={(e) => { if (e.key === "Enter" || e.key === " ") stop(); }}
      className={`hold relative isolate cursor-pointer overflow-hidden select-none ${holding ? "is-holding" : ""} ${className}`} style={{ ["--hold" as string]: `${ms}ms` }}>
      <span className="hold-fill absolute inset-0 -z-10" aria-hidden />
      {children}
    </button>
  );
}

/** A thin bar at the top of the window that fills as the reader scrolls. */
export function ScrollProgress() {
  const [p, setP] = useState(0);
  useEffect(() => {
    const on = () => { const h = document.documentElement.scrollHeight - innerHeight; setP(h > 0 ? Math.min(1, scrollY / h) : 0); };
    on(); window.addEventListener("scroll", on, { passive: true }); window.addEventListener("resize", on);
    return () => { window.removeEventListener("scroll", on); window.removeEventListener("resize", on); };
  }, []);
  return <div aria-hidden className="fixed inset-x-0 top-0 z-50 h-1 origin-left rtl:origin-right bg-linear-to-r from-corn via-violet to-camel" style={{ transform: `scaleX(${p})` }} />;
}
