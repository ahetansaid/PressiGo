import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Filtre rapide : sans cookie de session, on renvoie vers la connexion avant même de rendre la page.
 * Ce n'est PAS le contrôle d'accès : un cookie peut être expiré ou forgé. La vraie vérification
 * (session valide, compte actif, bon rôle) est faite côté serveur dans src/lib/dal.ts.
 */
export function proxy(request: NextRequest) {
  if (!getSessionCookie(request, { cookiePrefix: "pressigo" })) {
    const url = new URL("/connexion", request.url);
    url.searchParams.set("suite", request.nextUrl.pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/partenaire/:path*", "/atelier/:path*", "/gestion/:path*", "/admin/:path*", "/compte/:path*"],
};
