// voixPiper.ts : les « belles voix » de Pote, avec Piper, un logiciel libre et gratuit de synthèse vocale.
// Les voix tournent DANS le téléphone :
//   - chaque voix se télécharge une seule fois (environ 63 Mo, depuis huggingface.co) et reste
//     dans la mémoire du téléphone ;
//   - ensuite, le téléphone fabrique lui-même le son de chaque phrase (1 à 3 secondes), sans rien envoyer.
// On choisit la voix dans la page Réglages : une voix de femme (Siwis), deux voix d'homme (Tom, Gilles),
// ou la voix de l'iPhone. Si la voix choisie n'est pas encore téléchargée (ou si elle échoue),
// c'est la voix de l'iPhone qui parle (voix.ts).
// Bibliothèque utilisée : @mintplex-labs/piper-tts-web (licence MIT), avec onnxruntime-web.
import { useSyncExternalStore } from "react";

export type VoixPiper = { id: string; nom: string; description: string };

/** Les voix françaises proposées (modèles libres du projet Piper). */
export const VOIX_PIPER: VoixPiper[] = [
  { id: "fr_FR-tom-medium", nom: "Tom", description: "voix d'homme, posée" },
  { id: "fr_FR-gilles-low", nom: "Gilles", description: "voix d'homme, plus grave" },
  { id: "fr_FR-siwis-medium", nom: "Siwis", description: "voix de femme, claire" },
];
export const TAILLE_PIPER = "63 Mo";
export const IPHONE = "iphone";

// ---------------------------------------------------------------------------
// L'état des voix, que l'écran peut suivre (voix téléchargées, téléchargement en cours…)
// ---------------------------------------------------------------------------
export type EtatVoix = {
  /** La voix choisie : un id de VOIX_PIPER, ou IPHONE. */
  choix: string;
  /** Les voix déjà dans le téléphone. */
  stockees: string[];
  /** La voix en cours de téléchargement, et où il en est (0 à 1). */
  telechargement: { id: string; part: number } | null;
  /** La dernière voix qui n'a pas pu se télécharger ou se charger. */
  erreur: string | null;
  /** On a déjà regardé quelles voix sont dans le téléphone. */
  verifie: boolean;
};

const CLE_CHOIX = "pionpote-voix-choix";
const DEFAUT = "fr_FR-tom-medium";

let etat: EtatVoix = { choix: DEFAUT, stockees: [], telechargement: null, erreur: null, verifie: false };
const abonnes = new Set<() => void>();
function changer(e: Partial<EtatVoix>) {
  etat = { ...etat, ...e };
  abonnes.forEach((f) => f());
}
export function useEtatVoix(): EtatVoix {
  return useSyncExternalStore(
    (f) => {
      abonnes.add(f);
      return () => abonnes.delete(f);
    },
    () => etat,
    () => etat,
  );
}

const bibliotheque = () => import("@mintplex-labs/piper-tts-web");

/** Regarde (une fois) la voix choisie et les voix déjà téléchargées dans le téléphone. */
export async function verifierVoix() {
  if (etat.verifie || typeof window === "undefined") return;
  let choix = DEFAUT;
  try {
    choix = localStorage.getItem(CLE_CHOIX) ?? DEFAUT;
  } catch {
    // stockage bloqué : voix par défaut
  }
  changer({ choix, verifie: true });
  try {
    const tts = await bibliotheque();
    const stockees = (await tts.stored()).filter((id) => VOIX_PIPER.some((v) => v.id === id));
    // Ceux qui avaient déjà la voix Siwis (avant le choix des voix) la gardent.
    let nouveauChoix = choix;
    try {
      if (!localStorage.getItem(CLE_CHOIX) && stockees.includes("fr_FR-siwis-medium") && !stockees.includes(DEFAUT))
        nouveauChoix = "fr_FR-siwis-medium";
    } catch {
      // rien
    }
    changer({ stockees, choix: nouveauChoix });
  } catch {
    // stockage du téléphone indisponible : on reste sur la voix de l'iPhone
  }
}

/** Choisit la voix de Pote (un id de VOIX_PIPER, ou IPHONE). */
export function choisirVoixPote(id: string) {
  try {
    localStorage.setItem(CLE_CHOIX, id);
  } catch {
    // le choix ne sera pas retenu
  }
  changer({ choix: id, erreur: null });
}

/** Télécharge une voix (une seule fois). */
export async function telechargerVoix(id: string) {
  if (etat.telechargement) return;
  changer({ telechargement: { id, part: 0 }, erreur: null });
  try {
    const tts = await bibliotheque();
    await tts.download(id, (p: { url: string; loaded: number; total: number }) => {
      // On suit seulement le gros fichier (le modèle de voix).
      if (p.url.endsWith(".onnx") && p.total > 0) changer({ telechargement: { id, part: p.loaded / p.total } });
    });
    changer({ telechargement: null, stockees: [...new Set([...etat.stockees, id])] });
  } catch (e) {
    console.error("Téléchargement de la voix impossible", e);
    changer({ telechargement: null, erreur: id });
  }
}

/** Efface une voix du téléphone (pour faire de la place). */
export async function effacerVoix(id: string) {
  try {
    const tts = await bibliotheque();
    await tts.remove(id);
  } catch {
    // tant pis
  }
  if (session?.id === id) session = null;
  changer({ stockees: etat.stockees.filter((x) => x !== id) });
}

// ---------------------------------------------------------------------------
// Fabriquer le son
// ---------------------------------------------------------------------------
type Moteur = { predict: (texte: string) => Promise<Blob> };
let session: { id: string; moteur: Promise<Moteur> } | null = null;

/** Le moteur de la voix demandée (on ne garde qu'une voix chargée à la fois). */
async function moteur(id: string): Promise<Moteur> {
  if (session?.id === id) return session.moteur;
  const tts = await bibliotheque();
  // La bibliothèque garde un seul « moteur » : on l'oublie pour en charger un autre avec la nouvelle voix.
  (tts.TtsSession as unknown as { _instance: unknown })._instance = null;
  const m = tts.TtsSession.create({ voiceId: id }) as unknown as Promise<Moteur>;
  session = { id, moteur: m };
  m.catch(() => {
    if (session?.id === id) session = null;
  });
  return m;
}

// Le son est joué avec Web Audio (Safari l'autorise après un premier toucher de l'écran).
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

/**
 * Pote dit le texte avec une belle voix (la voix choisie, ou celle donnée).
 * Renvoie false si ce n'est pas possible (voix de l'iPhone choisie, voix pas téléchargée, erreur) :
 * on prendra alors la voix de l'iPhone.
 */
export async function direPiper(texte: string, id = etat.choix): Promise<boolean> {
  if (id === IPHONE || !etat.stockees.includes(id)) return false;
  const monJeton = ++jeton;
  arreterPiper(false);
  try {
    const m = await moteur(id);
    const wav = await m.predict(texte);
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
    changer({ erreur: id });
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
