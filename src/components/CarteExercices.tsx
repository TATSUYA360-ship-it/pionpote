"use client";
// CarteExercices.tsx : la carte de l'accueil qui mène aux exercices (/exercices).
// Pote qui réfléchit, un titre au feutre, et l'objectif du jour en un coup d'œil
// (« 1 sur 3 aujourd'hui », la barre au feutre, la série de jours).
// L'objectif est lu dans le téléphone après le chargement de la page.
import { useEffect, useState } from "react";
import Link from "next/link";
import { PoteIcon } from "./Pote";
import TraitFeutre from "./TraitFeutre";
import { aujourdhui, lireObjectifs, serie } from "@/lib/objectifs";

const NBSP = " ";

export default function CarteExercices() {
  const [etat, setEtat] = useState<{ r: number; o: number; s: number } | null>(null);
  useEffect(() => {
    const o = lireObjectifs();
    const j = aujourdhui(o);
    setEtat({ r: j.r, o: j.o, s: serie(o) });
  }, []);

  const fait = etat && etat.r >= etat.o;
  return (
    <Link href="/exercices" className="card carte-exercices">
      <span className="carte-exercices-pote">
        <PoteIcon mood={fait ? "content" : "pensif"} />
      </span>
      <span>
        <span className="titre">S&apos;entraîner avec des exercices</span>
        <span className="carte-exercices-texte">
          {etat
            ? fait
              ? `Objectif du jour atteint${NBSP}! Tu peux continuer si tu veux.`
              : `Objectif du jour${NBSP}: ${etat.r} sur ${etat.o} exercices réussis.`
            : "Des problèmes à ton niveau, expliqués par Pote."}
          {etat && etat.s > 0 ? ` Série${NBSP}: ${etat.s} jour${etat.s > 1 ? "s" : ""}.` : ""}
        </span>
        {etat && <TraitFeutre part={etat.r / etat.o} />}
      </span>
    </Link>
  );
}
