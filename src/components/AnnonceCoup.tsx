// AnnonceCoup.tsx : l'annonce de la qualité d'un coup, dessinée au feutre sur le plateau.
// Juste après un coup notable, on voit :
// - le mot (« Coup brillant ! », « Gaffe ! »…) écrit au feutre, penché, qui apparaît d'un coup
//   puis s'envole doucement, souligné d'un trait de feutre qui se dessine ;
// - le symbole des joueurs d'échecs (!!, !, ?!, ?, ??) entouré d'un rond au feutre,
//   à côté de la pièce qui vient de jouer ;
// - pour un coup brillant, des petits traits qui jaillissent autour du rond ;
//   pour une gaffe, le mot tremble un peu.
// Vert = bon coup, orange = attention, rouge = gaffe (mêmes sens que les flèches).
// Le composant est recréé à chaque annonce (grâce à "key") : ça relance les animations.
import type { Square } from "chess.js";
import { NOTES, type Qualite } from "@/lib/qualite";
import styles from "./AnnonceCoup.module.css";

type Props = {
  qualite: Qualite;
  /** La case d'arrivée du coup (là où on dessine le symbole). */
  case: Square;
  orientation: "white" | "black";
  /** Qui a joué, si ce n'est pas toi (ex : « Gaston ») : affiché en petit sous le mot. */
  qui?: string;
};

/** Centre d'une case, en % de la taille du plateau. */
function centre(sq: Square, orientation: "white" | "black") {
  const col = sq.charCodeAt(0) - 97;
  const rang = Number(sq[1]);
  return {
    x: (orientation === "white" ? col : 7 - col) * 12.5 + 6.25,
    y: (orientation === "white" ? 8 - rang : rang - 1) * 12.5 + 6.25,
  };
}

export default function AnnonceCoup({ qualite, case: sq, orientation, qui }: Props) {
  const note = NOTES[qualite];
  const c = centre(sq, orientation);
  // Le rond du symbole se place en haut à droite de la pièce, sans sortir du plateau.
  const rx = Math.min(c.x + 5.5, 93);
  const ry = Math.max(c.y - 5.5, 7);
  // Le mot va du côté du plateau où il y a de la place (en haut si la pièce est en bas, et l'inverse).
  const motY = c.y > 50 ? 30 : 70;

  return (
    <div className={`${styles.couche} ${styles[note.ton]} ${styles[qualite]}`} aria-hidden="true">
      <div className={styles.mot} style={{ top: `${motY}%` }}>
        <span className={styles.texte}>{note.mot}</span>
        <svg className={styles.souligne} viewBox="0 0 300 20" preserveAspectRatio="none">
          <path d="M6 12 C 60 5, 140 16, 200 9 S 280 11, 294 7" pathLength={1} />
        </svg>
        {qui && <span className={styles.qui}>{qui}</span>}
      </div>
      <svg className={styles.dessin} viewBox="0 0 100 100">
        {/* Le rond au feutre : pas tout à fait fermé, comme tracé à la main. */}
        <path
          className={styles.rond}
          pathLength={1}
          d={`M${rx + 4.6} ${ry - 1.2} C ${rx + 5.4} ${ry + 4}, ${rx + 1} ${ry + 5.4}, ${rx - 2.4} ${ry + 4.6} S ${
            rx - 5.6
          } ${ry - 1.6}, ${rx - 2.2} ${ry - 4.4} S ${rx + 4.2} ${ry - 4.8}, ${rx + 5} ${ry - 0.2}`}
        />
        {/* Coup brillant : petits traits qui jaillissent autour du rond. */}
        {qualite === "brillant" &&
          [-60, -20, 20, 160, 200, 240].map((deg) => {
            const t = (deg * Math.PI) / 180;
            return (
              <path
                key={deg}
                className={styles.eclat}
                pathLength={1}
                d={`M${(rx + Math.cos(t) * 7.5).toFixed(2)} ${(ry + Math.sin(t) * 7.5).toFixed(2)} L${(
                  rx + Math.cos(t) * 10.5
                ).toFixed(2)} ${(ry + Math.sin(t) * 10.5).toFixed(2)}`}
              />
            );
          })}
      </svg>
      <span className={styles.symbole} style={{ left: `${rx}%`, top: `${ry}%` }}>
        {note.symbole}
      </span>
    </div>
  );
}
