// exercices/defi/page.tsx : la page du défi chrono (adresse /exercices/defi).
// Même en-tête que la page Exercices (petit logo au feutre, titre au feutre),
// puis le composant Defi (src/components/Defi.tsx).
import type { Metadata } from "next";
import Link from "next/link";
import Defi from "@/components/Defi";
import Logo, { FiltreTraitMain } from "@/components/Logo";

export const metadata: Metadata = { title: "Défi chrono – PionPote" };

export default function PageDefi() {
  return (
    <main className="container">
      <FiltreTraitMain />
      <header className="entete-page">
        <Link href="/" className="lien-logo" aria-label="Retour au plateau de PionPote">
          <Logo petit />
        </Link>
        <h1 className="titre titre-page">Défi chrono</h1>
        <p className="tagline">le plus d&apos;exercices possible avant la fin du temps</p>
      </header>
      <Defi />
      <footer className="pied">
        <Link href="/exercices">Exercices</Link>
        <Link href="/">Plateau</Link>
        <Link href="/reglages">Réglages</Link>
        <span>Problèmes : base libre de Lichess</span>
      </footer>
    </main>
  );
}
