// TraitFeutre.tsx : une barre de progression dessinée au feutre.
// Un trait ondulé gris (le chemin complet), repassé en vert jusqu'où on en est.
// C'est le même trait que le soulignement du logo. part : de 0 (vide) à 1 (plein).
import styles from "./TraitFeutre.module.css";

const TRAIT = "M4 10 C 60 4, 140 14, 200 8 S 280 10, 296 6";

export default function TraitFeutre({ part }: { part: number }) {
  const p = Math.min(1, Math.max(0, part));
  return (
    <svg viewBox="0 0 300 16" preserveAspectRatio="none" className={styles.dessin} aria-hidden>
      <path d={TRAIT} className={styles.fond} pathLength={1} />
      {p > 0 && <path d={TRAIT} className={styles.plein} pathLength={1} strokeDasharray={`${Math.max(p, 0.02)} 1`} />}
    </svg>
  );
}
