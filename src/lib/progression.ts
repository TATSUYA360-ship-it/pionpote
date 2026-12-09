// progression.ts : le niveau du joueur et ses exercices déjà faits.
//
// Tout est gardé dans le téléphone (localStorage), rien n'est envoyé sur internet.
// Le niveau est un nombre, comme le classement des joueurs d'échecs : 600 = débutant,
// 1500 = bon joueur. Il monte quand tu réussis un exercice et baisse quand tu le rates,
// un peu plus ou un peu moins selon la difficulté de l'exercice (comme le classement Elo).
// Les exercices proposés sont toujours choisis près de ton niveau.
import { EXERCICES, type Categorie, type Exercice } from "./exercices";

export type Progression = {
  niveau: number;
  faits: string[]; // les numéros des exercices déjà faits
  reussis: number;
  rates: number;
  serie: number; // réussites d'affilée
};

const CLE = "pionpote-exercices";
export const NIVEAU_MIN = 400;
export const NIVEAU_MAX = 2200;

/** Les trois choix du début : « Je débute », etc. */
export const DEPARTS = [
  { niveau: 600, nom: "Je débute", detail: "Je connais à peine les règles" },
  { niveau: 900, nom: "Je connais les règles", detail: "Je joue de temps en temps" },
  { niveau: 1300, nom: "Je joue souvent", detail: "Je gagne contre mes amis" },
];

export function lireProgression(): Progression | null {
  try {
    const brut = localStorage.getItem(CLE);
    if (!brut) return null;
    const p = JSON.parse(brut) as Progression;
    return typeof p.niveau === "number" ? p : null;
  } catch {
    return null;
  }
}

export function enregistrer(p: Progression) {
  try {
    localStorage.setItem(CLE, JSON.stringify(p));
  } catch {
    // stockage bloqué (navigation privée) : la progression ne sera pas gardée
  }
}

export function nouvelleProgression(niveau: number): Progression {
  return { niveau, faits: [], reussis: 0, rates: 0, serie: 0 };
}

// Les paliers de niveau : chacun a un nom, et commence à un certain nombre de points.
const PALIERS = [
  { depuis: NIVEAU_MIN, nom: "Premiers pas" },
  { depuis: 700, nom: "Apprenti" },
  { depuis: 1000, nom: "Bon joueur" },
  { depuis: 1300, nom: "Joueur solide" },
  { depuis: 1600, nom: "Très fort" },
];

/** Le niveau en mots, pour l'afficher. */
export function niveauEnMots(niveau: number): string {
  return [...PALIERS].reverse().find((p) => niveau >= p.depuis)!.nom;
}

/**
 * Où en est le joueur dans son palier, pour la barre « au feutre » :
 * part = de 0 (début du palier) à 1 (palier suivant atteint), et le nom du palier suivant.
 */
export function avancement(niveau: number): { part: number; suivant: string | null; reste: number } {
  const i = PALIERS.findLastIndex((p) => niveau >= p.depuis);
  const debut = PALIERS[i].depuis;
  const fin = PALIERS[i + 1]?.depuis ?? NIVEAU_MAX;
  return {
    part: Math.min(1, Math.max(0, (niveau - debut) / (fin - debut))),
    suivant: PALIERS[i + 1]?.nom ?? null,
    reste: Math.max(0, fin - niveau),
  };
}

/**
 * Met à jour le niveau après un exercice.
 * score : 1 = réussi, 0.5 = réussi avec un indice, 0 = raté.
 * Les 10 premiers exercices font bouger le niveau plus vite, pour trouver le bon niveau.
 */
export function apresExercice(p: Progression, ex: Exercice, score: number): Progression {
  const attendu = 1 / (1 + 10 ** ((ex.note - p.niveau) / 400));
  const k = p.reussis + p.rates < 10 ? 80 : 40;
  const niveau = Math.round(Math.min(NIVEAU_MAX, Math.max(NIVEAU_MIN, p.niveau + k * (score - attendu))));
  const reussi = score > 0;
  return {
    niveau,
    faits: [...p.faits.filter((id) => id !== ex.id), ex.id].slice(-600),
    reussis: p.reussis + (reussi ? 1 : 0),
    rates: p.rates + (reussi ? 0 : 1),
    serie: reussi ? p.serie + 1 : 0,
  };
}

/**
 * Choisit le prochain exercice : dans la catégorie voulue (ou toutes, pour « Mélange »),
 * pas encore fait, et parmi les 6 plus proches du niveau du joueur (au hasard, pour varier).
 */
export function choisirExercice(p: Progression, cat: Categorie | "melange", sauf?: string): Exercice {
  const dansCat = EXERCICES.filter((e) => (cat === "melange" || e.cat === cat) && e.id !== sauf);
  const dejaFaits = new Set(p.faits);
  let pool = dansCat.filter((e) => !dejaFaits.has(e.id));
  if (pool.length === 0) pool = dansCat; // tout est fait : on recommence
  const proches = [...pool].sort((a, b) => Math.abs(a.note - p.niveau) - Math.abs(b.note - p.niveau)).slice(0, 6);
  return proches[Math.floor(Math.random() * proches.length)];
}
