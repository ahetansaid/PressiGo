/**
 * Prise de commande par un partenaire (document projet §3, ADR-001 §3).
 *
 * Le navigateur n'envoie que des RÉFÉRENCES et des quantités : client, articles du catalogue,
 * remarques, date promise. Les prix, les montants, le numéro et les étiquettes sont calculés
 * ici, côté serveur, à partir du catalogue lu en base. Aucun montant n'est accepté du client.
 */
import { z } from "zod";
import { ajouterJours } from "../dates";
import { calculerMontants, type Montants } from "../montants";
import { normaliserTelephone } from "../telephone";

export const MAX_QUANTITE_PAR_ARTICLE = 99;
export const MAX_PIECES_PAR_COMMANDE = 300;
/** Une date promise au-delà de ce délai est presque toujours une erreur de saisie. */
export const HORIZON_MAX_JOURS = 60;

const JOUR = /^\d{4}-\d{2}-\d{2}$/;

/** Saisie brute. Tout champ inconnu (prix, montants, statut…) est ignoré par Zod. */
export const saisieCommandeSchema = z.object({
  clientId: z.uuid({ error: "Choisissez un client." }),
  articles: z
    .array(
      z.object({
        articleId: z.uuid({ error: "Article inconnu." }),
        quantite: z
          .number({ error: "Quantité invalide." })
          .int({ error: "Quantité invalide." })
          .min(1, { error: "Quantité invalide." })
          .max(MAX_QUANTITE_PAR_ARTICLE, { error: `${MAX_QUANTITE_PAR_ARTICLE} articles au plus par type.` }),
      }),
    )
    .min(1, { error: "Ajoutez au moins un article." })
    .max(50, { error: "Trop de types d'articles dans une seule commande." }),
  observations: z.string().trim().max(1000, { error: "Remarques trop longues (1 000 caractères au plus)." }).default(""),
  datePromise: z.string().regex(JOUR, { error: "Choisissez une date de restitution." }),
});
export type SaisieCommande = z.infer<typeof saisieCommandeSchema>;

export type ArticleCatalogue = {
  id: string;
  code: string;
  nom: string;
  prixClient: number;
  prixPressing: number;
  actif: boolean;
};

export type LignePreparee = {
  articleId: string;
  libelle: string;
  quantite: number;
  prixClientUnitaire: number;
  prixPressingUnitaire: number;
};

export type CommandePreparee = {
  lignes: LignePreparee[];
  /** une étiquette par pièce physique, dans l'ordre des lignes */
  pieces: { ligneIndex: number; etiquette: string }[];
  montants: Montants;
  observations: string | null;
  datePromise: string;
};

export type ResultatPreparation = { ok: true; commande: CommandePreparee } | { ok: false; message: string };

/** CMD-0001 … CMD-9999, puis CMD-10000 sans tronquer. */
export function formaterNumero(sequence: number): string {
  return `CMD-${String(sequence).padStart(4, "0")}`;
}

/** Étiquette d'une pièce : CMD-0142 → ET-0142-01. */
export function formaterEtiquette(numero: string, rang: number): string {
  return `ET-${numero.replace(/^CMD-/, "")}-${String(rang).padStart(2, "0")}`;
}

function jourValide(jour: string): boolean {
  const d = new Date(`${jour}T12:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === jour;
}

/**
 * Transforme une saisie validée en commande prête à enregistrer.
 * @param catalogue articles du pressing de l'acteur (lus en base)
 * @param aujourdHui jour courant à l'heure du Bénin (AAAA-MM-JJ)
 */
export function preparerCommande(
  saisie: SaisieCommande,
  catalogue: ArticleCatalogue[],
  numero: string,
  aujourdHui: string,
): ResultatPreparation {
  if (!jourValide(saisie.datePromise)) return { ok: false, message: "Choisissez une date de restitution." };
  if (saisie.datePromise < aujourdHui) return { ok: false, message: "La date promise ne peut pas être dans le passé." };
  if (saisie.datePromise > ajouterJours(aujourdHui, HORIZON_MAX_JOURS))
    return { ok: false, message: `La date promise doit être dans les ${HORIZON_MAX_JOURS} prochains jours.` };

  const ids = saisie.articles.map((a) => a.articleId);
  if (new Set(ids).size !== ids.length) return { ok: false, message: "Un même article apparaît deux fois : regroupez les quantités." };

  const parId = new Map(catalogue.map((a) => [a.id, a]));
  const lignes: LignePreparee[] = [];
  for (const { articleId, quantite } of saisie.articles) {
    const article = parId.get(articleId);
    if (!article || !article.actif) return { ok: false, message: "Un article n'est plus proposé au catalogue. Rechargez la page." };
    lignes.push({
      articleId,
      libelle: article.nom,
      quantite,
      prixClientUnitaire: article.prixClient,
      prixPressingUnitaire: article.prixPressing,
    });
  }

  const total = lignes.reduce((s, l) => s + l.quantite, 0);
  if (total > MAX_PIECES_PAR_COMMANDE) return { ok: false, message: `Une commande compte ${MAX_PIECES_PAR_COMMANDE} articles au plus.` };

  const pieces: CommandePreparee["pieces"] = [];
  let rang = 0;
  lignes.forEach((l, ligneIndex) => {
    for (let i = 0; i < l.quantite; i++) pieces.push({ ligneIndex, etiquette: formaterEtiquette(numero, ++rang) });
  });

  return {
    ok: true,
    commande: {
      lignes,
      pieces,
      montants: calculerMontants(lignes),
      observations: saisie.observations || null,
      datePromise: saisie.datePromise,
    },
  };
}

/* ---------- client du partenaire ---------- */

export const saisieClientSchema = z.object({
  nom: z.string().trim().min(2, { error: "Indiquez le nom du client." }).max(120, { error: "Nom trop long." }),
  telephone: z.string().trim().min(1, { error: "Indiquez le numéro de téléphone du client." }),
  quartier: z.string().trim().max(120, { error: "Quartier trop long." }).default(""),
});

export type ClientPrepare = { nom: string; telephone: string; quartier: string | null };

export function preparerClient(brut: unknown): { ok: true; client: ClientPrepare } | { ok: false; message: string; champ?: string } {
  const r = saisieClientSchema.safeParse(brut);
  if (!r.success) {
    const premier = r.error.issues[0];
    return { ok: false, message: premier?.message ?? "Saisie invalide.", champ: premier?.path[0]?.toString() };
  }
  const tel = normaliserTelephone(r.data.telephone);
  if (!tel.ok) return { ok: false, message: tel.message, champ: "telephone" };
  return { ok: true, client: { nom: r.data.nom, telephone: tel.e164, quartier: r.data.quartier || null } };
}
