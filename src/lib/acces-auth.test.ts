import { describe, expect, it } from "vitest";
// fonction réelle utilisée par la limitation de débit de Better Auth
import { findInvalidTrustedProxies, getIPFromHeader } from "@better-auth/core/utils/ip";
import { PROXYS_PAR_DEFAUT, proxysDeConfiance, routeAuthOuverte } from "./acces-auth";

describe("SEC-001 : liste blanche des routes d'authentification", () => {
  it("laisse passer la connexion, la session et la déconnexion", () => {
    expect(routeAuthOuverte("POST", "/api/auth/sign-in/phone-number")).toBe(true);
    expect(routeAuthOuverte("GET", "/api/auth/get-session")).toBe(true);
    expect(routeAuthOuverte("POST", "/api/auth/sign-out")).toBe(true);
  });

  it.each([
    // réinitialisation par code SMS : la faille d'origine
    ["POST", "/api/auth/phone-number/request-password-reset"],
    ["POST", "/api/auth/phone-number/reset-password"],
    ["POST", "/api/auth/phone-number/send-otp"],
    ["POST", "/api/auth/phone-number/verify"],
    // autres chemins de connexion ou de modification non utilisés
    ["POST", "/api/auth/sign-in/email"],
    ["POST", "/api/auth/sign-up/email"],
    ["POST", "/api/auth/request-password-reset"],
    ["POST", "/api/auth/reset-password"],
    ["POST", "/api/auth/update-user"],
    ["POST", "/api/auth/change-email"],
    ["POST", "/api/auth/delete-user"],
    // variantes d'écriture d'une route ouverte ou fermée
    ["POST", "/api/auth/phone-number/reset%2Dpassword"],
    ["POST", "/api/auth/sign-in/phone-number/"],
    ["POST", "/api/auth/Sign-In/Phone-Number"],
    ["POST", "/api/auth//sign-in/phone-number"],
    ["POST", "/api/auth/__proto__"],
    ["POST", "/api/authsign-out"],
    // bonne route, mauvaise méthode
    ["GET", "/api/auth/sign-in/phone-number"],
    ["POST", "/api/auth/get-session"],
  ])("refuse %s %s", (methode, chemin) => {
    expect(routeAuthOuverte(methode, chemin)).toBe(false);
  });
});

describe("SEC-002 : adresse IP du visiteur derrière nginx", () => {
  const proxys = proxysDeConfiance(undefined);

  it("se rabat sur nginx local, et lit la variable d'environnement", () => {
    expect(proxys).toEqual([...PROXYS_PAR_DEFAUT]);
    expect(proxysDeConfiance(" 10.0.0.0/8 , 127.0.0.1 ,")).toEqual(["10.0.0.0/8", "127.0.0.1"]);
    expect(findInvalidTrustedProxies(proxysDeConfiance("10.0.0.0/8,127.0.0.1"))).toEqual([]);
  });

  it("ignore l'adresse inventée par le visiteur (nginx ajoute la vraie à droite)", () => {
    // X-Forwarded-For envoyé par l'attaquant : 1.2.3.4 ; nginx ajoute l'adresse réelle 41.85.12.7
    expect(getIPFromHeader("1.2.3.4, 41.85.12.7", { trustedProxies: proxys })).toBe("41.85.12.7");
    expect(getIPFromHeader("41.85.12.7", { trustedProxies: proxys })).toBe("41.85.12.7");
    // chaîne passant par un proxy de confiance supplémentaire
    expect(getIPFromHeader("1.2.3.4, 41.85.12.7, 127.0.0.1", { trustedProxies: proxys })).toBe("41.85.12.7");
  });

  it("contrôle : sans proxys de confiance, la même chaîne ne donne aucune IP (compteur partagé par tous)", () => {
    expect(getIPFromHeader("1.2.3.4, 41.85.12.7")).toBeNull();
  });
});
