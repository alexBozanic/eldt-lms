import { NextResponse } from "next/server";

export function middleware() {
  const ancestors = process.env.ALLOWED_FRAME_ANCESTORS ?? "*";
  const response = NextResponse.next();
  response.headers.set("Content-Security-Policy", `frame-ancestors ${ancestors};`);
  response.headers.delete("X-Frame-Options");
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
