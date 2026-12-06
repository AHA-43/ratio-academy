import Link from "next/link";
import type { ReactNode } from "react";
import { markAllRead, signOut, switchDemoUser } from "@/lib/actions";
import { demoUsers, getDb, isDemo } from "@/lib/db";
import { dicts, pick, type Locale } from "@/lib/i18n";
import { navFor } from "@/lib/nav";
import type { Employee, Notification } from "@/lib/types";
import { Icon } from "./icons";
import { Bell, BottomNav, CommandPalette, SideNav } from "./shell-client";
import { Interactions } from "./motion";

/** "5 minutes ago" in the page language. */
export function ago(iso: string, locale: Locale) {
  const s = (Date.parse(iso) - Date.now()) / 1000, rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  const steps: [Intl.RelativeTimeFormatUnit, number][] = [["second", 60], ["minute", 60], ["hour", 24], ["day", 7], ["week", 4.35], ["month", 12], ["year", Infinity]];
  let v = s;
  for (const [unit, size] of steps) { if (Math.abs(v) < size) return rtf.format(Math.round(v), unit); v /= size; }
  return "";
}

function Logo({ locale, className = "h-9" }: { locale: Locale; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={locale === "ar" ? "/brand/arabic-white.png" : "/brand/latin-white.png"} alt="" width={116} height={36} className={`${className} w-auto`} />;
}

export async function Shell({ locale, me, children }: { locale: Locale; me?: Employee; children: ReactNode }) {
  const t = dicts[locale];
  const other = locale === "ar" ? "en" : "ar";
  const root = `/${locale}`;
  const users = await demoUsers();
  const lang = <Link href={`/${other}`} lang={other} className="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 hover:bg-white/10"><Icon name="globe" className="size-[18px]" />{other === "ar" ? "العربية" : "English"}</Link>;
  const banner = isDemo && <p className="bg-camel px-4 py-1.5 text-center text-xs font-semibold text-white">{t.demo}</p>;

  if (!me) {
    return (
      <div className="flex min-h-dvh flex-col">
        {banner}
        <header className="bg-navy text-white"><div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3">
          <Link href={root} aria-label={t.app} className="flex items-center gap-3"><Logo locale={locale} /><span className="h-5 w-px bg-white/30" /><span className="text-sm font-semibold text-white/85">{t.academy}</span></Link>
          <div className="ms-auto">{lang}</div>
        </div></header>
        <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-8 [&>*]:rise">{children}</main>
      </div>
    );
  }

  const nav = navFor(me.role, t);
  const db = await getDb();
  const notes = db ? (await db.select<Notification>("notifications", { employee_id: me.id }))
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)) : [];
  const unread = notes.filter((n) => !n.read_at).length;
  const name = pick(locale, me.full_name_ar, me.full_name_en);
  const commands = [...nav.items.map((i) => ({ ...i, group: t.goTo })), { href: "/verify", label: t.verifyTitle, icon: "award" as const, group: t.quickActions },
    ...(isDemo ? [] : [{ href: "/password", label: t.setPasswordTitle, icon: "lock" as const, group: t.quickActions }])];

  const bell = (
    <Bell unread={unread} label={t.notificationsTitle}>
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <p className="font-bold">{t.notificationsTitle}</p>
        {unread > 0 && <form action={markAllRead}><input type="hidden" name="locale" value={locale} /><button className="text-sm font-semibold text-corn hover:underline">{t.markAllRead}</button></form>}
      </div>
      <ul className="max-h-96 overflow-auto">
        {notes.slice(0, 12).map((n) => (
          <li key={n.id}>
            <Link href={root + (n.link ?? "")} className="flex gap-3 px-4 py-3 hover:bg-milk">
              <span className={`mt-2 size-2 shrink-0 rounded-full ${n.read_at ? "bg-transparent" : "bg-camel"}`} />
              <span className="space-y-0.5"><span className="block text-sm leading-snug">{pick(locale, n.title_ar, n.title_en)}</span>
                <span className="block text-xs text-slate-500">{ago(n.created_at, locale)}</span></span>
            </Link>
          </li>
        ))}
        {!notes.length && <li className="px-4 py-10 text-center text-sm text-slate-500"><Icon name="bell" className="mx-auto mb-2 size-7 opacity-40" />{t.noNotifications}</li>}
      </ul>
    </Bell>
  );

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[17rem_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col gap-6 overflow-y-auto bg-navy px-4 py-5 text-white lg:flex">
        <Link href={root} aria-label={t.app} className="flex items-center gap-3 px-2"><Logo locale={locale} /><span className="h-5 w-px bg-white/25" /><span className="text-sm font-semibold text-white/80">{t.academy}</span></Link>
        <nav aria-label={t.menu} className="flex-1"><SideNav items={nav.items} root={root} /></nav>
        <div className="space-y-2 rounded-2xl bg-white/6 p-3">
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-full bg-corn font-bold" aria-hidden>{name.trim().charAt(0)}</span>
            <div className="min-w-0"><p className="truncate font-semibold">{name}</p><p className="text-xs text-white/60">{t[`role_${me.role}`]}</p></div>
          </div>
          <div className="flex flex-wrap items-center gap-1 text-sm text-white/80">
            {lang}
            {!isDemo && <Link href={`${root}/password`} className="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 hover:bg-white/10"><Icon name="lock" className="size-[18px]" />{t.setPasswordTitle}</Link>}
            {!isDemo && <form action={signOut}><input type="hidden" name="locale" value={locale} />
              <button className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl px-3 hover:bg-white/10"><Icon name="logout" flip className="size-[18px]" />{t.logout}</button></form>}
          </div>
        </div>
      </aside>

      <div className="flex min-h-dvh min-w-0 flex-col">
        {banner}
        <header className="sticky top-0 z-20 bg-navy text-white lg:border-b lg:border-line lg:bg-milk/85 lg:text-navy lg:backdrop-blur-xl">
          <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-2 sm:px-6">
            <Link href={root} aria-label={t.app} className="lg:hidden"><Logo locale={locale} className="h-8" /></Link>
            <CommandPalette items={commands} root={root} placeholder={t.commandHint} empty={t.commandEmpty}>
              <span className="ms-auto inline-flex min-h-11 cursor-pointer items-center gap-3 rounded-full px-3 text-sm hover:bg-black/5 lg:ms-0 lg:min-w-80 lg:border lg:border-line lg:bg-white lg:text-slate-500 lg:shadow-sm">
                <Icon name="search" /><span className="hidden lg:inline">{t.commandHint}</span>
                <kbd className="ms-auto hidden rounded-md border border-line px-1.5 text-[11px] lg:inline">⌘K</kbd>
              </span>
            </CommandPalette>
            <div className="ms-auto flex items-center gap-1">
              {bell}
              <span className="lg:hidden">{lang}</span>
            </div>
          </div>
        </header>
        {isDemo && (
          <form action={switchDemoUser} className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-2 px-4 pt-4 sm:px-6">
            <input type="hidden" name="locale" value={locale} />
            <label htmlFor="demo-user" className="text-sm text-slate-600">{t.demoUser}</label>
            <select key={me.id} id="demo-user" name="user" defaultValue={me.id} className="field min-h-10! w-auto! max-w-full text-sm">
              {users.map((u) => <option key={u.id} value={u.id}>{pick(locale, u.full_name_ar, u.full_name_en)} ({u.role})</option>)}
            </select>
            <button className="btn-soft min-h-10! text-sm">{t.view}</button>
          </form>
        )}
        <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 pt-6 pb-32 sm:px-6 lg:pb-12 [&>*]:rise">{children}</main>
        <footer className="hidden border-t border-line lg:block">
          <div className="mx-auto flex max-w-6xl items-center gap-3 px-6 py-5 text-sm text-slate-500">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/roundel.png" alt="Ratio Coffee" width={40} height={40} className="size-10 opacity-80" />
            <p>{t.app}</p>
          </div>
        </footer>
      </div>
      <BottomNav items={nav.items} primary={nav.primary} root={root} moreLabel={t.more} />
      <Interactions topLabel={t.backToTop} />
    </div>
  );
}
