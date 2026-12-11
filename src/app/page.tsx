// page.tsx : la page d'accueil de l'appli (adresse "/").
// En haut : le logo "feutre" (composant Logo) et la petite phrase d'accueil.
// Juste dessous, une carte qui mène aux exercices (/exercices), une carte qui mène aux
// Pion Bots (/bots, des adversaires à affronter), une carte qui mène au bilan de partie (/bilan),
// puis le plateau (BoardEditor).
// En bas : les liens « Exercices », « Aide » et « Confidentialité » (Aide et Confidentialité
// sont demandés par Apple pour l'App Store).
import Link from "next/link";
import BoardEditor from "@/components/BoardEditor";
import Logo, { FiltreTraitMain } from "@/components/Logo";
import CarteExercices from "@/components/CarteExercices";
import PionBot from "@/components/PionBot";
import { PoteIcon } from "@/components/Pote";
import { BOTS } from "@/lib/bots";

export default function Home() {
  return (
    <main className="container">
      <FiltreTraitMain />
      <header className="header">
        <Logo />
        <p className="tagline">ton pote pour comprendre les échecs</p>
        {/* La carte « Exercices », avec l'objectif du jour (composant CarteExercices). */}
        <CarteExercices />
        {/* La carte « Pion Bots » : jouer une partie contre un adversaire à sa taille. */}
        <Link href="/bots" className="card carte-exercices">
          <span className="carte-bots">
            <PionBot bot={BOTS[0]} humeur="content" taille={34} />
            <PionBot bot={BOTS[3]} taille={34} />
          </span>
          <span>
            <span className="titre">Affronter les Pion Bots</span>
            <span className="carte-exercices-texte">
              Six adversaires, de Lili qui débute au Grand Mag. Qui vas-tu battre&nbsp;?
            </span>
          </span>
        </Link>
        {/* La carte « Bilan de partie » : revoir ses parties (Chess.com, Pion Bots) coup par coup. */}
        <Link href="/bilan" className="card carte-exercices">
          <span className="carte-exercices-pote">
            <PoteIcon mood="content" />
          </span>
          <span>
            <span className="titre">Bilan de tes parties</span>
            <span className="carte-exercices-texte">
              Revois tes parties Chess.com ou contre les Pion Bots, coup par coup, avec l&apos;avis de Pote.
            </span>
          </span>
        </Link>
      </header>
      <BoardEditor />
      <footer className="pied">
        <Link href="/exercices">Exercices</Link>
        <Link href="/bots">Pion Bots</Link>
        <Link href="/bilan">Bilan</Link>
        <Link href="/reglages">Réglages</Link>
        <Link href="/aide">Aide</Link>
        <Link href="/confidentialite">Confidentialité</Link>
      </footer>
    </main>
  );
}
