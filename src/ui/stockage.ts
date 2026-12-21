// Préférences et meilleurs scores, dans le navigateur de l'utilisateur.
// Le stockage peut être absent ou refuser : on ne compte jamais dessus.
const CLE = 'sillon:v1';

interface Donnees { scores: Record<string, number>; quiz: Record<string, number> }

function lire(): Donnees {
  try {
    const brut = localStorage.getItem(CLE);
    if (brut) return { scores: {}, quiz: {}, ...JSON.parse(brut) };
  } catch { /* stockage indisponible */ }
  return { scores: {}, quiz: {} };
}

function ecrire(d: Donnees): void {
  try { localStorage.setItem(CLE, JSON.stringify(d)); } catch { /* ignoré */ }
}

export function meilleurScore(id: string): number | undefined { return lire().scores[id]; }
export function enregistrerScore(id: string, score: number): void {
  const d = lire();
  d.scores[id] = Math.max(d.scores[id] ?? 0, score);
  ecrire(d);
}
export function meilleurQuiz(id: string): number | undefined { return lire().quiz[id]; }
export function enregistrerQuiz(id: string, pct: number): void {
  const d = lire();
  d.quiz[id] = Math.max(d.quiz[id] ?? 0, pct);
  ecrire(d);
}
