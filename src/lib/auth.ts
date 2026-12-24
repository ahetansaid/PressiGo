import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { phoneNumber } from "better-auth/plugins/phone-number";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { proxysDeConfiance } from "./acces-auth";

/**
 * Authentification (ADR-001 §2 et §5).
 * - Connexion par numéro de téléphone + mot de passe ; pas de code SMS en V1.
 * - Aucune inscription libre : les comptes sont créés par l'administrateur (src/lib/comptes.ts).
 * - La table « user » de Better Auth EST notre table `utilisateurs` (mapping des champs ci-dessous).
 * - Tentatives de connexion limitées et comptées en base.
 * - Seules quelques routes sont joignables depuis le navigateur : liste blanche dans src/lib/acces-auth.ts.
 *   Les routes OTP du plugin téléphone restent donc fermées tant qu'aucun SMS n'est envoyé (SEC-001).
 */
export const auth = betterAuth({
  appName: "PressiGo",
  // Préproduction Vercel : sans BETTER_AUTH_URL, l'adresse propre à chaque déploiement
  // (VERCEL_URL est fixée par la plateforme, jamais lue dans la requête). En production : toujours explicite.
  baseURL: process.env.BETTER_AUTH_URL || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined),
  secret: process.env.BETTER_AUTH_SECRET,

  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user: schema.utilisateurs,
      session: schema.sessions,
      account: schema.comptesAuth,
      verification: schema.verifications,
      rateLimit: schema.limitesDebit,
    },
  }),
  advanced: {
    database: { generateId: "uuid" },
    cookiePrefix: "pressigo",
    // SEC-002 : l'IP du visiteur est lue derrière nginx, jamais prise telle que le navigateur l'annonce.
    // Sans cela, la limitation de débit est contournable ou partagée par tous les visiteurs.
    ipAddress: { trustedProxies: proxysDeConfiance(process.env.TRUSTED_PROXIES) },
  },

  user: {
    fields: {
      name: "nom",
      emailVerified: "emailVerifie",
      createdAt: "creeLe",
      updatedAt: "modifieLe",
    },
    additionalFields: {
      // input: false → jamais modifiables depuis une requête du navigateur
      pressingId: { type: "string", required: true, input: false },
      role: { type: "string", required: true, input: false },
      zone: { type: "string", required: false, input: false },
      actif: { type: "boolean", required: true, defaultValue: true, input: false },
      motDePasseAChanger: { type: "boolean", required: false, defaultValue: false, input: false },
    },
  },

  emailAndPassword: {
    // nécessaire pour stocker le mot de passe (compte « credential ») ; l'inscription publique est fermée
    enabled: true,
    disableSignUp: true,
    minPasswordLength: 10,
    maxPasswordLength: 128,
  },

  session: {
    expiresIn: 60 * 60 * 12, // 12 h : une journée de travail
    updateAge: 60 * 60, // prolongée au plus une fois par heure d'activité
  },

  rateLimit: {
    enabled: true,
    storage: "database",
    window: 60,
    max: 60,
    customRules: {
      "/sign-in/phone-number": { window: 60, max: 5 },
    },
  },

  databaseHooks: {
    session: {
      create: {
        // un compte suspendu ne peut pas ouvrir de session, même avec le bon mot de passe
        before: async (session) => {
          const [u] = await db
            .select({ actif: schema.utilisateurs.actif })
            .from(schema.utilisateurs)
            .where(eq(schema.utilisateurs.id, session.userId))
            .limit(1);
          if (!u?.actif) return false;
          return { data: session };
        },
      },
    },
  },

  plugins: [
    phoneNumber({
      schema: { user: { fields: { phoneNumber: "telephone", phoneNumberVerified: "telephoneVerifie" } } },
      // V1 sans SMS : la vérification par code est désactivée (relais SMS/WhatsApp prévu en V2)
      sendOTP: () => {
        throw new Error("L'envoi de code par SMS n'est pas encore disponible.");
      },
    }),
    nextCookies(), // toujours en dernier
  ],
});

export type Session = typeof auth.$Infer.Session;
