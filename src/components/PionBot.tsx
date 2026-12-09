// PionBot.tsx : le dessin d'un Pion Bot (un adversaire). Même forme de pion que Pote,
// mais chacun a sa tête à lui : coiffure, yeux, lunettes, moustache… et sa couleur préférée
// sur le corps. Les réglages de chaque bot sont dans src/lib/bots.ts (champ « look »).
// Le visage change selon l'humeur : neutre, content (il saute), surpris, triste.
// Le filtre #trait-main (composant Logo) fait trembler les traits, comme au feutre.
import type { CSSProperties } from "react";
import type { Bot, HumeurBot, Look } from "@/lib/bots";
import styles from "./PionBot.module.css";

/** Les cheveux « derrière » la tête (couettes, chignon, carré) : dessinés avant la tête. */
function CheveuxDerriere({ look }: { look: Look }) {
  switch (look.coiffure) {
    case "couettes":
      return (
        <>
          <circle cx="24" cy="46" r="12" className={styles.cheveux} />
          <circle cx="96" cy="46" r="12" className={styles.cheveux} />
        </>
      );
    case "chignon":
      return <circle cx="60" cy="18" r="13" className={styles.cheveux} />;
    case "carre":
      return <rect x="22" y="22" width="76" height="62" rx="26" className={styles.cheveux} />;
    default:
      return null;
  }
}

/** Les cheveux « devant » (frange, mèches) : dessinés par-dessus la tête. */
function CheveuxDevant({ look }: { look: Look }) {
  const d = {
    couettes: "M27 50 q1 -30 33 -30 q32 0 33 30 q-12 -12 -33 -12 q-21 0 -33 12 z",
    court: "M27 52 q-2 -36 33 -36 q35 0 33 36 q-6 -16 -16 -18 q-4 8 -17 8 q-13 0 -17 -8 q-10 2 -16 18 z",
    carre: "M27 52 q1 -32 33 -32 q32 0 33 32 q-15 -10 -33 -10 q-18 0 -33 10 z",
    pics: "M27 50 l-4 -17 l11 5 l1 -15 l11 9 l6 -15 l8 13 l8 -13 l6 15 l11 -9 l1 15 l11 -5 l-4 17 q-16 -10 -33 -10 q-17 0 -33 10 z",
    chignon: "M27 52 q0 -34 33 -34 q33 0 33 34 q-6 -15 -33 -16 q-27 1 -33 16 z",
    raie: "M26 54 q-2 -38 34 -38 q36 0 34 38 q-4 -14 -14 -20 q-24 6 -44 -2 q-8 8 -10 22 z",
  }[look.coiffure];
  return <path d={d} className={styles.cheveux} />;
}

function Yeux({ look, humeur }: { look: Look; humeur: HumeurBot }) {
  if (humeur === "content") {
    return (
      <>
        <path d="M41 55 q6 -7 12 0" className={styles.trait} />
        <path d="M67 55 q6 -7 12 0" className={styles.trait} />
      </>
    );
  }
  if (humeur === "surpris") {
    return (
      <>
        <circle cx="47" cy="54" r="6.5" className={styles.blanc} />
        <circle cx="73" cy="54" r="6.5" className={styles.blanc} />
        <circle cx="47" cy="54" r="2.5" className={styles.encre} />
        <circle cx="73" cy="54" r="2.5" className={styles.encre} />
      </>
    );
  }
  // neutre ou triste : les yeux « de base » du bot
  if (look.yeux === "ronds") {
    return (
      <>
        <circle cx="47" cy="55" r="5" className={styles.encre} />
        <circle cx="73" cy="55" r="5" className={styles.encre} />
        <circle cx="48.5" cy="53.2" r="1.6" className={styles.reflet} />
        <circle cx="74.5" cy="53.2" r="1.6" className={styles.reflet} />
      </>
    );
  }
  if (look.yeux === "amande") {
    return (
      <>
        <ellipse cx="47" cy="55" rx="3.2" ry="5" className={styles.encre} />
        <ellipse cx="73" cy="55" rx="3.2" ry="5" className={styles.encre} />
      </>
    );
  }
  return (
    <>
      <circle cx="47" cy="55" r="3" className={styles.encre} />
      <circle cx="73" cy="55" r="3" className={styles.encre} />
    </>
  );
}

function Sourcils({ humeur }: { humeur: HumeurBot }) {
  if (humeur === "triste") {
    return (
      <>
        <path d="M40 46 l12 -4" className={styles.trait} />
        <path d="M80 46 l-12 -4" className={styles.trait} />
      </>
    );
  }
  if (humeur === "surpris") {
    return (
      <>
        <path d="M40 41 q7 -5 14 0" className={styles.trait} />
        <path d="M66 41 q7 -5 14 0" className={styles.trait} />
      </>
    );
  }
  return (
    <>
      <path d="M41 45 h12" className={styles.trait} />
      <path d="M67 45 h12" className={styles.trait} />
    </>
  );
}

function Bouche({ humeur, bas }: { humeur: HumeurBot; bas: boolean }) {
  const y = bas ? 76 : 71; // plus bas s'il y a une moustache
  switch (humeur) {
    case "content":
      return <path d={`M49 ${y - 1} q11 11 22 0 z`} className={styles.bouche} />;
    case "surpris":
      return <ellipse cx="60" cy={y + 1} rx="4" ry="5" className={styles.encre} />;
    case "triste":
      return <path d={`M51 ${y + 3} q9 -6 18 0`} className={styles.trait} />;
    default:
      return <path d={`M52 ${y} q8 5 16 0`} className={styles.trait} />;
  }
}

/** Les accessoires : lunettes, moustache, bandeau, nœud papillon… */
function Extras({ look, humeur }: { look: Look; humeur: HumeurBot }) {
  return (
    <>
      {look.extra.includes("taches") && (
        <g className={styles.taches}>
          <circle cx="36" cy="64" r="1.3" />
          <circle cx="40" cy="67" r="1.3" />
          <circle cx="34" cy="68" r="1.3" />
          <circle cx="84" cy="64" r="1.3" />
          <circle cx="80" cy="67" r="1.3" />
          <circle cx="86" cy="68" r="1.3" />
        </g>
      )}
      {look.extra.includes("lunettes") && (
        <g className={styles.monture}>
          <circle cx="47" cy="55" r="9" />
          <circle cx="73" cy="55" r="9" />
          <path d="M56 55 h8 M38 54 l-10 -3 M82 54 l10 -3" />
        </g>
      )}
      {look.extra.includes("demi-lunes") && (
        <g className={styles.monture}>
          <path d="M38 57 a9 8 0 0 0 18 0 z" />
          <path d="M64 57 a9 8 0 0 0 18 0 z" />
          <path d="M56 57 q4 -3 8 0 M38 57 l-10 -4 M82 57 l10 -4" />
        </g>
      )}
      {look.extra.includes("moustache") && (
        <path
          d="M60 66 q-7 -5 -17 1 q-3 1 -4 -2 q1 9 12 8 q6 -1 9 -4 q3 3 9 4 q11 1 12 -8 q-1 3 -4 2 q-10 -6 -17 -1 z"
          className={styles.cheveux}
        />
      )}
      {look.extra.includes("barbiche") && <path d="M54 82 q6 12 12 0 q-6 2 -12 0 z" className={styles.cheveux} />}
      {look.extra.includes("bandeau") && (
        <g>
          <path d="M26 42 q34 -12 68 0 l0 8 q-34 -12 -68 0 z" className={styles.bandeau} />
          <path d="M94 44 l10 -4 l-2 8 l8 4 l-14 -1" className={styles.bandeau} />
        </g>
      )}
      {look.extra.includes("noeud") && (
        <path d="M60 91 l-13 -7 v14 z M60 91 l13 -7 v14 z" className={styles.noeud} />
      )}
      {/* Les joues roses quand il est content */}
      {humeur === "content" && (
        <>
          <circle cx="38" cy="66" r="4" className={styles.joue} />
          <circle cx="82" cy="66" r="4" className={styles.joue} />
        </>
      )}
    </>
  );
}

export default function PionBot({
  bot,
  humeur = "neutre",
  taille = 72,
}: {
  bot: Bot;
  humeur?: HumeurBot;
  taille?: number;
}) {
  const look = bot.look;
  const couleurs = { "--bot-corps": look.couleur, "--bot-cheveux": look.cheveux } as CSSProperties;
  return (
    <svg
      key={humeur}
      viewBox="0 0 120 150"
      className={`${styles.bot} ${styles[humeur]}`}
      style={{ ...couleurs, width: taille }}
      role="img"
      aria-label={`${bot.nom}, niveau ${bot.niveau}`}
    >
      {/* Le corps du pion, à la couleur préférée du bot */}
      <path d="M30 140 q0 -18 18 -24 q-8 -10 -6 -22 h36 q2 12 -6 22 q18 6 18 24 z" className={styles.corps} />
      <rect x="34" y="86" width="52" height="10" rx="5" className={styles.corps} />
      <CheveuxDerriere look={look} />
      {/* La tête */}
      <circle cx="60" cy="56" r="34" className={styles.tete} />
      <CheveuxDevant look={look} />
      <g className={styles.visage}>
        <Sourcils humeur={humeur} />
        <Yeux look={look} humeur={humeur} />
        {/* Le nez : un petit trait */}
        <path d="M60 58 q-3 5 1 7" className={styles.nez} />
        <Bouche humeur={humeur} bas={look.extra.includes("moustache")} />
        <Extras look={look} humeur={humeur} />
      </g>
    </svg>
  );
}
