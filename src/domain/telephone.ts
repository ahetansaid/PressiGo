/**
 * Numéros de téléphone : on stocke le format international E.164 (+229XXXXXXXXXX).
 * Bénin : numéros à 10 chiffres commençant par 01 depuis novembre 2024 (ex. 01 97 45 12 30).
 * Un numéro étranger saisi avec son indicatif (+33…, 00225…) est accepté tel quel.
 */
export type ResultatTelephone = { ok: true; e164: string } | { ok: false; message: string };

const MESSAGE = "Saisissez un numéro à 10 chiffres, par exemple 01 97 45 12 30.";

export function normaliserTelephone(saisie: string): ResultatTelephone {
  const brut = saisie.trim().replace(/[\s.\-()]/g, "");
  if (!brut) return { ok: false, message: MESSAGE };

  let chiffres: string;
  if (brut.startsWith("+")) chiffres = brut.slice(1);
  else if (brut.startsWith("00")) chiffres = brut.slice(2);
  else chiffres = brut;
  if (!/^\d+$/.test(chiffres)) return { ok: false, message: MESSAGE };

  const international = brut.startsWith("+") || brut.startsWith("00");
  if (!international) {
    // saisie locale béninoise
    if (chiffres.length === 10 && chiffres.startsWith("01")) return { ok: true, e164: `+229${chiffres}` };
    return { ok: false, message: MESSAGE };
  }
  if (chiffres.startsWith("229")) {
    const local = chiffres.slice(3);
    if (local.length === 10 && local.startsWith("01")) return { ok: true, e164: `+229${local}` };
    return { ok: false, message: MESSAGE };
  }
  // autre pays : longueur E.164 plausible (8 à 15 chiffres)
  if (chiffres.length >= 8 && chiffres.length <= 15) return { ok: true, e164: `+${chiffres}` };
  return { ok: false, message: MESSAGE };
}

/** Affichage lisible : +2290197451230 → « 01 97 45 12 30 ». */
export function formaterTelephone(e164: string): string {
  if (e164.startsWith("+229") && e164.length === 14) return e164.slice(4).replace(/(\d{2})(?=\d)/g, "$1 ");
  return e164;
}
