"use client";
// Reglages.tsx : la page Réglages.
// 1. « Couleurs du plateau » : six thèmes (Bois, Vert, Bleu…). Chaque bouton montre un petit
//    damier à ses couleurs ; le plateau d'aperçu change tout de suite. Le choix est gardé
//    dans le téléphone et s'applique à tous les plateaux de l'appli (src/lib/themes.ts).
// 2. « Bruitages » : allumés ou coupés, et des petits boutons pour écouter chaque bruit
//    (src/lib/bruitages.ts). C'est le même réglage que le haut-parleur sous la bulle de Pote.
// 3. « Voix de Pote » : la voix qui lit les commentaires du bilan de partie. Des voix libres Piper
//    (Tom et Gilles, voix d'homme ; Siwis, voix de femme), à télécharger une fois et à écouter,
//    ou la voix de l'iPhone (src/lib/voixPiper.ts et src/lib/voix.ts).
import { useEffect, useState } from "react";
import { Chessboard } from "react-chessboard";
import { THEMES, choisirTheme, useCouleursPlateau, useThemePlateau } from "@/lib/themes";
import { bruitagesActives, choisirBruitages, ecouterBruitages, jouerBruitage, type Bruitage } from "@/lib/bruitages";
import { reveiller } from "@/lib/sons";
import TraitFeutre from "./TraitFeutre";
import { debloquerVoix, parler } from "@/lib/voix";
import {
  choisirVoixPote,
  effacerVoix,
  IPHONE,
  TAILLE_PIPER,
  telechargerVoix,
  useEtatVoix,
  verifierVoix,
  VOIX_PIPER,
} from "@/lib/voixPiper";
import styles from "./Reglages.module.css";

// Une position de partie (après une ouverture italienne) pour voir les pièces sur les couleurs.
const APERCU = "r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4";

const PHRASE_ESSAI = "Salut chef, moi c'est Pote ! Revoyons ta partie ensemble, une case à la fois.";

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

  const voix = useEtatVoix();
  useEffect(() => {
    void verifierVoix();
  }, []);
  const essayerVoix = (id: string) => {
    debloquerVoix(); // Safari : le son doit être réveillé pendant le toucher
    parler(PHRASE_ESSAI, id);
  };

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

      <section className="card">
        <h2 className="titre">Voix de Pote</h2>
        <p className={styles.aide}>
          La voix qui lit les commentaires de Pote dans le bilan de partie. Les belles voix sont libres et gratuites
          (projet Piper)&nbsp;: chacune se télécharge une seule fois ({TAILLE_PIPER}, en wifi de préférence), puis
          le téléphone fabrique le son tout seul.
        </p>
        <ul className={styles.voix}>
          {VOIX_PIPER.map((v) => {
            const stockee = voix.stockees.includes(v.id);
            const enCours = voix.telechargement?.id === v.id;
            const choisie = voix.choix === v.id;
            return (
              <li key={v.id} className={styles.uneVoix}>
                <span className={styles.voixNom}>
                  <strong>{v.nom}</strong>
                  <small>
                    {v.description}
                    {stockee ? " · téléchargée" : ` · ${TAILLE_PIPER}`}
                  </small>
                </span>
                <span className={styles.rangee}>
                  {stockee ? (
                    <button type="button" className="btn btn-petit" onClick={() => essayerVoix(v.id)}>
                      Écouter
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-petit"
                      disabled={!!voix.telechargement}
                      onClick={() => void telechargerVoix(v.id)}
                    >
                      {enCours ? `${Math.round(voix.telechargement!.part * 100)}\u00a0%` : "Télécharger"}
                    </button>
                  )}
                  <button
                    type="button"
                    className={`btn btn-petit ${choisie ? styles.actif : ""}`}
                    aria-pressed={choisie}
                    onClick={() => choisirVoixPote(v.id)}
                  >
                    {choisie ? "Choisie" : "Choisir"}
                  </button>
                </span>
                {enCours && <TraitFeutre part={voix.telechargement!.part} />}
                {voix.erreur === v.id && (
                  <small className={styles.erreur}>Cette voix n&apos;a pas pu se charger. Réessaie en wifi.</small>
                )}
                {stockee && !choisie && (
                  <button type="button" className={styles.effacer} onClick={() => void effacerVoix(v.id)}>
                    Effacer du téléphone
                  </button>
                )}
              </li>
            );
          })}
          <li className={styles.uneVoix}>
            <span className={styles.voixNom}>
              <strong>Voix de l&apos;iPhone</strong>
              <small>déjà dans le téléphone, rien à télécharger</small>
            </span>
            <span className={styles.rangee}>
              <button type="button" className="btn btn-petit" onClick={() => essayerVoix(IPHONE)}>
                Écouter
              </button>
              <button
                type="button"
                className={`btn btn-petit ${voix.choix === IPHONE ? styles.actif : ""}`}
                aria-pressed={voix.choix === IPHONE}
                onClick={() => choisirVoixPote(IPHONE)}
              >
                {voix.choix === IPHONE ? "Choisie" : "Choisir"}
              </button>
            </span>
          </li>
        </ul>
        <p className={styles.aide}>
          Une voix choisie mais pas encore téléchargée&nbsp;? Pote prend la voix de l&apos;iPhone en attendant.
        </p>
      </section>
    </div>
  );
}
