"use client";
// ExercicesPerso.tsx : « Mes exercices » (adresse /exercices/perso), des exercices faits pour toi.
// Deux écrans :
//   1. « accueil » : - « Tes erreurs à rejouer » : les erreurs et gaffes de tes parties (bilan de partie,
//                      parties contre les Pion Bots, Chess.com) deviennent des exercices ;
//                    - « Tes points faibles » : les sortes de fautes qui reviennent le plus, avec un bouton
//                      « S'entraîner » qui ouvre des exercices Lichess sur ce thème (/exercices?point=…) ;
//                    - « Chercher dans mes parties » : Stockfish revoit tes dernières parties pas encore
//                      revues (dans le téléphone) et garde tes fautes.
//   2. « jeu » : la position juste avant ta faute. Tu cherches mieux que dans la partie.
//                Bon coup = le meilleur coup de Stockfish, ou un coup presque aussi bon (Stockfish vérifie).
//                « Indice », « Voir la solution », puis « Pote, explique-moi » (route /api/bilan, la même
//                que dans le bilan de partie) raconte pourquoi le coup de la partie était une faute.
// Règle d'or : les solutions viennent de Stockfish ; Claude ne fait que raconter.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Chessboard } from "react-chessboard";
import { Chess, type Square } from "chess.js";
import Pote, { type Reflexion } from "./Pote";
import MangaFx from "./MangaFx";
import TraitFeutre from "./TraitFeutre";
import ObjectifJour from "./ObjectifJour";
import { StockfishEngine } from "@/lib/stockfish";
import type { Mood } from "@/lib/evaluation";
import { buildMoveFx, type MoveFx } from "@/lib/moveFx";
import { jouerBruitage, jouerBruitageCoup } from "@/lib/bruitages";
import { useCouleursPlateau } from "@/lib/themes";
import { NOM, decrireCoup, jouer } from "@/lib/faits";
import { aujourdhui, changerObjectif, compterReussite, lireObjectifs, serie, type Objectifs } from "@/lib/objectifs";
import { TIC } from "@/lib/personnalite";
import {
  garderPseudo,
  lireCoups,
  lirePartiesBots,
  lirePseudo,
  partiesChessCom,
  pseudoValide,
  type Partie,
} from "@/lib/parties";
import {
  FAMILLES,
  analyserPartie,
  corrigee,
  fautesARejouer,
  lirePerso,
  noterEssai,
  partiesARevoir,
  pointsFaibles,
  verifierCoupFaute,
  type Faute,
  type Memoire,
} from "@/lib/perso";
import styles from "./ExercicesPerso.module.css";

const NBSP = " ";
const CAMP = { w: "les Blancs", b: "les Noirs" } as const;
// On revoit au plus 3 parties à la fois (environ une minute).
const PAR_RECHERCHE = 3;

type Bulle = { mood: Mood; text: string; reflexion?: Reflexion };
// afaire : à toi. verif : Stockfish vérifie ton coup. fini : trouvé. solution : Pote a montré la solution.
type Etat = "afaire" | "verif" | "fini" | "solution";

const RATE = [
  `Hmm, ça ne marche pas mieux, chef. Cherche encore${NBSP}!`,
  `Pas celui-là. Regarde bien ce que l'adversaire menace.`,
  `Presque… mais non. Essaie autre chose, chef.`,
];
const auHasard = (l: string[]) => l[Math.floor(Math.random() * l.length)];
const majuscule = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function dateCourte(ms: number): string {
  return new Date(ms).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
}

/** « ton fou va de c4 à f7 » : le coup en mots, ou "" s'il est illisible. */
function enMots(fen: string, uci: string | undefined, aMoi: boolean): string {
  const j = uci ? jouer(fen, uci) : null;
  if (!j) return "";
  return decrireCoup(j.move, aMoi) + (j.chess.isCheckmate() ? ", et c'est échec et mat" : "");
}

/** Ce que l'adversaire pouvait faire après ta faute, dans la partie. */
function punition(f: Faute): string {
  const apres = jouer(f.fen, f.joue);
  if (!apres || !f.apres?.pv[0]) return "";
  const rep = enMots(apres.chess.fen(), f.apres.pv[0], false);
  if (!rep) return "";
  const mat = f.apres.score.type === "mate" && f.apres.score.value > 0;
  return `Dans ta partie, l'adversaire pouvait ensuite répondre${NBSP}: ${rep}${mat ? ", et il avait un échec et mat" : ""}.`;
}

export default function ExercicesPerso() {
  const couleurs = useCouleursPlateau();
  const [pret, setPret] = useState(false);
  const [phase, setPhase] = useState<"accueil" | "jeu">("accueil");
  const [memoire, setMemoire] = useState<Memoire>({ fautes: [], revues: [], cats: {} });
  const [objectifs, setObjectifs] = useState<Objectifs | null>(null);

  // --- Chercher dans mes parties ---
  const [pseudo, setPseudo] = useState("");
  const [bots, setBots] = useState<Partie[]>([]);
  const [cherche, setCherche] = useState<{ part: number; texte: string } | null>(null);
  const [message, setMessage] = useState("");
  const moteur = useRef<StockfishEngine | null>(null);
  const jeton = useRef(0);

  // --- Le jeu ---
  const [serieFautes, setSerieFautes] = useState<Faute[]>([]);
  const [n, setN] = useState(0);
  const [fen, setFen] = useState("8/8/8/8/8/8/8/8 w - - 0 1");
  const [etat, setEtat] = useState<Etat>("afaire");
  const [erreur, setErreur] = useState(false);
  const [indice, setIndice] = useState(false);
  const [fleche, setFleche] = useState(false);
  const [choisie, setChoisie] = useState<Square | null>(null);
  const [dernier, setDernier] = useState<{ from: Square; to: Square } | null>(null);
  const [fxJeu, setFxJeu] = useState<MoveFx | null>(null);
  const [pote, setPote] = useState<Bulle>({ mood: "neutre", text: "" });
  const [explique, setExplique] = useState(false);
  const fauteRef = useRef<string | null>(null);
  const boardBoxRef = useRef<HTMLDivElement>(null);

  const f: Faute | undefined = serieFautes[n];

  const moteurPret = () => (moteur.current ??= new StockfishEngine(2));

  useEffect(() => {
    setMemoire(lirePerso());
    setObjectifs(lireObjectifs());
    setPseudo(lirePseudo());
    setBots(lirePartiesBots());
    setPret(true);
    return () => {
      // eslint-disable-next-line react-hooks/exhaustive-deps -- un simple compteur
      jeton.current++;
      moteur.current?.terminate();
    };
  }, []);

  const aRejouer = useMemo(() => fautesARejouer(memoire), [memoire]);
  const nbCorrigees = memoire.fautes.filter(corrigee).length;
  const points = useMemo(() => pointsFaibles(memoire), [memoire]);
  const botsARevoir = useMemo(() => partiesARevoir(bots, memoire), [bots, memoire]);

  // Ce que dit Pote sur l'écran d'accueil.
  const bulleAccueil: Bulle = useMemo(() => {
    if (cherche) return { mood: "pensif", text: `Je revois tes parties, chef. ${cherche.texte}`, reflexion: "calcul" };
    if (message) return { mood: "content", text: message };
    if (memoire.fautes.length === 0)
      return {
        mood: "neutre",
        text:
          `Ici, chef, tes propres erreurs deviennent des exercices${NBSP}! ` +
          `Je ne connais pas encore tes parties${NBSP}: touche «${NBSP}Chercher mes erreurs${NBSP}» et je les revois pour toi.`,
      };
    if (aRejouer.length === 0)
      return { mood: "content", text: `Tu as corrigé toutes tes erreurs, chef${NBSP}! ${TIC} Joue d'autres parties et je t'en trouverai de nouvelles.` };
    const p = points[0];
    return {
      mood: "pensif",
      text:
        `J'ai ${aRejouer.length} position${aRejouer.length > 1 ? "s" : ""} de tes parties à te faire rejouer. ` +
        (p ? `Ton point faible du moment${NBSP}: ${FAMILLES[p.famille].nom.toLowerCase()}.` : ""),
    };
  }, [cherche, message, memoire, aRejouer, points]);

  // --- Chercher mes erreurs dans les dernières parties ---
  const chercher = async () => {
    const monJeton = ++jeton.current;
    setMessage("");
    setCherche({ part: 0, texte: "Je regarde quelles parties revoir…" });
    let parties: Partie[] = [...lirePartiesBots()];
    let soucisCC = "";
    const p = pseudo.trim();
    if (p) {
      if (!pseudoValide(p)) soucisCC = "Ton pseudo Chess.com ne semble pas bon, je l'ai laissé de côté. ";
      else {
        try {
          parties = [...parties, ...(await partiesChessCom(p, 10))];
          garderPseudo(p);
        } catch (e) {
          soucisCC =
            e instanceof Error && e.message === "introuvable"
              ? "Je ne trouve pas ce pseudo sur Chess.com. "
              : "Chess.com ne répond pas, j'ai pris seulement tes parties contre les Pion Bots. ";
        }
      }
    }
    if (monJeton !== jeton.current) return;
    const liste = partiesARevoir(parties, lirePerso()).slice(0, PAR_RECHERCHE);
    if (liste.length === 0) {
      setCherche(null);
      setMessage(`${soucisCC}Toutes tes parties sont déjà revues, chef. Joue une partie contre un Pion Bot, et reviens${NBSP}!`);
      return;
    }
    let total = 0;
    for (let i = 0; i < liste.length; i++) {
      const partie = liste[i];
      const coups = lireCoups(partie.pgn);
      const texte = `Partie ${i + 1} sur ${liste.length}${NBSP}: contre ${partie.adversaire}.`;
      if (!coups) continue;
      const nouvelles = await analyserPartie(
        partie,
        coups,
        moteurPret(),
        (part) => setCherche({ part: (i + part) / liste.length, texte }),
        () => monJeton === jeton.current,
      );
      if (nouvelles === null) return; // arrêté
      total += nouvelles;
    }
    const m = lirePerso();
    setMemoire(m);
    setCherche(null);
    setMessage(
      soucisCC +
        (total === 0
          ? `J'ai revu ${liste.length} partie${liste.length > 1 ? "s" : ""}${NBSP}: aucune erreur à rejouer. Bravo, chef${NBSP}!`
          : `J'ai revu ${liste.length} partie${liste.length > 1 ? "s" : ""} et trouvé ${total} erreur${total > 1 ? "s" : ""} à rejouer. On s'y met, chef${NBSP}?`),
    );
  };

  const arreter = () => {
    jeton.current++;
    moteur.current?.terminate();
    moteur.current = null;
    setCherche(null);
    setMemoire(lirePerso());
  };

  // --- Jouer une faute ---
  const lancer = useCallback((liste: Faute[], i: number) => {
    const faute = liste[i];
    if (!faute) return;
    fauteRef.current = faute.id;
    setSerieFautes(liste);
    setN(i);
    setFen(faute.fen);
    setEtat("afaire");
    setErreur(false);
    setIndice(false);
    setFleche(false);
    setChoisie(null);
    setDernier(null);
    setFxJeu(null);
    setExplique(false);
    const camp = faute.fen.split(" ")[1] === "b" ? "b" : "w";
    setPote({
      mood: "pensif",
      text:
        `Contre ${faute.adversaire}, tu avais joué ici${NBSP}: ${enMots(faute.fen, faute.joue, true)}. ` +
        `C'était ${faute.qualite === "gaffe" ? "une gaffe" : "une erreur"}. Tu joues ${CAMP[camp]}${NBSP}: trouve mieux, chef${NBSP}!`,
    });
    setPhase("jeu");
    window.scrollTo({ top: 0 });
  }, []);

  const commencer = () => lancer(aRejouer, 0);

  const montrer = (avant: string, uci: string) => {
    const effet = buildMoveFx(avant, uci);
    if (!effet) return;
    setFxJeu(effet);
    jouerBruitageCoup(effet);
    setTimeout(() => setFxJeu(null), effet.kind === "mate" ? 2200 : 1500);
    if (effet.kind !== "move" && effet.kind !== "castle" && !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      boardBoxRef.current?.animate(
        [{ transform: "translate(0, 0)" }, { transform: "translate(-4px, 2px)" }, { transform: "translate(3px, -1px)" }, { transform: "translate(0, 0)" }],
        { duration: 380, delay: 120, easing: "ease-out" },
      );
    }
    setFen(effet.fenAfter);
    setDernier({ from: effet.from, to: effet.to });
  };

  // Le résultat est retenu une seule fois par position (réussie du premier coup, ou pas).
  const retenir = (faute: Faute, reussi: boolean) => {
    setMemoire(noterEssai(faute.id, reussi));
  };

  const reussir = (faute: Faute, uci: string, resultat: "meilleur" | "bon") => {
    montrer(faute.fen, uci);
    setEtat("fini");
    setTimeout(() => jouerBruitage("reussi"), 300);
    const premier = !erreur && !indice;
    retenir(faute, premier);
    const meilleur = faute.avant[0].pv[0];
    let debut =
      resultat === "meilleur"
        ? `Bien vu, chef${NBSP}! C'est le coup que l'ordinateur préfère.`
        : `Très bon coup aussi${NBSP}! L'ordinateur préférait de peu${NBSP}: ${enMots(faute.fen, meilleur, true)}.`;
    if (objectifs) {
      const o = compterReussite(objectifs);
      setObjectifs(o);
      const j = aujourdhui(o);
      if (j.r === j.o) {
        const s = serie(o);
        debut = `Objectif du jour atteint, chef${NBSP}!${s > 1 ? ` ${s} jours d'affilée.` : ""} ${debut}`;
      }
    }
    setPote({ mood: "content", text: `${debut} ${punition(faute)}`.trim() });
  };

  const essayer = (from: Square, to: Square): boolean => {
    if (!f || etat !== "afaire") return false;
    const regles = new Chess(fen, { skipValidation: true });
    let promo: string | undefined;
    try {
      promo = regles.move({ from, to, promotion: "q" }).promotion;
    } catch {
      return false; // coup impossible : la pièce revient sans rien dire
    }
    setChoisie(null);
    const uci = from + to + (promo ?? "");
    const faute = f;
    setEtat("verif");
    setPote({ mood: "pensif", text: "Je vérifie ton coup…", reflexion: "calcul" });
    void verifierCoupFaute(faute, uci, moteurPret()).then((r) => {
      if (fauteRef.current !== faute.id) return;
      if (r === "meilleur" || r === "bon") {
        reussir(faute, r === "meilleur" ? faute.avant[0].pv[0] : uci, r);
        return;
      }
      setErreur(true);
      setEtat("afaire");
      jouerBruitage("rate");
      setPote({
        mood: "panique",
        text: r === "comme-partie" ? `C'est le coup de ta partie, chef${NBSP}! Cherche autre chose.` : auHasard(RATE),
      });
    });
    return false; // la pièce revient ; si le coup est bon, on le joue juste après la vérification
  };

  const onSquareClick = (square: Square) => {
    if (etat !== "afaire" || !f) return;
    if (choisie && cibles.includes(square)) {
      essayer(choisie, square);
      return;
    }
    const camp = f.fen.split(" ")[1];
    const p = new Chess(fen, { skipValidation: true }).get(square);
    setChoisie(p && p.color === camp && square !== choisie ? square : null);
  };

  const cibles = useMemo(() => {
    if (!choisie) return [] as Square[];
    return new Chess(fen, { skipValidation: true }).moves({ square: choisie, verbose: true }).map((m) => m.to as Square);
  }, [choisie, fen]);

  const donnerIndice = () => {
    if (!f || etat !== "afaire") return;
    setIndice(true);
    const de = f.avant[0].pv[0].slice(0, 2) as Square;
    const p = new Chess(fen, { skipValidation: true }).get(de);
    const nom = p ? NOM[p.type] : null;
    setPote({
      mood: "pensif",
      text: nom
        ? `Un indice${NBSP}: c'est ${nom.genre === "f" ? "ta" : "ton"} ${nom.nom} en ${de} qui doit bouger (la case en jaune).`
        : "Regarde la case en jaune.",
    });
  };

  const voirSolution = () => {
    if (!f || etat === "fini" || etat === "solution") return;
    fauteRef.current = `${f.id}-solution`; // une vérification en cours est ignorée
    retenir(f, false);
    setEtat("solution");
    setChoisie(null);
    setFleche(true);
    setPote({
      mood: "pensif",
      text: `Le bon coup, c'était (la flèche verte)${NBSP}: ${enMots(f.fen, f.avant[0].pv[0], true)}. ${punition(f)}`.trim(),
    });
  };

  // « Pote, explique-moi » : pourquoi le coup de la partie était une faute (la même route que le bilan).
  const expliquer = async () => {
    if (!f) return;
    const id = f.id;
    setExplique(true);
    setPote((b) => ({ ...b, reflexion: "explication" }));
    let texte = "";
    try {
      const r = await fetch("/api/bilan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fen: f.fen, uci: f.joue, avant: f.avant, apres: f.apres }),
      });
      const data = (await r.json()) as { explication?: string };
      if (data.explication) texte = data.explication;
    } catch {
      // pas de réseau : explication simple ci-dessous
    }
    if (!texte) {
      texte =
        `${majuscule(enMots(f.fen, f.joue, true))}${NBSP}: c'était ${f.qualite === "gaffe" ? "une gaffe" : "une erreur"}. ` +
        `${punition(f)} Le meilleur coup était${NBSP}: ${enMots(f.fen, f.avant[0].pv[0], true)}.`;
    }
    if (fauteRef.current?.startsWith(id)) setPote({ mood: "pensif", text: texte });
  };

  const suivante = () => {
    // On reprend la liste à jour : celles corrigées sortent, les autres reviennent plus tard.
    const reste = serieFautes.slice(n + 1).filter((x) => !corrigee(lirePerso().fautes.find((y) => y.id === x.id) ?? x));
    if (reste.length) lancer(reste, 0);
    else {
      setPhase("accueil");
      setMessage(`Tu as fini la série, chef${NBSP}! ${TIC} Les positions ratées reviendront la prochaine fois.`);
      window.scrollTo({ top: 0 });
    }
  };

  if (!pret) return null;

  // ------------------------------------------------------------------ accueil
  if (phase === "accueil") {
    return (
      <div className={styles.accueil}>
        <Pote mood={bulleAccueil.mood} text={bulleAccueil.text} reflexion={bulleAccueil.reflexion ?? null} appel={false} />

        <section className={`card ${styles.bloc}`}>
          <h2 className="titre">Tes erreurs à rejouer</h2>
          <p className={styles.texte}>
            {memoire.fautes.length === 0
              ? "Pas encore d'erreur retenue. Pote les trouve dans tes parties (ci-dessous) ou dans le bilan de partie."
              : `${aRejouer.length} position${aRejouer.length > 1 ? "s" : ""} à rejouer, tirée${aRejouer.length > 1 ? "s" : ""} de tes parties.`}
          </p>
          {nbCorrigees > 0 && (
            <p className={styles.petit}>
              {nbCorrigees} déjà corrigée{nbCorrigees > 1 ? "s" : ""} (retrouvée{nbCorrigees > 1 ? "s" : ""} du premier coup).
            </p>
          )}
          {aRejouer.length > 0 && (
            <button type="button" className="btn btn-main" onClick={commencer} disabled={!!cherche}>
              Rejouer mes erreurs
            </button>
          )}
        </section>

        <section className={`card ${styles.bloc}`}>
          <h2 className="titre">Tes points faibles</h2>
          {points.length === 0 ? (
            <p className={styles.petit}>Pote les trouvera dès qu&apos;il aura revu une de tes parties.</p>
          ) : (
            <ul className={styles.points}>
              {points.map((p) => (
                <li key={p.famille} className={styles.point}>
                  <span className={styles.pointTexte}>
                    <strong>{FAMILLES[p.famille].nom}</strong>
                    <span className={styles.petit}>{p.texte}</span>
                  </span>
                  <Link href={`/exercices?point=${p.famille}`} className="btn btn-petit">
                    S&apos;entraîner
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={`card ${styles.bloc}`}>
          <h2 className="titre">Chercher dans mes parties</h2>
          <p className={styles.petit}>
            Stockfish revoit tes dernières parties dans le téléphone ({PAR_RECHERCHE} au plus, environ une minute) et garde tes
            erreurs. {botsARevoir.length > 0
              ? `${botsARevoir.length} partie${botsARevoir.length > 1 ? "s" : ""} contre les Pion Bots pas encore revue${botsARevoir.length > 1 ? "s" : ""}.`
              : ""}
          </p>
          <label className={styles.etiquette} htmlFor="pseudo-perso">
            Ton pseudo Chess.com (facultatif)
          </label>
          <input
            id="pseudo-perso"
            className={styles.champ}
            value={pseudo}
            onChange={(e) => setPseudo(e.target.value)}
            placeholder="Ton pseudo"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            disabled={!!cherche}
          />
          {cherche ? (
            <>
              <TraitFeutre part={cherche.part} />
              <button type="button" className="btn" onClick={arreter}>
                Arrêter
              </button>
            </>
          ) : (
            <button type="button" className={`btn ${aRejouer.length === 0 ? "btn-main" : ""}`} onClick={() => void chercher()}>
              Chercher mes erreurs
            </button>
          )}
        </section>

        {objectifs && <ObjectifJour objectifs={objectifs} onChanger={(x) => setObjectifs(changerObjectif(objectifs, x))} />}
      </div>
    );
  }

  // ------------------------------------------------------------------ jeu
  if (!f) return null;
  const camp = f.fen.split(" ")[1] === "b" ? "b" : "w";
  const orientation = camp === "w" ? "white" : "black";
  const termine = etat === "fini" || etat === "solution";

  const squareStyles: Record<string, React.CSSProperties> = {};
  if (dernier) {
    squareStyles[dernier.from] = { background: "rgba(255, 215, 0, 0.3)" };
    squareStyles[dernier.to] = { background: "rgba(255, 215, 0, 0.4)" };
  }
  if (indice && etat === "afaire") squareStyles[f.avant[0].pv[0].slice(0, 2)] = { background: "rgba(255, 215, 0, 0.75)" };
  if (choisie) squareStyles[choisie] = { background: "rgba(255, 215, 0, 0.6)" };
  cibles.forEach((sq) => {
    squareStyles[sq] = { ...squareStyles[sq], backgroundImage: "radial-gradient(circle, rgba(27,23,18,0.35) 18%, transparent 21%)" };
  });
  const best = f.avant[0].pv[0];
  const fleches: [Square, Square, string][] = fleche ? [[best.slice(0, 2) as Square, best.slice(2, 4) as Square, "rgb(34, 170, 80)"]] : [];

  return (
    <div className={styles.layout}>
      <div className={styles.boardCol}>
        <p className={styles.consigne}>
          <span className="titre">Trouve mieux que dans ta partie</span>
          <span className={styles.petit}>
            Contre {f.adversaire} · {dateCourte(f.date)} · coup {f.numero} · position {n + 1} sur {serieFautes.length}
          </span>
        </p>
        <div className={styles.boardBlock}>
          <div className={styles.board} ref={boardBoxRef}>
            <Chessboard
              id="exercice-perso"
              position={fen}
              boardOrientation={orientation}
              onSquareClick={onSquareClick}
              onPieceDrop={(from, to) => essayer(from as Square, to as Square)}
              onPromotionCheck={() => false}
              arePiecesDraggable={etat === "afaire"}
              isDraggablePiece={({ piece }) => piece[0] === camp}
              customSquareStyles={squareStyles}
              customArrows={fleches}
              {...couleurs}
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
              <button type="button" className="btn btn-main" onClick={suivante}>
                {n + 1 < serieFautes.length ? "Position suivante" : "Terminer"}
              </button>
              <button type="button" className="btn" onClick={() => void expliquer()} disabled={explique}>
                Pote, explique-moi ma faute
              </button>
            </>
          ) : (
            <div className={styles.row}>
              <button type="button" className="btn" onClick={donnerIndice} disabled={etat !== "afaire" || indice}>
                Indice
              </button>
              <button type="button" className="btn" onClick={voirSolution} disabled={etat === "verif"}>
                Voir la solution
              </button>
            </div>
          )}
          <button
            type="button"
            className="btn btn-petit"
            onClick={() => {
              fauteRef.current = null;
              setPhase("accueil");
              setMessage("");
            }}
          >
            Retour à mes exercices
          </button>
        </div>
        {objectifs && (
          <div className={styles.objectif}>
            <ObjectifJour objectifs={objectifs} onChanger={(x) => setObjectifs(changerObjectif(objectifs, x))} />
          </div>
        )}
      </div>
    </div>
  );
}
