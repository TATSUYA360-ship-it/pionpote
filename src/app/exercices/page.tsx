// exercices/page.tsx : la page des exercices (adresse /exercices).
// En haut, comme sur l'accueil : le logo au feutre (en plus petit, il ramène au plateau),
// puis le titre « Exercices » écrit au feutre avec sa petite phrase.
// Le reste est dans le composant Exercices (src/components/Exercices.tsx).
import type { Metadata } from "next";
import Link from "next/link";
import Exercices from "@/components/Exercices";
import Logo, { FiltreTraitMain } from "@/components/Logo";

export const metadata: Metadata = { title: "Exercices – PionPote" };

export default function PageExercices() {
  return (
    <main className="container">
      <FiltreTraitMain />
      <header className="entete-page">
        <Link href="/" className="lien-logo" aria-label="Retour au plateau de PionPote">
          <Logo petit />
        </Link>
        <h1 className="titre titre-page">Exercices</h1>
        <p className="tagline">un problème à la fois, à ton niveau</p>
      </header>
      <Exercices />
      <footer className="pied">
        <Link href="/">Plateau</Link>
        <Link href="/aide">Aide</Link>
        <span>Problèmes : base libre de Lichess</span>
      </footer>
    </main>
  );
}
