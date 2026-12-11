// exercices/page.tsx : la page des exercices (adresse /exercices).
// En haut, comme sur l'accueil : le logo au feutre (en plus petit, il ramène au plateau),
// puis le titre « Exercices » écrit au feutre avec sa petite phrase, et la carte du défi chrono.
// Le reste est dans le composant Exercices (src/components/Exercices.tsx).
import type { Metadata } from "next";
import Link from "next/link";
import Exercices from "@/components/Exercices";
import Logo, { FiltreTraitMain } from "@/components/Logo";
import { PoteIcon } from "@/components/Pote";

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
        {/* La carte du défi chrono : le plus d'exercices possible en un temps donné. */}
        <Link href="/exercices/defi" className="card carte-exercices">
          <span className="carte-exercices-pote">
            <PoteIcon mood="content" />
          </span>
          <span>
            <span className="titre">Défi chrono</span>
            <span className="carte-exercices-texte">
              Trouve le plus d&apos;exercices possible en 1, 3 ou 5 minutes. Bats ton record&nbsp;!
            </span>
          </span>
        </Link>
      </header>
      <Exercices />
      <footer className="pied">
        <Link href="/">Plateau</Link>
        <Link href="/reglages">Réglages</Link>
        <Link href="/aide">Aide</Link>
        <span>Problèmes : base libre de Lichess</span>
      </footer>
    </main>
  );
}
