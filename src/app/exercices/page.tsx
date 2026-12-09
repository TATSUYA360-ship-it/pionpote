// exercices/page.tsx : la page des exercices (adresse /exercices).
// En haut : un bouton pour revenir au plateau et le titre. Le reste est dans le
// composant Exercices (src/components/Exercices.tsx).
import type { Metadata } from "next";
import Link from "next/link";
import Exercices from "@/components/Exercices";

export const metadata: Metadata = { title: "Exercices – PionPote" };

export default function PageExercices() {
  return (
    <main className="container">
      <header className="entete-page">
        <Link href="/" className="btn btn-petit">
          Retour au plateau
        </Link>
        <h1 className="titre">Exercices</h1>
      </header>
      <Exercices />
      <footer className="pied">
        <span>Problèmes tirés de la base libre de Lichess</span>
      </footer>
    </main>
  );
}
