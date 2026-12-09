"use client";
// ObjectifJour.tsx : la carte « Objectif du jour » des exercices.
// - combien d'exercices réussis aujourd'hui, sur combien (avec la barre au feutre) ;
// - les 7 derniers jours : un petit rond dessiné, rempli en vert quand l'objectif a été atteint ;
// - la série de jours d'affilée et le record ;
// - le choix de l'objectif : 3, 5 ou 10 exercices par jour.
// Les calculs sont dans src/lib/objectifs.ts.
import { CHOIX_OBJECTIF, aujourdhui, semaine, serie, type Objectifs } from "@/lib/objectifs";
import TraitFeutre from "./TraitFeutre";
import styles from "./ObjectifJour.module.css";

const NBSP = " ";

export default function ObjectifJour({
  objectifs,
  onChanger,
}: {
  objectifs: Objectifs;
  onChanger: (n: number) => void;
}) {
  const jour = aujourdhui(objectifs);
  const s = serie(objectifs);
  const fait = jour.r >= jour.o;
  return (
    <section className={`card ${styles.carte}`}>
      <h2 className="titre">Objectif du jour</h2>
      <p className={styles.compte}>
        <strong>
          {Math.min(jour.r, jour.o)} sur {jour.o}
        </strong>{" "}
        exercices réussis{fait ? ` : objectif atteint${NBSP}!` : ""}
      </p>
      <TraitFeutre part={jour.r / jour.o} />

      {/* La semaine : un rond par jour, rempli quand l'objectif a été atteint. */}
      <ol className={styles.semaine} aria-label="Les 7 derniers jours">
        {semaine(objectifs).map((j, i) => (
          <li key={i} className={j.aujourdhui ? styles.auj : ""}>
            <svg viewBox="0 0 24 24" aria-hidden>
              <circle cx="12" cy="12" r="9" className={j.atteint ? styles.plein : styles.vide} />
            </svg>
            <span>{j.lettre}</span>
            <span className={styles.lecteur}>{j.atteint ? "objectif atteint" : "pas atteint"}</span>
          </li>
        ))}
      </ol>
      <p className={styles.petit}>
        {s > 0 ? `Série${NBSP}: ${s} jour${s > 1 ? "s" : ""} d'affilée` : "Atteins ton objectif pour lancer ta série"}
        {objectifs.record > 1 ? ` · record${NBSP}: ${objectifs.record} jours` : ""}
      </p>

      <div className={styles.choix} role="group" aria-label="Exercices par jour">
        {CHOIX_OBJECTIF.map((c) => (
          <button
            key={c.n}
            type="button"
            className={`btn btn-petit ${objectifs.objectif === c.n ? styles.actif : ""}`}
            aria-pressed={objectifs.objectif === c.n}
            onClick={() => onChanger(c.n)}
          >
            {c.nom} ({c.n})
          </button>
        ))}
      </div>
    </section>
  );
}
