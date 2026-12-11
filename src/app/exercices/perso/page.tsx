// exercices/perso/page.tsx : la page « Mes exercices » (adresse /exercices/perso).
// Même en-tête que la page Exercices (petit logo au feutre, titre au feutre),
// puis le composant ExercicesPerso (src/components/ExercicesPerso.tsx).
import type { Metadata } from "next";
import Link from "next/link";
import ExercicesPerso from "@/components/ExercicesPerso";
import Logo, { FiltreTraitMain } from "@/components/Logo";

export const metadata: Metadata = { title: "Mes exercices – PionPote" };

export default function PageExercicesPerso() {
  return (
    <main className="container">
      <FiltreTraitMain />
      <header className="entete-page">
        <Link href="/" className="lien-logo" aria-label="Retour au plateau de PionPote">
          <Logo petit />
        </Link>
        <h1 className="titre titre-page">Mes exercices</h1>
        <p className="tagline">tes propres erreurs, à rejouer jusqu&apos;à les corriger</p>
      </header>
      <ExercicesPerso />
      <footer className="pied">
        <Link href="/exercices">Exercices</Link>
        <Link href="/bilan">Bilan de partie</Link>
        <Link href="/">Plateau</Link>
        <Link href="/reglages">Réglages</Link>
      </footer>
    </main>
  );
}
