// bruitages.ts : les bruits du plateau, comme sur les grands sites d'échecs :
// un « toc » de pièce en bois pour un coup, un « clac » plus sec pour une prise,
// un tintement pour l'échec, deux petits tocs pour le roque, une montée de notes
// pour la promotion, et un carillon pour la fin de partie.
//
// Comme le « toc toc » de Pote (sons.ts), rien n'est enregistré : chaque bruit est
// fabriqué en direct par le téléphone (Web Audio). Donc aucun fichier à télécharger,
// et rien de copié d'une autre appli.
//
// Les bruitages sont ALLUMÉS par défaut (comme sur les autres sites d'échecs).
// Le joueur peut les couper dans la page Réglages ; son choix est gardé dans le téléphone.
import { Chess } from "chess.js";
import type { FxKind } from "./moveFx";
import { contexteAudio, reveiller } from "./sons";

const CLE = "pionpote-bruitages";
const EVENEMENT = "pionpote-bruitages";

export function bruitagesActives(): boolean {
  try {
    return localStorage.getItem(CLE) !== "non";
  } catch {
    return true;
  }
}

export function choisirBruitages(actif: boolean) {
  try {
    localStorage.setItem(CLE, actif ? "oui" : "non");
  } catch {
    // stockage bloqué (navigation privée) : le choix ne sera pas retenu
  }
  window.dispatchEvent(new Event(EVENEMENT));
  if (actif) reveiller();
}

/** Pour les composants React qui veulent savoir quand le choix change. */
export function ecouterBruitages(fonction: () => void) {
  window.addEventListener(EVENEMENT, fonction);
  return () => window.removeEventListener(EVENEMENT, fonction);
}

// ---------- Les briques de base ----------

// Tous les bruits passent par un « bouton de volume » commun, réglé assez bas
// pour que deux bruits en même temps ne grésillent jamais.
let volumeGeneral: { ctx: AudioContext; noeud: GainNode } | null = null;
function sortie(ctx: AudioContext): AudioNode {
  if (volumeGeneral?.ctx !== ctx) {
    const noeud = ctx.createGain();
    noeud.gain.value = 0.55;
    noeud.connect(ctx.destination);
    volumeGeneral = { ctx, noeud };
  }
  return volumeGeneral.noeud;
}

/** Un petit souffle très court (le « clic » du bois qui touche le bois). */
function souffle(ctx: AudioContext, debut: number, duree: number, frequence: number, q: number, volume: number) {
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * duree), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 6;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filtre = ctx.createBiquadFilter();
  filtre.type = "bandpass";
  filtre.frequency.value = frequence;
  filtre.Q.value = q;
  const gain = ctx.createGain();
  gain.gain.value = volume;
  source.connect(filtre).connect(gain).connect(sortie(ctx));
  source.start(debut);
}

/** Une note qui descend très vite : le « corps » sourd de la pièce posée sur le plateau. */
function corps(ctx: AudioContext, debut: number, frequence: number, duree: number, volume: number) {
  const osc = ctx.createOscillator();
  osc.type = "sine";
  osc.frequency.setValueAtTime(frequence * 1.8, debut);
  osc.frequency.exponentialRampToValueAtTime(frequence, debut + 0.025);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, debut);
  gain.gain.exponentialRampToValueAtTime(volume, debut + 0.003);
  gain.gain.exponentialRampToValueAtTime(0.0001, debut + duree);
  osc.connect(gain).connect(sortie(ctx));
  osc.start(debut);
  osc.stop(debut + duree + 0.02);
}

/** Une petite cloche douce (pour l'échec, la promotion, la fin de partie). */
function cloche(ctx: AudioContext, debut: number, frequence: number, duree: number, volume: number) {
  for (const [multiple, part] of [[1, 1], [2.01, 0.35], [3.02, 0.12]] as const) {
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.value = frequence * multiple;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, debut);
    gain.gain.exponentialRampToValueAtTime(volume * part, debut + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, debut + duree / multiple);
    osc.connect(gain).connect(sortie(ctx));
    osc.start(debut);
    osc.stop(debut + duree + 0.02);
  }
}

/** Une pièce en bois posée sur sa case. */
function poser(ctx: AudioContext, t: number, fort = 1) {
  corps(ctx, t, 190, 0.09, 0.55 * fort);
  souffle(ctx, t, 0.03, 2600, 1.2, 0.5 * fort);
  souffle(ctx, t, 0.06, 750, 7, 0.45 * fort); // la résonance du bois
}

/** Une prise : la pièce claque contre l'autre, plus sec et plus fort. */
function prendre(ctx: AudioContext, t: number) {
  souffle(ctx, t, 0.025, 3800, 1.5, 0.7);
  corps(ctx, t + 0.012, 260, 0.1, 0.7);
  souffle(ctx, t + 0.012, 0.05, 1100, 5, 0.6);
  souffle(ctx, t + 0.012, 0.07, 650, 8, 0.4);
}

// ---------- Les bruitages du plateau ----------

export type Bruitage = FxKind | "fin" | "reussi" | "rate";

/** Joue le bruit qui va avec un coup (ou un moment de la partie). Ne fait rien si c'est coupé. */
export function jouerBruitage(quoi: Bruitage | null | undefined) {
  if (!quoi || typeof window === "undefined" || !bruitagesActives()) return;
  const ctx = contexteAudio();
  if (!ctx) return; // le téléphone n'a pas encore été touché : pas le droit de faire du bruit
  const t = ctx.currentTime + 0.01;
  switch (quoi) {
    case "move":
      poser(ctx, t);
      break;
    case "capture":
      prendre(ctx, t);
      break;
    case "check":
      poser(ctx, t);
      cloche(ctx, t + 0.04, 1175, 0.35, 0.18);
      break;
    case "castle":
      poser(ctx, t, 0.85); // le roi…
      poser(ctx, t + 0.11, 0.75); // …puis la tour
      break;
    case "promotion":
      poser(ctx, t);
      cloche(ctx, t + 0.05, 784, 0.25, 0.14);
      cloche(ctx, t + 0.13, 988, 0.25, 0.14);
      cloche(ctx, t + 0.21, 1319, 0.45, 0.16);
      break;
    case "mate":
      prendre(ctx, t);
      finDePartie(ctx, t + 0.25);
      break;
    case "fin":
      finDePartie(ctx, t);
      break;
    case "reussi":
      cloche(ctx, t, 1047, 0.35, 0.16);
      cloche(ctx, t + 0.09, 1568, 0.5, 0.16);
      break;
    case "rate":
      corps(ctx, t, 140, 0.18, 0.4);
      souffle(ctx, t, 0.08, 400, 3, 0.35);
      break;
  }
}

/** Un petit carillon de trois notes, doux, pour dire « la partie est finie ». */
function finDePartie(ctx: AudioContext, t: number) {
  cloche(ctx, t, 659, 0.8, 0.16);
  cloche(ctx, t + 0.16, 523, 0.8, 0.16);
  cloche(ctx, t + 0.32, 784, 1.2, 0.18);
}

/** Le bruit d'un coup qu'on vient de jouer (ou de montrer). Si ce coup termine la partie
 *  par une nulle (pat, manque de pièces…), le carillon de fin suit le « toc ». */
export function jouerBruitageCoup(effet: { kind: FxKind; fenAfter: string } | null) {
  if (!effet) return;
  jouerBruitage(effet.kind);
  if (effet.kind === "mate") return;
  try {
    if (new Chess(effet.fenAfter).isDraw() || new Chess(effet.fenAfter).isStalemate()) {
      setTimeout(() => jouerBruitage("fin"), 250);
    }
  } catch {
    // position bizarre (éditeur) : pas de carillon
  }
}
