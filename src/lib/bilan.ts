// bilan.ts : les calculs du « bilan de partie » (page /bilan).
// Stockfish a analysé chaque position de la partie (dans le téléphone). Ici on en tire :
//   - la note de chaque coup (Coup brillant, Excellent, Imprécision, Erreur, Gaffe : src/lib/qualite.ts) ;
//   - l'évaluation après chaque coup (pour la barre et la courbe) ;
//   - ce que Pote dit sur chaque coup, en phrases simples et sûres (sans IA).
// Règle d'or : rien n'est inventé. Tout vient des chiffres de Stockfish et des règles (chess.js).
import { Chess } from "chess.js";
import type { EngineLine } from "./stockfish";
import type { Camp, Coup } from "./parties";
import { chances, noterCoup, NOTES, type Qualite } from "./qualite";
import { decrireCoup, jouer } from "./faits";
import { CRI } from "./personnalite";
import type { Mood } from "./evaluation";

const NBSP = " ";

/** Ce qu'on sait d'un coup après l'analyse. */
export type CoupNote = {
  qualite: Qualite | null;
  /** Le joueur a joué exactement le coup préféré de Stockfish. */
  meilleur: boolean;
  /** Le meilleur coup de Stockfish à ce moment-là (UCI), ou null. */
  conseil: string | null;
};

/** Chances de gagner des Blancs (0 à 100) dans une position, d'après Stockfish. */
export function chancesBlancs(fen: string, lignes: EngineLine[] | undefined): number {
  const jeu = new Chess(fen, { skipValidation: true });
  if (jeu.isCheckmate()) return jeu.turn() === "w" ? 0 : 100;
  if (jeu.isGameOver()) return 50;
  const l = lignes?.[0];
  if (!l) return 50;
  const c = chances(l.score);
  return jeu.turn() === "w" ? c : 100 - c;
}

/** Score affiché sur la barre, vu des Blancs : « +0,4 », « −2,1 », « Mat en 3 », « Mat ». */
export function scoreCourt(fen: string, lignes: EngineLine[] | undefined): string {
  const jeu = new Chess(fen, { skipValidation: true });
  if (jeu.isCheckmate()) return "Mat";
  if (jeu.isGameOver()) return "Nul";
  const l = lignes?.[0];
  if (!l) return "";
  const signe = jeu.turn() === "w" ? 1 : -1;
  if (l.score.type === "mate") return `Mat en ${Math.abs(l.score.value)}`;
  const v = Math.round((l.score.value * signe) / 10) / 10; // arrondi au dixième (pas de « −0,0 »)
  return `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(1).replace(".", ",")}`;
}

/** Note tous les coups de la partie. lignes[i] = analyse de la position avant le coup i
 *  (et lignes[coups.length] = la position finale). */
export function noterPartie(coups: Coup[], lignes: EngineLine[][]): CoupNote[] {
  return coups.map((c, i) => {
    const avant = lignes[i] ?? [];
    const apres = lignes[i + 1]?.[0] ?? null;
    return {
      qualite: noterCoup(c.fenAvant, c.uci, avant, apres),
      meilleur: avant[0]?.pv[0] === c.uci,
      conseil: avant[0]?.pv[0] ?? null,
    };
  });
}

export type Resume = Record<Qualite, number>;

/** Combien de coups de chaque sorte pour un camp. */
export function resumer(coups: Coup[], notes: CoupNote[], camp: Camp): Resume {
  const r: Resume = { brillant: 0, excellent: 0, imprecision: 0, erreur: 0, gaffe: 0 };
  notes.forEach((n, i) => {
    if (coups[i].camp === camp && n.qualite) r[n.qualite]++;
  });
  return r;
}

/** Le prochain coup du joueur (après la position « depuis ») qui est une imprécision, une erreur ou une gaffe. */
export function prochaineErreur(coups: Coup[], notes: CoupNote[], camp: Camp, depuis: number): number | null {
  for (let i = depuis; i < coups.length; i++) {
    const q = notes[i]?.qualite;
    if (coups[i].camp === camp && (q === "gaffe" || q === "erreur" || q === "imprecision")) return i;
  }
  return null;
}

const majuscule = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Ce que Pote dit sur le coup n° i (sans IA). « adversaire » = son nom (« Gaston », un pseudo…).
 * - un de tes coups : la note, et le meilleur coup s'il fallait jouer autre chose ;
 * - un coup de l'adversaire : la note, et s'il a gaffé, comment en profiter.
 */
export function phrasePote(
  coups: Coup[],
  notes: CoupNote[],
  lignes: EngineLine[][],
  i: number,
  monCamp: Camp,
  adversaire: string,
): { mood: Mood; text: string } {
  const c = coups[i];
  const n = notes[i];
  const aMoi = c.camp === monCamp;
  const joue = jouer(c.fenAvant, c.uci);
  if (!joue || !n) return { mood: "neutre", text: "" };
  const fait = decrireCoup(joue.move, aMoi);
  const conseil = n.conseil && !n.meilleur ? jouer(c.fenAvant, n.conseil) : null;
  const mieux = conseil ? decrireCoup(conseil.move, aMoi) : null;
  // La meilleure réponse à ce coup (pour l'autre camp), d'après Stockfish.
  const reponse = lignes[i + 1]?.[0]?.pv[0];
  const punition = reponse ? jouer(c.fenApres, reponse) : null;
  const q = n.qualite;
  const mat = joue.chess.isCheckmate();

  if (aMoi) {
    if (mat) return { mood: "content", text: `Échec et mat${NBSP}! ${majuscule(fait)}. Bravo, chef${NBSP}!` };
    if (q === "brillant")
      return { mood: "content", text: `Coup brillant${NBSP}! ${majuscule(fait)}. Tu laisses une pièce exprès, et pourtant c'est le meilleur coup. Chapeau, chef${NBSP}!` };
    if (q === "excellent")
      return { mood: "content", text: `Excellent${NBSP}! ${majuscule(fait)}. C'était le seul bon coup ici, et tu l'as trouvé.` };
    if (q === "gaffe" || q === "erreur") {
      const texte = [
        `${q === "gaffe" ? CRI + " Gaffe" : "Erreur"}${NBSP}: ${fait}.`,
        punition ? `Maintenant, ${decrireCoup(punition.move, false)}.` : "",
        mieux ? `Il fallait plutôt jouer${NBSP}: ${mieux}.` : "",
      ];
      return { mood: "panique", text: texte.filter(Boolean).join(" ") };
    }
    if (q === "imprecision")
      return { mood: "pensif", text: `Petite imprécision${NBSP}: ${fait}. ${mieux ? `C'était un peu mieux${NBSP}: ${mieux}.` : ""}`.trim() };
    if (n.meilleur) return { mood: "content", text: `${majuscule(fait)}. C'est le coup que l'ordinateur préfère. Une case à la fois${NBSP}!` };
    return {
      mood: "neutre",
      text: `${majuscule(fait)}. Bon coup. ${mieux ? `L'ordinateur préférait${NBSP}: ${mieux}.` : ""}`.trim(),
    };
  }

  // Un coup de l'adversaire : « tu » reste le joueur, donc ses pièces sont « adverses ».
  if (mat) return { mood: "panique", text: `${adversaire} fait échec et mat${NBSP}: ${fait}.` };
  const nom = NOTES[q ?? "excellent"].mot.replace("!", "").trim();
  if (q === "gaffe" || q === "erreur") {
    const profiter = punition ? decrireCoup(punition.move, true) : null;
    const rate = coups[i + 1] && profiter && coups[i + 1].uci !== reponse;
    return {
      mood: "content",
      text: [
        `${adversaire} fait ${q === "gaffe" ? "une gaffe" : "une erreur"}${NBSP}: ${fait}.`,
        profiter ? `Pour en profiter${NBSP}: ${profiter}.` : "",
        rate ? "Tu ne l'as pas vu cette fois, regarde bien le coup suivant." : "",
      ]
        .filter(Boolean)
        .join(" "),
    };
  }
  if (q === "brillant" || q === "excellent")
    return { mood: "pensif", text: `${nom} de ${adversaire}${NBSP}: ${fait}. Joli coup, il faut le reconnaître.` };
  if (q === "imprecision") return { mood: "neutre", text: `${adversaire} fait une petite imprécision${NBSP}: ${fait}.` };
  return { mood: "neutre", text: `${adversaire} joue${NBSP}: ${fait}.` };
}
