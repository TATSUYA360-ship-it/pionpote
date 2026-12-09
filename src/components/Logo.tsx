// Logo.tsx : le logo « feutre » de PionPote (titre écrit au marqueur, souligné en vert,
// Pote au-dessus du « e »). Il sert sur l'accueil et, en plus petit, sur la page Exercices.
// Le filtre invisible #trait-main fait trembler un peu les traits, comme dessinés à la main.
import { PoteIcon } from "./Pote";

export function FiltreTraitMain() {
  return (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden>
      <filter id="trait-main">
        <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves={2} seed={7} />
        <feDisplacementMap in="SourceGraphic" scale={3} />
      </filter>
    </svg>
  );
}

/** petit : version réduite pour les autres pages (là, le nom n'est pas le titre de la page). */
export default function Logo({ petit = false }: { petit?: boolean }) {
  const Texte = petit ? "span" : "h1";
  return (
    <div className={`logo ${petit ? "logo-petit" : ""}`}>
      <Texte className="logo-texte">PionPote</Texte>
      <PoteIcon className="logo-pote" />
      <svg className="logo-trait" viewBox="0 0 300 20" preserveAspectRatio="none" aria-hidden>
        <path
          d="M4 12 C 60 4, 140 16, 200 8 S 280 10, 296 6"
          fill="none"
          stroke="var(--green)"
          strokeWidth="7"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}
