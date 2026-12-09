// defi.ts : le « défi chrono » : trouver le plus d'exercices possible en un temps donné.
//
// Règles :
//  - on choisit la durée : 1, 3 ou 5 minutes ;
//  - les exercices commencent faciles (un peu sous ton niveau) puis deviennent plus durs
//    à chaque exercice trouvé ;
//  - un mauvais coup = exercice raté, on passe tout de suite au suivant ;
//  - le score = le nombre d'exercices trouvés. Le meilleur score de chaque durée (le record)
//    est gardé dans le téléphone.
import type { Exercice } from "./exercices";

export const DUREES = [
  { s: 60, nom: "1 min" },
  { s: 180, nom: "3 min" },
  { s: 300, nom: "5 min" },
];

const CLE = "pionpote-defi";
export type Records = Record<string, number>; // durée en secondes → meilleur score

export function lireRecords(): Records {
  try {
    return (JSON.parse(localStorage.getItem(CLE) ?? "{}") as Records) ?? {};
  } catch {
    return {};
  }
}

/** Enregistre le score s'il bat le record. Renvoie true si c'est un nouveau record. */
export function enregistrerScore(duree: number, score: number): boolean {
  const r = lireRecords();
  if (score <= (r[duree] ?? 0)) return false;
  r[duree] = score;
  try {
    localStorage.setItem(CLE, JSON.stringify(r));
  } catch {
    // stockage bloqué : le record ne sera pas gardé
  }
  return true;
}

/** La difficulté du premier exercice : un peu sous le niveau du joueur, pour se lancer. */
export function difficulteDeDepart(niveau: number): number {
  return Math.max(400, niveau - 250);
}

/** Chaque exercice trouvé rend le suivant un peu plus dur. */
export const PAS_DIFFICULTE = 60;

/** Le prochain exercice du défi : proche de la difficulté visée, jamais deux fois le même. */
export function exerciceDuDefi(tous: Exercice[], cible: number, dejaVus: Set<string>): Exercice {
  const pool = tous.filter((e) => !dejaVus.has(e.id));
  const proches = [...(pool.length ? pool : tous)]
    .sort((a, b) => Math.abs(a.note - cible) - Math.abs(b.note - cible))
    .slice(0, 4);
  return proches[Math.floor(Math.random() * proches.length)];
}
