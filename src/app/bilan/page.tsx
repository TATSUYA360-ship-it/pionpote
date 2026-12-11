// bilan/page.tsx : la page « Bilan de partie » (adresse /bilan).
// Même en-tête que les autres pages (petit logo au feutre, titre au feutre, petite phrase),
// puis le composant BilanPartie (src/components/BilanPartie.tsx) : choisir une partie
// (Chess.com, Pion Bots ou collée) et la revoir coup par coup avec Pote.
import type { Metadata } from "next";
import Link from "next/link";
import BilanPartie from "@/components/BilanPartie";
import Logo, { FiltreTraitMain } from "@/components/Logo";

export const metadata: Metadata = { title: "Bilan de partie – PionPote" };

export default function PageBilan() {
  return (
    <main className="container">
      <FiltreTraitMain />
      <header className="entete-page">
        <Link href="/" className="lien-logo" aria-label="Retour au plateau de PionPote">
          <Logo petit />
        </Link>
        <h1 className="titre titre-page">Bilan de partie</h1>
        <p className="tagline">revois tes parties coup par coup avec Pote</p>
      </header>
      <BilanPartie />
      <footer className="pied">
        <Link href="/">Plateau</Link>
        <Link href="/bots">Pion Bots</Link>
        <Link href="/exercices">Exercices</Link>
        <Link href="/reglages">Réglages</Link>
        <Link href="/aide">Aide</Link>
      </footer>
    </main>
  );
}
