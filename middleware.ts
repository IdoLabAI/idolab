import { NextResponse, type NextRequest } from "next/server";

export function middleware(_request: NextRequest) {
  // IDOLAB is public. A wallet is only needed for creator actions inside the app.
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
