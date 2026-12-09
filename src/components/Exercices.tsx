"use client";
// Exercices.tsx : l'écran des exercices (adresse /exercices).
// - au premier passage, Pote demande ton niveau (3 gros boutons) ;
// - ensuite il propose des exercices proches de ton niveau : mat en 1, 2, 3, ouverture,
//   milieu de partie (ou un mélange) ;
// - l'adversaire joue d'abord son coup (animé), puis c'est à toi : touche une pièce puis sa case,
//   ou fais-la glisser ;
// - bon coup : l'adversaire répond tout seul, et on continue jusqu'à la fin ;
//   mauvais coup : Pote panique un peu, la pièce revient, tu peux réessayer, demander
//   un indice ou voir la solution ;
// - à la fin, Pote explique la solution (avec Claude, par la route /api/exercice,
//   ou avec une explication calculée dans le téléphone si internet ne répond pas) ;
// - ton niveau monte ou baisse selon tes réussites, et il est gardé dans le téléphone ;
// - l'objectif du jour (ObjectifJour) : 3, 5 ou 10 exercices réussis par jour, et la série de jours ;
// - le minuteur (Minuteur) : « Libre » compte le temps passé ; 30 s, 1 min ou 3 min = contre la montre :
//   quand le temps est écoulé, Pote montre la solution et l'exercice compte comme raté.
import { useEffect, useMemo, useRef, useState } from "react";
import { Chessboard } from "react-chessboard";
import { Chess, type Square } from "chess.js";
import Pote, { type Reflexion } from "./Pote";
import MangaFx from "./MangaFx";
import type { Mood } from "@/lib/evaluation";
import { buildMoveFx, type MoveFx } from "@/lib/moveFx";
import { NOM } from "@/lib/faits";
import {
  CATEGORIES,
  campJoueur,
  consigne,
  explicationLocale,
  listeCoups,
  verifierCoup,
  type Categorie,
  type Exercice,
} from "@/lib/exercices";
import {
  DEPARTS,
  apresExercice,
  avancement,
  choisirExercice,
  enregistrer,
  lireProgression,
  niveauEnMots,
  nouvelleProgression,
  type Progression,
} from "@/lib/progression";
import { TIC } from "@/lib/personnalite";
import { aujourdhui, changerObjectif, compterReussite, lireObjectifs, serie, type Objectifs } from "@/lib/objectifs";
import ObjectifJour from "./ObjectifJour";
import Minuteur from "./Minuteur";
import { CHOIX_MINUTEUR, enMots, enregistrerMinuteur, lireMinuteur } from "@/lib/minuteur";
import TraitFeutre from "./TraitFeutre";
import styles from "./Exercices.module.css";

type Bulle = { mood: Mood; text: string; reflexion?: Reflexion };
// debut : on montre le coup de l'adversaire. afaire : à toi de jouer. attente : l'adversaire répond.
// fini : réussi. solution : Pote montre (ou a montré) la solution.
type Etat = "debut" | "afaire" | "attente" | "fini" | "solution";
type Choix = Categorie | "melange";

const NBSP = " ";
const CAMP = { w: "les Blancs", b: "les Noirs" } as const;
const BRAVO = [`Bien vu, chef${NBSP}!`, `Exactement${NBSP}!`, `Oui${NBSP}! C'est ça.`];
const RATE = [
  `Aïe, pas celui-là, chef${NBSP}! Regarde encore.`,
  `Hmm, ça ne marche pas. Essaie autre chose${NBSP}!`,
  `Presque… mais non. Cherche encore un peu, chef.`,
];
const auHasard = (l: string[]) => l[Math.floor(Math.random() * l.length)];

export default function Exercices() {
  // La progression est lue dans le téléphone après le chargement de la page.
  const [pret, setPret] = useState(false);
  const [prog, setProg] = useState<Progression | null>(null);
  const [choix, setChoix] = useState<Choix>("melange");
  // L'objectif du jour (nombre d'exercices à réussir) et la série de jours.
  const [objectifs, setObjectifs] = useState<Objectifs | null>(null);
  // Le minuteur : la limite choisie (null = libre) et les secondes écoulées sur l'exercice en cours.
  const [limite, setLimite] = useState<number | null>(null);
  const [ecoule, setEcoule] = useState(0);
  const [chronoEnCours, setChronoEnCours] = useState(false);
  const debutChronoRef = useRef(0); // l'heure (en millisecondes) où le joueur a commencé à chercher

  const [ex, setEx] = useState<Exercice | null>(null);
  const [fen, setFen] = useState("8/8/8/8/8/8/8/8 w - - 0 1");
  const [index, setIndex] = useState(1); // le prochain coup à trouver dans la solution
  const [etat, setEtat] = useState<Etat>("debut");
  const [erreur, setErreur] = useState(false); // le joueur s'est trompé au moins une fois
  const [indice, setIndice] = useState(false);
  const [compte, setCompte] = useState(false); // le résultat est déjà compté dans le niveau
  const [choisie, setChoisie] = useState<Square | null>(null);
  const [dernier, setDernier] = useState<{ from: Square; to: Square } | null>(null);
  const [fxJeu, setFxJeu] = useState<MoveFx | null>(null);
  const [pote, setPote] = useState<Bulle>({ mood: "neutre", text: "" });

  // Les minuteries en cours (coup de l'adversaire, solution…) : annulées si on change d'exercice.
  const minuteries = useRef<ReturnType<typeof setTimeout>[]>([]);
  const plus = (fn: () => void, ms: number) => minuteries.current.push(setTimeout(fn, ms));
  const toutArreter = () => {
    minuteries.current.forEach(clearTimeout);
    minuteries.current = [];
  };
  useEffect(() => toutArreter, []);
  // Numéro de l'exercice en cours : une explication arrivée trop tard est ignorée.
  const exIdRef = useRef<string | null>(null);
  // La dernière explication de Pote, pour la redire après « Revoir la solution ».
  const explicationRef = useRef<Bulle | null>(null);
  const boardBoxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const p = lireProgression();
    setProg(p);
    setObjectifs(lireObjectifs());
    setLimite(lireMinuteur());
    setPret(true);
    if (p) lancer(choisirExercice(p, "melange"));
    else {
      setPote({
        mood: "neutre",
        text:
          `Salut chef${NBSP}! Ici, on s'entraîne avec de vrais problèmes d'échecs. ` +
          `Dis-moi d'abord où tu en es${NBSP}: je choisirai des exercices à ta taille.`,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // --- Jouer un coup sur le plateau (avec l'effet manga rapide) ---
  const montrer = (avant: string, uci: string): string => {
    const effet = buildMoveFx(avant, uci);
    if (!effet) return avant;
    setFxJeu(effet);
    plus(() => setFxJeu(null), effet.kind === "mate" ? 2200 : 1500);
    secouer(effet);
    setFen(effet.fenAfter);
    setDernier({ from: effet.from, to: effet.to });
    return effet.fenAfter;
  };

  const secouer = (coup: MoveFx) => {
    if (coup.kind === "move" || coup.kind === "castle") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const f = coup.kind === "mate" ? 9 : coup.kind === "check" ? 6 : 4;
    boardBoxRef.current?.animate(
      [
        { transform: "translate(0, 0)" },
        { transform: `translate(${-f}px, ${f / 2}px) rotate(-0.6deg)` },
        { transform: `translate(${f * 0.8}px, ${-f / 3}px) rotate(0.5deg)` },
        { transform: "translate(0, 0)" },
      ],
      { duration: coup.kind === "mate" ? 520 : 380, delay: 120, easing: "ease-out" },
    );
  };

  // --- Le minuteur ---
  // Pendant que le joueur cherche, on recalcule le temps écoulé 4 fois par seconde.
  useEffect(() => {
    if (!chronoEnCours) return;
    const id = setInterval(() => setEcoule((Date.now() - debutChronoRef.current) / 1000), 250);
    return () => clearInterval(id);
  }, [chronoEnCours]);

  const demarrerChrono = () => {
    debutChronoRef.current = Date.now();
    setEcoule(0);
    setChronoEnCours(true);
  };
  const arreterChrono = () => {
    if (chronoEnCours) setEcoule((Date.now() - debutChronoRef.current) / 1000);
    setChronoEnCours(false);
  };

  // Contre la montre : le temps est écoulé, Pote montre la solution (l'exercice compte comme raté).
  useEffect(() => {
    if (limite !== null && chronoEnCours && etat === "afaire" && ecoule >= limite) {
      voirSolution(false, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ecoule, limite, chronoEnCours, etat]);

  const choisirLimite = (l: number | null) => {
    setLimite(l);
    enregistrerMinuteur(l);
    // Le nouveau réglage repart de zéro sur l'exercice en cours.
    if (chronoEnCours) demarrerChrono();
  };

  // --- Commencer un exercice ---
  const lancer = (nouveau: Exercice) => {
    toutArreter();
    exIdRef.current = nouveau.id;
    explicationRef.current = null;
    setEx(nouveau);
    setFen(nouveau.fen);
    setIndex(1);
    setEtat("debut");
    setErreur(false);
    setIndice(false);
    setCompte(false);
    setChoisie(null);
    setDernier(null);
    setFxJeu(null);
    setChronoEnCours(false);
    setEcoule(0);
    setPote({ mood: "neutre", text: "Regarde bien le coup de l'adversaire…" });
    plus(() => {
      montrer(nouveau.fen, listeCoups(nouveau)[0]);
      setEtat("afaire");
      demarrerChrono(); // le minuteur part quand c'est à toi de jouer
      setPote({
        mood: "pensif",
        text:
          `À toi, chef${NBSP}! Tu joues ${CAMP[campJoueur(nouveau)]}. ` +
          "Touche une pièce, puis la case où tu veux l'envoyer.",
      });
    }, 900);
  };

  const suivant = (p = prog, c = choix) => {
    if (p && ex) lancer(choisirExercice(p, c, ex.id));
    else if (p) lancer(choisirExercice(p, c));
  };

  // --- Le niveau ---
  const compter = (score: number) => {
    if (!prog || !ex || compte) return prog;
    const p = apresExercice(prog, ex, score);
    setProg(p);
    enregistrer(p);
    setCompte(true);
    return p;
  };

  const choisirDepart = (niveau: number) => {
    // On garde la liste des exercices déjà faits, pour ne pas te les reproposer.
    const p = { ...nouvelleProgression(niveau), faits: lireProgression()?.faits ?? [] };
    setProg(p);
    enregistrer(p);
    lancer(choisirExercice(p, choix));
  };

  const changerChoix = (c: Choix) => {
    setChoix(c);
    if (prog) lancer(choisirExercice(prog, c));
  };

  // --- Le joueur joue ---
  const coups = ex ? listeCoups(ex) : [];
  const jouable = etat === "afaire";
  const monCamp = ex ? campJoueur(ex) : "w";

  const essayer = (from: Square, to: Square): boolean => {
    if (!ex || !jouable) return false;
    // Coup impossible d'après les règles : la pièce revient sans rien dire.
    const regles = new Chess(fen, { skipValidation: true });
    try {
      regles.move({ from, to, promotion: "q" });
    } catch {
      return false;
    }
    setChoisie(null);
    const bon = verifierCoup(fen, coups[index], from, to);
    if (!bon) {
      setErreur(true);
      setPote({ mood: "panique", text: auHasard(RATE) });
      return false;
    }
    const apres = montrer(fen, bon);
    if (index + 1 >= coups.length) {
      terminer();
      return true;
    }
    // L'adversaire répond tout seul, un peu après.
    setEtat("attente");
    setPote({ mood: "content", text: `${auHasard(BRAVO)} L'adversaire répond…` });
    plus(() => {
      montrer(apres, coups[index + 1]);
      setIndex(index + 2);
      setEtat("afaire");
      setPote({ mood: "pensif", text: `À toi, chef. Continue${NBSP}!` });
    }, 1100);
    return true;
  };

  const terminer = () => {
    const score = erreur ? 0 : indice ? 0.5 : 1;
    const p = compter(score);
    setEtat("fini");
    arreterChrono();
    const temps = ` Trouvé en ${enMots((Date.now() - debutChronoRef.current) / 1000)}.`;
    let debut =
      score === 1
        ? p && p.serie >= 3
          ? `Bravo chef, ${p.serie} exercices réussis d'affilée${NBSP}! ${TIC}`
          : `Bravo chef, c'est réussi${NBSP}!`
        : `C'est trouvé${NBSP}! La prochaine fois, du premier coup.`;
    // Un exercice trouvé (même avec un indice ou après une erreur) compte pour l'objectif du jour.
    if (objectifs && !compte) {
      const o = compterReussite(objectifs);
      setObjectifs(o);
      const j = aujourdhui(o);
      if (j.r === j.o) {
        const s = serie(o);
        // Pote ne répète pas deux fois son « Une case à la fois ! ».
        debut = `Objectif du jour atteint, chef${NBSP}!${s > 1 ? ` ${s} jours d'affilée.` : ""} ${TIC} ${debut.replace(` ${TIC}`, "")}`;
      }
    }
    expliquer("content", debut + temps);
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

  // Les cases où la pièce touchée peut aller (petits ronds).
  const cibles = useMemo(() => {
    if (!choisie) return [] as Square[];
    return new Chess(fen, { skipValidation: true }).moves({ square: choisie, verbose: true }).map((m) => m.to as Square);
  }, [choisie, fen]);

  // --- Indice et solution ---
  const donnerIndice = () => {
    if (!ex || !jouable) return;
    setIndice(true);
    const de = coups[index].slice(0, 2) as Square;
    const p = new Chess(fen, { skipValidation: true }).get(de);
    const nom = p ? NOM[p.type] : null;
    setPote({
      mood: "pensif",
      text: nom
        ? `Un indice${NBSP}: c'est ${nom.genre === "f" ? "ta" : "ton"} ${nom.nom} en ${de} qui doit bouger (la case en jaune).`
        : "Regarde la case en jaune.",
    });
  };

  // tempsEcoule : true quand c'est le minuteur qui a sonné (contre la montre).
  const voirSolution = (depuisLeDebut = false, tempsEcoule = false) => {
    if (!ex) return;
    toutArreter();
    arreterChrono();
    compter(0);
    setEtat("solution");
    setChoisie(null);
    let position = fen;
    let i = index;
    if (depuisLeDebut) {
      // « Revoir la solution » : on repart de la position juste après le coup de l'adversaire.
      const c = new Chess(ex.fen, { skipValidation: true });
      c.move({ from: coups[0].slice(0, 2), to: coups[0].slice(2, 4), promotion: coups[0][4] });
      position = c.fen();
      setFen(position);
      setDernier({ from: coups[0].slice(0, 2) as Square, to: coups[0].slice(2, 4) as Square });
      i = 1;
    }
    const intro = tempsEcoule ? `Temps écoulé, chef${NBSP}! Voilà la solution.` : "Voilà la solution, chef.";
    setPote(
      tempsEcoule
        ? { mood: "panique", text: `Temps écoulé, chef${NBSP}! Regarde bien, je te montre…` }
        : { mood: "pensif", text: "Regarde bien, chef, je te montre…" },
    );
    const reste = coups.slice(i);
    reste.forEach((uci, n) => {
      plus(() => {
        position = montrer(position, uci);
        if (n === reste.length - 1 && !depuisLeDebut) expliquer("pensif", intro);
        // Après « Revoir », Pote redit son explication.
        if (n === reste.length - 1 && depuisLeDebut && explicationRef.current) setPote(explicationRef.current);
      }, 600 + n * 1300);
    });
    if (reste.length === 0 && !depuisLeDebut) expliquer("pensif", intro);
  };

  // --- L'explication de Pote ---
  // On demande au serveur une explication en mots simples. Si ça échoue,
  // Pote lit l'explication calculée directement dans le téléphone.
  const expliquer = async (mood: Mood, debut: string) => {
    if (!ex) return;
    const id = ex.id;
    setPote({ mood, text: debut, reflexion: "explication" });
    let texte: string;
    try {
      const rep = await fetch("/api/exercice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const data = (await rep.json()) as { explication?: string };
      if (!rep.ok || !data.explication) throw new Error("pas d'explication");
      texte = data.explication;
    } catch {
      texte = explicationLocale(ex);
    }
    if (exIdRef.current !== id) return;
    explicationRef.current = { mood, text: `${debut} ${texte}` };
    setPote(explicationRef.current);
  };

  // --- Dessins sur le plateau ---
  const squareStyles: Record<string, React.CSSProperties> = {};
  if (dernier) {
    squareStyles[dernier.from] = { background: "rgba(255, 215, 0, 0.3)" };
    squareStyles[dernier.to] = { background: "rgba(255, 215, 0, 0.4)" };
  }
  if (indice && jouable && coups[index]) {
    squareStyles[coups[index].slice(0, 2)] = { background: "rgba(255, 215, 0, 0.75)" };
  }
  if (choisie) squareStyles[choisie] = { background: "rgba(255, 215, 0, 0.6)" };
  cibles.forEach((sq) => {
    squareStyles[sq] = {
      ...squareStyles[sq],
      backgroundImage: "radial-gradient(circle, rgba(27,23,18,0.35) 18%, transparent 21%)",
    };
  });

  const orientation = monCamp === "w" ? "white" : "black";
  const termine = etat === "fini" || etat === "solution";

  if (!pret) return null;

  // --- Premier passage : choisir son niveau ---
  if (!prog) {
    return (
      <div className={styles.depart}>
        <Pote mood={pote.mood} text={pote.text} />
        <div className={styles.departs}>
          {DEPARTS.map((d) => (
            <button key={d.niveau} type="button" className={`btn ${styles.departBtn}`} onClick={() => choisirDepart(d.niveau)}>
              <span>{d.nom}</span>
              <small>{d.detail}</small>
            </button>
          ))}
        </div>
        <p className={styles.hint}>Pas d&apos;inquiétude, ton niveau s&apos;ajuste tout seul ensuite.</p>
      </div>
    );
  }

  return (
    <div className={styles.layout}>
      <div className={styles.boardCol}>
        <div className={styles.choix} role="group" aria-label="Type d'exercice">
          {[{ id: "melange" as const, nom: "Mélange" }, ...CATEGORIES].map((c) => (
            <button
              key={c.id}
              type="button"
              className={`btn btn-petit ${choix === c.id ? styles.actif : ""}`}
              aria-pressed={choix === c.id}
              onClick={() => changerChoix(c.id)}
            >
              {c.nom}
            </button>
          ))}
        </div>
        {ex && (
          <div className={styles.consigne}>
            <p className={styles.consigneTexte}>
              <span className="titre">{consigne(ex)}</span>
              <span className={styles.petit}>
                Tu joues {CAMP[monCamp]} · difficulté {ex.note}
              </span>
            </p>
            <Minuteur ecoule={ecoule} limite={limite} />
          </div>
        )}
        <div className={styles.boardBlock}>
          <div className={styles.board} ref={boardBoxRef}>
            <Chessboard
              id="exercice"
              position={fen}
              boardOrientation={orientation}
              onSquareClick={onSquareClick}
              onPieceDrop={(from, to) => essayer(from as Square, to as Square)}
              onPromotionCheck={() => false}
              arePiecesDraggable={jouable}
              isDraggablePiece={({ piece }) => piece[0] === monCamp}
              customSquareStyles={squareStyles}
              customLightSquareStyle={{ backgroundColor: "#f3e4c6" }}
              customDarkSquareStyle={{ backgroundColor: "#b98a5e" }}
              areArrowsAllowed={false}
              animationDuration={260}
            />
            {fxJeu && <MangaFx key={fxJeu.id} fx={fxJeu} orientation={orientation} rapide />}
          </div>
        </div>
      </div>

      <div className={styles.sideCol}>
        <div className={styles.pote}>
          <Pote mood={pote.mood} text={pote.text} reflexion={pote.reflexion ?? null} appel={false} />
        </div>
        <div className={styles.actions}>
          {termine ? (
            <>
              <button type="button" className="btn btn-main" onClick={() => suivant()}>
                Exercice suivant
              </button>
              <button type="button" className="btn" onClick={() => voirSolution(true)}>
                Revoir la solution
              </button>
            </>
          ) : (
            <div className={styles.row}>
              <button type="button" className="btn" onClick={donnerIndice} disabled={!jouable || indice}>
                Indice
              </button>
              <button type="button" className="btn" onClick={() => voirSolution()} disabled={etat === "debut" || etat === "attente"}>
                Voir la solution
              </button>
            </div>
          )}
        </div>
        {/* Le réglage du minuteur : libre, ou contre la montre. */}
        <div className={styles.reglage} role="group" aria-label="Minuteur">
          <span className={styles.petit}>Minuteur</span>
          {CHOIX_MINUTEUR.map((c) => (
            <button
              key={c.nom}
              type="button"
              className={`btn btn-petit ${limite === c.s ? styles.actif : ""}`}
              aria-pressed={limite === c.s}
              onClick={() => choisirLimite(c.s)}
            >
              {c.nom}
            </button>
          ))}
        </div>
        {objectifs && (
          <div className={styles.objectif}>
            <ObjectifJour objectifs={objectifs} onChanger={(n) => setObjectifs(changerObjectif(objectifs, n))} />
          </div>
        )}
        <section className={`card ${styles.niveau}`}>
          <h2 className="titre">Ton niveau</h2>
          <p className={styles.niveauLigne}>
            <strong>{niveauEnMots(prog.niveau)}</strong> · {prog.niveau} points
          </p>
          <BarreNiveau niveau={prog.niveau} />
          <p className={styles.petit}>
            {prog.reussis} réussi{prog.reussis > 1 ? "s" : ""}, {prog.rates} raté{prog.rates > 1 ? "s" : ""}
            {prog.serie >= 2 ? ` · ${prog.serie} d'affilée` : ""}. Réussis du premier coup pour monter.
          </p>
          <button
            type="button"
            className="btn btn-petit"
            onClick={() => {
              toutArreter();
              setProg(null);
              setEx(null);
              setPote({ mood: "neutre", text: `On reprend, chef${NBSP}: où en es-tu${NBSP}?` });
            }}
          >
            Changer de niveau
          </button>
        </section>
      </div>
    </div>
  );
}

/** Sous le niveau : la barre au feutre et les points qui manquent pour le palier suivant. */
function BarreNiveau({ niveau }: { niveau: number }) {
  const { part, suivant, reste } = avancement(niveau);
  return (
    <div className={styles.barre}>
      <TraitFeutre part={part} />
      <p className={styles.petit}>
        {suivant ? `Encore ${reste} points pour devenir «\u00a0${suivant}\u00a0».` : "Tu es tout en haut, chef\u00a0!"}
      </p>
    </div>
  );
}
