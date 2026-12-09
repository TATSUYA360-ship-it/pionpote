// bots.ts : les « Pion Bots », des adversaires de différents niveaux contre qui jouer une partie.
// Chaque bot est un petit pion avec sa tête (coiffure, lunettes, moustache…), sa couleur préférée,
// son caractère et ses petites phrases. Le dessin est dans src/components/PionBot.tsx.
//
// Comment un bot choisit son coup (fonction coupDuBot) :
//   1. Les plus faibles jouent parfois un coup AU HASARD (champ « hasard » : 0,5 = une fois sur deux).
//   2. Gaston « le gourmand » prend presque toujours une pièce quand il peut, même si c'est un piège.
//   3. Sinon, on demande à Stockfish avec une force réduite (« skill » de 0 à 20) et une
//      profondeur limitée (« profondeur » : combien de coups à l'avance il regarde).
// Les victoires du joueur contre chaque bot sont gardées dans le téléphone (localStorage).
import { Chess } from "chess.js";
import type { StockfishEngine } from "./stockfish";

const NBSP = " ";

/** Les humeurs d'un bot, affichées sur son visage. */
export type HumeurBot = "neutre" | "content" | "surpris" | "triste";

/** Ce qui change d'un bot à l'autre dans le dessin. */
export type Look = {
  couleur: string; // couleur préférée (corps), une variable de globals.css
  cheveux: string; // couleur des cheveux
  coiffure: "couettes" | "court" | "carre" | "pics" | "chignon" | "raie";
  yeux: "ronds" | "amande" | "petits";
  extra: ("moustache" | "lunettes" | "demi-lunes" | "bandeau" | "noeud" | "barbiche" | "taches")[];
};

export type Bot = {
  id: string;
  nom: string;
  niveau: number; // 1 à 6
  titre: string; // « Tout débutant », « Fort »…
  description: string; // son caractère, en une ou deux phrases
  look: Look;
  hasard: number; // part de coups joués au hasard (0 à 1)
  gourmand?: boolean; // prend tout ce qui traîne
  skill: number; // force de Stockfish (0 à 20)
  profondeur: number;
  phrases: {
    bonjour: string[];
    prend: string[]; // le bot prend une pièce
    perdPiece: string[]; // le joueur lui prend une pièce
    echec: string[]; // le bot fait échec
    gagne: string; // le bot fait mat
    perd: string; // le joueur fait mat
    nul: string;
  };
};

export const BOTS: Bot[] = [
  {
    id: "lili",
    nom: "Lili",
    niveau: 1,
    titre: "Tout débutant",
    description: `Elle vient d'apprendre comment bougent les pièces. Elle joue un peu au hasard, mais toujours avec le sourire.`,
    look: { couleur: "var(--bot-rose)", cheveux: "var(--cheveu-blond)", coiffure: "couettes", yeux: "ronds", extra: ["taches"] },
    hasard: 0.6,
    skill: 0,
    profondeur: 1,
    phrases: {
      bonjour: [`Coucou${NBSP}! On fait une partie${NBSP}? Je viens d'apprendre, sois gentil${NBSP}!`],
      prend: [`Oh${NBSP}! Je t'ai pris une pièce${NBSP}!`, `Hop, celle-là est à moi${NBSP}!`],
      perdPiece: [`Oh non, ma pièce${NBSP}!`, `Zut, je ne l'avais pas vue…`],
      echec: [`Échec${NBSP}! C'est comme ça qu'on dit${NBSP}?`],
      gagne: `Échec et mat${NBSP}?! J'ai gagné${NBSP}? Youpi${NBSP}!`,
      perd: `Bravo${NBSP}! Tu m'apprendras ce coup-là${NBSP}?`,
      nul: `Match nul${NBSP}! Personne n'a perdu, c'est chouette.`,
    },
  },
  {
    id: "gaston",
    nom: "Gaston",
    niveau: 2,
    titre: "Débutant",
    description: `Le gourmand${NBSP}: il mange toutes les pièces qu'il voit, même quand c'est un piège. Tends-lui une embuscade${NBSP}!`,
    look: { couleur: "var(--bot-jaune)", cheveux: "var(--cheveu-brun)", coiffure: "court", yeux: "petits", extra: ["moustache"] },
    hasard: 0.25,
    gourmand: true,
    skill: 0,
    profondeur: 2,
    phrases: {
      bonjour: [`Bonjour, bonjour${NBSP}! J'ai une faim de pièces aujourd'hui${NBSP}!`],
      prend: [`Miam${NBSP}! Délicieux${NBSP}!`, `Je ne résiste jamais à une bonne pièce${NBSP}!`, `Crounch${NBSP}! Encore${NBSP}!`],
      perdPiece: [`Hé${NBSP}! C'était mon goûter${NBSP}!`, `Ah, c'était un piège${NBSP}?`],
      echec: [`Échec${NBSP}! Je vais croquer ton roi${NBSP}!`],
      gagne: `Échec et mat${NBSP}! Je me suis régalé${NBSP}!`,
      perd: `Mat${NBSP}?! J'aurais dû moins manger… Bien joué${NBSP}!`,
      nul: `Match nul. On partage le dessert${NBSP}?`,
    },
  },
  {
    id: "nina",
    nom: "Nina",
    niveau: 3,
    titre: "Petite joueuse",
    description: `Curieuse, elle réfléchit un peu avant de jouer. Mais elle oublie parfois de protéger ses pièces.`,
    look: { couleur: "var(--bot-vert)", cheveux: "var(--cheveu-roux)", coiffure: "carre", yeux: "amande", extra: ["lunettes"] },
    hasard: 0.15,
    skill: 1,
    profondeur: 3,
    phrases: {
      bonjour: [`Salut${NBSP}! J'ai lu un livre sur les échecs hier. Voyons si ça marche${NBSP}!`],
      prend: [`Intéressant… cette pièce n'était pas protégée${NBSP}!`, `Je note${NBSP}: pièce gagnée.`],
      perdPiece: [`Ah${NBSP}! Je n'avais pas lu ce chapitre…`, `Bien vu. Je l'avais oubliée, celle-là.`],
      echec: [`Échec${NBSP}! D'après mes calculs, ton roi est gêné.`],
      gagne: `Échec et mat${NBSP}! Le livre avait raison${NBSP}!`,
      perd: `Mat${NBSP}! Je vais relire mon livre. Bravo${NBSP}!`,
      nul: `Match nul. Très instructif${NBSP}!`,
    },
  },
  {
    id: "bruno",
    nom: "Bruno",
    niveau: 4,
    titre: "Joueur du club",
    description: `Sportif, il attaque vite et fort. Il fait encore des erreurs, mais gare à ton roi${NBSP}!`,
    look: { couleur: "var(--bot-bleu)", cheveux: "var(--cheveu-noir)", coiffure: "pics", yeux: "amande", extra: ["bandeau"] },
    hasard: 0.05,
    skill: 4,
    profondeur: 5,
    phrases: {
      bonjour: [`Prêt${NBSP}? Échauffe-toi bien, je joue vite${NBSP}!`],
      prend: [`Et un point pour moi${NBSP}!`, `Attaque réussie${NBSP}!`],
      perdPiece: [`Bien joué. On continue${NBSP}!`, `Aïe, contre-attaque${NBSP}!`],
      echec: [`Échec${NBSP}! On accélère${NBSP}!`, `Échec${NBSP}! Ton roi doit courir${NBSP}!`],
      gagne: `Échec et mat${NBSP}! Belle partie, on se fait la revanche${NBSP}?`,
      perd: `Mat${NBSP}! Bravo, tu m'as eu à la course${NBSP}!`,
      nul: `Match nul${NBSP}! Égalité, on rejoue${NBSP}?`,
    },
  },
  {
    id: "mamie-jo",
    nom: "Mamie Jo",
    niveau: 5,
    titre: "Joueuse forte",
    description: `Elle joue aux échecs depuis soixante ans. Calme et patiente, elle laisse rarement passer une erreur.`,
    look: { couleur: "var(--bot-violet)", cheveux: "var(--cheveu-gris)", coiffure: "chignon", yeux: "petits", extra: ["demi-lunes"] },
    hasard: 0,
    skill: 9,
    profondeur: 8,
    phrases: {
      bonjour: [`Bonjour, mon petit. Installe-toi, on a tout notre temps.`],
      prend: [`Merci pour le cadeau, mon petit.`, `Il fallait la protéger, celle-là.`],
      perdPiece: [`Oh, joli coup${NBSP}! Je ne l'avais pas vu venir.`, `Tiens, tiens… tu progresses.`],
      echec: [`Échec, mon petit.`],
      gagne: `Échec et mat. Ne t'en fais pas, j'ai perdu des milliers de parties avant toi.`,
      perd: `Mat${NBSP}! Bravo, mon petit, tu as bien travaillé.`,
      nul: `Match nul. Une belle bataille${NBSP}!`,
    },
  },
  {
    id: "mag",
    nom: "Le Grand Mag",
    niveau: 6,
    titre: "Champion",
    description: `Le champion de la ville. Il joue presque comme l'ordinateur. Le battre, c'est un exploit${NBSP}!`,
    look: { couleur: "var(--bot-rouge)", cheveux: "var(--cheveu-noir)", coiffure: "raie", yeux: "petits", extra: ["barbiche", "noeud"] },
    hasard: 0,
    skill: 20,
    profondeur: 12,
    phrases: {
      bonjour: [`Bonjour. Je te laisse jouer… mais je ne te ferai pas de cadeau.`],
      prend: [`Prévu.`, `Merci.`, `Comme je l'avais calculé.`],
      perdPiece: [`Hum. Intéressant.`, `Pas mal du tout.`],
      echec: [`Échec.`],
      gagne: `Échec et mat. Reviens quand tu veux, je t'attends.`,
      perd: `Mat${NBSP}?! Incroyable… Chapeau bas, champion${NBSP}!`,
      nul: `Match nul contre moi${NBSP}? C'est déjà un exploit.`,
    },
  },
];

export function trouverBot(id: string): Bot | undefined {
  return BOTS.find((b) => b.id === id);
}

// Valeur des pièces, pour que Gaston choisisse la plus « appétissante ».
const VALEUR: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

/** Choisit le coup du bot (en notation UCI, ex : « e7e5 »). */
export async function coupDuBot(bot: Bot, fen: string, moteur: StockfishEngine): Promise<string | null> {
  const coups = new Chess(fen).moves({ verbose: true });
  if (coups.length === 0) return null;
  const uci = (m: (typeof coups)[number]) => m.from + m.to + (m.promotion ?? "");

  // Gaston le gourmand : s'il peut prendre une pièce, il prend la plus grosse (9 fois sur 10).
  if (bot.gourmand && Math.random() < 0.9) {
    const prises = coups.filter((m) => m.captured);
    if (prises.length > 0) {
      prises.sort((a, b) => VALEUR[b.captured!] - VALEUR[a.captured!]);
      return uci(prises[0]);
    }
  }
  // Un coup au hasard (les bots les plus faibles).
  if (Math.random() < bot.hasard) {
    return uci(coups[Math.floor(Math.random() * coups.length)]);
  }
  await moteur.niveau(bot.skill);
  const res = await moteur.analyze(fen, bot.profondeur, 1500);
  return res.bestMove ?? uci(coups[0]);
}

// --- Le palmarès du joueur contre chaque bot (gardé dans le téléphone) ---
const CLE = "pionpote-bots";
export type Palmares = Record<string, { victoires: number; parties: number }>;

export function lirePalmares(): Palmares {
  try {
    return JSON.parse(localStorage.getItem(CLE) ?? "{}") as Palmares;
  } catch {
    return {};
  }
}

/** Note la fin d'une partie : gagne = true si le joueur a battu le bot. */
export function noterPartie(id: string, gagne: boolean): Palmares {
  const p = lirePalmares();
  const avant = p[id] ?? { victoires: 0, parties: 0 };
  p[id] = { victoires: avant.victoires + (gagne ? 1 : 0), parties: avant.parties + 1 };
  try {
    localStorage.setItem(CLE, JSON.stringify(p));
  } catch {
    // stockage bloqué (navigation privée) : tant pis
  }
  return p;
}
