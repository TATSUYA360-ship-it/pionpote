// route.ts : la "route API" /api/exercice. Ce code tourne sur le serveur (Vercel).
// Quand un exercice est fini, Pote explique la solution en quelques phrases simples.
//
// Règle d'or : Claude ne choisit AUCUN coup. Le téléphone envoie seulement le numéro de
// l'exercice ; le serveur retrouve lui-même la solution de Lichess dans src/data/exercices/,
// la traduit en faits (src/lib/exercices.ts), et Claude n'a le droit que de les raconter.
import Anthropic from "@anthropic-ai/sdk";
import { faitsExercice, trouverExercice } from "@/lib/exercices";
import { PERSONNALITE_IA } from "@/lib/personnalite";
import { adresseIP, creerLimite, erreur } from "@/lib/serveur";

export const maxDuration = 60;

// Limite simple : 60 explications d'exercices par jour et par adresse internet.
const LIMITE_PAR_JOUR = 60;
const depasseLaLimite = creerLimite(LIMITE_PAR_JOUR);

const CONSIGNES = `Tu es Pote, un petit pion qui explique les échecs à un vrai débutant (enfant ou adulte).
Le joueur vient de finir un exercice (ou de regarder la solution). Tu lui expliques POURQUOI la solution marche.

Tu reçois des FAITS déjà calculés par un ordinateur. Ta seule mission : les raconter simplement.

Règles absolues :
- N'invente jamais de coup, de case, de pièce ou de menace. Utilise uniquement ce qui est dans les faits.
- Ne propose jamais un autre coup que ceux de la solution.

Style :
- 3 à 5 phrases courtes, en français simple. Tutoie le joueur.
- Zéro jargon : pas de notation (Cf3, e4, O-O), pas de chiffres de classement, pas de mots comme « tempo », « clouage », « fourchette », « déviation ». Décris l'idée avec des mots de tous les jours (« ton cavalier attaque deux pièces à la fois »).
- Nomme les pièces en entier et les cases comme dans les faits.
- Commence par l'idée principale (ce que la solution exploite), puis raconte les coups dans l'ordre, et termine par ce que le joueur peut retenir pour ses prochaines parties.
- Ton chaleureux et encourageant. Pas d'émoji, pas de liste, pas de titre : juste un petit paragraphe.
- Ici il n'y a pas de danger pour le joueur : n'utilise pas ton cri d'alerte « Toc toc, chef ! ».

${PERSONNALITE_IA}`;

const SCHEMA = {
  type: "object",
  properties: { explication: { type: "string" } },
  required: ["explication"],
  additionalProperties: false,
};

export async function POST(request: Request) {
  if (!process.env.ANTHROPIC_API_KEY) {
    return erreur("Les explications ne sont pas encore activées sur le serveur.", 503);
  }

  let id: string;
  try {
    const body = (await request.json()) as { id?: unknown };
    if (typeof body.id !== "string" || body.id.length > 10) throw new Error("id");
    id = body.id;
  } catch {
    return erreur("L'exercice n'a pas été reçu correctement.", 400);
  }
  const ex = await trouverExercice(id);
  if (!ex) return erreur("Je ne connais pas cet exercice.", 404);

  const ip = adresseIP(request);
  if (depasseLaLimite(ip)) {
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
        messages: [{ role: "user", content: `Voici les faits :\n${faitsExercice(ex)}` }],
      })
      .finalMessage();

    if (message.stop_reason === "refusal") {
      return erreur("Je n'ai pas trouvé mes mots cette fois.", 422);
    }
    const texte = message.content.find((b) => b.type === "text");
    const { explication } = JSON.parse(texte?.type === "text" ? texte.text : "") as {
      explication: string;
    };
    if (!explication?.trim()) throw new Error("vide");
    return Response.json({ explication: explication.trim() });
  } catch (err) {
    console.error(err);
    if (err instanceof Anthropic.RateLimitError) {
      return erreur("Trop de demandes en même temps. Réessaie dans une minute.", 429);
    }
    return erreur("L'explication a échoué. Réessaie dans un instant.", 500);
  }
}
