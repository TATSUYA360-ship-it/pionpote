"use client";
// ReveilSon.tsx : sur iPhone, Safari n'a le droit de faire du bruit qu'après un toucher de l'écran.
// Ce petit composant (posé une fois pour toutes dans layout.tsx) « réveille » le son au premier
// toucher, sur toutes les pages. Ensuite les bruitages du plateau peuvent jouer, même pour
// le coup d'un Pion Bot qui arrive tout seul un peu plus tard.
import { useEffect } from "react";
import { reveiller } from "@/lib/sons";

export default function ReveilSon() {
  useEffect(() => {
    window.addEventListener("pointerdown", reveiller);
    return () => window.removeEventListener("pointerdown", reveiller);
  }, []);
  return null;
}
