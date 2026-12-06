"use client";
import { Icon } from "./icons";

export function PrintButton({ label }: { label: string }) {
  return <button type="button" onClick={() => window.print()} className="btn gap-2"><Icon name="printer" />{label}</button>;
}
