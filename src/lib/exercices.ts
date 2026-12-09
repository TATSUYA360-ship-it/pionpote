// exercices.ts : les exercices de PionPote (mat en 1, 2, 3, ouverture, milieu de partie).
//
// D'où viennent les exercices ? De la base de problèmes de Lichess, gratuite et libre de
// droits (licence CC0). Le dossier src/data/exercices/ en contient environ 8 000, un fichier
// par catégorie, choisis par scripts/choisir_exercices.py : seulement des problèmes très joués
// et bien notés. Chaque fichier n'est téléchargé que quand on en a besoin (chargerExercices),
// pour que l'appli reste rapide à ouvrir.
//
// Comment lire un exercice de Lichess ?
//  - fen   : la position AVANT le dernier coup de l'adversaire ;
//  - coups : la suite des coups (format « e2e4 ») : le 1er est le coup de l'adversaire
//            qui crée l'occasion, puis on alterne : ta réponse, l'adversaire, ta réponse…
//  - note  : la difficulté (400 = très facile, 2000 = difficile), comme un classement.
//
// Règle d'or respectée : la solution vient de Lichess (vérifiée par un moteur d'échecs),
// jamais de l'IA. Ce fichier traduit cette solution en faits simples, en français, que
// Pote raconte ensuite (avec l'aide de Claude, ou tout seul si internet ne répond pas).
import type { Move } from "chess.js";
import type { Color } from "./position";
import { NOM, VALEUR, cibles, decrireCoup, jouer, piece } from "./faits";

export type Categorie = "mat1" | "mat2" | "mat3" | "ouverture" | "milieu";
export type Exercice = {
  id: string;
  cat: Categorie;
  fen: string;
  coups: string;
  note: number;
  themes: string[];
};


export const CATEGORIES: { id: Categorie; nom: string }[] = [
  { id: "mat1", nom: "Mat en 1" },
  { id: "mat2", nom: "Mat en 2" },
  { id: "mat3", nom: "Mat en 3" },
  { id: "ouverture", nom: "Ouverture" },
  { id: "milieu", nom: "Milieu de partie" },
];

// Les fichiers de chaque catégorie, chargés à la demande (une seule fois, puis gardés en mémoire).
const FICHIERS: Record<Categorie, () => Promise<{ default: unknown }>> = {
  mat1: () => import("@/data/exercices/mat1.json"),
  mat2: () => import("@/data/exercices/mat2.json"),
  mat3: () => import("@/data/exercices/mat3.json"),
  ouverture: () => import("@/data/exercices/ouverture.json"),
  milieu: () => import("@/data/exercices/milieu.json"),
};
const dejaCharges = new Map<Categorie, Promise<Exercice[]>>();

/** Les exercices d'une catégorie (ou de toutes, pour « melange »). */
export async function chargerExercices(cat: Categorie | "melange"): Promise<Exercice[]> {
  const cats = cat === "melange" ? CATEGORIES.map((c) => c.id) : [cat];
  const listes = await Promise.all(
    cats.map((c) => {
      if (!dejaCharges.has(c)) dejaCharges.set(c, FICHIERS[c]().then((m) => m.default as Exercice[]));
      return dejaCharges.get(c)!;
    }),
  );
  return listes.flat();
}

/** Retrouve un exercice par son numéro (sert au serveur, pour l'explication de Pote). */
export async function trouverExercice(id: string): Promise<Exercice | undefined> {
  return (await chargerExercices("melange")).find((e) => e.id === id);
}

/** Les coups d'un exercice, dans un tableau : ["e2e4", "e7e5", …]. */
export function listeCoups(ex: Exercice): string[] {
  return ex.coups.split(" ");
}

/** Le camp du joueur : celui qui joue APRÈS le premier coup de l'adversaire. */
export function campJoueur(ex: Exercice): Color {
  return ex.fen.split(" ")[1] === "w" ? "b" : "w";
}

/** Combien de coups le joueur doit trouver. */
export function nbCoupsJoueur(ex: Exercice): number {
  return Math.floor(listeCoups(ex).length / 2);
}

const NBSP = " ";

/** La consigne affichée au-dessus du plateau : « Trouve l'échec et mat en 2 coups ». */
export function consigne(ex: Exercice): string {
  if (ex.cat === "mat1") return "Trouve l'échec et mat en 1 coup";
  if (ex.cat === "mat2") return "Trouve l'échec et mat en 2 coups";
  if (ex.cat === "mat3") return "Trouve l'échec et mat en 3 coups";
  if (ex.themes.includes("equality") || ex.themes.includes("defensiveMove")) {
    return "Trouve le coup qui te sauve";
  }
  return "Trouve le coup qui gagne du matériel";
}

// Les « thèmes » de Lichess, expliqués sans jargon (pour Pote et pour Claude).
const THEMES: Record<string, string> = {
  fork: "une seule pièce attaque deux pièces adverses en même temps : l'adversaire ne peut en sauver qu'une",
  pin: "une pièce adverse est bloquée : si elle bouge, une pièce plus précieuse derrière elle serait prise",
  skewer: "on attaque une grosse pièce qui doit fuir, et on prend celle qui était cachée derrière",
  discoveredAttack: "une pièce se pousse et ouvre le chemin à une autre pièce qui attaque",
  discoveredCheck: "une pièce se pousse et ouvre le chemin à une autre pièce qui fait échec",
  doubleCheck: "deux pièces font échec en même temps : le roi est obligé de bouger",
  hangingPiece: "une pièce adverse n'était protégée par personne : on la prend gratuitement",
  trappedPiece: "une pièce adverse est coincée : elle n'a plus aucune case pour s'enfuir",
  sacrifice: "on donne exprès une pièce pour obtenir quelque chose de plus gros ensuite",
  attraction: "on force une pièce adverse à venir sur une mauvaise case",
  deflection: "on force une pièce adverse à quitter la case qu'elle protégeait",
  capturingDefender: "on prend la pièce qui protégeait une autre pièce",
  clearance: "on libère une case ou une ligne pour une autre de ses pièces",
  backRankMate: "le roi est enfermé derrière ses propres pions, sur sa dernière rangée",
  smotheredMate: "le roi est étouffé par ses propres pièces et le cavalier le met mat",
  exposedKing: "le roi adverse n'a plus de pions pour le protéger",
  kingsideAttack: "on attaque le roi adverse qui s'est caché sur le côté",
  queensideAttack: "on attaque le roi adverse du côté de la dame",
  attackingF2F7: "on attaque la case juste à côté du roi, protégée seulement par lui au début",
  advancedPawn: "un pion très avancé est près de devenir une dame",
  promotion: "un pion arrive au bout et se transforme en pièce plus forte",
  intermezzo: "au lieu de reprendre tout de suite, on glisse d'abord un coup encore plus fort",
  quietMove: "le coup gagnant ne prend rien et ne fait pas échec, mais prépare une menace imparable",
  xRayAttack: "une pièce attaque à travers une autre pièce",
};

/** Les thèmes de l'exercice, en phrases simples. */
export function themesEnMots(ex: Exercice): string[] {
  return ex.themes.map((t) => THEMES[t]).filter(Boolean).slice(0, 2);
}

export type Etape = { aMoi: boolean; texte: string; move: Move; fenApres: string };

/**
 * Raconte la solution coup par coup, en toutes lettres et sans notation.
 * Chaque coup du joueur dit aussi ce qu'il fait : échec, mat, prise, double attaque…
 */
export function etapesSolution(ex: Exercice): Etape[] {
  const moi = campJoueur(ex);
  const coups = listeCoups(ex);
  const etapes: Etape[] = [];
  let fen = ex.fen;
  coups.forEach((uci, i) => {
    const joue = jouer(fen, uci);
    if (!joue) return;
    const { chess, move } = joue;
    const aMoi = i % 2 === 1;
    let texte = decrireCoup(move, aMoi);
    if (aMoi && move.captured && !chess.isCheckmate()) {
      const adv: Color = moi === "w" ? "b" : "w";
      if (chess.attackers(move.to, adv).length === 0) texte += " (gratuitement, personne ne peut reprendre)";
    }
    if (chess.isCheckmate()) texte += " : échec et mat";
    else if (chess.inCheck()) texte += " : échec";
    if (aMoi && !chess.isCheckmate()) {
      const attaquees = cibles(chess, move.to, moi).filter((c) => VALEUR[c.type] >= 3);
      if (attaquees.length >= 2) {
        texte += ` (il attaque ${attaquees
          .slice(0, 2)
          .map((c) => `${piece(c.type, false)} en ${c.square}`)
          .join(" et ")} en même temps)`;
      }
    }
    etapes.push({ aMoi, texte, move, fenApres: chess.fen() });
    fen = chess.fen();
  });
  return etapes;
}

/** Le bilan en pièces gagnées à la fin de la solution (pour les exercices sans mat). */
function bilan(etapes: Etape[]): string | null {
  let gain = 0;
  const prises: string[] = [];
  for (const e of etapes.slice(1)) {
    if (!e.move.captured) continue;
    const v = VALEUR[e.move.captured];
    gain += e.aMoi ? v : -v;
    if (e.aMoi) prises.push(NOM[e.move.captured].nom);
  }
  if (gain <= 0) return null;
  if (gain >= 5) return `au bout du compte, tu gagnes beaucoup de matériel (${prises.join(", ")})`;
  return `au bout du compte, tu gagnes du matériel (${prises.join(", ")})`;
}

/** Tous les faits de l'exercice, en liste, pour les donner à Claude. */
export function faitsExercice(ex: Exercice): string {
  const etapes = etapesSolution(ex);
  const camp = campJoueur(ex) === "w" ? "les Blancs" : "les Noirs";
  const l = [
    `Le joueur a ${camp} (on lui dit « tu »).`,
    `Exercice : ${consigne(ex).toLowerCase()}.`,
  ];
  if (etapes[0]) l.push(`Juste avant, ${etapes[0].texte}.`);
  l.push("La solution, dans l'ordre :");
  etapes.slice(1).forEach((e, i) => l.push(`${i + 1}. ${e.aMoi ? "Toi" : "Meilleure réponse de l'adversaire"} : ${e.texte}.`));
  const b = bilan(etapes);
  if (b && !ex.cat.startsWith("mat")) l.push(`Résultat : ${b}.`);
  const themes = themesEnMots(ex);
  if (themes.length) l.push(`L'idée cachée : ${themes.join(" ; ")}.`);
  return l.join("\n");
}

const majuscule = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** L'explication de secours, sans IA, si le serveur ne répond pas. */
export function explicationLocale(ex: Exercice): string {
  const etapes = etapesSolution(ex).slice(1);
  const phrases: string[] = [];
  etapes.forEach((e, i) => {
    if (etapes.length === 1) {
      phrases.push(`Le coup gagnant${NBSP}: ${e.texte}.`);
    } else if (e.aMoi) {
      const debut = i === 0 ? "D'abord" : i === etapes.length - 1 ? "Et pour finir" : "Ensuite";
      phrases.push(`${debut}, ${e.texte}.`);
    } else {
      phrases.push(`L'adversaire répond au mieux${NBSP}: ${e.texte}.`);
    }
  });
  const themes = themesEnMots(ex);
  if (themes.length) phrases.push(`L'idée${NBSP}: ${themes[0]}.`);
  const b = bilan(etapesSolution(ex));
  if (b && !ex.cat.startsWith("mat")) phrases.push(`${majuscule(b)}.`);
  return phrases.join(" ");
}

/**
 * Le coup du joueur est-il bon ?
 * - c'est le coup de la solution ;
 * - ou c'est un autre coup qui fait échec et mat tout de suite (Lichess l'accepte aussi).
 * Renvoie le coup à jouer (format « e7e8q ») ou null si c'est raté.
 */
export function verifierCoup(fen: string, attendu: string, from: string, to: string): string | null {
  if (attendu.slice(0, 4) === from + to) return attendu;
  const essai = jouer(fen, from + to + "q");
  if (essai?.chess.isCheckmate()) return from + to + (essai.move.promotion ?? "");
  return null;
}
