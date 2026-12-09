// Minuteur.tsx : le petit minuteur des exercices, dessiné au feutre.
// Un rond tracé à la main avec le temps au milieu :
//  - « Libre » : le rond reste plein, on lit juste le temps passé (0:42) ;
//  - contre la montre : le trait vert raccourcit au fil des secondes, et devient
//    orange dans les 10 dernières secondes (orange = menace, comme la flèche de l'adversaire).
import styles from "./Minuteur.module.css";
import { enMinutes } from "@/lib/minuteur";

export default function Minuteur({ ecoule, limite }: { ecoule: number; limite: number | null }) {
  const reste = limite === null ? null : Math.max(0, limite - ecoule);
  const part = limite === null ? 1 : reste! / limite;
  const presse = reste !== null && reste <= 10;
  return (
    <div
      className={`${styles.minuteur} ${presse ? styles.presse : ""}`}
      role="timer"
      aria-label={reste === null ? `Temps passé : ${enMinutes(ecoule)}` : `Temps restant : ${enMinutes(reste)}`}
    >
      <svg viewBox="0 0 48 48" className={styles.rond} aria-hidden>
        <circle cx="24" cy="24" r="19" className={styles.fond} />
        {part > 0 && (
          <circle
            cx="24"
            cy="24"
            r="19"
            className={styles.trait}
            pathLength={1}
            strokeDasharray={`${part} 1`}
            transform="rotate(-90 24 24)"
          />
        )}
      </svg>
      <span className={styles.temps}>{enMinutes(reste ?? ecoule)}</span>
    </div>
  );
}
