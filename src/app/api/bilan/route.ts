// route.ts : la route API /api/bilan. Ce code tourne sur le serveur (Vercel).
// Pendant le bilan d'une partie, le joueur touche « Pote, explique-moi ce coup » :
// Pote raconte, en quelques phrases simples, pourquoi SON coup était bon ou mauvais.
//
// Règle d'or : Claude ne choisit AUCUN coup.
//  1. Le téléphone envoie la position, le coup joué et l'analyse de Stockfish.
//  2. Le serveur vérifie tout avec chess.js et recalcule lui-même les faits (note du coup,
//     meilleur coup, ce que l'adversaire peut répondre) : src/lib/qualite.ts et src/lib/faits.ts.
//  3. Claude n'a le droit que de raconter ces faits. Garde-fou : une réponse qui cite
//     une case absente des faits est remplacée par l'explication simple, sans IA.
import Anthropic from "@anthropic-ai/sdk";
import { Chess } from "chess.js";
import { calculerFaits, decrireCoup, faitsEnTexte, jouer, piecesEnTexte, scoreEnMots } from "@/lib/faits";
import { noterCoup, NOTES } from "@/lib/qualite";
import type { Color } from "@/lib/position";
import type { EngineLine } from "@/lib/stockfish";
import { PERSONNALITE_IA } from "@/lib/personnalite";
import { adresseIP, creerLimite, erreur, lireLignes } from "@/lib/serveur";

export const maxDuration = 60;

// 80 explications de coups par jour et par adresse internet.
const LIMITE_PAR_JOUR = 80;
const depasseLaLimite = creerLimite(LIMITE_PAR_JOUR);

const CONSIGNES = `Tu es Pote, un petit pion qui aide un vrai débutant (enfant ou adulte) à revoir une partie d'échecs qu'il a jouée.
Le joueur regarde un de SES coups et te demande ce que tu en penses.

Tu reçois des FAITS déjà calculés par un ordinateur (Stockfish). Ta seule mission : les raconter simplement.

Règles absolues :
- N'invente jamais de coup, de case, de pièce ou de menace. Utilise uniquement ce qui est dans les faits.
- Ne propose jamais d'autre coup que le « meilleur coup » des faits.

Style :
- 3 à 5 phrases courtes, en français simple. Tutoie le joueur.
- Zéro jargon : pas de notation (Cf3, e4, O-O), pas de chiffres d'évaluation, pas de mots comme « tempo », « clouage », « fourchette ». Des mots de tous les jours.
- Nomme les pièces en entier et les cases comme dans les faits.
- Dis d'abord ce que le coup joué a fait (bien ou mal), puis, s'il y avait mieux, le meilleur coup et pourquoi, et termine par une petite leçon à retenir pour les prochaines parties.
- Ton chaleureux et encourageant, même après une gaffe : on apprend de ses erreurs. Pas d'émoji, pas de liste, pas de titre.
- Le cri « Toc toc, chef ! » seulement si le coup joué est une gaffe ou une erreur.

${PERSONNALITE_IA}`;

const SCHEMA = {
  type: "object",
  properties: { explication: { type: "string" } },
  required: ["explication"],
  additionalProperties: false,
};

const cases = (texte: string) => new Set(texte.toLowerCase().match(/\b[a-h][1-8]\b/g) ?? []);

/** Les faits sur le coup joué, en lignes de texte (le joueur = « tu »). */
function faitsDuCoup(fen: string, uci: string, avant: EngineLine[], apres: EngineLine | null): string | null {
  const joue = jouer(fen, uci);
  if (!joue) return null;
  const turn: Color = fen.split(" ")[1] === "b" ? "b" : "w";
  const q = noterCoup(fen, uci, avant, apres);
  const l: string[] = [];
  l.push(`Coup joué par le joueur : ${decrireCoup(joue.move, true)}.`);
  if (joue.chess.isCheckmate()) l.push("Ce coup fait échec et mat : la partie est gagnée.");
  if (q) l.push(`Note de l'ordinateur pour ce coup : ${NOTES[q].mot.replace("!", "").trim()}.`);
  else if (avant[0]?.pv[0] === uci) l.push("Note de l'ordinateur : c'est exactement le meilleur coup.");
  else l.push("Note de l'ordinateur : coup correct (pas une erreur), même si le meilleur coup était un autre.");
  if (apres && !joue.chess.isGameOver()) {
    // Après le coup, c'est à l'adversaire : on retourne son score pour parler au joueur.
    const pourMoi: EngineLine = { ...apres, score: { type: apres.score.type, value: -apres.score.value } };
    l.push(`Situation après ce coup, pour le joueur : ${scoreEnMots(pourMoi)}.`);
    const rep = apres.pv[0] && jouer(joue.chess.fen(), apres.pv[0]);
    if (rep) l.push(`Meilleure réponse de l'adversaire après ce coup : ${decrireCoup(rep.move, false)}.`);
  }
  l.push("");
  l.push("Ce que l'ordinateur voyait AVANT le coup (c'est au joueur de jouer) :");
  l.push(faitsEnTexte(calculerFaits(fen, turn, avant)));
  // Où sont les pièces, avant et après le coup : Claude peut les nommer sans rien inventer
  // (et le garde-fou des cases ne rejette plus une explication juste).
  l.push("");
  l.push(`Position avant le coup.\n${piecesEnTexte(fen)}`);
  l.push(`Position après le coup.\n${piecesEnTexte(joue.chess.fen())}`);
  return l.join("\n");
}

export async function POST(request: Request) {
  if (!process.env.ANTHROPIC_API_KEY) {
    return erreur("Les explications ne sont pas encore activées sur le serveur.", 503);
  }

  let faits: string | null;
  try {
    const body = (await request.json()) as { fen?: unknown; uci?: unknown; avant?: unknown; apres?: unknown };
    if (typeof body.fen !== "string" || body.fen.length > 100) throw new Error("fen");
    if (typeof body.uci !== "string" || !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(body.uci)) throw new Error("uci");
    new Chess(body.fen, { skipValidation: true }); // lève une erreur si la position est illisible
    const avant = lireLignes(body.avant);
    const apres = body.apres == null ? null : lireLignes([body.apres])?.[0];
    if (!avant || apres === undefined) throw new Error("lignes");
    faits = faitsDuCoup(body.fen, body.uci, avant, apres);
    if (!faits) throw new Error("coup");
  } catch {
    return erreur("Le coup n'a pas été reçu correctement.", 400);
  }

  if (depasseLaLimite(adresseIP(request))) {
    return erreur(`Tu as déjà eu ${LIMITE_PAR_JOUR} explications aujourd'hui. Reviens demain !`, 429);
  }

  const client = new Anthropic();
  try {
    const message = await client.beta.messages
      .stream({
        model: "claude-opus-5-5",
        max_tokens: 4000,
        // Si Claude refuse par erreur, on réessaie automatiquement avec un autre modèle.
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } },
        system: CONSIGNES,
        messages: [{ role: "user", content: `Voici les faits :\n${faits}` }],
      })
      .finalMessage();

    if (message.stop_reason === "refusal") {
      return erreur("Je n'ai pas trouvé mes mots cette fois.", 422);
    }
    const texte = message.content.find((b) => b.type === "text");
    const { explication } = JSON.parse(texte?.type === "text" ? texte.text : "") as { explication: string };
    if (!explication?.trim()) throw new Error("vide");
    // Garde-fou de la règle d'or : une case qui n'est pas dans les faits = peut-être un coup inventé.
    const connues = cases(faits);
    const inconnues = [...cases(explication)].filter((c) => !connues.has(c));
    if (inconnues.length) {
      console.warn("Explication écartée (cases inventées ?)", inconnues, explication);
      return erreur("Hmm, je préfère ne pas te dire de bêtise sur ce coup.", 422);
    }
    return Response.json({ explication: explication.trim() });
  } catch (err) {
    console.error(err);
    if (err instanceof Anthropic.RateLimitError) {
      return erreur("Trop de demandes en même temps. Réessaie dans une minute.", 429);
    }
    return erreur("L'explication a échoué. Réessaie dans un instant.", 500);
  }
}
