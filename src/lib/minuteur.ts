// minuteur.ts : petits outils pour afficher un temps (utilisés par le défi chrono).

/** 83 → « 1:23 », 9 → « 0:09 ». */
export function enMinutes(secondes: number): string {
  const s = Math.max(0, Math.ceil(secondes));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
