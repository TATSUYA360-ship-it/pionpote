// IconeImport.tsx : une petite icône originale dessinée « au feutre » pour la carte du bilan Chess.com
// sur l'accueil : un pion (à gauche) dont la partie « arrive » chez PionPote, avec une flèche
// qui descend dans un petit plateau. Ce n'est PAS le logo de Chess.com (une marque déposée) :
// le nom « Chess.com » est seulement écrit en texte à côté.
// Le filtre #trait-main (composant Logo) fait trembler un peu le trait, comme à la main.
export default function IconeImport({ taille = 44 }: { taille?: number }) {
  return (
    <svg
      viewBox="0 0 48 48"
      width={taille}
      height={taille}
      aria-hidden="true"
      style={{ filter: "url(#trait-main)", overflow: "visible" }}
    >
      {/* Le pion : tête ronde, col, base */}
      <g fill="none" stroke="var(--text)" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
        <circle cx="13" cy="10" r="5" />
        <path d="M9.5 16.5 h7" />
        <path d="M10.5 17 C 10 22, 8 25, 6 27 h14 c -2 -2 -4 -5 -4.5 -10" />
        <path d="M4.5 30 h17" />
      </g>
      {/* La flèche verte : la partie part du pion et arrive dans le plateau */}
      <g fill="none" stroke="var(--green)" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round">
        <path d="M24 9 C 33 8, 38 13, 37 24" />
        <path d="M32.5 20.5 L 37 25 L 41 20" />
      </g>
      {/* Le petit plateau (2 x 2 cases) */}
      <g stroke="var(--text)" strokeWidth={2} strokeLinejoin="round">
        <rect x="27" y="30" width="18" height="14" rx="2" fill="none" />
        <rect x="27" y="30" width="9" height="7" fill="var(--muted)" />
        <rect x="36" y="37" width="9" height="7" fill="var(--muted)" />
      </g>
    </svg>
  );
}
