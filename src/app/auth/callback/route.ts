import { NextResponse, type NextRequest } from "next/server";
import { isConfigured, supabase } from "@/lib/db";

export async function GET(req: NextRequest) {
  const locale = req.nextUrl.searchParams.get("locale") === "en" ? "en" : "ar";
  const code = req.nextUrl.searchParams.get("code");
  if (isConfigured && code) {
    const sb = await supabase();
    const { error } = await sb.auth.exchangeCodeForSession(code);
    if (!error) {
      await sb.rpc("link_my_account");
      const next = req.nextUrl.searchParams.get("next") === "password" ? "/password" : "";
      return NextResponse.redirect(new URL(`/${locale}${next}`, req.url));
    }
  }
  return NextResponse.redirect(new URL(`/${locale}/login?e=auth`, req.url));
}
