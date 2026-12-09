// minuteur.ts : le réglage du minuteur des exercices, gardé dans le téléphone.
// - null      : « Libre » : pas de limite, le minuteur compte juste le temps passé ;
// - un nombre : « contre la montre » : secondes pour trouver la solution. Quand le temps est
//               écoulé, Pote montre la solution et l'exercice compte comme raté.

const CLE = "pionpote-minuteur";

export const CHOIX_MINUTEUR: { s: number | null; nom: string }[] = [
  { s: null, nom: "Libre" },
  { s: 30, nom: "30 s" },
  { s: 60, nom: "1 min" },
  { s: 180, nom: "3 min" },
];

export function lireMinuteur(): number | null {
  try {
    const v = Number(localStorage.getItem(CLE));
    return CHOIX_MINUTEUR.some((c) => c.s === v) ? v : null;
  } catch {
    return null;
  }
}

export function enregistrerMinuteur(s: number | null) {
  try {
    localStorage.setItem(CLE, s === null ? "" : String(s));
  } catch {
    // stockage bloqué : le choix ne sera pas gardé
  }
}

/** 83 → « 1:23 », 9 → « 0:09 ». */
export function enMinutes(secondes: number): string {
  const s = Math.max(0, Math.floor(secondes));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** 23 → « 23 secondes », 83 → « 1 minute 23 », 120 → « 2 minutes ». */
export function enMots(secondes: number): string {
  const s = Math.max(1, Math.round(secondes));
  if (s < 60) return `${s} seconde${s > 1 ? "s" : ""}`;
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m} minute${m > 1 ? "s" : ""}${r ? ` ${r}` : ""}`;
}
