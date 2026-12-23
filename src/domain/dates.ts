/**
 * Dates métier. Le pressing travaille à l'heure du Bénin (UTC+1, sans heure d'été).
 * Les dates promises sont des jours calendaires « AAAA-MM-JJ », sans heure.
 */
export const FUSEAU = "Africa/Porto-Novo";

/** Jour calendaire (AAAA-MM-JJ) d'un instant, à l'heure du Bénin. */
export function jourLocal(instant: Date = new Date()): string {
  // en-CA formate en AAAA-MM-JJ
  return new Intl.DateTimeFormat("en-CA", { timeZone: FUSEAU, year: "numeric", month: "2-digit", day: "2-digit" }).format(instant);
}

/** Ajoute un nombre de jours à un jour calendaire AAAA-MM-JJ. */
export function ajouterJours(jour: string, n: number): string {
  const d = new Date(`${jour}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** « mer. 9 déc. » */
export function formaterJour(jour: string): string {
  return new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" }).format(new Date(`${jour}T12:00:00Z`));
}

/** « 9 déc. à 08:40 » */
export function formaterHorodatage(instant: Date): string {
  const jour = new Intl.DateTimeFormat("fr-FR", { timeZone: FUSEAU, day: "numeric", month: "short" }).format(instant);
  const heure = new Intl.DateTimeFormat("fr-FR", { timeZone: FUSEAU, hour: "2-digit", minute: "2-digit" }).format(instant);
  return `${jour} à ${heure}`;
}

/** Le Bénin est à UTC+1 toute l'année : pas de changement d'heure à gérer. */
const DECALAGE = "+01:00";

/** Instant de minuit (heure du Bénin) au début d'un jour calendaire. */
export function debutJourLocal(jour: string): Date {
  return new Date(`${jour}T00:00:00${DECALAGE}`);
}

/** Vrai pour une date calendaire AAAA-MM-JJ qui existe (refuse 2026-02-30). */
export function estJourValide(jour: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(jour)) return false;
  const d = new Date(`${jour}T12:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === jour;
}

/** Nombre de jours de `du` à `au` (0 si identiques, négatif si `au` précède `du`). */
export function joursEntre(du: string, au: string): number {
  return Math.round((Date.parse(`${au}T00:00:00Z`) - Date.parse(`${du}T00:00:00Z`)) / 86_400_000);
}

/** « 9 déc. 2026 » */
export function formaterJourLong(jour: string): string {
  return new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" }).format(new Date(`${jour}T12:00:00Z`));
}

/** Jours de retard d'une date promise par rapport à aujourd'hui (0 si à l'heure). */
export function joursDeRetard(datePromise: string, aujourdHui: string): number {
  const ecart = (Date.parse(`${aujourdHui}T00:00:00Z`) - Date.parse(`${datePromise}T00:00:00Z`)) / 86_400_000;
  return ecart > 0 ? ecart : 0;
}
