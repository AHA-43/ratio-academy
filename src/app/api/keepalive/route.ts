import { publicRpc } from "@/lib/db";

export const dynamic = "force-dynamic";

/**
 * Called once a day by a Vercel cron (vercel.json). A tiny database round trip keeps the free Supabase
 * project from pausing for inactivity. It reads nothing private: the code checked does not exist.
 */
export async function GET() {
  try {
    await publicRpc("verify_certificate", { p_code: "KEEPALIVE" });
    return Response.json({ ok: true }, { headers: { "cache-control": "no-store" } });
  } catch {
    return Response.json({ ok: false }, { status: 503, headers: { "cache-control": "no-store" } });
  }
}
