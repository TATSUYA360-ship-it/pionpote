// parties.ts : les parties qu'on peut revoir dans le « bilan de partie » (page /bilan).
// Elles viennent de trois endroits :
//   1. Chess.com : on tape juste son pseudo. Chess.com publie les parties de chaque joueur
//      sur une adresse publique (api.chess.com), sans mot de passe ni connexion au compte ;
//   2. les parties jouées dans PionPote contre les Pion Bots (gardées dans le téléphone) ;
//   3. une partie collée à la main (format PGN, le format texte des parties d'échecs).
import { Chess } from "chess.js";

export type Camp = "w" | "b";
export type Resultat = "gagne" | "perdu" | "nul";

export type Partie = {
  id: string;
  source: "chesscom" | "bot" | "collee";
  /** Le nom de l'adversaire (pseudo Chess.com, nom du Pion Bot…). */
  adversaire: string;
  monCamp: Camp;
  resultat: Resultat | null;
  /** Date de fin, en millisecondes. */
  date: number;
  /** « Rapide », « Blitz »… (Chess.com seulement). */
  cadence?: string;
  pgn: string;
};

// ---------------------------------------------------------------------------
// 1. Chess.com
// ---------------------------------------------------------------------------

const CLE_PSEUDO = "pionpote-chesscom";
const API = "https://api.chess.com/pub/player";

export function lirePseudo(): string {
  try {
    return localStorage.getItem(CLE_PSEUDO) ?? "";
  } catch {
    return "";
  }
}

export function garderPseudo(pseudo: string) {
  try {
    localStorage.setItem(CLE_PSEUDO, pseudo);
  } catch {
    // stockage plein ou interdit : tant pis, il faudra le retaper
  }
}

/** Un pseudo Chess.com : lettres, chiffres, - et _ (3 à 25 caractères). */
export function pseudoValide(pseudo: string): boolean {
  return /^[A-Za-z0-9_-]{3,25}$/.test(pseudo);
}

const CADENCES: Record<string, string> = {
  bullet: "Bullet",
  blitz: "Blitz",
  rapid: "Rapide",
  daily: "Par jour",
};
// Les codes de Chess.com qui veulent dire « match nul ».
const NULS = ["agreed", "repetition", "stalemate", "insufficient", "50move", "timevsinsufficient"];

type JoueurChessCom = { username: string; result: string };
type PartieChessCom = {
  url: string;
  pgn?: string;
  rules?: string;
  time_class?: string;
  end_time?: number;
  white: JoueurChessCom;
  black: JoueurChessCom;
};

/** Lit une adresse de Chess.com. D'abord directement depuis le téléphone ; si ça ne marche pas,
 *  on passe par notre serveur (route /api/chesscom), qui va la chercher à notre place. */
async function lireChessCom(url: string): Promise<unknown> {
  try {
    const r = await fetch(url);
    if (r.status === 404) throw new Error("introuvable");
    if (r.ok) return await r.json();
  } catch (e) {
    if (e instanceof Error && e.message === "introuvable") throw e;
  }
  const r = await fetch("/api/chesscom", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url }),
  });
  if (r.status === 404) throw new Error("introuvable");
  if (!r.ok) throw new Error("reseau");
  return r.json();
}

/**
 * Les dernières parties d'un joueur Chess.com (au plus « combien »), de la plus récente à la plus ancienne.
 * Erreurs possibles : "introuvable" (ce pseudo n'existe pas) ou "reseau".
 */
export async function partiesChessCom(pseudoTape: string, combien = 20): Promise<Partie[]> {
  const pseudo = pseudoTape.trim().toLowerCase();
  // La liste des mois où le joueur a des parties (une adresse par mois).
  const { archives } = (await lireChessCom(`${API}/${pseudo}/games/archives`)) as { archives?: string[] };
  const parties: Partie[] = [];
  // On remonte les mois, du plus récent au plus ancien, jusqu'à en avoir assez (3 mois au plus).
  for (const mois of [...(archives ?? [])].reverse().slice(0, 3)) {
    if (!mois.startsWith(`${API}/`)) continue;
    const { games } = (await lireChessCom(mois)) as { games?: PartieChessCom[] };
    for (const g of [...(games ?? [])].reverse()) {
      if (!g.pgn || (g.rules && g.rules !== "chess")) continue; // pas les variantes (960…)
      const monCamp: Camp = g.white.username.toLowerCase() === pseudo ? "w" : "b";
      const moi = monCamp === "w" ? g.white : g.black;
      const lui = monCamp === "w" ? g.black : g.white;
      parties.push({
        id: `cc-${g.url.split("/").pop()}`,
        source: "chesscom",
        adversaire: lui.username,
        monCamp,
        resultat: moi.result === "win" ? "gagne" : NULS.includes(moi.result) ? "nul" : "perdu",
        date: (g.end_time ?? 0) * 1000,
        cadence: CADENCES[g.time_class ?? ""],
        pgn: g.pgn,
      });
      if (parties.length >= combien) return parties;
    }
  }
  return parties;
}

// ---------------------------------------------------------------------------
// 2. Les parties contre les Pion Bots (gardées dans le téléphone)
// ---------------------------------------------------------------------------

const CLE_BOTS = "pionpote-parties-bots";
const MAX_BOTS = 10;

export function lirePartiesBots(): Partie[] {
  try {
    const x = JSON.parse(localStorage.getItem(CLE_BOTS) ?? "[]");
    return Array.isArray(x) ? (x as Partie[]) : [];
  } catch {
    return [];
  }
}

/** Garde une partie contre un bot (les 10 dernières seulement). Renvoie son numéro. */
export function garderPartieBot(p: Omit<Partie, "id" | "source" | "date">): string {
  const id = `bot-${Date.now()}`;
  const liste = [{ ...p, id, source: "bot" as const, date: Date.now() }, ...lirePartiesBots()].slice(0, MAX_BOTS);
  try {
    localStorage.setItem(CLE_BOTS, JSON.stringify(liste));
  } catch {
    // stockage plein : la partie ne sera pas gardée
  }
  return id;
}

// ---------------------------------------------------------------------------
// 3. Lire une partie (PGN) coup par coup
// ---------------------------------------------------------------------------

export type Coup = {
  /** Position avant le coup (FEN). */
  fenAvant: string;
  fenApres: string;
  /** Le coup en notation « machine » (e2e4), comme Stockfish. */
  uci: string;
  /** Le coup en notation des joueurs (e4, Cf3…), en anglais : on le traduit à l'affichage. */
  san: string;
  from: string;
  to: string;
  camp: Camp;
};

/** Transforme une partie au format PGN en liste de coups. Renvoie null si le texte n'est pas lisible. */
export function lireCoups(pgn: string): Coup[] | null {
  const jeu = new Chess();
  try {
    jeu.loadPgn(pgn);
  } catch {
    return null;
  }
  const coups = jeu.history({ verbose: true });
  if (coups.length === 0) return null;
  return coups.map((m) => ({
    fenAvant: m.before,
    fenApres: m.after,
    uci: m.from + m.to + (m.promotion ?? ""),
    san: m.san,
    from: m.from,
    to: m.to,
    camp: m.color,
  }));
}

/** Une partie collée à la main. Le camp du joueur est choisi par lui. */
export function partieCollee(pgn: string, monCamp: Camp): Partie | null {
  if (!lireCoups(pgn)) return null;
  const tag = (nom: string) => pgn.match(new RegExp(`\\[${nom} "([^"]*)"\\]`))?.[1];
  const adversaire = tag(monCamp === "w" ? "Black" : "White");
  return {
    id: `pgn-${Date.now()}`,
    source: "collee",
    adversaire: adversaire && adversaire !== "?" ? adversaire : "l'adversaire",
    monCamp,
    resultat: null,
    date: Date.now(),
    pgn,
  };
}
