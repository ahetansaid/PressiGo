/**
 * Surface HTTP de l'authentification (SEC-001, SEC-002).
 * Module pur, sans « server-only » : testé directement par Vitest.
 */

export const PREFIXE_AUTH = "/api/auth";

type Methode = "GET" | "POST";

/**
 * Liste BLANCHE des routes Better Auth joignables depuis le navigateur.
 * Tout le reste répond 404 : réinitialisation par code SMS, connexion par e-mail, inscription,
 * modification du profil… y compris les routes qu'une future version de Better Auth ajouterait.
 * Une variante d'écriture (encodage %2D, barre finale, casse) n'est pas reconnue, donc refusée.
 * Ajouter une route ici seulement quand un écran en a besoin, avec un test.
 */
const ROUTES_OUVERTES: Readonly<Record<string, readonly Methode[]>> = {
  "/get-session": ["GET"],
  "/sign-in/phone-number": ["POST"],
  "/sign-out": ["POST"],
};

export function routeAuthOuverte(methode: string, chemin: string): boolean {
  if (!chemin.startsWith(`${PREFIXE_AUTH}/`)) return false;
  const route = chemin.slice(PREFIXE_AUTH.length);
  if (!Object.hasOwn(ROUTES_OUVERTES, route)) return false;
  return (ROUTES_OUVERTES[route] as readonly string[]).includes(methode);
}

/**
 * Proxys dont l'en-tête X-Forwarded-For fait foi (nginx sur la même machine par défaut).
 * Better Auth lit alors la chaîne de droite à gauche et retient la première adresse
 * qui n'est pas un proxy : la valeur ajoutée par le visiteur en tête de chaîne est ignorée.
 * Variable TRUSTED_PROXIES : liste d'IP ou de CIDR séparés par des virgules.
 */
export const PROXYS_PAR_DEFAUT = ["127.0.0.1", "::1"] as const;

export function proxysDeConfiance(valeur: string | undefined): string[] {
  const liste = (valeur ?? "")
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);
  return liste.length ? liste : [...PROXYS_PAR_DEFAUT];
}
