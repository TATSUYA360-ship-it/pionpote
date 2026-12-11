// themes.ts : les couleurs du plateau que le joueur peut choisir (page Réglages).
// Le choix est gardé dans le téléphone (localStorage) et s'applique à TOUS les plateaux :
// l'accueil, les exercices, le défi chrono et les Pion Bots.
//
// Les couleurs ressemblent aux plateaux classiques qu'on trouve partout (vert et crème,
// bois, bleu…), pour qu'un joueur qui vient d'un autre site se sente tout de suite chez lui.

import { useSyncExternalStore } from "react";

export type ThemePlateau = {
  id: string;
  nom: string;
  clair: string; // couleur des cases claires
  fonce: string; // couleur des cases foncées
};

export const THEMES: ThemePlateau[] = [
  { id: "bois", nom: "Bois", clair: "#f3e4c6", fonce: "#b98a5e" },
  { id: "vert", nom: "Vert", clair: "#ececd3", fonce: "#789a58" },
  { id: "bleu", nom: "Bleu", clair: "#e3e8ec", fonce: "#88a3b4" },
  { id: "marron", nom: "Marron", clair: "#efd8b4", fonce: "#a87a56" },
  { id: "gris", nom: "Ardoise", clair: "#e4e4e0", fonce: "#8a8f94" },
  { id: "violet", nom: "Lavande", clair: "#ecebf3", fonce: "#8e82b5" },
];

const CLE = "pionpote-theme";
const EVENEMENT = "pionpote-theme";

function lireId(): string {
  try {
    return localStorage.getItem(CLE) ?? "bois";
  } catch {
    return "bois";
  }
}

export function choisirTheme(id: string) {
  try {
    localStorage.setItem(CLE, id);
  } catch {
    // stockage bloqué : tant pis, le choix ne sera pas retenu
  }
  window.dispatchEvent(new Event(EVENEMENT));
}

function abonner(fonction: () => void) {
  window.addEventListener(EVENEMENT, fonction);
  window.addEventListener("storage", fonction); // choix fait dans un autre onglet
  return () => {
    window.removeEventListener(EVENEMENT, fonction);
    window.removeEventListener("storage", fonction);
  };
}

/** Le thème choisi (Bois tant que la page n'est pas chargée dans le téléphone). */
export function useThemePlateau(): ThemePlateau {
  const id = useSyncExternalStore(abonner, lireId, () => "bois");
  return THEMES.find((t) => t.id === id) ?? THEMES[0];
}

/** Les deux réglages de couleur à donner au composant Chessboard. */
export function useCouleursPlateau() {
  const theme = useThemePlateau();
  return {
    customLightSquareStyle: { backgroundColor: theme.clair },
    customDarkSquareStyle: { backgroundColor: theme.fonce },
  };
}
