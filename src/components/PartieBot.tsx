"use client";
// PartieBot.tsx : jouer une vraie partie contre un Pion Bot (adresse /bots).
// Trois écrans :
//   1. « choix »  : la liste des 6 bots, du plus facile au plus fort, avec ton palmarès contre chacun ;
//   2. « avant »  : le bot choisi se présente, tu choisis ta couleur (Blancs, Noirs ou au hasard) ;
//   3. « joue » / « fin » : la partie. Le bot réfléchit (Stockfish affaibli, voir src/lib/bots.ts),
//      parle dans sa bulle (il prend une pièce, il fait échec, il perd une pièce…) et change de tête.
// Tu peux annuler ton dernier coup (on est là pour apprendre) ou abandonner.
// À la fin : gagné / perdu / nul, et la victoire est comptée dans ton palmarès (dans le téléphone).
// Après chaque coup notable, une annonce au feutre apparaît sur le plateau (AnnonceCoup) :
// « Coup brillant ! », « Excellent ! », « Imprécision », « Erreur », « Gaffe ! ». Un 2e Stockfish,
// à pleine force (le « juge »), analyse chaque position pour comparer avant / après le coup.
// Pour les coups du bot, on n'annonce que ses gaffes, ses erreurs et ses coups brillants.
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Chessboard } from "react-chessboard";
import { Chess, type Square } from "chess.js";
import MangaFx from "./MangaFx";
import PionBot from "./PionBot";
import AnnonceCoup from "./AnnonceCoup";
import { StockfishEngine, type EngineLine } from "@/lib/stockfish";
import { noterCoup, type Qualite } from "@/lib/qualite";
import { buildMoveFx, type MoveFx } from "@/lib/moveFx";
import { jouerBruitageCoup } from "@/lib/bruitages";
import { useCouleursPlateau } from "@/lib/themes";
import { auHasard } from "@/lib/personnalite";
import { BOTS, coupDuBot, lirePalmares, noterPartie, type Bot, type HumeurBot, type Palmares } from "@/lib/bots";
import { garderPartieBot } from "@/lib/parties";
import styles from "./PartieBot.module.css";

const NBSP = " ";
type Phase = "choix" | "avant" | "joue" | "fin";
type Camp = "w" | "b";
type Bulle = { humeur: HumeurBot; texte: string };
type Fin = { titre: string; detail: string; gagne: boolean | null };
type Annonce = { id: number; qualite: Qualite; case: Square; qui?: string };

const attendre = (ms: number) => new Promise((r) => setTimeout(r, ms));

export default function PartieBot() {
  // Les couleurs du plateau choisies par le joueur dans la page Réglages (src/lib/themes.ts).
  const couleurs = useCouleursPlateau();
  const [pret, setPret] = useState(false);
  const [palmares, setPalmares] = useState<Palmares>({});
  const [phase, setPhase] = useState<Phase>("choix");
  const [bot, setBot] = useState<Bot>(BOTS[0]);
  const [choixCouleur, setChoixCouleur] = useState<Camp | "hasard">("w");
  const [monCamp, setMonCamp] = useState<Camp>("w");

  const jeu = useRef(new Chess());
  const [fen, setFen] = useState(jeu.current.fen());
  const [dernier, setDernier] = useState<{ from: Square; to: Square } | null>(null);
  const [choisie, setChoisie] = useState<Square | null>(null);
  const [fx, setFx] = useState<MoveFx | null>(null);
  const [reflechit, setReflechit] = useState(false);
  const [bulle, setBulle] = useState<Bulle>({ humeur: "neutre", texte: "" });
  const [fin, setFin] = useState<Fin | null>(null);
  // Le numéro de la partie gardée dans le téléphone, pour la revoir dans le bilan (/bilan).
  const [idPartie, setIdPartie] = useState<string | null>(null);

  // Le moteur n'est créé qu'au premier coup du bot (il est un peu lourd à charger).
  const moteur = useRef<StockfishEngine | null>(null);
  // Change à chaque nouvelle partie / annulation : un coup du bot « en retard » est alors ignoré.
  const jeton = useRef(0);
  const hautPartie = useRef<HTMLDivElement>(null);

  // --- Le juge : un Stockfish à pleine force qui note les coups ---
  const juge = useRef<StockfishEngine | null>(null);
  // Les analyses déjà faites, rangées par position (pour ne pas refaire deux fois le calcul).
  const analyses = useRef(new Map<string, EngineLine[]>());
  // Le juge analyse une position à la fois : chaque demande attend la fin de la précédente.
  const fileJuge = useRef<Promise<unknown>>(Promise.resolve());
  // La note du dernier coup en cours de calcul : le bot attend qu'elle soit prête pour jouer.
  const noteEnCours = useRef<Promise<unknown>>(Promise.resolve());
  const [annonce, setAnnonce] = useState<Annonce | null>(null);
  const annonceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Change à chaque nouvelle partie, annulation ou abandon : une note « en retard » est alors ignorée.
  const versionNotes = useRef(0);

  useEffect(() => {
    setPalmares(lirePalmares());
    setPret(true);
    return () => {
      moteur.current?.terminate();
      juge.current?.terminate();
      if (annonceTimer.current) clearTimeout(annonceTimer.current);
    };
  }, []);

  /** Analyse d'une position par le juge (2 meilleurs coups, au plus 0,8 s). */
  const evaluer = (f: string): Promise<EngineLine[]> => {
    const deja = analyses.current.get(f);
    if (deja) return Promise.resolve(deja);
    const p = fileJuge.current.then(async () => {
      juge.current ??= new StockfishEngine(2);
      const res = await juge.current.analyze(f, 12, 800);
      analyses.current.set(f, res.lines);
      return res.lines;
    });
    fileJuge.current = p.catch(() => undefined);
    return p;
  };

  /** Calcule la note d'un coup, puis l'annonce sur le plateau si elle vaut le coup. */
  const noter = async (fenAvant: string, uci: string, arrivee: Square, parBot: boolean, monJeton: number) => {
    try {
      const fini = new Chess(jeu.current.fen()).isGameOver();
      const [avant, apres] = await Promise.all([
        evaluer(fenAvant),
        fini ? Promise.resolve(null) : evaluer(jeu.current.fen()),
      ]);
      if (monJeton !== versionNotes.current) return; // coup annulé ou nouvelle partie entre-temps
      const q = noterCoup(fenAvant, uci, avant, apres ? (apres[0] ?? null) : null);
      if (!q) return;
      if (parBot && q !== "gaffe" && q !== "erreur" && q !== "brillant") return;
      if (annonceTimer.current) clearTimeout(annonceTimer.current);
      setAnnonce({ id: Date.now(), qualite: q, case: arrivee, qui: parBot ? bot.nom : undefined });
      annonceTimer.current = setTimeout(() => setAnnonce(null), 2300);
      // Le bot réagit à ton coup : surpris par un beau coup, ravi d'une gaffe.
      if (!parBot && (q === "brillant" || q === "excellent")) setBulle((b) => ({ ...b, humeur: "surpris" }));
      if (!parBot && q === "gaffe") setBulle((b) => ({ ...b, humeur: "content" }));
      // On laisse un instant pour lire l'annonce avant que le bot ne joue.
      if (!parBot) await attendre(900);
    } catch {
      // moteur en panne : pas de note, la partie continue
    }
  };

  // --- Écrans de choix ---
  const choisirBot = (b: Bot) => {
    setBot(b);
    setBulle({ humeur: "content", texte: auHasard(b.phrases.bonjour) });
    setPhase("avant");
    window.scrollTo({ top: 0 });
  };

  const commencer = () => {
    const camp: Camp = choixCouleur === "hasard" ? (Math.random() < 0.5 ? "w" : "b") : choixCouleur;
    jeton.current++;
    versionNotes.current++;
    jeu.current = new Chess();
    setMonCamp(camp);
    setFen(jeu.current.fen());
    setDernier(null);
    setChoisie(null);
    setFx(null);
    setFin(null);
    setReflechit(false);
    setAnnonce(null);
    setBulle({
      humeur: "neutre",
      texte: camp === "w" ? `Tu as les Blancs, tu commences${NBSP}!` : `J'ai les Blancs, je commence.`,
    });
    setPhase("joue");
    // Sur téléphone : on fait défiler pour avoir le bot et tout le plateau à l'écran.
    setTimeout(() => hautPartie.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  };

  // --- Jouer un coup (le tien ou celui du bot) ---
  const appliquer = (uci: string, parBot: boolean) => {
    const avant = jeu.current.fen();
    let coup;
    try {
      coup = jeu.current.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] ?? "q" });
    } catch {
      return false;
    }
    const effet = buildMoveFx(avant, coup.from + coup.to + (coup.promotion ?? ""));
    jouerBruitageCoup(effet);
    if (effet) {
      setFx(effet);
      setTimeout(() => setFx((f) => (f?.id === effet.id ? null : f)), 900);
    }
    setFen(jeu.current.fen());
    setDernier({ from: coup.from as Square, to: coup.to as Square });
    setChoisie(null);
    // L'annonce de ton coup reste affichée pendant que le bot répond ; elle s'efface quand tu rejoues.
    if (!parBot) setAnnonce(null);
    noteEnCours.current = noter(avant, coup.from + coup.to + (coup.promotion ?? ""), coup.to as Square, parBot, versionNotes.current);

    if (jeu.current.isGameOver()) {
      terminer(parBot);
      return true;
    }
    // Le bot réagit dans sa bulle
    const p = bot.phrases;
    if (parBot && jeu.current.inCheck()) setBulle({ humeur: "content", texte: auHasard(p.echec) });
    else if (parBot && coup.captured) setBulle({ humeur: "content", texte: auHasard(p.prend) });
    else if (!parBot && coup.captured) setBulle({ humeur: "surpris", texte: auHasard(p.perdPiece) });
    else if (parBot) setBulle((b) => ({ ...b, humeur: "neutre" }));
    return true;
  };

  /** Garde la partie dans le téléphone pour pouvoir la revoir avec Pote (page /bilan). */
  const garder = (resultat: "gagne" | "perdu" | "nul") => {
    if (jeu.current.history().length < 2) {
      setIdPartie(null);
      return;
    }
    setIdPartie(garderPartieBot({ adversaire: bot.nom, monCamp, resultat, pgn: jeu.current.pgn() }));
  };

  const terminer = (dernierParBot: boolean) => {
    const j = jeu.current;
    let f: Fin;
    if (j.isCheckmate()) {
      f = dernierParBot
        ? { titre: "Perdu", detail: `${bot.nom} t'a fait échec et mat.`, gagne: false }
        : { titre: `Gagné${NBSP}!`, detail: `Tu as fait échec et mat à ${bot.nom}.`, gagne: true };
      setBulle(dernierParBot ? { humeur: "content", texte: bot.phrases.gagne } : { humeur: "triste", texte: bot.phrases.perd });
    } else {
      const raison = j.isStalemate()
        ? "Pat : le roi ne peut plus bouger mais n'est pas en échec."
        : j.isThreefoldRepetition()
          ? "La même position est revenue trois fois."
          : j.isInsufficientMaterial()
            ? "Il ne reste pas assez de pièces pour faire mat."
            : "50 coups sans prise ni coup de pion.";
      f = { titre: "Match nul", detail: raison, gagne: null };
      setBulle({ humeur: "neutre", texte: bot.phrases.nul });
    }
    setPalmares(noterPartie(bot.id, f.gagne === true));
    garder(f.gagne === true ? "gagne" : f.gagne === false ? "perdu" : "nul");
    setFin(f);
    setPhase("fin");
  };

  // Quand c'est au bot de jouer : il réfléchit (au moins 0,7 s pour que ça ait l'air naturel).
  useEffect(() => {
    if (phase !== "joue" || jeu.current.turn() === monCamp) return;
    const monJeton = ++jeton.current;
    setReflechit(true);
    (async () => {
      if (!moteur.current) moteur.current = new StockfishEngine(1);
      const debut = Date.now();
      const uci = await coupDuBot(bot, fen, moteur.current);
      await attendre(Math.max(0, 700 - (Date.now() - debut)));
      await noteEnCours.current; // l'annonce de ton coup passe d'abord
      if (monJeton !== jeton.current) return; // partie annulée ou coup annulé entre-temps
      setReflechit(false);
      if (uci) appliquer(uci, true);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fen, phase, monCamp]);

  // --- Le joueur joue ---
  const aMoi = phase === "joue" && !reflechit && jeu.current.turn() === monCamp;

  const essayer = (from: Square, to: Square): boolean => {
    if (!aMoi) return false;
    return appliquer(from + to, false);
  };

  const cibles = useMemo(() => {
    if (!choisie) return [] as Square[];
    return new Chess(fen).moves({ square: choisie, verbose: true }).map((m) => m.to as Square);
  }, [choisie, fen]);

  const onSquareClick = (square: Square) => {
    if (!aMoi) return;
    if (choisie && cibles.includes(square)) {
      essayer(choisie, square);
      return;
    }
    const p = new Chess(fen).get(square);
    setChoisie(p && p.color === monCamp && square !== choisie ? square : null);
  };

  // Annuler : on enlève la réponse du bot ET ton dernier coup.
  const mesCoups = jeu.current.history().length - (monCamp === "b" ? 1 : 0);
  const peutAnnuler = aMoi && mesCoups >= 2;
  const annuler = () => {
    if (!peutAnnuler) return;
    jeton.current++;
    versionNotes.current++;
    jeu.current.undo();
    jeu.current.undo();
    setAnnonce(null);
    setFen(jeu.current.fen());
    setDernier(null);
    setChoisie(null);
    setBulle({ humeur: "neutre", texte: `D'accord, on reprend ce coup. Réfléchis bien${NBSP}!` });
  };

  const abandonner = () => {
    jeton.current++;
    versionNotes.current++;
    setAnnonce(null);
    setReflechit(false);
    setBulle({ humeur: "content", texte: `Tu abandonnes${NBSP}? On se refait une partie quand tu veux${NBSP}!` });
    setPalmares(noterPartie(bot.id, false));
    garder("perdu");
    setFin({ titre: "Abandon", detail: `${bot.nom} gagne cette fois.`, gagne: false });
    setPhase("fin");
  };

  // --- Couleurs des cases : dernier coup, pièce choisie, roi en échec ---
  const squareStyles: Record<string, React.CSSProperties> = {};
  if (dernier) {
    squareStyles[dernier.from] = { background: "rgba(255, 215, 0, 0.3)" };
    squareStyles[dernier.to] = { background: "rgba(255, 215, 0, 0.4)" };
  }
  if (jeu.current.inCheck()) {
    const roi = jeu.current
      .board()
      .flat()
      .find((c) => c && c.type === "k" && c.color === jeu.current.turn());
    if (roi) squareStyles[roi.square] = { background: "rgba(217, 59, 43, 0.45)" };
  }
  if (choisie) squareStyles[choisie] = { background: "rgba(255, 215, 0, 0.6)" };
  cibles.forEach((sq) => {
    squareStyles[sq] = {
      ...squareStyles[sq],
      backgroundImage: "radial-gradient(circle, rgba(27,23,18,0.35) 18%, transparent 21%)",
    };
  });

  if (!pret) return null;

  // --- Écran 1 : choisir son adversaire ---
  if (phase === "choix") {
    return (
      <ul className={styles.liste}>
        {BOTS.map((b) => {
          const v = palmares[b.id]?.victoires ?? 0;
          return (
            <li key={b.id}>
              <button type="button" className={`card ${styles.carte}`} onClick={() => choisirBot(b)}>
                <PionBot bot={b} taille={64} />
                <span className={styles.infos}>
                  <span className={styles.ligneNom}>
                    <span className="titre">{b.nom}</span>
                    <Niveau n={b.niveau} />
                  </span>
                  <span className={styles.niveauTexte}>
                    Niveau {b.niveau} · {b.titre}
                  </span>
                  <span className={styles.description}>{b.description}</span>
                  {v > 0 && (
                    <span className={styles.battu}>
                      Battu {v} fois
                    </span>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    );
  }

  // --- Écran 2 : le bot se présente, tu choisis ta couleur ---
  if (phase === "avant") {
    const pal = palmares[bot.id];
    return (
      <div className={styles.avant}>
        <EnTeteBot bot={bot} bulle={bulle} reflechit={false} grand />
        <p className={styles.description}>
          <strong>
            Niveau {bot.niveau} · {bot.titre}.
          </strong>{" "}
          {bot.description}
        </p>
        {pal && (
          <p className={styles.description}>
            {`Contre ${bot.nom}${NBSP}: `}
            {pal.victoires} victoire{pal.victoires > 1 ? "s" : ""} en {pal.parties} partie
            {pal.parties > 1 ? "s" : ""}.
          </p>
        )}
        <div className={styles.couleurs} role="group" aria-label="Ta couleur">
          <span className={styles.petit}>Tu joues</span>
          {(
            [
              ["w", "les Blancs"],
              ["b", "les Noirs"],
              ["hasard", "au hasard"],
            ] as const
          ).map(([c, nom]) => (
            <button
              key={c}
              type="button"
              className={`btn btn-petit ${choixCouleur === c ? styles.actif : ""}`}
              aria-pressed={choixCouleur === c}
              onClick={() => setChoixCouleur(c)}
            >
              {nom}
            </button>
          ))}
        </div>
        <button type="button" className="btn btn-main" onClick={commencer}>
          Jouer contre {bot.nom}
        </button>
        <button type="button" className="btn" onClick={() => setPhase("choix")}>
          Choisir un autre adversaire
        </button>
      </div>
    );
  }

  // --- Écran 3 : la partie ---
  const orientation = monCamp === "w" ? "white" : "black";
  return (
    <div className={styles.layout}>
      <div className={styles.haut} ref={hautPartie}>
        <EnTeteBot bot={bot} bulle={bulle} reflechit={reflechit} />
      </div>
      <div className={styles.board}>
        <Chessboard
          id="partie-bot"
          position={fen}
          boardOrientation={orientation}
          onSquareClick={onSquareClick}
          onPieceDrop={(from, to) => essayer(from as Square, to as Square)}
          onPromotionCheck={() => false}
          arePiecesDraggable={aMoi}
          isDraggablePiece={({ piece }) => piece[0] === monCamp}
          customSquareStyles={squareStyles}
          {...couleurs}
          areArrowsAllowed={false}
          animationDuration={180}
        />
        {fx && <MangaFx key={fx.id} fx={fx} orientation={orientation} rapide />}
        {annonce && (
          <AnnonceCoup
            key={annonce.id}
            qualite={annonce.qualite}
            case={annonce.case}
            orientation={orientation}
            qui={annonce.qui}
          />
        )}
      </div>
      <p className={styles.tour} aria-live="polite">
        {phase === "fin"
          ? " "
          : reflechit
            ? `${bot.nom} réfléchit…`
            : `À toi de jouer (${monCamp === "w" ? "Blancs" : "Noirs"}).`}
      </p>
      {phase === "joue" && (
        <div className={styles.actions}>
          <button type="button" className="btn" onClick={annuler} disabled={!peutAnnuler}>
            Annuler mon coup
          </button>
          <button type="button" className="btn" onClick={abandonner}>
            Abandonner
          </button>
        </div>
      )}
      {phase === "fin" && fin && (
        <section className={`card ${styles.fin}`}>
          <h2 className={`titre ${fin.gagne ? styles.vert : ""}`}>{fin.titre}</h2>
          <p className={styles.description}>{fin.detail}</p>
          <button type="button" className="btn btn-main" onClick={commencer}>
            Rejouer contre {bot.nom}
          </button>
          {idPartie && (
            <Link href={`/bilan?partie=${idPartie}`} className="btn">
              Revoir la partie avec Pote
            </Link>
          )}
          <button type="button" className="btn" onClick={() => setPhase("choix")}>
            Changer d&apos;adversaire
          </button>
        </section>
      )}
    </div>
  );
}

/** Le bot et sa bulle (au-dessus du plateau sur téléphone). */
function EnTeteBot({ bot, bulle, reflechit, grand = false }: { bot: Bot; bulle: Bulle; reflechit: boolean; grand?: boolean }) {
  return (
    <div className={styles.entete}>
      <PionBot bot={bot} humeur={bulle.humeur} taille={grand ? 96 : 64} />
      <div className={styles.colonne}>
        <span className={`titre ${styles.nom}`}>{bot.nom}</span>
        <div className={styles.bulle} aria-live="polite">
          <span key={bulle.texte} className={styles.texte}>
            {bulle.texte}
          </span>
          {/* Trois petits points pendant que le bot réfléchit */}
          {reflechit && (
            <span className={styles.points} aria-hidden>
              <i />
              <i />
              <i />
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

/** Le niveau en petits ronds dessinés au feutre (pleins = niveau atteint). */
function Niveau({ n }: { n: number }) {
  return (
    <svg viewBox="0 0 72 12" className={styles.niveau} aria-hidden>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <circle key={i} cx={6 + i * 12} cy="6" r="4" className={i < n ? styles.plein : styles.vide} />
      ))}
    </svg>
  );
}
