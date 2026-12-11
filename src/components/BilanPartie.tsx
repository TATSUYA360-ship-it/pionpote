"use client";
// BilanPartie.tsx : le « bilan de partie » (adresse /bilan). On revoit une partie coup par coup
// avec l'avis de Pote sur chaque coup.
// Trois écrans :
//   1. « choix »   : choisir la partie à revoir. Tes parties Chess.com (il suffit de taper ton pseudo,
//                    pas de mot de passe), tes parties contre les Pion Bots, ou une partie collée (PGN) ;
//   2. « analyse » : Stockfish revoit chaque position de la partie, dans le téléphone (une barre avance) ;
//   3. « bilan »   : le plateau, Pote qui commente le coup (Coup brillant, Excellent, Imprécision, Erreur,
//                    Gaffe : les mêmes annonces au feutre que pendant une partie), la barre d'évaluation,
//                    la courbe de la partie, la liste des coups, et ton résumé.
//                    « Voir le meilleur coup » montre la flèche verte de ce qu'il fallait jouer.
//                    « Pote, explique-moi ce coup » demande une explication à Claude (route /api/bilan).
//                    En avançant, on entend les bruitages des coups ; le plateau prend le thème des Réglages.
//                    La voix de Pote (synthèse vocale du téléphone) peut lire ses commentaires.
// Règle d'or : les notes et les conseils viennent seulement de Stockfish ; Claude ne fait que raconter.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Chessboard } from "react-chessboard";
import type { Square } from "chess.js";
import Pote, { type Reflexion } from "./Pote";
import AnnonceCoup from "./AnnonceCoup";
import TraitFeutre from "./TraitFeutre";
import { StockfishEngine, type EngineLine } from "@/lib/stockfish";
import { toFrenchSan, type Mood } from "@/lib/evaluation";
import { decrireCoup, jouer } from "@/lib/faits";
import { NOTES, type Qualite } from "@/lib/qualite";
import {
  chancesBlancs,
  noterPartie,
  phrasePote,
  prochaineErreur,
  resumer,
  scoreCourt,
  type CoupNote,
} from "@/lib/bilan";
import {
  garderPseudo,
  lireCoups,
  lirePartiesBots,
  lirePseudo,
  partieCollee,
  partiesChessCom,
  pseudoValide,
  type Camp,
  type Coup,
  type Partie,
} from "@/lib/parties";
import {
  choisirVoix,
  parler,
  taire,
  voixActive,
  debloquerVoix,
} from "@/lib/voix";
import { useCouleursPlateau } from "@/lib/themes";
import { IPHONE, TAILLE_PIPER, telechargerVoix, useEtatVoix, verifierVoix, VOIX_PIPER } from "@/lib/voixPiper";
import { jouerBruitageCoup } from "@/lib/bruitages";
import { buildMoveFx } from "@/lib/moveFx";
import { retenirPartie } from "@/lib/perso";
import styles from "./BilanPartie.module.css";

const NBSP = " ";
type Phase = "choix" | "analyse" | "bilan";
type Bulle = { mood: Mood; text: string };

const ORDRE: Qualite[] = [
  "brillant",
  "excellent",
  "imprecision",
  "erreur",
  "gaffe",
];
const RESULTAT = { gagne: "Gagné", perdu: "Perdu", nul: "Nul" } as const;

function dateCourte(ms: number): string {
  return new Date(ms).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "short",
  });
}

export default function BilanPartie() {
  const [pret, setPret] = useState(false);
  const [phase, setPhase] = useState<Phase>("choix");

  // --- Écran 1 : les parties à choisir ---
  const [pseudo, setPseudo] = useState("");
  const [chargement, setChargement] = useState(false);
  const [erreurCC, setErreurCC] = useState("");
  const [partiesCC, setPartiesCC] = useState<Partie[] | null>(null);
  const [partiesBots, setPartiesBots] = useState<Partie[]>([]);
  const [pgn, setPgn] = useState("");
  const [campColle, setCampColle] = useState<Camp>("w");
  const [erreurPgn, setErreurPgn] = useState("");

  // --- La partie revue ---
  const [partie, setPartie] = useState<Partie | null>(null);
  const [coups, setCoups] = useState<Coup[]>([]);
  const [lignes, setLignes] = useState<EngineLine[][]>([]);
  const [avance, setAvance] = useState(0);
  const moteur = useRef<StockfishEngine | null>(null);
  const jeton = useRef(0);

  // --- Écran 3 : où on en est ---
  const [pos, setPos] = useState(0); // nombre de coups joués sur le plateau (0 = départ)
  const [voirMeilleur, setVoirMeilleur] = useState(false);
  const [explications, setExplications] = useState<Record<number, string>>({});
  const [explique, setExplique] = useState<number | null>(null); // coup en cours d'explication
  const [voix, setVoix] = useState(false);
  // Les couleurs du plateau choisies dans la page Réglages (src/lib/themes.ts).
  const couleurs = useCouleursPlateau();

  const chargerChessCom = useCallback(async (p: string) => {
    if (!pseudoValide(p.trim())) {
      setErreurCC("Ce pseudo ne ressemble pas à un pseudo Chess.com.");
      return;
    }
    setChargement(true);
    setErreurCC("");
    try {
      const liste = await partiesChessCom(p);
      setPartiesCC(liste);
      garderPseudo(p.trim());
      if (liste.length === 0)
        setErreurCC("Aucune partie trouvée ces trois derniers mois.");
    } catch (e) {
      setPartiesCC(null);
      setErreurCC(
        e instanceof Error && e.message === "introuvable"
          ? `Je ne trouve pas ce pseudo sur Chess.com. Vérifie l'orthographe${NBSP}!`
          : "Chess.com ne répond pas. Vérifie ta connexion et réessaie.",
      );
    } finally {
      setChargement(false);
    }
  }, []);

  // --- L'analyse : Stockfish revoit chaque position de la partie ---
  const revoir = useCallback(async (p: Partie) => {
    const liste = lireCoups(p.pgn);
    if (!liste) return;
    const monJeton = ++jeton.current;
    taire();
    setPartie(p);
    setCoups(liste);
    setLignes([]);
    setAvance(0);
    setPos(0);
    setVoirMeilleur(false);
    setExplications({});
    setPhase("analyse");
    window.scrollTo({ top: 0 });
    moteur.current ??= new StockfishEngine(2);
    const positions = [
      ...liste.map((c) => c.fenAvant),
      liste[liste.length - 1].fenApres,
    ];
    const res: EngineLine[][] = [];
    for (let i = 0; i < positions.length; i++) {
      if (monJeton !== jeton.current) return; // annulé
      const fin =
        i === positions.length - 1 &&
        jouer(liste[i - 1].fenAvant, liste[i - 1].uci)?.chess.isGameOver();
      // 0,35 s par position : une partie de 40 coups est revue en une demi-minute environ.
      res.push(
        fin ? [] : (await moteur.current.analyze(positions[i], 12, 350)).lines,
      );
      setAvance((i + 1) / positions.length);
    }
    if (monJeton !== jeton.current) return;
    // Tes erreurs et gaffes deviennent des exercices personnalisés (page /exercices/perso).
    retenirPartie(p, liste, res);
    setLignes(res);
    setPhase("bilan");
    // Sur téléphone : on fait défiler pour avoir Pote et tout le plateau à l'écran.
    setTimeout(
      () =>
        document
          .getElementById("bilan-haut")
          ?.scrollIntoView({ behavior: "smooth", block: "start" }),
      50,
    );
  }, []);

  useEffect(() => {
    setVoix(voixActive());
    // La belle voix (Piper) déjà téléchargée ? On la charge. Et chaque toucher débloque le son (iPhone).
    void verifierVoix();
    window.addEventListener("pointerdown", debloquerVoix);
    setPartiesBots(lirePartiesBots());
    const p = lirePseudo();
    setPseudo(p);
    setPret(true);
    // Arrivée depuis une partie contre un Pion Bot : /bilan?partie=bot-…
    const id = new URLSearchParams(window.location.search).get("partie");
    const aRevoir = id && lirePartiesBots().find((x) => x.id === id);
    if (aRevoir) void revoir(aRevoir);
    else if (p) void chargerChessCom(p);
    return () => {
      // eslint-disable-next-line react-hooks/exhaustive-deps -- un simple compteur, pas un élément de la page
      jeton.current++;
      moteur.current?.terminate();
      window.removeEventListener("pointerdown", debloquerVoix);
      taire();
    };
  }, [chargerChessCom, revoir]);

  const notes: CoupNote[] = useMemo(
    () => (lignes.length ? noterPartie(coups, lignes) : []),
    [coups, lignes],
  );
  const monCamp: Camp = partie?.monCamp ?? "w";
  const adversaire = partie?.adversaire ?? "l'adversaire";

  // Ce que dit Pote à la position « pos ».
  const bulle: Bulle = useMemo(() => {
    if (phase !== "bilan" || !partie) return { mood: "neutre", text: "" };
    if (pos === 0) {
      const r = resumer(coups, notes, monCamp);
      const fautes = r.gaffe + r.erreur;
      return {
        mood: "content",
        text:
          `On revoit ta partie contre ${adversaire}, chef${NBSP}! ` +
          (fautes === 0
            ? `Pas une seule erreur de ton côté, bravo. `
            : `J'ai repéré ${fautes} moment${fautes > 1 ? "s" : ""} où tu peux mieux faire. `) +
          `Touche « Suivant » pour avancer, ou « Ma prochaine erreur » pour aller droit au but.`,
      };
    }
    const i = pos - 1;
    if (voirMeilleur && notes[i]?.conseil) {
      const m = jouer(coups[i].fenAvant, notes[i].conseil!);
      return {
        mood: "content",
        text: m
          ? `Le meilleur coup ici (la flèche verte)${NBSP}: ${decrireCoup(m.move, coups[i].camp === monCamp)}.`
          : "",
      };
    }
    if (explications[i]) return { mood: "pensif", text: explications[i] };
    return phrasePote(coups, notes, lignes, i, monCamp, adversaire);
  }, [
    phase,
    partie,
    pos,
    coups,
    notes,
    lignes,
    monCamp,
    adversaire,
    voirMeilleur,
    explications,
  ]);

  // La voix de Pote lit chaque nouveau commentaire.
  useEffect(() => {
    if (voix && phase === "bilan" && bulle.text) parler(bulle.text);
  }, [voix, phase, bulle.text]);

  const aller = useCallback(
    (p: number) => {
      const nouvelle = Math.max(0, Math.min(coups.length, p));
      // En avançant d'un coup, on entend le bruitage du coup (déplacement, prise, échec…).
      if (nouvelle === pos + 1) jouerBruitageCoup(buildMoveFx(coups[pos].fenAvant, coups[pos].uci));
      setPos(nouvelle);
      setVoirMeilleur(false);
    },
    [coups, pos],
  );

  // Les flèches du clavier (sur ordinateur) font avancer et reculer.
  useEffect(() => {
    if (phase !== "bilan") return;
    const f = (e: KeyboardEvent) => {
      if (
        (e.target as HTMLElement)?.tagName === "TEXTAREA" ||
        (e.target as HTMLElement)?.tagName === "INPUT"
      )
        return;
      if (e.key === "ArrowRight") aller(pos + 1);
      if (e.key === "ArrowLeft") aller(pos - 1);
    };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, [phase, pos, aller]);

  /** Demande à Claude d'expliquer le coup n° i (un coup du joueur). */
  const expliquer = async (i: number) => {
    setExplique(i);
    setVoirMeilleur(false);
    let texte: string;
    try {
      const r = await fetch("/api/bilan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fen: coups[i].fenAvant,
          uci: coups[i].uci,
          avant: lignes[i].slice(0, 2),
          apres: lignes[i + 1]?.[0] ?? null,
        }),
      });
      const data = (await r.json()) as {
        explication?: string;
        erreur?: string;
      };
      if (data.explication) texte = data.explication;
      else {
        // Pas d'explication de Claude : Pote dit pourquoi, puis redonne son avis simple (sans IA).
        const local = phrasePote(coups, notes, lignes, i, monCamp, adversaire).text;
        texte = `${data.erreur ?? "Je n'arrive pas à trouver mes mots."} Voici déjà mon avis${NBSP}: ${local}`;
      }
    } catch {
      texte = `Je n'arrive pas à te répondre, chef. Vérifie ta connexion internet et réessaie.`;
    }
    setExplications((e) => ({ ...e, [i]: texte }));
    setExplique(null);
  };

  const basculerVoix = () => {
    const v = !voix;
    setVoix(v);
    choisirVoix(v);
    debloquerVoix();
    // Sur iPhone, la voix doit parler une première fois pendant le toucher, sinon elle reste muette.
    if (v) parler(`D'accord chef, je te lis mes commentaires.`);
  };

  if (!pret) return null;

  // --- Écran 1 : choisir la partie ---
  if (phase === "choix") {
    return (
      <div className={styles.choix}>
        <section className={`card ${styles.bloc}`}>
          <h2 className="titre">Tes parties Chess.com</h2>
          <p className={styles.petit}>
            Tape ton pseudo Chess.com. Pas besoin de mot de passe{NBSP}: Pote
            lit seulement tes parties publiques.
          </p>
          <form
            className={styles.ligne}
            onSubmit={(e) => {
              e.preventDefault();
              void chargerChessCom(pseudo);
            }}
          >
            <input
              className={styles.champ}
              value={pseudo}
              onChange={(e) => setPseudo(e.target.value)}
              placeholder="Ton pseudo"
              aria-label="Ton pseudo Chess.com"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              maxLength={25}
            />
            <button
              type="submit"
              className="btn btn-main"
              disabled={chargement}
            >
              {chargement ? "Je cherche…" : "Voir mes parties"}
            </button>
          </form>
          {erreurCC && <p className={styles.erreur}>{erreurCC}</p>}
          {partiesCC && partiesCC.length > 0 && (
            <ListeParties parties={partiesCC} onChoisir={revoir} />
          )}
        </section>

        <section className={`card ${styles.bloc}`}>
          <h2 className="titre">Tes parties contre les Pion Bots</h2>
          {partiesBots.length > 0 ? (
            <ListeParties parties={partiesBots} onChoisir={revoir} />
          ) : (
            <p className={styles.petit}>
              Joue contre un <Link href="/bots">Pion Bot</Link>
              {NBSP}: tes 10 dernières parties apparaîtront ici.
            </p>
          )}
        </section>

        <details className={`card ${styles.bloc}`}>
          <summary className="titre">Coller une partie</summary>
          <p className={styles.petit}>
            D&apos;un autre site (Lichess…){NBSP}: copie la partie au format PGN
            et colle-la ici.
          </p>
          <textarea
            className={styles.texte}
            value={pgn}
            onChange={(e) => setPgn(e.target.value)}
            rows={4}
            placeholder="1. e4 e5 2. Cf3…"
            aria-label="La partie au format PGN"
          />
          <div className={styles.ligne} role="group" aria-label="Ta couleur">
            <span className={styles.petit}>Tu jouais</span>
            {(
              [
                ["w", "les Blancs"],
                ["b", "les Noirs"],
              ] as const
            ).map(([c, nom]) => (
              <button
                key={c}
                type="button"
                className={`btn btn-petit ${campColle === c ? styles.actif : ""}`}
                aria-pressed={campColle === c}
                onClick={() => setCampColle(c)}
              >
                {nom}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="btn"
            onClick={() => {
              const p = partieCollee(pgn, campColle);
              if (!p)
                setErreurPgn(
                  `Je n'arrive pas à lire cette partie. C'est bien du PGN${NBSP}?`,
                );
              else {
                setErreurPgn("");
                void revoir(p);
              }
            }}
          >
            Revoir cette partie
          </button>
          {erreurPgn && <p className={styles.erreur}>{erreurPgn}</p>}
        </details>
      </div>
    );
  }

  // --- Écran 2 : Stockfish revoit la partie ---
  if (phase === "analyse") {
    return (
      <div className={styles.analyse}>
        <Pote
          mood="pensif"
          reflexion={"calcul" as Reflexion}
          text={`Je revois ta partie contre ${adversaire}, coup par coup…`}
        />
        <p className={styles.petit}>
          Pote regarde chaque coup avec l&apos;ordinateur{NBSP}:{" "}
          {Math.round(avance * coups.length)} sur {coups.length} coups.
        </p>
        <TraitFeutre part={avance} />
        <button
          type="button"
          className="btn"
          onClick={() => {
            jeton.current++;
            setPhase("choix");
          }}
        >
          Annuler
        </button>
      </div>
    );
  }

  // --- Écran 3 : le bilan ---
  const i = pos - 1; // le coup qu'on regarde
  const coup = coups[i];
  const note = notes[i];
  const montreMeilleur = voirMeilleur && !!note?.conseil;
  const fen =
    pos === 0
      ? coups[0].fenAvant
      : montreMeilleur
        ? coup.fenAvant
        : coup.fenApres;
  const lignesIci = lignes[montreMeilleur ? i : pos];
  const blancs = chancesBlancs(fen, lignesIci);
  const orientation = monCamp === "w" ? "white" : "black";
  const prochaine = prochaineErreur(coups, notes, monCamp, pos);
  const resumeMoi = resumer(coups, notes, monCamp);
  const resumeLui = resumer(coups, notes, monCamp === "w" ? "b" : "w");

  const squareStyles: Record<string, React.CSSProperties> = {};
  if (coup && !montreMeilleur) {
    squareStyles[coup.from] = { background: "rgba(255, 215, 0, 0.3)" };
    squareStyles[coup.to] = { background: "rgba(255, 215, 0, 0.45)" };
  }
  const fleches: [Square, Square, string][] = montreMeilleur
    ? [
        [
          note.conseil!.slice(0, 2) as Square,
          note.conseil!.slice(2, 4) as Square,
          "rgb(34, 170, 80)",
        ],
      ]
    : [];

  return (
    <div className={styles.layout}>
      <div className={styles.boardCol}>
        <div className={styles.pote} id="bilan-haut">
          <Pote
            mood={bulle.mood}
            text={bulle.text}
            reflexion={explique === i ? "explication" : null}
          />
        </div>
        <div className={styles.boardBlock}>
          <div className={styles.board}>
            <Chessboard
              id="bilan"
              position={fen}
              boardOrientation={orientation}
              arePiecesDraggable={false}
              customSquareStyles={squareStyles}
              customArrows={fleches}
              {...couleurs}
              areArrowsAllowed={false}
              animationDuration={180}
            />
            {note?.qualite && !montreMeilleur && (
              <AnnonceCoup
                key={pos}
                qualite={note.qualite}
                case={coup.to as Square}
                orientation={orientation}
                qui={coup.camp === monCamp ? undefined : adversaire}
              />
            )}
          </div>
          {/* La barre d'évaluation : la part des Blancs (clair) et des Noirs (foncé). */}
          <div
            className={styles.barre}
            role="img"
            aria-label={`Évaluation${NBSP}: ${scoreCourt(fen, lignesIci)}`}
          >
            <span
              className={styles.barreBlancs}
              style={{ width: `${blancs}%` }}
            />
            <span
              className={`${styles.score} ${blancs >= 50 ? styles.scoreGauche : styles.scoreDroite}`}
            >
              {scoreCourt(fen, lignesIci)}
            </span>
          </div>
        </div>
        <div className={styles.nav}>
          <button
            type="button"
            className="btn"
            onClick={() => aller(pos - 1)}
            disabled={pos === 0}
            aria-label="Coup précédent"
          >
            ‹ Précédent
          </button>
          <button
            type="button"
            className="btn btn-main"
            onClick={() => aller(pos + 1)}
            disabled={pos === coups.length}
            aria-label="Coup suivant"
          >
            Suivant ›
          </button>
        </div>
      </div>

      <div className={styles.sideCol}>
        <div className={styles.actions}>
          <div className={styles.deux}>
            {coup && note?.conseil && !note.meilleur && (
              <button
                type="button"
                className={`btn ${voirMeilleur ? styles.actif : ""}`}
                onClick={() => setVoirMeilleur((v) => !v)}
              >
                {voirMeilleur ? "Coup joué" : "Meilleur coup"}
              </button>
            )}
            {coup &&
              coup.camp === monCamp &&
              lignes[i]?.length > 0 &&
              !explications[i] && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => expliquer(i)}
                  disabled={explique !== null}
                >
                  {explique === i ? "Pote réfléchit…" : "Pote, explique-moi"}
                </button>
              )}
          </div>
          <button
            type="button"
            className="btn"
            onClick={() => prochaine !== null && aller(prochaine + 1)}
            disabled={prochaine === null}
          >
            {prochaine === null
              ? "Plus d'erreur après ce coup"
              : "Ma prochaine erreur"}
          </button>
          <div className={styles.ligne}>
            <button
              type="button"
              className="btn btn-petit"
              onClick={() => aller(0)}
            >
              Début
            </button>
            <button
              type="button"
              className="btn btn-petit"
              onClick={() => aller(coups.length)}
            >
              Fin
            </button>
            <button
              type="button"
              className={`btn btn-petit ${voix ? styles.actif : ""}`}
              aria-pressed={voix}
              onClick={basculerVoix}
            >
              {voix ? "Voix de Pote : oui" : "Voix de Pote : non"}
            </button>
          </div>
          {voix && <BelleVoix />}
        </div>

        <Courbe
          coups={coups}
          notes={notes}
          lignes={lignes}
          monCamp={monCamp}
          pos={pos}
          aller={aller}
        />

        <section className={`card ${styles.bloc}`}>
          <h2 className="titre">La partie</h2>
          <ListeCoups coups={coups} notes={notes} pos={pos} aller={aller} />
        </section>

        <section className={`card ${styles.bloc}`}>
          <h2 className="titre">Ton bilan</h2>
          <table className={styles.resume}>
            <thead>
              <tr>
                <th />
                <th>Toi</th>
                <th>{adversaire}</th>
              </tr>
            </thead>
            <tbody>
              {ORDRE.map((q) => (
                <tr key={q} className={styles[NOTES[q].ton]}>
                  <td>
                    <span className={styles.symbole}>{NOTES[q].symbole}</span>{" "}
                    {NOTES[q].mot.replace("!", "").trim()}
                  </td>
                  <td>{resumeMoi[q]}</td>
                  <td>{resumeLui[q]}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {resumeMoi.gaffe + resumeMoi.erreur > 0 && (
            <p className={styles.petit}>
              Tes erreurs de cette partie sont devenues des exercices.{" "}
              <Link href="/exercices/perso">Les rejouer</Link>
            </p>
          )}
        </section>

        <button
          type="button"
          className="btn"
          onClick={() => {
            taire();
            setPartiesBots(lirePartiesBots());
            setPhase("choix");
          }}
        >
          Revoir une autre partie
        </button>
      </div>
    </div>
  );
}

/** La voix de Pote : celle choisie dans les Réglages. Si elle n'est pas encore téléchargée, on le propose ici. */
function BelleVoix() {
  const { choix, stockees, telechargement, erreur, verifie } = useEtatVoix();
  const voix = VOIX_PIPER.find((v) => v.id === choix);
  const lien = (
    <Link href="/reglages" className={styles.petit}>
      Changer de voix
    </Link>
  );
  if (!verifie) return null;
  if (!voix || choix === IPHONE)
    return <p className={styles.petit}>Pote parle avec la voix de l&apos;iPhone. {lien}</p>;
  if (telechargement?.id === voix.id)
    return (
      <div className={styles.belleVoix}>
        <p className={styles.petit}>
          Téléchargement de la voix {voix.nom}
          {NBSP}: {Math.round(telechargement.part * 100)}
          {NBSP}%
        </p>
        <TraitFeutre part={telechargement.part} />
      </div>
    );
  if (stockees.includes(voix.id) && erreur !== voix.id)
    return <p className={styles.petit}>Pote parle avec la voix {voix.nom} ({voix.description}). {lien}</p>;
  return (
    <div className={styles.belleVoix}>
      <p className={styles.petit}>
        {erreur === voix.id
          ? `La voix ${voix.nom} n'a pas pu se charger. Pote garde la voix de l'iPhone.`
          : `Voix ${voix.nom} (${voix.description}) : ${TAILLE_PIPER} à télécharger une seule fois, en wifi de préférence. En attendant, c'est la voix de l'iPhone.`}{" "}
        {lien}
      </p>
      <button type="button" className="btn btn-petit" onClick={() => void telechargerVoix(voix.id)}>
        {erreur === voix.id ? "Réessayer" : `Télécharger la voix ${voix.nom}`}
      </button>
    </div>
  );
}

/** La liste des parties à revoir (Chess.com ou Pion Bots). */
function ListeParties({
  parties,
  onChoisir,
}: {
  parties: Partie[];
  onChoisir: (p: Partie) => void;
}) {
  return (
    <ul className={styles.parties}>
      {parties.map((p) => (
        <li key={p.id}>
          <button
            type="button"
            className={styles.partie}
            onClick={() => onChoisir(p)}
          >
            <span className={styles.partieNom}>
              <span>
                contre <strong>{p.adversaire}</strong>
              </span>
              <small>
                {p.monCamp === "w" ? "Blancs" : "Noirs"}
                {p.cadence ? ` · ${p.cadence}` : ""} · {dateCourte(p.date)}
              </small>
            </span>
            {p.resultat && (
              <span className={styles[p.resultat]}>{RESULTAT[p.resultat]}</span>
            )}
          </button>
        </li>
      ))}
    </ul>
  );
}

/** La liste des coups : chaque coup se touche pour y aller. Les symboles (!!, ?…) sont en couleur. */
function ListeCoups({
  coups,
  notes,
  pos,
  aller,
}: {
  coups: Coup[];
  notes: CoupNote[];
  pos: number;
  aller: (p: number) => void;
}) {
  const tours: { n: number; coups: { c: Coup; i: number }[] }[] = [];
  coups.forEach((c, i) => {
    const n = Number(c.fenAvant.split(" ")[5]);
    if (c.camp === "w" || tours.length === 0) tours.push({ n, coups: [] });
    tours[tours.length - 1].coups.push({ c, i });
  });
  return (
    <ol className={styles.coups}>
      {tours.map((t) => (
        <li key={t.n} className={styles.tour}>
          <span className={styles.numero}>{t.n}.</span>
          {t.coups[0].c.camp === "b" && <span />}
          {t.coups.map(({ c, i }) => {
            const q = notes[i]?.qualite;
            return (
              <button
                key={i}
                type="button"
                className={`${styles.coup} ${pos === i + 1 ? styles.actif : ""} ${q ? styles[NOTES[q].ton] : ""}`}
                onClick={() => aller(i + 1)}
              >
                {toFrenchSan(c.san)}
                {q && (
                  <span className={styles.symbole}>{NOTES[q].symbole}</span>
                )}
              </button>
            );
          })}
        </li>
      ))}
    </ol>
  );
}

/** La courbe de la partie : en haut = mieux pour les Blancs. On la touche pour aller à un coup.
 *  Les petits ronds marquent tes erreurs (orange = imprécision, rouge = erreur ou gaffe). */
function Courbe({
  coups,
  notes,
  lignes,
  monCamp,
  pos,
  aller,
}: {
  coups: Coup[];
  notes: CoupNote[];
  lignes: EngineLine[][];
  monCamp: Camp;
  pos: number;
  aller: (p: number) => void;
}) {
  const n = coups.length;
  const L = 300;
  const H = 60;
  const x = (p: number) => (p / n) * L;
  const points = Array.from({ length: n + 1 }, (_, p) => {
    const fen = p === 0 ? coups[0].fenAvant : coups[p - 1].fenApres;
    return [x(p), H - (chancesBlancs(fen, lignes[p]) / 100) * H] as const;
  });
  const ligne = points
    .map(([a, b]) => `${a.toFixed(1)},${b.toFixed(1)}`)
    .join(" ");
  const toucher = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    aller(Math.round(((e.clientX - r.left) / r.width) * n));
  };
  return (
    <svg
      className={styles.courbe}
      viewBox={`0 0 ${L} ${H}`}
      preserveAspectRatio="none"
      onPointerDown={toucher}
      role="img"
      aria-label="La courbe de la partie"
    >
      <polygon
        points={`0,${H} ${ligne} ${L},${H}`}
        className={styles.courbeBlancs}
      />
      <line x1="0" y1={H / 2} x2={L} y2={H / 2} className={styles.milieu} />
      <polyline points={ligne} className={styles.courbeTrait} />
      <line x1={x(pos)} y1="0" x2={x(pos)} y2={H} className={styles.curseur} />
      {notes.map((nt, i) => {
        const q = nt.qualite;
        if (coups[i].camp !== monCamp || !q || NOTES[q].ton === "bon")
          return null;
        const [a, b] = points[i + 1];
        return (
          <circle
            key={i}
            cx={a}
            cy={b}
            r="2.6"
            className={
              NOTES[q].ton === "mauvais"
                ? styles.pointRouge
                : styles.pointOrange
            }
          />
        );
      })}
    </svg>
  );
}
