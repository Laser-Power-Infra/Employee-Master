import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";

// Every page needs a login; only /login, the auth endpoints and the health check are open.
export default async function proxy(req: NextRequest) {
  const session = await auth();
  const isLogin = req.nextUrl.pathname === "/login";
  if (!session?.user && !isLogin) return NextResponse.redirect(new URL("/login", req.url));
  if (session?.user && isLogin) return NextResponse.redirect(new URL("/", req.url));
  return NextResponse.next();
}

export const config = { matcher: ["/((?!api/auth|api/health|_next/static|_next/image|favicon.ico).*)"] };
