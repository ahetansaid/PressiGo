/**
 * Écritures sur les commandes (ADR-001 §4 et §5).
 *
 * Règles appliquées à chaque appel, quel que soit l'appelant :
 * - l'acteur vient de la session (jamais du navigateur) ;
 * - toute lecture est filtrée par pressing ET, pour un partenaire, par propriétaire ;
 * - le navigateur n'envoie que des références et des intentions : prix, montants, numéro,
 *   étiquettes et listes de pièces à contrôler sont relus en base ;
 * - la commande est verrouillée (FOR UPDATE) le temps de la transition : deux validations
 *   simultanées ne peuvent pas sauter une étape ;
 * - chaque écriture produit un événement daté et attribué, et une ligne de journal.
 */
import { and, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import * as schema from "@/db/schema";
import { appliquer, ETAPES, type Acteur, type Action, type EtatCommande } from "@/domain/commande/machine";
import { formaterNumero, preparerClient, preparerCommande, saisieCommandeSchema } from "@/domain/commande/prise";
import { INTROUVABLE, journaliser, refus, type BaseDeDonnees, type Refus } from "./base";
import { notifier } from "./notifications";

const identifiant = z.uuid();

/* ======================================================================
 * Clients du partenaire
 * ====================================================================== */

export type ClientCree = { id: string; nom: string; telephone: string; quartier: string | null };

export async function creerClient(db: BaseDeDonnees, acteur: Acteur, brut: unknown): Promise<{ ok: true; client: ClientCree } | Refus> {
  if (acteur.role !== "partenaire") return refus("Seul un partenaire peut ajouter un client à son carnet.");
  const p = preparerClient(brut);
  if (!p.ok) return p;

  return db.transaction(async (tx) => {
    const [existant] = await tx
      .select({ id: schema.clients.id })
      .from(schema.clients)
      .where(
        and(
          eq(schema.clients.pressingId, acteur.pressingId),
          eq(schema.clients.partenaireId, acteur.id),
          eq(schema.clients.telephone, p.client.telephone),
        ),
      )
      .limit(1);
    if (existant) return refus("Ce numéro est déjà dans votre carnet de clients.", "telephone");

    const [c] = await tx
      .insert(schema.clients)
      .values({ pressingId: acteur.pressingId, partenaireId: acteur.id, ...p.client })
      .returning({ id: schema.clients.id, nom: schema.clients.nom, telephone: schema.clients.telephone, quartier: schema.clients.quartier });
    await journaliser(tx, acteur, "client.creer", "client", c.id, { nom: c.nom });
    return { ok: true as const, client: c };
  });
}

/* ======================================================================
 * Prise de commande
 * ====================================================================== */

export async function creerCommande(
  db: BaseDeDonnees,
  acteur: Acteur,
  brut: unknown,
  aujourdHui: string,
): Promise<{ ok: true; id: string; numero: string } | Refus> {
  if (acteur.role !== "partenaire") return refus("Seul un partenaire peut prendre une commande.");
  const s = saisieCommandeSchema.safeParse(brut);
  if (!s.success) return refus(s.error.issues[0]?.message ?? "Saisie invalide.");
  const saisie = s.data;

  return db.transaction(async (tx) => {
    // le client doit appartenir à CE partenaire, dans CE pressing
    const [client] = await tx
      .select({ id: schema.clients.id })
      .from(schema.clients)
      .where(
        and(
          eq(schema.clients.id, saisie.clientId),
          eq(schema.clients.pressingId, acteur.pressingId),
          eq(schema.clients.partenaireId, acteur.id),
        ),
      )
      .limit(1);
    if (!client) return refus("Ce client n'est pas dans votre carnet.");

    // prix lus dans le catalogue du pressing de l'acteur uniquement
    const catalogue = await tx
      .select({
        id: schema.articlesCatalogue.id,
        code: schema.articlesCatalogue.code,
        nom: schema.articlesCatalogue.nom,
        prixClient: schema.articlesCatalogue.prixClient,
        prixPressing: schema.articlesCatalogue.prixPressing,
        actif: schema.articlesCatalogue.actif,
      })
      .from(schema.articlesCatalogue)
      .where(
        and(
          eq(schema.articlesCatalogue.pressingId, acteur.pressingId),
          inArray(
            schema.articlesCatalogue.id,
            saisie.articles.map((a) => a.articleId),
          ),
        ),
      );

    // numéro suivant : verrou de transaction par pressing, pour que deux prises simultanées
    // n'obtiennent jamais le même numéro
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`commandes:${acteur.pressingId}`}))`);
    const [{ dernier }] = await tx
      .select({ dernier: sql<number>`coalesce(max(nullif(regexp_replace(${schema.commandes.numero}, '\\D', '', 'g'), '')::int), 0)` })
      .from(schema.commandes)
      .where(eq(schema.commandes.pressingId, acteur.pressingId));
    const numero = formaterNumero(Number(dernier) + 1);

    const prep = preparerCommande(saisie, catalogue, numero, aujourdHui);
    if (!prep.ok) return prep;
    const c = prep.commande;

    const [commande] = await tx
      .insert(schema.commandes)
      .values({
        pressingId: acteur.pressingId,
        numero,
        partenaireId: acteur.id,
        clientId: client.id,
        statut: "transmise",
        datePromise: c.datePromise,
        observations: c.observations,
        montantClient: c.montants.client,
        montantPressing: c.montants.pressing,
      })
      .returning({ id: schema.commandes.id });

    const lignes = await tx
      .insert(schema.lignesCommande)
      .values(c.lignes.map((l) => ({ commandeId: commande.id, ...l })))
      .returning({ id: schema.lignesCommande.id });

    await tx.insert(schema.pieces).values(
      c.pieces.map((p) => ({
        pressingId: acteur.pressingId,
        commandeId: commande.id,
        ligneId: lignes[p.ligneIndex].id,
        etiquette: p.etiquette,
      })),
    );

    await tx.insert(schema.evenementsCommande).values({
      pressingId: acteur.pressingId,
      commandeId: commande.id,
      auteurId: acteur.id,
      action: "creer",
      deStatut: null,
      versStatut: "transmise",
      observation: c.observations,
    });
    await journaliser(tx, acteur, "commande.creer", "commande", commande.id, {
      numero,
      articles: c.montants.articles,
      montantClient: c.montants.client,
      montantPressing: c.montants.pressing,
    });

    return { ok: true as const, id: commande.id, numero };
  });
}

/* ======================================================================
 * Transitions (réception, étapes, récupération, remise, annulation)
 * ====================================================================== */

const motif = z.string().trim().min(1, { error: "Indiquez la raison en quelques mots." }).max(500, { error: "Raison trop longue." });

/** Ce que le navigateur peut demander. Les pièces attendues ne viennent JAMAIS de lui. */
export const demandeSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("receptionner"),
    verdicts: z.record(z.string(), z.enum(["conforme", "ecart"])),
    commentaires: z.record(z.string(), z.string().trim().max(500)).default({}),
  }),
  z.object({ type: z.literal("valider_etape"), etape: z.enum(ETAPES) }),
  z.object({ type: z.literal("reporter"), motif }),
  z.object({ type: z.literal("recuperer"), piecesVerifiees: z.array(z.string()).max(1000) }),
  z.object({ type: z.literal("remettre_client") }),
  z.object({ type: z.literal("annuler"), motif }),
]);
export type Demande = z.infer<typeof demandeSchema>;

export async function transitionner(
  db: BaseDeDonnees,
  acteur: Acteur,
  commandeId: unknown,
  brut: unknown,
): Promise<{ ok: true; statut: EtatCommande["statut"]; etape: EtatCommande["etape"] } | Refus> {
  const id = identifiant.safeParse(commandeId);
  if (!id.success) return refus(INTROUVABLE);
  const d = demandeSchema.safeParse(brut);
  if (!d.success) return refus(d.error.issues[0]?.message ?? "Demande invalide.");
  const demande = d.data;

  return db.transaction(async (tx) => {
    const filtres = [eq(schema.commandes.id, id.data), eq(schema.commandes.pressingId, acteur.pressingId)];
    if (acteur.role === "partenaire") filtres.push(eq(schema.commandes.partenaireId, acteur.id));

    const [cmd] = await tx
      .select({
        id: schema.commandes.id,
        numero: schema.commandes.numero,
        pressingId: schema.commandes.pressingId,
        partenaireId: schema.commandes.partenaireId,
        statut: schema.commandes.statut,
        etape: schema.commandes.etape,
      })
      .from(schema.commandes)
      .where(and(...filtres))
      .for("update");
    if (!cmd) return refus(INTROUVABLE);

    const piecesAttendues = (
      await tx.select({ id: schema.pieces.id }).from(schema.pieces).where(eq(schema.pieces.commandeId, cmd.id))
    ).map((p) => p.id);

    let action: Action;
    switch (demande.type) {
      case "receptionner": {
        const sansCommentaire = piecesAttendues.find((p) => demande.verdicts[p] === "ecart" && !demande.commentaires[p]);
        if (sansCommentaire) return refus("Décrivez chaque écart constaté.");
        action = { type: "receptionner", verdicts: demande.verdicts, piecesAttendues };
        break;
      }
      case "recuperer":
        action = { type: "recuperer", piecesVerifiees: demande.piecesVerifiees, piecesAttendues };
        break;
      case "valider_etape":
      case "reporter":
      case "remettre_client":
      case "annuler":
        action = demande;
        break;
    }

    const etat: EtatCommande = { id: cmd.id, pressingId: cmd.pressingId, partenaireId: cmd.partenaireId, statut: cmd.statut, etape: cmd.etape };
    const r = appliquer(etat, action, acteur);
    if (!r.ok) return refus(r.message);

    const maintenant = new Date();
    const horodatages: Partial<typeof schema.commandes.$inferInsert> = {};
    if (demande.type === "receptionner") horodatages.recueLe = maintenant;
    if (r.etat.statut === "prete" && cmd.statut !== "prete") horodatages.preteLe = maintenant;
    if (r.etat.statut === "remise_partenaire") horodatages.remisePartenaireLe = maintenant;
    if (r.etat.statut === "cloturee") horodatages.clotureeLe = maintenant;

    // la ligne est verrouillée ; la condition sur l'ancien statut est une seconde garde
    const maj = await tx
      .update(schema.commandes)
      .set({ statut: r.etat.statut, etape: r.etat.etape, ...horodatages })
      .where(and(eq(schema.commandes.id, cmd.id), eq(schema.commandes.statut, cmd.statut)))
      .returning({ id: schema.commandes.id });
    if (maj.length !== 1) return refus("La commande vient d'être modifiée par quelqu'un d'autre. Rechargez la page.");

    await tx.insert(schema.evenementsCommande).values(r.evenement);

    // contrôles contradictoires : une ligne par pièce, relue en base
    if (demande.type === "receptionner" || demande.type === "recuperer") {
      const [controle] = await tx
        .insert(schema.controles)
        .values({
          pressingId: acteur.pressingId,
          commandeId: cmd.id,
          type: demande.type === "receptionner" ? "reception" : "remise",
          effectuePar: acteur.id,
        })
        .returning({ id: schema.controles.id });
      await tx.insert(schema.controlePieces).values(
        piecesAttendues.map((pieceId) => {
          const ecart = demande.type === "receptionner" && demande.verdicts[pieceId] === "ecart";
          return {
            controleId: controle.id,
            pieceId,
            verdict: ecart ? ("ecart" as const) : ("conforme" as const),
            commentaire: ecart && demande.type === "receptionner" ? demande.commentaires[pieceId] : null,
          };
        }),
      );
    }

    // le partenaire est prévenu des deux moments qui l'attendent : la prise en charge et « prête »
    const lien = `/partenaire/commandes/${cmd.id}`;
    if (demande.type === "receptionner") {
      const n = piecesAttendues.length;
      const ecarts = r.evenement.ecarts;
      await notifier(tx, {
        pressingId: acteur.pressingId,
        destinataireId: cmd.partenaireId,
        type: "commande",
        titre: `${cmd.numero} prise en charge`,
        corps: `${n} article${n > 1 ? "s" : ""} reçu${n > 1 ? "s" : ""} et vérifié${n > 1 ? "s" : ""} au pressing${
          ecarts ? `, dont ${ecarts} avec un écart signalé : consultez le détail` : ""
        }.`,
        lien,
      });
    } else if (r.etat.statut === "prete" && cmd.statut !== "prete") {
      await notifier(tx, {
        pressingId: acteur.pressingId,
        destinataireId: cmd.partenaireId,
        type: "commande",
        titre: `${cmd.numero} est prête`,
        corps: "La commande est rangée et vous attend au pressing.",
        lien,
      });
    }

    await journaliser(tx, acteur, `commande.${demande.type}`, "commande", cmd.id, {
      numero: cmd.numero,
      de: { statut: cmd.statut, etape: cmd.etape },
      vers: { statut: r.etat.statut, etape: r.etat.etape },
      ecarts: r.evenement.ecarts,
    });

    return { ok: true as const, statut: r.etat.statut, etape: r.etat.etape };
  });
}
