"use client";
// Reglages.tsx : la page Réglages.
// 1. « Couleurs du plateau » : six thèmes (Bois, Vert, Bleu…). Chaque bouton montre un petit
//    damier à ses couleurs ; le plateau d'aperçu change tout de suite. Le choix est gardé
//    dans le téléphone et s'applique à tous les plateaux de l'appli (src/lib/themes.ts).
// 2. « Bruitages » : allumés ou coupés, et des petits boutons pour écouter chaque bruit
//    (src/lib/bruitages.ts). C'est le même réglage que le haut-parleur sous la bulle de Pote.
import { useEffect, useState } from "react";
import { Chessboard } from "react-chessboard";
import { THEMES, choisirTheme, useCouleursPlateau, useThemePlateau } from "@/lib/themes";
import { bruitagesActives, choisirBruitages, ecouterBruitages, jouerBruitage, type Bruitage } from "@/lib/bruitages";
import { reveiller } from "@/lib/sons";
import styles from "./Reglages.module.css";

// Une position de partie (après une ouverture italienne) pour voir les pièces sur les couleurs.
const APERCU = "r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4";

const ESSAIS: { quoi: Bruitage; nom: string }[] = [
  { quoi: "move", nom: "Coup" },
  { quoi: "capture", nom: "Prise" },
  { quoi: "check", nom: "Échec" },
  { quoi: "castle", nom: "Roque" },
  { quoi: "promotion", nom: "Promotion" },
  { quoi: "fin", nom: "Fin de partie" },
];

export default function Reglages() {
  const theme = useThemePlateau();
  const couleurs = useCouleursPlateau();
  const [bruits, setBruits] = useState(true);
  useEffect(() => {
    const lire = () => setBruits(bruitagesActives());
    lire();
    return ecouterBruitages(lire);
  }, []);

  const ecouter = (quoi: Bruitage) => {
    reveiller(); // Safari : le son doit être réveillé pendant le toucher
    setTimeout(() => jouerBruitage(quoi), 30);
  };

  return (
    <div className={styles.page}>
      <section className="card">
        <h2 className="titre">Couleurs du plateau</h2>
        <div className={styles.themes}>
          {THEMES.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`${styles.theme} ${t.id === theme.id ? styles.choisi : ""}`}
              aria-pressed={t.id === theme.id}
              onClick={() => choisirTheme(t.id)}
            >
              <span className={styles.damier} aria-hidden="true">
                {[0, 1, 2, 3].map((i) => (
                  <span key={i} style={{ background: i === 0 || i === 3 ? t.clair : t.fonce }} />
                ))}
              </span>
              <span className={styles.nom}>{t.nom}</span>
            </button>
          ))}
        </div>
        <div className={styles.apercu}>
          <Chessboard id="apercu-theme" position={APERCU} arePiecesDraggable={false} {...couleurs} />
        </div>
        <p className={styles.aide}>Ces couleurs servent partout : l&apos;analyse, les exercices et les Pion Bots.</p>
      </section>

      <section className="card">
        <h2 className="titre">Bruitages</h2>
        <p className={styles.aide}>
          Un petit bruit de pièce en bois à chaque coup, un bruit plus sec pour une prise, un tintement pour
          l&apos;échec.
        </p>
        <div className={styles.rangee}>
          <button
            type="button"
            className={`btn btn-petit ${bruits ? styles.actif : ""}`}
            aria-pressed={bruits}
            onClick={() => {
              choisirBruitages(true);
              ecouter("move");
            }}
          >
            Allumés
          </button>
          <button
            type="button"
            className={`btn btn-petit ${!bruits ? styles.actif : ""}`}
            aria-pressed={!bruits}
            onClick={() => choisirBruitages(false)}
          >
            Coupés
          </button>
        </div>
        {bruits && (
          <>
            <p className={styles.aide}>Écouter :</p>
            <div className={styles.rangee}>
              {ESSAIS.map((e) => (
                <button key={e.quoi} type="button" className="btn btn-petit" onClick={() => ecouter(e.quoi)}>
                  {e.nom}
                </button>
              ))}
            </div>
          </>
        )}
        <p className={styles.aide}>
          Ce réglage est le même que le petit haut-parleur sous la bulle de Pote : il coupe ou rallume à la fois les
          bruitages et le «&nbsp;toc toc&nbsp;» de Pote. Sur iPhone, le bouton silencieux coupe aussi tout.
        </p>
      </section>
    </div>
  );
}
