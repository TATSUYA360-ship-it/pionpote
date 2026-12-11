// page.tsx : la page d'accueil de l'appli (adresse "/").
// En haut : le logo "feutre" (composant Logo) et la petite phrase d'accueil.
// Juste dessous, en premier et bien visible : la carte « Le bilan de tes parties Chess.com, gratuit »
// (/bilan). Puis une carte qui mène aux exercices (/exercices), une carte qui mène aux
// Pion Bots (/bots, des adversaires à affronter), puis le plateau (BoardEditor).
// En bas : les liens « Exercices », « Aide » et « Confidentialité » (Aide et Confidentialité
// sont demandés par Apple pour l'App Store).
import Link from "next/link";
import BoardEditor from "@/components/BoardEditor";
import Logo, { FiltreTraitMain } from "@/components/Logo";
import CarteExercices from "@/components/CarteExercices";
import PionBot from "@/components/PionBot";
import IconeImport from "@/components/IconeImport";
import { BOTS } from "@/lib/bots";

export default function Home() {
  return (
    <main className="container">
      <FiltreTraitMain />
      <header className="header">
        <Logo />
        <p className="tagline">ton pote pour comprendre les échecs</p>
        {/* En premier, la grande carte « Bilan de tes parties Chess.com » : c'est gratuit ici,
            il suffit du pseudo. (PionPote n'a aucun lien avec Chess.com : on le dit en petit.) */}
        <Link href="/bilan" className="card carte-exercices carte-bilan">
          <span className="carte-bilan-icone">
            <IconeImport taille={52} />
            <span className="carte-bilan-source">Chess.com</span>
          </span>
          <span>
            <span className="titre">Le bilan de tes parties Chess.com, gratuit</span>
            <span className="carte-exercices-texte carte-bilan-texte">
              Tape juste ton pseudo&nbsp;: Pote revoit chaque coup, te montre tes erreurs et t&apos;explique
              simplement. Sans abonnement ni mot de passe, autant de parties que tu veux.
            </span>
            <span className="btn btn-petit carte-bilan-bouton">Voir mon bilan gratuit</span>
            <span className="carte-bilan-mention">
              Marche aussi avec tes parties contre les Pion Bots. PionPote n&apos;est pas lié à Chess.com.
            </span>
          </span>
        </Link>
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
