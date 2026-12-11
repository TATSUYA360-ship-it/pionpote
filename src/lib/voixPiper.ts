// voixPiper.ts : la « belle voix » de Pote, avec Piper, un logiciel libre et gratuit de synthèse vocale.
// La voix (« siwis », française, licence libre CC BY 4.0) tourne DANS le téléphone :
//   - la première fois, le téléphone télécharge le modèle de voix (environ 63 Mo, une seule fois,
//     depuis huggingface.co) et le garde dans sa mémoire ;
//   - ensuite, le téléphone fabrique lui-même le son de chaque phrase (1 à 3 secondes), sans rien envoyer.
// Tant que la belle voix n'est pas prête (ou si elle échoue), c'est la voix de l'iPhone qui parle (voix.ts).
// Bibliothèque utilisée : @mintplex-labs/piper-tts-web (licence MIT), avec onnxruntime-web.
import { useSyncExternalStore } from "react";

export const VOIX_PIPER = "fr_FR-siwis-medium";
export const TAILLE_PIPER = "63 Mo";

export type EtatPiper = { etat: "absente" | "telechargement" | "prete" | "erreur"; part: number };

// --- L'état de la belle voix, que l'écran peut suivre (barre de téléchargement) ---
let etat: EtatPiper = { etat: "absente", part: 0 };
const abonnes = new Set<() => void>();
function changer(e: EtatPiper) {
  etat = e;
  abonnes.forEach((f) => f());
}
export function useEtatPiper(): EtatPiper {
  return useSyncExternalStore(
    (f) => {
      abonnes.add(f);
      return () => abonnes.delete(f);
    },
    () => etat,
    () => etat,
  );
}

type Session = { predict: (texte: string) => Promise<Blob> };
let session: Promise<Session> | null = null;

/** Charge la belle voix (et la télécharge si elle n'est pas encore dans le téléphone). */
export function preparerPiper(): Promise<Session> {
  if (session) return session;
  changer({ etat: "telechargement", part: 0 });
  session = (async () => {
    const tts = await import("@mintplex-labs/piper-tts-web");
    const s = await tts.TtsSession.create({
      voiceId: VOIX_PIPER,
      progress: (p: { url: string; loaded: number; total: number }) => {
        // On suit seulement le gros fichier (le modèle de voix).
        if (p.url.endsWith(".onnx") && p.total > 0) changer({ etat: "telechargement", part: p.loaded / p.total });
      },
    });
    changer({ etat: "prete", part: 1 });
    return s as unknown as Session;
  })();
  session.catch((e) => {
    console.error("Belle voix indisponible", e);
    session = null;
    changer({ etat: "erreur", part: 0 });
  });
  return session;
}

/** La belle voix est-elle déjà dans le téléphone ? Si oui, on la charge tout de suite (sans téléchargement). */
export async function verifierPiper() {
  if (etat.etat !== "absente" || typeof window === "undefined") return;
  try {
    const tts = await import("@mintplex-labs/piper-tts-web");
    if ((await tts.stored()).includes(VOIX_PIPER)) void preparerPiper();
  } catch {
    // stockage du téléphone indisponible : on reste sur la voix de l'iPhone
  }
}

// --- Le son : on joue le résultat avec Web Audio (Safari l'autorise après un premier toucher) ---
let ctx: AudioContext | null = null;
let enCours: AudioBufferSourceNode | null = null;
let jeton = 0;

function contexte(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  ctx ??= new AC();
  return ctx;
}

/** À appeler pendant un toucher de l'écran : prépare le son pour plus tard (piège iPhone). */
export function debloquerSonPiper() {
  const c = contexte();
  if (c && c.state === "suspended") void c.resume();
}

/** Pote dit le texte avec la belle voix. Renvoie false si ça n'a pas marché (on prendra la voix de l'iPhone). */
export async function direPiper(texte: string): Promise<boolean> {
  if (etat.etat !== "prete" || !session) return false;
  const monJeton = ++jeton;
  arreterPiper(false);
  try {
    const s = await session;
    const wav = await s.predict(texte);
    if (monJeton !== jeton) return true; // une autre phrase est arrivée entre-temps
    const c = contexte();
    if (!c) return false;
    if (c.state === "suspended") await c.resume();
    const son = await c.decodeAudioData(await wav.arrayBuffer());
    if (monJeton !== jeton) return true;
    const source = c.createBufferSource();
    source.buffer = son;
    source.connect(c.destination);
    source.start();
    enCours = source;
    return true;
  } catch (e) {
    console.error("La belle voix a échoué", e);
    return false;
  }
}

export function arreterPiper(oublier = true) {
  if (oublier) jeton++;
  try {
    enCours?.stop();
  } catch {
    // déjà fini
  }
  enCours = null;
}
