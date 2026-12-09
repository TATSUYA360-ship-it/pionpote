// page.tsx : la page d'accueil de l'appli (adresse "/").
// En haut : le logo "feutre" (composant Logo) et la petite phrase d'accueil.
// Juste dessous, une carte qui mène aux exercices (/exercices), puis le plateau (BoardEditor).
// En bas : les liens « Exercices », « Aide » et « Confidentialité » (Aide et Confidentialité
// sont demandés par Apple pour l'App Store).
import Link from "next/link";
import BoardEditor from "@/components/BoardEditor";
import Logo, { FiltreTraitMain } from "@/components/Logo";
import CarteExercices from "@/components/CarteExercices";

export default function Home() {
  return (
    <main className="container">
      <FiltreTraitMain />
      <header className="header">
        <Logo />
        <p className="tagline">ton pote pour comprendre les échecs</p>
        {/* La carte « Exercices », avec l'objectif du jour (composant CarteExercices). */}
        <CarteExercices />
      </header>
      <BoardEditor />
      <footer className="pied">
        <Link href="/exercices">Exercices</Link>
        <Link href="/aide">Aide</Link>
        <Link href="/confidentialite">Confidentialité</Link>
      </footer>
    </main>
  );
}
