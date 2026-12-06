import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (!/^\/(ar|en)(\/|$)/.test(pathname)) {
    const url = req.nextUrl.clone();
    url.pathname = "/ar" + (pathname === "/" ? "" : pathname);
    return NextResponse.redirect(url);
  }
  let res = NextResponse.next({ request: req });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (url && key) {
    const sb = createServerClient(url, key, {
      cookies: {
        getAll: () => req.cookies.getAll(),
        setAll: (list) => {
          list.forEach((c) => req.cookies.set(c.name, c.value));
          res = NextResponse.next({ request: req });
          list.forEach((c) => res.cookies.set(c.name, c.value, c.options));
        },
      },
    });
    await sb.auth.getUser(); // refreshes an expired session
  }
  return res;
}

export const config = { matcher: ["/((?!_next/|auth/|api/|favicon.ico|.*\\.[a-z0-9]+$).*)"] };
