// perso.ts : les « exercices personnalisés » (page /exercices/perso).
//
// L'idée : tes propres erreurs sont les meilleurs exercices. Quand Stockfish revoit une de tes
// parties (bilan de partie, ou bouton « Chercher mes erreurs »), chaque coup noté « Erreur » ou
// « Gaffe » devient un exercice : on remet la position d'avant ta faute et tu cherches mieux.
//
// On classe aussi chaque faute dans une « famille » (mat raté, pièce laissée sans protection,
// double attaque pas vue…), en regardant seulement des faits sûrs : les coups de Stockfish et
// les règles (chess.js). Les familles qui reviennent le plus sont tes « points faibles », et
// Pote te propose des exercices Lichess sur ces thèmes-là.
//
// Règle d'or : aucun coup n'est inventé. La solution est le meilleur coup de Stockfish ; un autre
// coup est accepté seulement si Stockfish le juge presque aussi bon (vérifié dans le téléphone).
//
// Tout est gardé dans le téléphone (localStorage), rien n'est envoyé sur internet.
import { Chess } from "chess.js";
import type { EngineLine, StockfishEngine } from "./stockfish";
import type { Camp, Coup, Partie } from "./parties";
import { chances, noterCoup } from "./qualite";
import { VALEUR, cibles, jouer } from "./faits";
import { chargerExercices, type Categorie, type Exercice } from "./exercices";

// ---------------------------------------------------------------------------
// Les familles de fautes (et les exercices Lichess qui vont avec)
// ---------------------------------------------------------------------------

export type Famille = "mat_rate" | "mat_subi" | "piece_laissee" | "double_attaque" | "prise_ratee" | "ouverture" | "milieu";

export const FAMILLES: Record<
  Famille,
  { nom: string; court: string; phrase: string; cats: Categorie[]; themes?: string[] }
> = {
  mat_rate: {
    court: "mats ratés",
    nom: "Les échecs et mats ratés",
    phrase: "tu pouvais faire échec et mat, et tu ne l'as pas vu",
    cats: ["mat1", "mat2"],
  },
  mat_subi: {
    court: "mats à voir venir",
    nom: "Les mats que tu n'as pas vus venir",
    phrase: "après ton coup, l'adversaire pouvait te mettre échec et mat",
    cats: ["mat1", "mat2", "mat3"],
    themes: ["backRankMate", "kingsideAttack", "exposedKing", "smotheredMate"],
  },
  piece_laissee: {
    court: "pièces à protéger",
    nom: "Les pièces laissées sans protection",
    phrase: "après ton coup, l'adversaire pouvait te prendre une pièce",
    cats: ["ouverture", "milieu"],
    themes: ["hangingPiece", "trappedPiece", "pin", "skewer"],
  },
  double_attaque: {
    court: "doubles attaques",
    nom: "Les doubles attaques",
    phrase: "l'adversaire pouvait attaquer deux de tes pièces d'un coup",
    cats: ["ouverture", "milieu"],
    themes: ["fork", "discoveredAttack"],
  },
  prise_ratee: {
    court: "pièces à prendre",
    nom: "Les pièces gratuites pas prises",
    phrase: "tu pouvais gagner une pièce, et tu ne l'as pas prise",
    cats: ["ouverture", "milieu"],
    themes: ["hangingPiece", "capturingDefender", "trappedPiece", "fork"],
  },
  ouverture: {
    court: "début de partie",
    nom: "Les débuts de partie",
    phrase: "une erreur dans les premiers coups de la partie",
    cats: ["ouverture"],
  },
  milieu: {
    court: "milieu de partie",
    nom: "Le milieu de partie",
    phrase: "une erreur au milieu de la partie",
    cats: ["milieu"],
  },
};

/** Range une faute dans une famille, avec des faits sûrs seulement. */
function familleDe(fen: string, joue: string, avant: EngineLine[], apres: EngineLine | null, numero: number): Famille {
  const meilleur = avant[0];
  // 1. Il y avait un mat pour toi.
  if (meilleur?.score.type === "mate" && meilleur.score.value > 0) return "mat_rate";
  // 2. Après ton coup, l'adversaire a un mat.
  if (apres?.score.type === "mate" && apres.score.value > 0) return "mat_subi";
  const apresCoup = jouer(fen, joue);
  const reponse = apres?.pv[0] && apresCoup ? jouer(apresCoup.chess.fen(), apres.pv[0]) : null;
  if (reponse) {
    // 3. La meilleure réponse adverse attaque deux de tes pièces (cavalier ou plus) d'un coup.
    const moi: Camp = fen.split(" ")[1] === "b" ? "b" : "w";
    const lui: Camp = moi === "w" ? "b" : "w";
    const visees = cibles(reponse.chess, reponse.move.to, lui).filter((c) => VALEUR[c.type] >= 3);
    if (!reponse.move.captured && visees.length >= 2) return "double_attaque";
    // 4. La meilleure réponse adverse te prend une pièce (cavalier ou plus).
    if (reponse.move.captured && VALEUR[reponse.move.captured] >= 3) return "piece_laissee";
  }
  // 5. Le meilleur coup prenait une pièce (cavalier ou plus) et tu ne l'as pas fait.
  const bon = meilleur?.pv[0] ? jouer(fen, meilleur.pv[0]) : null;
  if (bon?.move.captured && VALEUR[bon.move.captured] >= 3 && !apresCoup?.move.captured) return "prise_ratee";
  // 6. Sinon : début ou milieu de partie.
  return numero <= 12 ? "ouverture" : "milieu";
}

// ---------------------------------------------------------------------------
// Les fautes gardées dans le téléphone
// ---------------------------------------------------------------------------

export type Faute = {
  id: string;
  partieId: string;
  adversaire: string;
  date: number;
  /** Numéro du coup dans la partie (1, 2, 3…), comme sur une feuille de partie. */
  numero: number;
  /** La position juste avant ta faute (c'est à toi de jouer). */
  fen: string;
  /** Le coup que tu avais joué dans la partie (format « e2e4 »). */
  joue: string;
  qualite: "erreur" | "gaffe";
  famille: Famille;
  /** Les 2 meilleurs coups de Stockfish dans cette position (vus de toi). */
  avant: EngineLine[];
  /** La meilleure ligne après ton coup (vue de l'adversaire), pour l'explication. */
  apres: EngineLine | null;
  /** Combien de fois tu l'as retrouvée du premier coup / ratée. */
  reussie: number;
  ratee: number;
  /** Dernier essai (en millisecondes), pour faire revenir d'abord celles pas revues depuis longtemps. */
  vue: number;
};

export type Memoire = {
  fautes: Faute[];
  /** Les parties déjà revues (pour ne pas les analyser deux fois). */
  revues: string[];
  /** Tes réussites par catégorie d'exercices Lichess : t = tentés, r = réussis du premier coup. */
  cats: Partial<Record<Categorie, { t: number; r: number }>>;
};

const CLE = "pionpote-perso";
const MAX_FAUTES = 80;

export function lirePerso(): Memoire {
  try {
    const m = JSON.parse(localStorage.getItem(CLE) ?? "null") as Memoire | null;
    if (m && Array.isArray(m.fautes) && Array.isArray(m.revues)) return { ...m, cats: m.cats ?? {} };
  } catch {
    // illisible : on repart de zéro
  }
  return { fautes: [], revues: [], cats: {} };
}

function garder(m: Memoire) {
  try {
    localStorage.setItem(CLE, JSON.stringify(m));
  } catch {
    // stockage plein ou interdit : tant pis
  }
}

/** Une ligne de Stockfish allégée (6 coups suffisent) pour prendre peu de place. */
const leger = (l: EngineLine): EngineLine => ({ multipv: l.multipv, depth: l.depth, score: l.score, pv: l.pv.slice(0, 6) });

/**
 * Les erreurs et gaffes du joueur dans une partie déjà analysée.
 * lignes[i] = analyse de la position avant le coup i (comme dans le bilan de partie).
 */
export function trouverFautes(partie: Partie, coups: Coup[], lignes: EngineLine[][]): Faute[] {
  const fautes: Faute[] = [];
  coups.forEach((c, i) => {
    if (c.camp !== partie.monCamp) return;
    const avant = lignes[i] ?? [];
    const apres = lignes[i + 1]?.[0] ?? null;
    const q = noterCoup(c.fenAvant, c.uci, avant, apres);
    if (q !== "erreur" && q !== "gaffe") return;
    if (!avant[0]?.pv[0] || avant[0].pv[0] === c.uci) return;
    const numero = Math.floor(i / 2) + 1;
    fautes.push({
      id: `${partie.id}-${i}`,
      partieId: partie.id,
      adversaire: partie.adversaire,
      date: partie.date,
      numero,
      fen: c.fenAvant,
      joue: c.uci,
      qualite: q,
      famille: familleDe(c.fenAvant, c.uci, avant, apres, numero),
      avant: avant.slice(0, 2).map(leger),
      apres: apres ? leger(apres) : null,
      reussie: 0,
      ratee: 0,
      vue: 0,
    });
  });
  return fautes;
}

/** Garde les fautes d'une partie qu'on vient d'analyser (appelé par le bilan et par « Chercher mes erreurs »).
 *  Renvoie le nombre de nouvelles fautes. */
export function retenirPartie(partie: Partie, coups: Coup[], lignes: EngineLine[][]): number {
  const m = lirePerso();
  const deja = new Set(m.fautes.map((f) => f.id));
  const nouvelles = trouverFautes(partie, coups, lignes).filter((f) => !deja.has(f.id));
  m.fautes = [...nouvelles, ...m.fautes].slice(0, MAX_FAUTES);
  m.revues = [partie.id, ...m.revues.filter((id) => id !== partie.id)].slice(0, 300);
  garder(m);
  return nouvelles.length;
}

/** Une faute est « corrigée » quand tu l'as retrouvée du premier coup plus souvent que ratée. */
export const corrigee = (f: Faute) => f.reussie > 0 && f.reussie > f.ratee;

/** Les fautes à rejouer, dans l'ordre : jamais essayées, puis ratées, puis les plus anciennes. */
export function fautesARejouer(m: Memoire): Faute[] {
  return m.fautes.filter((f) => !corrigee(f)).sort((a, b) => a.vue - b.vue || b.ratee - a.ratee);
}

/** Note un essai sur une faute (réussie du premier coup ou non). */
export function noterEssai(id: string, reussi: boolean): Memoire {
  const m = lirePerso();
  m.fautes = m.fautes.map((f) =>
    f.id === id ? { ...f, reussie: f.reussie + (reussi ? 1 : 0), ratee: f.ratee + (reussi ? 0 : 1), vue: Date.now() } : f,
  );
  garder(m);
  return m;
}

/** Retient le résultat d'un exercice Lichess (appelé par la page Exercices). */
export function noterCategorie(cat: Categorie, reussi: boolean) {
  const m = lirePerso();
  const c = m.cats[cat] ?? { t: 0, r: 0 };
  m.cats[cat] = { t: c.t + 1, r: c.r + (reussi ? 1 : 0) };
  garder(m);
}

// ---------------------------------------------------------------------------
// Les points faibles
// ---------------------------------------------------------------------------

export type PointFaible = { famille: Famille; fois: number; texte: string };

const NOMS_CAT: Record<Categorie, Famille> = {
  mat1: "mat_rate",
  mat2: "mat_rate",
  mat3: "mat_rate",
  ouverture: "ouverture",
  milieu: "milieu",
};

/**
 * Les points faibles, du plus fréquent au moins fréquent (3 au plus) :
 * les familles de fautes de tes parties, plus les catégories d'exercices où tu rates souvent.
 */
export function pointsFaibles(m: Memoire): PointFaible[] {
  const compte = new Map<Famille, number>();
  // Les 40 fautes les plus récentes (une ancienne faute corrigée compte moins).
  for (const f of m.fautes.slice(0, 40)) compte.set(f.famille, (compte.get(f.famille) ?? 0) + (corrigee(f) ? 0.5 : 1));
  const points: PointFaible[] = [...compte.entries()].map(([famille, n]) => {
    const fois = Math.round(n);
    return { famille, fois, texte: `${fois} fois dans tes parties, ${FAMILLES[famille].phrase}.` };
  });
  // Exercices Lichess : au moins 6 essais et moins d'une réussite sur deux.
  for (const [cat, c] of Object.entries(m.cats) as [Categorie, { t: number; r: number }][]) {
    if (c.t < 6 || c.r / c.t >= 0.5) continue;
    const famille = NOMS_CAT[cat];
    const texte = `En exercices, ${c.r} réussi${c.r > 1 ? "s" : ""} du premier coup sur ${c.t}.`;
    const deja = points.find((p) => p.famille === famille);
    if (deja) deja.texte += ` ${texte}`;
    else points.push({ famille, fois: c.t - c.r, texte });
  }
  return points.filter((p) => p.fois > 0).sort((a, b) => b.fois - a.fois).slice(0, 3);
}

/** Les exercices Lichess pour travailler une famille de fautes. */
export async function exercicesPour(famille: Famille): Promise<Exercice[]> {
  const { cats, themes } = FAMILLES[famille];
  const listes = await Promise.all(cats.map((c) => chargerExercices(c)));
  const tous = listes.flat();
  if (!themes) return tous;
  const choisis = tous.filter((e) => e.themes.some((t) => themes.includes(t)));
  return choisis.length >= 20 ? choisis : tous;
}

export function estFamille(x: string | null): x is Famille {
  return !!x && x in FAMILLES;
}

// ---------------------------------------------------------------------------
// Jouer une faute : le coup proposé est-il bon ?
// ---------------------------------------------------------------------------

/**
 * Vérifie le coup du joueur dans la position d'une faute.
 * - le meilleur coup de Stockfish : bon ;
 * - le coup joué dans la partie : raté (et on le dit) ;
 * - un autre coup : Stockfish regarde la position d'après ; bon s'il ne perd presque rien
 *   par rapport au meilleur coup (moins de 8 % de chances de gagner en moins).
 */
export async function verifierCoupFaute(
  f: Faute,
  uci: string,
  moteur: StockfishEngine,
): Promise<"meilleur" | "bon" | "comme-partie" | "rate"> {
  const meilleur = f.avant[0];
  if (uci.slice(0, 4) === meilleur.pv[0].slice(0, 4)) return "meilleur";
  if (uci.slice(0, 4) === f.joue.slice(0, 4)) return "comme-partie";
  const joue = jouer(f.fen, uci);
  if (!joue) return "rate";
  let obtenu: number;
  if (joue.chess.isCheckmate()) obtenu = 100;
  else if (joue.chess.isGameOver()) obtenu = 50;
  else {
    const { lines } = await moteur.analyze(joue.chess.fen(), 12, 600);
    if (!lines[0]) return "rate";
    obtenu = 100 - chances(lines[0].score);
  }
  return chances(meilleur.score) - obtenu < 8 ? "bon" : "rate";
}

// ---------------------------------------------------------------------------
// Chercher les erreurs dans les dernières parties (sans passer par le bilan)
// ---------------------------------------------------------------------------

/** Les parties pas encore revues, les plus récentes d'abord. */
export function partiesARevoir(parties: Partie[], m: Memoire): Partie[] {
  const revues = new Set(m.revues);
  return parties.filter((p) => !revues.has(p.id)).sort((a, b) => b.date - a.date);
}

/**
 * Stockfish revoit une partie (un peu plus vite que le bilan : 0,25 s par position) et garde
 * tes fautes. avance(part) est appelé de 0 à 1. Renvoie le nombre de nouvelles fautes,
 * ou null si on a arrêté en route.
 */
export async function analyserPartie(
  p: Partie,
  coups: Coup[],
  moteur: StockfishEngine,
  avance: (part: number) => void,
  continuer: () => boolean,
): Promise<number | null> {
  const lignes: EngineLine[][] = [];
  // On n'a besoin que des positions où tu joues, et de celles juste après ton coup.
  for (let i = 0; i <= coups.length; i++) {
    if (!continuer()) return null;
    const fen = i < coups.length ? coups[i].fenAvant : coups[i - 1].fenApres;
    const utile = coups[i]?.camp === p.monCamp || coups[i - 1]?.camp === p.monCamp;
    const fini = new Chess(fen, { skipValidation: true }).isGameOver();
    lignes.push(utile && !fini ? (await moteur.analyze(fen, 12, 250)).lines : []);
    avance((i + 1) / (coups.length + 1));
  }
  return retenirPartie(p, coups, lignes);
}
