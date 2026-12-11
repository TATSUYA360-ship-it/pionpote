// voix.ts : la voix de Pote. Le téléphone lit à voix haute ce que dit Pote
// (« synthèse vocale » : c'est le téléphone lui-même qui parle, il n'y a pas de fichier audio
// et rien n'est envoyé sur internet). Coupée par défaut ; le choix est gardé dans le téléphone.
// Sert au bilan de partie (page /bilan) : Pote commente chaque coup.

const CLE = "pionpote-voix";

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

/** Une voix française du téléphone (la meilleure qu'on trouve), ou celle par défaut. */
function voixFrancaise(): SpeechSynthesisVoice | undefined {
  const voix = window.speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith("fr"));
  return voix.find((v) => v.lang === "fr-FR" && v.localService) ?? voix.find((v) => v.lang === "fr-FR") ?? voix[0];
}

/** Pote dit une phrase (et arrête la phrase précédente). */
export function parler(texte: string) {
  if (!voixDisponible() || !texte) return;
  const s = window.speechSynthesis;
  s.cancel();
  const phrase = new SpeechSynthesisUtterance(texte.replace(/ /g, " "));
  phrase.lang = "fr-FR";
  const v = voixFrancaise();
  if (v) phrase.voice = v;
  phrase.rate = 1.05;
  phrase.pitch = 1.25; // un peu plus aigu : c'est un petit pion
  s.speak(phrase);
}

export function taire() {
  if (voixDisponible()) window.speechSynthesis.cancel();
}
