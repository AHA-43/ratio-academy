import type { SVGProps } from "react";

/** Stroke icons drawn on a 24px grid. Decorative unless a label is given. */
const PATHS: Record<string, string[]> = {
  home: ["M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"],
  users: ["M9 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z", "M2.5 20.5a6.5 6.5 0 0 1 13 0", "M16 4.6a3.5 3.5 0 0 1 0 6.8", "M18 14.2a6.5 6.5 0 0 1 3.5 6.3"],
  book: ["M4 19.5V5a2 2 0 0 1 2-2h14v16H6a2 2 0 0 0-2 2.5z", "M8 7.5h8", "M8 11h5"],
  calendar: ["M5 4.5h14a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2z", "M3 9.5h18", "M8 2.5v4", "M16 2.5v4"],
  chart: ["M3 21h18", "M6 17v-5", "M11 17V6", "M16 17v-8", "M21 17V3"],
  layers: ["m12 3 9 5-9 5-9-5z", "m3 13 9 5 9-5"],
  badge: ["M12 2.5 14.6 5H18a1 1 0 0 1 1 1v3.4l2.5 2.6-2.5 2.6V18a1 1 0 0 1-1 1h-3.4L12 21.5 9.4 19H6a1 1 0 0 1-1-1v-3.4L2.5 12 5 9.4V6a1 1 0 0 1 1-1h3.4z", "m8.5 12 2.5 2.5 4.5-5"],
  upload: ["M12 15V3", "m7 8 5-5 5 5", "M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"],
  sliders: ["M4 6h9", "M17 6h3", "M15 4v4", "M4 12h3", "M11 12h9", "M9 10v4", "M4 18h11", "M19 18h1", "M17 16v4"],
  bell: ["M6 8.5a6 6 0 1 1 12 0c0 6.5 2.5 8 2.5 8h-17S6 15 6 8.5z", "M10 20a2.2 2.2 0 0 0 4 0"],
  search: ["M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z", "m20.5 20.5-4.5-4.5"],
  award: ["M12 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12z", "m8.5 14-1.5 8 5-3 5 3-1.5-8"],
  globe: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", "M3 12h18", "M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"],
  logout: ["M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3", "m10 8-4 4 4 4", "M6 12h11"],
  more: ["M5 12h.01", "M12 12h.01", "M19 12h.01"],
  check: ["m5 12.5 4.5 4.5L19 7"],
  play: ["M7 4.5v15l12.5-7.5z"],
  file: ["M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z", "M14 3v5h5", "M9 13h6", "M9 17h4"],
  link: ["M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1", "M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"],
  text: ["M4 6h16", "M4 11h16", "M4 16h10"],
  clock: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", "M12 7v5l3 2"],
  pin: ["M12 21s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z", "M12 11.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z"],
  arrow: ["M5 12h14", "m13 6 6 6-6 6"],
  alert: ["M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z", "M12 9.5v4", "M12 17h.01"],
  spark: ["M12 3v4", "M12 17v4", "M3 12h4", "M17 12h4", "m5.6 5.6 2.8 2.8", "m15.6 15.6 2.8 2.8", "m5.6 18.4 2.8-2.8", "m15.6 8.4 2.8-2.8"],
  download: ["M12 3v12", "m7 10 5 5 5-5", "M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"],
  plus: ["M12 5v14", "M5 12h14"],
  grid: ["M4 4h7v7H4z", "M13 4h7v7h-7z", "M4 13h7v7H4z", "M13 13h7v7h-7z"],
  list: ["M8 6h12", "M8 12h12", "M8 18h12", "M4 6h.01", "M4 12h.01", "M4 18h.01"],
  person: ["M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9z", "M3.5 21a8.5 8.5 0 0 1 17 0"],
  target: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", "M12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9z", "M12 12h.01"],
  pencil: ["M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z", "m13.5 6.5 4 4"],
  x: ["M6 6l12 12", "M18 6 6 18"],
  trophy: ["M8 21h8", "M12 17v4", "M7 4h10v5a5 5 0 0 1-10 0z", "M17 5h3a3 3 0 0 1-3 4", "M7 5H4a3 3 0 0 0 3 4"],
  flame: ["M12 21c-4 0-7-2.8-7-6.5 0-3 2-5 3.5-6.5.2 1.8 1.2 3 2.5 3.5C11 8 12 5 14.5 3c.3 3 4.5 5.5 4.5 11.5 0 3.7-3 6.5-7 6.5z"],
  mail: ["M4 5.5h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-11a1 1 0 0 1 1-1z", "m3.5 7 8.5 6 8.5-6"],
  shield: ["M12 3 5 6v5.5c0 4.4 3 7.9 7 9.5 4-1.6 7-5.1 7-9.5V6z", "m9 12 2 2 4-4.5"],
  printer: ["M6 9V3h12v6", "M6 18H4a1 1 0 0 1-1-1v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6a1 1 0 0 1-1 1h-2", "M6 14h12v7H6z"],
};
export type IconName = keyof typeof PATHS;

export function Icon({ name, label, className = "", flip, ...rest }: { name: IconName; label?: string; flip?: boolean } & SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"
      className={`${/(^|\s)size-/.test(className) ? "" : "size-5 "}${className} shrink-0 ${flip ? "rtl:-scale-x-100" : ""}`} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} {...rest}>
      {PATHS[name].map((d) => <path key={d} d={d} />)}
    </svg>
  );
}
