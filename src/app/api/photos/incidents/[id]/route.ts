import type { NextRequest } from "next/server";
import { db } from "@/db";
import { acteurDe, lireUtilisateur } from "@/lib/dal";
import { clePhotoIncident } from "@/lib/services/incidents";
import { stockageParDefaut } from "@/lib/stockage";

const TYPES = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" } as const;

/** Même réponse pour « n'existe pas », « pas de photo » et « pas le droit » : rien ne fuit. */
const introuvable = () => new Response("Photo introuvable.", { status: 404, headers: { "Cache-Control": "no-store" } });

/**
 * Photo d'un incident, servie depuis le stockage privé après vérification de la session :
 * personnel du même pressing, ou partenaire propriétaire de la commande.
 */
export async function GET(_req: NextRequest, ctx: RouteContext<"/api/photos/incidents/[id]">) {
  const u = await lireUtilisateur();
  if (!u) return introuvable();
  const { id } = await ctx.params;

  const cle = await clePhotoIncident(db, acteurDe(u), id);
  if (!cle) return introuvable();
  const octets = await stockageParDefaut().lire(cle);
  if (!octets) return introuvable();

  const ext = cle.slice(cle.lastIndexOf(".") + 1) as keyof typeof TYPES;
  return new Response(new Blob([octets as Uint8Array<ArrayBuffer>]), {
    headers: {
      "Content-Type": TYPES[ext],
      "Content-Disposition": "inline",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      // la CSP stricte (default-src 'none'; sandbox) est posée dans next.config.ts :
      // les en-têtes de la configuration écrasent ceux de la route
    },
  });
}
