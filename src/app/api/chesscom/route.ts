// route.ts : la route API /api/chesscom. Ce code tourne sur le serveur (Vercel).
// Le bilan de partie lit les parties publiques d'un joueur sur Chess.com (api.chess.com).
// D'habitude le téléphone les lit directement ; si ça ne marche pas (réseau, navigateur
// trop strict), il demande à ce petit « relais » d'aller les chercher à sa place.
// Sécurité : le relais n'accepte QUE les adresses des parties publiques de Chess.com.
import { erreur } from "@/lib/serveur";

const ADRESSE_PERMISE = /^https:\/\/api\.chess\.com\/pub\/player\/[a-z0-9_-]{3,25}\/games\/(archives|\d{4}\/\d{2})$/;

export async function POST(request: Request) {
  let url: string;
  try {
    const body = (await request.json()) as { url?: unknown };
    if (typeof body.url !== "string" || !ADRESSE_PERMISE.test(body.url)) throw new Error("url");
    url = body.url;
  } catch {
    return erreur("Adresse refusée.", 400);
  }
  try {
    const r = await fetch(url, { headers: { "User-Agent": "PionPote (appli d'echecs pour debutants)" } });
    if (r.status === 404) return erreur("Ce joueur n'existe pas sur Chess.com.", 404);
    if (!r.ok) return erreur("Chess.com ne répond pas pour le moment.", 502);
    return Response.json(await r.json());
  } catch {
    return erreur("Chess.com ne répond pas pour le moment.", 502);
  }
}
