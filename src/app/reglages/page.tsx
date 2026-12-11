// reglages/page.tsx : la page des réglages (adresse /reglages).
// Même en-tête que les autres pages (petit logo au feutre, titre au feutre, petite phrase),
// puis le composant Reglages (src/components/Reglages.tsx) : couleurs du plateau et bruitages.
import type { Metadata } from "next";
import Link from "next/link";
import Reglages from "@/components/Reglages";
import Logo, { FiltreTraitMain } from "@/components/Logo";

export const metadata: Metadata = { title: "Réglages – PionPote" };

export default function PageReglages() {
  return (
    <main className="container">
      <FiltreTraitMain />
      <header className="entete-page">
        <Link href="/" className="lien-logo" aria-label="Retour au plateau de PionPote">
          <Logo petit />
        </Link>
        <h1 className="titre titre-page">Réglages</h1>
        <p className="tagline">ton plateau, tes couleurs, tes bruits</p>
      </header>
      <Reglages />
      <footer className="pied">
        <Link href="/">Plateau</Link>
        <Link href="/exercices">Exercices</Link>
        <Link href="/bots">Pion Bots</Link>
      </footer>
    </main>
  );
}
