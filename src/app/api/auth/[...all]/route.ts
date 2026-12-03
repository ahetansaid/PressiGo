import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/lib/auth";
import { routeAuthOuverte } from "@/lib/acces-auth";

const gestionnaires = toNextJsHandler(auth);

/** Seules les routes de la liste blanche atteignent Better Auth (SEC-001) ; les autres répondent 404. */
function filtrer(gestionnaire: (requete: Request) => Promise<Response>) {
  return (requete: Request) =>
    routeAuthOuverte(requete.method, new URL(requete.url).pathname)
      ? gestionnaire(requete)
      : Promise.resolve(new Response("Not Found", { status: 404 }));
}

export const GET = filtrer(gestionnaires.GET);
export const POST = filtrer(gestionnaires.POST);
