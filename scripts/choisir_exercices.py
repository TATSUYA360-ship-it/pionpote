# choisir_exercices.py : choisit les exercices de PionPote dans la base de problèmes de Lichess.
#
# La base de Lichess est gratuite et libre de droits (licence CC0) :
#   https://database.lichess.org/#puzzles
# On ne garde que des problèmes très joués et bien notés par les joueurs, rangés par
# catégorie (mat en 1, 2, 3, ouverture, milieu de partie) et par niveau (le « classement »
# du problème : 400 = très facile, 2000 = difficile).
#
# Utilisation (une seule fois ; un fichier par catégorie est écrit dans src/data/exercices/) :
#   curl -o puzzles.csv.zst https://database.lichess.org/lichess_db_puzzle.csv.zst
#   pip install zstandard
#   python3 scripts/choisir_exercices.py puzzles.csv.zst src/data/exercices
import csv
import io
import json
import sys

import zstandard
from pathlib import Path

NIVEAU_MIN, NIVEAU_MAX, PAS = 400, 2200, 100
PAR_CASE = 100  # problèmes gardés par catégorie et par tranche de 100 points

# Les seuls thèmes utiles à l'appli (src/lib/exercices.ts) : on jette les autres pour garder des fichiers légers.
THEMES_UTILES = {
    "fork", "pin", "skewer", "discoveredAttack", "discoveredCheck", "doubleCheck", "hangingPiece",
    "trappedPiece", "sacrifice", "attraction", "deflection", "capturingDefender", "clearance",
    "backRankMate", "smotheredMate", "exposedKing", "kingsideAttack", "queensideAttack",
    "attackingF2F7", "advancedPawn", "promotion", "intermezzo", "quietMove", "xRayAttack",
    "equality", "defensiveMove",
}

MATS = {"mateIn1": "mat1", "mateIn2": "mat2", "mateIn3": "mat3"}


def categorie(themes: set[str]) -> str | None:
    for t, c in MATS.items():
        if t in themes:
            return c
    if "mate" in themes:
        return None  # mats plus longs : trop durs pour PionPote
    if "opening" in themes:
        return "ouverture"
    if "middlegame" in themes:
        return "milieu"
    return None


def main(source: str, cible: str) -> None:
    choisis: dict[tuple[str, int], list[dict]] = {}
    with open(source, "rb") as f:
        texte = io.TextIOWrapper(zstandard.ZstdDecompressor().stream_reader(f), encoding="utf-8")
        for ligne in csv.DictReader(texte):
            note = int(ligne["Rating"])
            if not NIVEAU_MIN <= note < NIVEAU_MAX:
                continue
            # Seulement des problèmes sûrs : très joués, aimés, et dont le niveau est fiable.
            # Les problèmes très faciles sont plus rares : on est un peu moins exigeant pour eux.
            facile = note < 800
            if int(ligne["Popularity"]) < (75 if facile else 85) or int(ligne["NbPlays"]) < (300 if facile else 1000):
                continue
            if int(ligne["RatingDeviation"]) > 80:
                continue
            themes = set(ligne["Themes"].split())
            cat = categorie(themes)
            if cat is None:
                continue
            case = choisis.setdefault((cat, note // PAS), [])
            if len(case) >= PAR_CASE:
                continue
            case.append(
                {
                    "id": ligne["PuzzleId"],
                    "cat": cat,
                    "fen": ligne["FEN"],
                    "coups": ligne["Moves"],
                    "note": note,
                    "themes": sorted(themes & THEMES_UTILES),
                }
            )
    tous = sorted((p for case in choisis.values() for p in case), key=lambda p: (p["cat"], p["note"]))
    dossier = Path(cible)
    dossier.mkdir(parents=True, exist_ok=True)
    for cat in ["mat1", "mat2", "mat3", "ouverture", "milieu"]:
        liste = [p for p in tous if p["cat"] == cat]
        with open(dossier / f"{cat}.json", "w", encoding="utf-8") as f:
            json.dump(liste, f, ensure_ascii=False, separators=(",", ":"))
        notes = [p["note"] for p in liste]
        print(cat, len(notes), min(notes, default=0), max(notes, default=0))


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
