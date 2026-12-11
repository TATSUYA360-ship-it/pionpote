"use client";
// Defi.tsx : le « défi chrono » (adresse /exercices/defi).
// Trouve le plus d'exercices possible avant la fin du temps (1, 3 ou 5 minutes).
// - Avant de commencer : Pote explique la règle, on choisit la durée, on voit ses records.
// - Pendant le défi : le minuteur au feutre tourne, le score monte, chaque exercice est
//   un peu plus dur que le précédent. Un mauvais coup = raté, on passe tout de suite au suivant.
//   Pas d'explication longue pendant le défi : on enchaîne.
// - À la fin : le score, le record (« Nouveau record ! »), et les exercices trouvés comptent
//   pour l'objectif du jour. Le niveau du joueur, lui, ne bouge pas pendant un défi.
// Les règles et les records sont dans src/lib/defi.ts.
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Chessboard } from "react-chessboard";
import { Chess, type Square } from "chess.js";
import Pote from "./Pote";
import MangaFx from "./MangaFx";
import Minuteur from "./Minuteur";
import type { Mood } from "@/lib/evaluation";
import { buildMoveFx, type MoveFx } from "@/lib/moveFx";
import { jouerBruitage, jouerBruitageCoup } from "@/lib/bruitages";
import { useCouleursPlateau } from "@/lib/themes";
import { campJoueur, chargerExercices, consigne, listeCoups, verifierCoup, type Exercice } from "@/lib/exercices";
import { lireProgression } from "@/lib/progression";
import { compterReussite, lireObjectifs } from "@/lib/objectifs";
import {
  DUREES,
  PAS_DIFFICULTE,
  difficulteDeDepart,
  enregistrerScore,
  exerciceDuDefi,
  lireRecords,
  type Records,
} from "@/lib/defi";
import { TIC } from "@/lib/personnalite";
import styles from "./Defi.module.css";

const NBSP = " ";
const CAMP = { w: "les Blancs", b: "les Noirs" } as const;

// avant : écran de départ. joue : le défi tourne. fin : le temps est écoulé.
type Phase = "avant" | "joue" | "fin";
// Pour chaque exercice du défi : trouvé ou raté (pour les petits ronds de résultat).
type Resultat = "trouve" | "rate";
type Bulle = { mood: Mood; text: string };

export default function Defi() {
  // Les couleurs du plateau choisies par le joueur dans la page Réglages (src/lib/themes.ts).
  const couleurs = useCouleursPlateau();
  const [pret, setPret] = useState(false);
  const [records, setRecords] = useState<Records>({});
  const [duree, setDuree] = useState(180);
  const [phase, setPhase] = useState<Phase>("avant");
  const [resultats, setResultats] = useState<Resultat[]>([]);
  const [nouveauRecord, setNouveauRecord] = useState(false);

  const [ex, setEx] = useState<Exercice | null>(null);
  const [fen, setFen] = useState("8/8/8/8/8/8/8/8 w - - 0 1");
  const [index, setIndex] = useState(1);
  const [aMoi, setAMoi] = useState(false); // false pendant que l'adversaire joue
  const [choisie, setChoisie] = useState<Square | null>(null);
  const [dernier, setDernier] = useState<{ from: Square; to: Square } | null>(null);
  const [fxJeu, setFxJeu] = useState<MoveFx | null>(null);
  const [pote, setPote] = useState<Bulle>({
    mood: "neutre",
    text:
      `Défi chrono, chef${NBSP}! Trouve le plus d'exercices possible avant la fin du temps. ` +
      `Ça commence facile et ça monte petit à petit. Un mauvais coup${NBSP}? On passe au suivant.`,
  });

  // Le minuteur : l'heure de départ, et les secondes écoulées (recalculées 4 fois par seconde).
  const [ecoule, setEcoule] = useState(0);
  const debutRef = useRef(0);
  // La difficulté visée pour le prochain exercice, et les exercices déjà vus pendant ce défi.
  const cibleRef = useRef(600);
  const vusRef = useRef(new Set<string>());
  const tousRef = useRef<Exercice[]>([]); // tous les exercices (chargés au départ du défi)
  // Les minuteries des coups de l'adversaire : annulées quand on change d'exercice.
  const minuteries = useRef<ReturnType<typeof setTimeout>[]>([]);
  const plus = (fn: () => void, ms: number) => minuteries.current.push(setTimeout(fn, ms));
  const toutArreter = () => {
    minuteries.current.forEach(clearTimeout);
    minuteries.current = [];
  };
  useEffect(() => toutArreter, []);

  useEffect(() => {
    setRecords(lireRecords());
    setPret(true);
  }, []);

  useEffect(() => {
    if (phase !== "joue") return;
    const id = setInterval(() => setEcoule((Date.now() - debutRef.current) / 1000), 250);
    return () => clearInterval(id);
  }, [phase]);

  // Le temps est écoulé : fin du défi.
  useEffect(() => {
    if (phase === "joue" && ecoule >= duree) finir();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ecoule, phase, duree]);

  // --- Jouer un coup sur le plateau (effet manga rapide) ---
  const montrer = (avant: string, uci: string): string => {
    const effet = buildMoveFx(avant, uci);
    if (!effet) return avant;
    setFxJeu(effet);
    jouerBruitageCoup(effet);
    plus(() => setFxJeu(null), 900);
    setFen(effet.fenAfter);
    setDernier({ from: effet.from, to: effet.to });
    return effet.fenAfter;
  };

  // --- Le défi ---
  const commencer = async () => {
    tousRef.current = await chargerExercices("melange");
    const p = lireProgression();
    cibleRef.current = difficulteDeDepart(p?.niveau ?? 600);
    vusRef.current = new Set();
    setResultats([]);
    setNouveauRecord(false);
    debutRef.current = Date.now();
    setEcoule(0);
    setPhase("joue");
    lancer();
  };

  const lancer = () => {
    toutArreter();
    const nouveau = exerciceDuDefi(tousRef.current, cibleRef.current, vusRef.current);
    vusRef.current.add(nouveau.id);
    setEx(nouveau);
    setFen(nouveau.fen);
    setIndex(1);
    setAMoi(false);
    setChoisie(null);
    setDernier(null);
    // L'adversaire joue son coup tout de suite (le défi est rapide).
    plus(() => {
      montrer(nouveau.fen, listeCoups(nouveau)[0]);
      setAMoi(true);
      setPote({ mood: "pensif", text: `${consigne(nouveau)}. Tu joues ${CAMP[campJoueur(nouveau)]}.` });
    }, 350);
  };

  const noter = (r: Resultat) => {
    setResultats((l) => [...l, r]);
    if (r === "trouve") {
      cibleRef.current += PAS_DIFFICULTE;
      // Chaque exercice trouvé compte pour l'objectif du jour.
      compterReussite(lireObjectifs());
    }
  };

  const finir = () => {
    toutArreter();
    setPhase("fin");
    setAMoi(false);
    setChoisie(null);
    setFxJeu(null);
    const score = resultats.filter((r) => r === "trouve").length;
    const record = enregistrerScore(duree, score);
    setNouveauRecord(record);
    setRecords(lireRecords());
    const mots = `${score} exercice${score > 1 ? "s" : ""} trouvé${score > 1 ? "s" : ""}`;
    setPote(
      record && score > 0
        ? { mood: "content", text: `Temps écoulé${NBSP}! ${mots}, c'est ton nouveau record, chef${NBSP}! ${TIC}` }
        : score > 0
          ? { mood: "content", text: `Temps écoulé${NBSP}! ${mots}. Bien joué, chef. On retente pour battre le record${NBSP}?` }
          : { mood: "pensif", text: `Temps écoulé${NBSP}! Pas facile, hein${NBSP}? Essaie avec plus de temps, ça viendra.` },
    );
  };

  // --- Le joueur joue ---
  const coups = ex ? listeCoups(ex) : [];
  const monCamp = ex ? campJoueur(ex) : "w";
  const jouable = phase === "joue" && aMoi;

  const essayer = (from: Square, to: Square): boolean => {
    if (!ex || !jouable) return false;
    const regles = new Chess(fen, { skipValidation: true });
    try {
      regles.move({ from, to, promotion: "q" });
    } catch {
      return false; // coup interdit par les règles : la pièce revient sans rien dire
    }
    setChoisie(null);
    const bon = verifierCoup(fen, coups[index], from, to);
    if (!bon) {
      // Raté : Pote le dit, et on passe tout de suite au suivant.
      noter("rate");
      jouerBruitage("rate");
      setAMoi(false);
      setPote({ mood: "panique", text: `Raté${NBSP}! Suivant…` });
      plus(lancer, 700);
      return false;
    }
    const apres = montrer(fen, bon);
    if (index + 1 >= coups.length) {
      noter("trouve");
      plus(() => jouerBruitage("reussi"), 250);
      setAMoi(false);
      setPote({ mood: "content", text: `Trouvé${NBSP}! Suivant…` });
      plus(lancer, 700);
      return true;
    }
    // L'adversaire répond vite, puis c'est encore à toi.
    setAMoi(false);
    setPote({ mood: "content", text: `Bien vu${NBSP}! Continue…` });
    plus(() => {
      montrer(apres, coups[index + 1]);
      setIndex(index + 2);
      setAMoi(true);
    }, 450);
    return true;
  };

  const passer = () => {
    if (!jouable) return;
    noter("rate");
    setAMoi(false);
    lancer();
  };

  const onSquareClick = (square: Square) => {
    if (!jouable) return;
    if (choisie && cibles.includes(square)) {
      essayer(choisie, square);
      return;
    }
    const p = new Chess(fen, { skipValidation: true }).get(square);
    setChoisie(p && p.color === monCamp && square !== choisie ? square : null);
  };

  const cibles = useMemo(() => {
    if (!choisie) return [] as Square[];
    return new Chess(fen, { skipValidation: true }).moves({ square: choisie, verbose: true }).map((m) => m.to as Square);
  }, [choisie, fen]);

  const squareStyles: Record<string, React.CSSProperties> = {};
  if (dernier) {
    squareStyles[dernier.from] = { background: "rgba(255, 215, 0, 0.3)" };
    squareStyles[dernier.to] = { background: "rgba(255, 215, 0, 0.4)" };
  }
  if (choisie) squareStyles[choisie] = { background: "rgba(255, 215, 0, 0.6)" };
  cibles.forEach((sq) => {
    squareStyles[sq] = {
      ...squareStyles[sq],
      backgroundImage: "radial-gradient(circle, rgba(27,23,18,0.35) 18%, transparent 21%)",
    };
  });

  const score = resultats.filter((r) => r === "trouve").length;
  const orientation = monCamp === "w" ? "white" : "black";

  if (!pret) return null;

  // --- Écran de départ (et de fin) ---
  if (phase !== "joue") {
    return (
      <div className={styles.depart}>
        <Pote mood={pote.mood} text={pote.text} appel={false} />
        {phase === "fin" && (
          <section className={`card ${styles.bilan}`}>
            <h2 className="titre">Ton score</h2>
            <p className={styles.gros}>{score}</p>
            <p className={styles.petit}>
              {nouveauRecord && score > 0
                ? "Nouveau record pour cette durée."
                : `Record pour cette durée${NBSP}: ${records[duree] ?? 0}.`}{" "}
              {resultats.length - score > 0 ? `${resultats.length - score} raté${resultats.length - score > 1 ? "s" : ""}.` : ""}
            </p>
            <Ronds resultats={resultats} />
          </section>
        )}
        <div className={styles.durees} role="group" aria-label="Durée du défi">
          <span className={styles.petit}>Durée</span>
          {DUREES.map((d) => (
            <button
              key={d.s}
              type="button"
              className={`btn btn-petit ${duree === d.s ? styles.actif : ""}`}
              aria-pressed={duree === d.s}
              onClick={() => setDuree(d.s)}
            >
              {d.nom}
              {records[d.s] ? ` · record ${records[d.s]}` : ""}
            </button>
          ))}
        </div>
        <button type="button" className="btn btn-main" onClick={commencer}>
          {phase === "fin" ? "Rejouer" : `C'est parti${NBSP}!`}
        </button>
        <Link href="/exercices" className="btn">
          Retour aux exercices
        </Link>
      </div>
    );
  }

  // --- Pendant le défi ---
  return (
    <div className={styles.layout}>
      <div className={styles.tableau}>
        <Minuteur ecoule={ecoule} limite={duree} />
        <p className={styles.score}>
          <span className={styles.gros}>{score}</span>
          <span className={styles.petit}>trouvé{score > 1 ? "s" : ""}</span>
        </p>
        <Ronds resultats={resultats} />
      </div>
      <div className={styles.pote}>
        <Pote mood={pote.mood} text={pote.text} appel={false} />
      </div>
      <div className={styles.board}>
        <Chessboard
          id="defi"
          position={fen}
          boardOrientation={orientation}
          onSquareClick={onSquareClick}
          onPieceDrop={(from, to) => essayer(from as Square, to as Square)}
          onPromotionCheck={() => false}
          arePiecesDraggable={jouable}
          isDraggablePiece={({ piece }) => piece[0] === monCamp}
          customSquareStyles={squareStyles}
          {...couleurs}
          areArrowsAllowed={false}
          animationDuration={180}
        />
        {fxJeu && <MangaFx key={fxJeu.id} fx={fxJeu} orientation={orientation} rapide />}
      </div>
      <div className={styles.actions}>
        <button type="button" className="btn" onClick={passer} disabled={!jouable}>
          Passer
        </button>
        <button type="button" className="btn" onClick={finir}>
          Arrêter
        </button>
      </div>
    </div>
  );
}

/** Une petite ligne de ronds dessinés au feutre : vert = trouvé, rouge = raté. */
function Ronds({ resultats }: { resultats: Resultat[] }) {
  if (resultats.length === 0) return null;
  return (
    <ol className={styles.ronds} aria-label="Exercices du défi">
      {resultats.map((r, i) => (
        <li key={i}>
          <svg viewBox="0 0 20 20" aria-hidden>
            <circle cx="10" cy="10" r="7" className={r === "trouve" ? styles.trouve : styles.rate} />
          </svg>
          <span className={styles.lecteur}>{r === "trouve" ? "trouvé" : "raté"}</span>
        </li>
      ))}
    </ol>
  );
}
