// objectifs.ts : l'entraînement de tous les jours.
//
// Chaque jour, le joueur a un objectif : réussir un certain nombre d'exercices
// (3 « Tranquille », 5 « Régulier » ou 10 « Costaud », au choix).
// On compte aussi la « série » : le nombre de jours d'affilée où l'objectif a été atteint,
// et le record. Si un jour est raté, la série repart à zéro.
//
// Tout est gardé dans le téléphone (localStorage), rien n'est envoyé sur internet.
// Pour chaque jour, on garde le nombre d'exercices réussis ET l'objectif de ce jour-là
// (comme ça, changer d'objectif ne change pas les jours passés).

export type Jour = { r: number; o: number }; // r = réussis, o = objectif ce jour-là
export type Objectifs = { objectif: number; jours: Record<string, Jour>; record: number };

const CLE = "pionpote-objectifs";

export const CHOIX_OBJECTIF = [
  { n: 3, nom: "Tranquille" },
  { n: 5, nom: "Régulier" },
  { n: 10, nom: "Costaud" },
];

/** La date du jour (ou d'il y a n jours) au format « 2026-12-09 », à l'heure du téléphone. */
export function dateDuJour(ilYa = 0): string {
  const d = new Date();
  d.setDate(d.getDate() - ilYa);
  const deux = (x: number) => String(x).padStart(2, "0");
  return `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`;
}

export function lireObjectifs(): Objectifs {
  try {
    const o = JSON.parse(localStorage.getItem(CLE) ?? "null") as Objectifs | null;
    if (o && typeof o.objectif === "number" && o.jours) return { ...o, record: o.record ?? 0 };
  } catch {
    // illisible : on repart de zéro
  }
  return { objectif: 3, jours: {}, record: 0 };
}

function enregistrer(o: Objectifs) {
  try {
    localStorage.setItem(CLE, JSON.stringify(o));
  } catch {
    // stockage bloqué (navigation privée) : tant pis
  }
}

const atteint = (j?: Jour) => !!j && j.r >= j.o;

/** Le nombre de jours d'affilée avec l'objectif atteint (aujourd'hui compte s'il est déjà atteint). */
export function serie(o: Objectifs): number {
  let n = 0;
  // Si l'objectif d'aujourd'hui n'est pas encore atteint, la série n'est pas perdue : on part d'hier.
  let i = atteint(o.jours[dateDuJour()]) ? 0 : 1;
  while (atteint(o.jours[dateDuJour(i)])) {
    n += 1;
    i += 1;
  }
  return n;
}

/** Aujourd'hui : combien de réussis, sur quel objectif. */
export function aujourdhui(o: Objectifs): Jour {
  return o.jours[dateDuJour()] ?? { r: 0, o: o.objectif };
}

/** Les 7 derniers jours (du plus ancien à aujourd'hui), pour les petits ronds de la semaine. */
export function semaine(o: Objectifs): { lettre: string; atteint: boolean; aujourdhui: boolean }[] {
  const LETTRES = ["D", "L", "M", "M", "J", "V", "S"]; // dimanche = 0
  return Array.from({ length: 7 }, (_, k) => {
    const ilYa = 6 - k;
    const d = new Date();
    d.setDate(d.getDate() - ilYa);
    return { lettre: LETTRES[d.getDay()], atteint: atteint(o.jours[dateDuJour(ilYa)]), aujourdhui: ilYa === 0 };
  });
}

/** Un exercice vient d'être réussi : on l'ajoute au compte du jour. */
export function compterReussite(o: Objectifs): Objectifs {
  const cle = dateDuJour();
  const j = aujourdhui(o);
  const jours = { ...o.jours, [cle]: { r: j.r + 1, o: j.o } };
  // On ne garde que les 60 derniers jours.
  for (const d of Object.keys(jours)) if (d < dateDuJour(60)) delete jours[d];
  const nouveau = { ...o, jours };
  nouveau.record = Math.max(o.record, serie(nouveau));
  enregistrer(nouveau);
  return nouveau;
}

/** Change l'objectif (il s'applique dès aujourd'hui). */
export function changerObjectif(o: Objectifs, n: number): Objectifs {
  const j = aujourdhui(o);
  const nouveau = { ...o, objectif: n, jours: { ...o.jours, [dateDuJour()]: { r: j.r, o: n } } };
  nouveau.record = Math.max(o.record, serie(nouveau));
  enregistrer(nouveau);
  return nouveau;
}
