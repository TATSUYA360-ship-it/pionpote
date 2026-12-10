// qualite.ts : donne une « note » à un coup qui vient d'être joué
// (Coup brillant, Excellent, Imprécision, Erreur, Gaffe).
//
// L'idée : Stockfish a analysé la position AVANT le coup (ce qu'on pouvait espérer de mieux)
// et la position APRÈS le coup (ce qu'il reste vraiment). On compare les deux.
// Pour que ce soit juste, on ne compare pas des pions d'avance mais des « chances de gagner »
// (de 0 à 100 %) : perdre 1 pion quand c'est égal, c'est grave ; quand on a déjà une dame
// d'avance, ça ne change presque rien.
//
// Règle d'or : ici, rien n'est inventé. La note vient seulement des chiffres de Stockfish
// et des règles du jeu (chess.js).
import { Chess, type Square } from "chess.js";
import type { EngineLine } from "./stockfish";

export type Qualite = "brillant" | "excellent" | "imprecision" | "erreur" | "gaffe";

/** Ce qu'on affiche pour chaque note : le mot, le symbole d'échecs habituel, et la couleur. */
export const NOTES: Record<Qualite, { mot: string; symbole: string; ton: "bon" | "moyen" | "mauvais" }> = {
  brillant: { mot: "Coup brillant !", symbole: "!!", ton: "bon" },
  excellent: { mot: "Excellent !", symbole: "!", ton: "bon" },
  imprecision: { mot: "Imprécision", symbole: "?!", ton: "moyen" },
  erreur: { mot: "Erreur", symbole: "?", ton: "mauvais" },
  gaffe: { mot: "Gaffe !", symbole: "??", ton: "mauvais" },
};

/** Transforme un score Stockfish (vu du camp qui joue) en chances de gagner, de 0 à 100. */
export function chances(score: EngineLine["score"]): number {
  if (score.type === "mate") return score.value > 0 ? 100 : 0;
  // Même courbe que celle utilisée par les sites d'échecs libres (Lichess) : un « S » qui
  // monte vite autour de 0 et s'aplatit quand l'avantage devient énorme.
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * score.value)) - 1);
}

const VALEUR: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

/**
 * Note le coup « uci » joué dans la position « fenAvant ».
 * - avant : les lignes de Stockfish pour la position d'avant (vues du joueur qui joue le coup),
 *   la 1re = le meilleur coup, la 2e = le deuxième meilleur (si on l'a).
 * - apres : la meilleure ligne pour la position d'après (vue de l'adversaire, qui joue alors),
 *   ou null si la partie est finie (mat ou pat).
 * Renvoie null pour un coup normal : on n'annonce rien (sinon ça deviendrait vite lassant).
 */
export function noterCoup(fenAvant: string, uci: string, avant: EngineLine[], apres: EngineLine | null): Qualite | null {
  const meilleur = avant[0];
  if (!meilleur) return null;

  const jeu = new Chess(fenAvant, { skipValidation: true });
  // Les pièces déjà en prise avant le coup (elles ne comptent pas comme un sacrifice).
  const dejaEnPrise = new Set(piecesEnPrise(jeu, jeu.turn()).map((p) => p.case));
  let coup;
  try {
    coup = jeu.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
  } catch {
    return null;
  }

  // Chances du joueur avant (s'il jouait le meilleur coup) et après (le coup qu'il a joué).
  const espere = chances(meilleur.score);
  let obtenu: number;
  if (jeu.isCheckmate()) obtenu = 100;
  else if (jeu.isGameOver()) obtenu = 50; // pat, répétition… : partie nulle
  else if (!apres) return null;
  else obtenu = 100 - chances(apres.score); // l'adversaire joue : on retourne son score
  const perte = espere - obtenu;

  // Les mauvais coups : plus on perd de chances, plus c'est grave.
  if (perte >= 30) return "gaffe";
  if (perte >= 20) return "erreur";
  if (perte >= 10) return "imprecision";

  // Échec et mat : le plateau l'annonce déjà en grand (« ÉCHEC ET MAT ! »), on n'ajoute rien.
  if (jeu.isCheckmate()) return null;

  // Les bons coups : il faut avoir joué le meilleur coup (ou presque aussi bien).
  const estLeMeilleur = meilleur.pv[0] === uci || perte <= 2;
  if (!estLeMeilleur || obtenu < 45) return null;

  // Coup brillant : un sacrifice qui marche. On laisse exprès une pièce (cavalier ou plus)
  // se faire prendre, et pourtant c'est le meilleur coup. On ne compte pas les cas où
  // on gagnait déjà de toute façon (ce serait trop facile).
  if (espere < 97 && sacrifie(jeu, coup.color, VALEUR[coup.captured ?? "k"], dejaEnPrise)) return "brillant";

  // Excellent : le seul bon coup de la position. Le 2e meilleur coup était nettement moins bien.
  const second = avant[1];
  if (second && second.pv[0] !== uci && espere - chances(second.score) >= 12) return "excellent";
  return null;
}

/** Après le coup : une de nos pièces (cavalier ou plus), qui n'était pas déjà en prise,
 *  peut-elle être prise en valant nettement plus que ce qu'on vient de prendre ? Alors c'est un sacrifice. */
function sacrifie(jeu: Chess, camp: "w" | "b", pris: number, dejaEnPrise: Set<string>): boolean {
  return piecesEnPrise(jeu, camp).some((p) => !dejaEnPrise.has(p.case) && p.perte - pris >= 2);
}

/** Les pièces (cavalier ou plus) du camp qu'on peut lui prendre avec profit, et ce qu'il y perdrait. */
function piecesEnPrise(jeu: Chess, camp: "w" | "b"): { case: string; perte: number }[] {
  const adverse = camp === "w" ? "b" : "w";
  const liste: { case: string; perte: number }[] = [];
  for (const ligne of jeu.board()) {
    for (const c of ligne) {
      if (!c || c.color !== camp || VALEUR[c.type] < 3) continue;
      const defenseurs = jeu.attackers(c.square as Square, camp);
      // Le roi adverse ne peut pas prendre une pièce défendue.
      const attaquants = jeu
        .attackers(c.square as Square, adverse)
        .filter((sq) => defenseurs.length === 0 || jeu.get(sq as Square)!.type !== "k");
      if (attaquants.length === 0) continue;
      // (le roi vaut 0 ici ; s'il prend, on compte un demi-pion pour qu'il soit « moins cher »)
      const moinsCher = Math.min(...attaquants.map((sq) => VALEUR[jeu.get(sq as Square)!.type] || 0.5));
      if (defenseurs.length === 0) liste.push({ case: c.square, perte: VALEUR[c.type] });
      else if (moinsCher < VALEUR[c.type]) liste.push({ case: c.square, perte: VALEUR[c.type] - moinsCher });
    }
  }
  return liste;
}
