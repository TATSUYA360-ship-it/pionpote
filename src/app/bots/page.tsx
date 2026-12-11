// bots/page.tsx : la page des Pion Bots (adresse /bots).
// Même en-tête que la page Exercices (petit logo au feutre, titre au feutre, petite phrase),
// puis le composant PartieBot (src/components/PartieBot.tsx) : choisir un bot et jouer contre lui.
import type { Metadata } from "next";
import Link from "next/link";
import PartieBot from "@/components/PartieBot";
import Logo, { FiltreTraitMain } from "@/components/Logo";

export const metadata: Metadata = { title: "Pion Bots – PionPote" };

export default function PageBots() {
  return (
    <main className="container">
      <FiltreTraitMain />
      <header className="entete-page">
        <Link href="/" className="lien-logo" aria-label="Retour au plateau de PionPote">
          <Logo petit />
        </Link>
        <h1 className="titre titre-page">Pion Bots</h1>
        <p className="tagline">choisis ton adversaire, du plus gentil au plus fort</p>
      </header>
      <PartieBot />
      <footer className="pied">
        <Link href="/">Plateau</Link>
        <Link href="/exercices">Exercices</Link>
        <Link href="/reglages">Réglages</Link>
        <Link href="/aide">Aide</Link>
      </footer>
    </main>
  );
}
