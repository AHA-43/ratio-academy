import type { IconName } from "@/components/icons";
import type { Dict } from "./i18n";
import type { Role } from "./types";

export type NavItem = { href: string; label: string; icon: IconName };

/** Destinations per role, most used first. The first `primary` items form the phone's bottom bar. */
export function navFor(role: Role, t: Dict): { items: NavItem[]; primary: number } {
  const home: NavItem = { href: "", label: role === "trainee" ? t.home : t.overview, icon: "home" };
  const learn: NavItem = { href: "/learn", label: t.learn, icon: "book" };
  const sessions: NavItem = { href: "/sessions", label: t.sessions, icon: "calendar" };
  const team: NavItem = { href: "/team", label: t.team, icon: "users" };
  if (role === "trainee") return { items: [home, learn, sessions], primary: 3 };
  if (role === "supervisor") return { items: [home, team, sessions, learn], primary: 4 };
  return {
    items: [home, team, { href: "/reports", label: t.reports, icon: "chart" }, sessions, { href: "/people", label: t.people, icon: "person" }, learn,
      { href: "/content", label: t.content, icon: "layers" }, { href: "/approvals", label: t.approvals, icon: "badge" },
      { href: "/import", label: t.import, icon: "upload" }, { href: "/settings", label: t.settings, icon: "sliders" }],
    primary: 4,
  };
}
