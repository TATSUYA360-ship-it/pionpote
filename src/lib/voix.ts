// voix.ts : la voix de Pote. Le téléphone lit à voix haute ce que dit Pote. Coupée par défaut ;
// le choix est gardé dans le téléphone. Sert au bilan de partie (page /bilan) : Pote commente chaque coup.
// Deux voix possibles, toutes les deux gratuites et sans rien envoyer sur internet :
//   - une « belle voix » Piper (logiciel libre, voixPiper.ts), choisie dans les Réglages et téléchargée ;
//   - sinon la voix intégrée du téléphone (« synthèse vocale » du navigateur), réglée ici.
import { arreterPiper, debloquerSonPiper, direPiper } from "./voixPiper";

const CLE = "pionpote-voix";

// Piège iPhone : Safari ne laisse parler la voix qu'après un toucher de l'écran. Au premier toucher,
// on lui fait dire une phrase vide et muette : ensuite, elle peut parler toute seule.
let debloquee = false;
export function debloquerVoix() {
  debloquerSonPiper();
  if (debloquee || !voixDisponible()) return;
  debloquee = true;
  const vide = new SpeechSynthesisUtterance(" ");
  vide.volume = 0;
  window.speechSynthesis.speak(vide);
}

export function voixDisponible(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

export function voixActive(): boolean {
  try {
    return localStorage.getItem(CLE) === "oui";
  } catch {
    return false;
  }
}

export function choisirVoix(actif: boolean) {
  try {
    localStorage.setItem(CLE, actif ? "oui" : "non");
  } catch {
    // stockage bloqué : le choix ne sera pas retenu
  }
  if (!actif) taire();
}

// Les voix « fantaisie » d'Apple (voix de grand-père, d'Eddy…) : à éviter, elles sont pénibles à écouter.
const FANTAISIE = ["eddy", "flo", "grandma", "grandpa", "grand-mère", "grand-père", "reed", "rocko", "sandy", "shelley", "albert", "bad news", "bahh", "bells", "boing", "bubbles", "cellos", "good news", "jester", "organ", "superstar", "trinoids", "whisper", "wobble", "zarvox", "junior", "kathy", "fred", "ralph"];

/** Une note pour chaque voix : les voix « premium » et « améliorées » d'abord, jamais les voix fantaisie. */
function note(v: SpeechSynthesisVoice): number {
  const nom = `${v.name} ${v.voiceURI}`.toLowerCase();
  if (FANTAISIE.some((f) => nom.includes(f))) return -10;
  let n = 0;
  if (nom.includes("premium")) n += 6;
  if (nom.includes("enhanced") || nom.includes("améliorée") || nom.includes("amelioree")) n += 4;
  if (nom.includes("google") || nom.includes("neural") || nom.includes("natural")) n += 3;
  if (v.lang === "fr-FR" || v.lang === "fr_FR") n += 2;
  if (/thomas|amélie|amelie|audrey|aurélie|aurelie|marie|daniel|virginie/.test(nom)) n += 1;
  return n;
}

/** La plus agréable des voix françaises du téléphone. */
function voixFrancaise(): SpeechSynthesisVoice | undefined {
  const voix = window.speechSynthesis
    .getVoices()
    .filter((v) => v.lang.toLowerCase().replace("_", "-").startsWith("fr"))
    .sort((a, b) => note(b) - note(a));
  return voix[0] && note(voix[0]) > -10 ? voix[0] : undefined;
}

/** Pote dit une phrase (et arrête la phrase précédente) : avec la belle voix si elle est prête,
 *  sinon (ou si elle échoue) avec la voix du téléphone. */
export function parler(texte: string, voix?: string) {
  if (!texte) return;
  taire();
  const propre = texte.replace(/\u00a0/g, " ").replace(/[«»]/g, "");
  void direPiper(propre, voix).then((ok) => {
    if (!ok) parlerTelephone(propre);
  });
}

/** La voix intégrée du téléphone. */
function parlerTelephone(texte: string) {
  if (!voixDisponible() || !texte) return;
  debloquee = true;
  const s = window.speechSynthesis;
  s.cancel();
  // Safari peut rester « en pause » après une mise en veille : on le relance.
  if (s.paused) s.resume();
  const phrase = new SpeechSynthesisUtterance(texte.replace(/ /g, " "));
  phrase.lang = "fr-FR";
  const v = voixFrancaise();
  if (v) phrase.voice = v;
  // Ton naturel : une voix trop aiguë ou trop rapide devient vite pénible.
  phrase.rate = 1;
  phrase.pitch = 1;
  s.speak(phrase);
}

export function taire() {
  arreterPiper();
  if (voixDisponible()) window.speechSynthesis.cancel();
}
