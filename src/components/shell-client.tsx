"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Icon, type IconName } from "./icons";

type Item = { href: string; label: string; icon: IconName };

const isActive = (path: string, href: string, root: string) =>
  href === root ? path === root : path === href || path.startsWith(href + "/");

/** Sidebar navigation for wide screens. */
export function SideNav({ items, root }: { items: Item[]; root: string }) {
  const path = usePathname();
  return (
    <ul className="space-y-1">
      {items.map((i) => {
        const href = root + i.href, on = isActive(path, href, root);
        return (
          <li key={href}>
            <Link href={href} aria-current={on ? "page" : undefined}
              className="group flex min-h-11 items-center gap-3 rounded-xl px-3 text-[15px] text-white/75 transition hover:bg-white/8 hover:text-white aria-[current=page]:bg-white aria-[current=page]:font-semibold aria-[current=page]:text-navy">
              <Icon name={i.icon} className="size-5 opacity-80 group-aria-[current=page]:opacity-100" />{i.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Bottom bar for phones: primary destinations within thumb reach, the rest under "More". */
export function BottomNav({ items, primary, root, moreLabel }: { items: Item[]; primary: number; root: string; moreLabel: string }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  const main = items.slice(0, primary), rest = items.slice(primary);
  const restActive = rest.some((i) => isActive(path, root + i.href, root));
  // One pill slides to the active tab instead of each tab painting its own.
  const bar = useRef<HTMLUListElement>(null);
  const [pill, setPill] = useState({ x: 0, w: 0 });
  const activeIndex = open || restActive ? main.length : main.findIndex((i) => isActive(path, root + i.href, root));
  useEffect(() => {
    const place = () => {
      const ul = bar.current, li = ul?.querySelector<HTMLElement>(`li[data-i="${activeIndex}"] span`);
      if (!ul || !li || activeIndex < 0) return setPill({ x: 0, w: 0 });
      const a = ul.getBoundingClientRect(), b = li.getBoundingClientRect();
      setPill({ x: b.left - a.left, w: b.width });
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [activeIndex]);
  const cell = "flex min-h-14 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium text-slate-500 aria-[current=page]:text-navy";
  return (
    <>
      {open && rest.length > 0 && (
        <div className="fixed inset-0 z-30 bg-navy/30 backdrop-blur-sm lg:hidden" onClick={() => setOpen(false)}>
          <ul className="sheet absolute inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] grid grid-cols-3 gap-2 rounded-3xl bg-white p-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}>
            {rest.map((i) => (
              <li key={i.href}>
                <Link href={root + i.href} aria-current={isActive(path, root + i.href, root) ? "page" : undefined}
                  className="flex flex-col items-center gap-2 rounded-2xl p-3 text-center text-xs font-medium text-navy hover:bg-milk aria-[current=page]:bg-milk">
                  <span className="grid size-11 place-items-center rounded-2xl bg-milk text-navy"><Icon name={i.icon} /></span>{i.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
      <nav aria-label="primary" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/92 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden">
        <ul ref={bar} className="relative mx-auto flex max-w-lg">
          <span aria-hidden className="absolute top-2 h-8 rounded-full bg-navy shadow-md shadow-navy/25 transition-[transform,width,opacity] duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)]"
            style={{ width: pill.w, transform: `translateX(${pill.x}px)`, opacity: pill.w ? 1 : 0, left: 0 }} />
          {main.map((i, n) => {
            const on = isActive(path, root + i.href, root);
            return (
              <li key={i.href} data-i={n} className="flex flex-1">
                <Link href={root + i.href} aria-current={on ? "page" : undefined} className={cell}>
                  <span className={`relative grid h-8 w-14 place-items-center rounded-full transition-colors duration-300 ${on ? "text-white" : ""}`}><Icon name={i.icon} className={on ? "pop" : ""} /></span>{i.label}
                </Link>
              </li>
            );
          })}
          {rest.length > 0 && (
            <li data-i={main.length} className="flex flex-1">
              <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-current={restActive ? "page" : undefined} className={cell}>
                <span className={`relative grid h-8 w-14 place-items-center rounded-full transition-colors duration-300 ${restActive || open ? "text-white" : ""}`}><Icon name="grid" /></span>{moreLabel}
              </button>
            </li>
          )}
        </ul>
      </nav>
    </>
  );
}

/** Arabic-aware search folding: ignores diacritics, tatweel and alef/yeh/teh-marbuta variants. */
const fold = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[ً-ٰٟـ]/g, "")
  .replace(/[إأآا]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/\s+/g, " ").trim();

/** ⌘K / Ctrl+K / "/" command palette: type to filter, arrows to move, Enter to go. */
export function CommandPalette({ items, root, placeholder, empty, children }: {
  items: (Item & { group: string })[]; root: string; placeholder: string; empty: string; children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const [q, setQ] = useState("");
  const [at, setAt] = useState(0);
  const hits = useMemo(() => items.filter((i) => fold(i.label).includes(fold(q))), [items, q]);
  const open = () => { setQ(""); setAt(0); ref.current?.showModal(); };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && e.target.closest("input, textarea, select, [contenteditable]");
      if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !typing)) { e.preventDefault(); open(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const go = (i: Item) => { ref.current?.close(); router.push(root + i.href); };
  return (
    <>
      <button type="button" onClick={open} className="contents">{children}</button>
      <dialog ref={ref} aria-label={placeholder} onClick={(e) => e.target === ref.current && ref.current?.close()}
        className="palette m-auto mt-[12vh] w-[min(92vw,36rem)] overflow-hidden rounded-3xl border border-line bg-white p-0 text-navy shadow-2xl backdrop:bg-navy/40 backdrop:backdrop-blur-sm">
        <div className="flex items-center gap-3 border-b border-line px-4">
          <Icon name="search" className="size-5 text-slate-400" />
          <input autoFocus value={q} placeholder={placeholder} aria-label={placeholder} role="combobox" aria-expanded aria-controls="palette-list"
            aria-activedescendant={hits[at] ? `cmd-${at}` : undefined}
            onChange={(e) => { setQ(e.target.value); setAt(0); }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") { e.preventDefault(); setAt((a) => Math.min(a + 1, hits.length - 1)); }
              if (e.key === "ArrowUp") { e.preventDefault(); setAt((a) => Math.max(a - 1, 0)); }
              if (e.key === "Enter" && hits[at]) go(hits[at]);
            }}
            className="min-h-14 flex-1 bg-transparent text-lg outline-none placeholder:text-slate-400" />
          <kbd className="hidden rounded-md border border-line px-1.5 text-xs text-slate-500 sm:block">esc</kbd>
        </div>
        <ul id="palette-list" role="listbox" className="max-h-[50vh] overflow-auto p-2">
          {hits.map((i, n) => (
            <li key={i.group + i.href} id={`cmd-${n}`} role="option" aria-selected={n === at}
              onMouseEnter={() => setAt(n)} onClick={() => go(i)}
              className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 aria-selected:bg-navy aria-selected:text-white">
              <span className="grid size-9 place-items-center rounded-lg bg-milk text-navy"><Icon name={i.icon} className="size-[18px]" /></span>
              <span className="flex-1">{i.label}</span><span className="text-xs opacity-60">{i.group}</span>
            </li>
          ))}
          {!hits.length && <li className="px-3 py-6 text-center text-slate-500">{empty}</li>}
        </ul>
      </dialog>
    </>
  );
}

/** Notification bell with an unread badge and a popover list. */
export function Bell({ unread, label, children }: { unread: number; label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, [open]);
  return (
    <div ref={box} className="relative">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-label={`${label}${unread ? ` (${unread})` : ""}`}
        className="relative grid size-11 place-items-center rounded-full text-current transition hover:bg-black/5">
        <Icon name="bell" className={unread > 0 ? "bell-ring" : ""} />
        {unread > 0 && <span className="pop badge-pulse absolute end-0.5 top-0.5 grid min-w-[18px] place-items-center rounded-full bg-camel px-1 text-[10px] font-bold leading-5 text-white ring-2 ring-white"><bdi>{unread > 9 ? "9+" : unread}</bdi></span>}
      </button>
      {open && <div className="sheet absolute end-0 top-13 z-50 w-[min(92vw,24rem)] overflow-hidden rounded-3xl border border-line bg-white text-navy shadow-2xl">{children}</div>}
    </div>
  );
}
