import { SCENARIOS } from '../scenarios';
import { QUIZ } from '../quiz/donnees';
import { meilleurQuiz, meilleurScore } from './stockage';
import './accueil.css';

const NIVEAU: Record<string, string> = { lecon: 'Leçon guidée', initiation: 'Initiation', intermediaire: 'Intermédiaire', avance: 'Avancé' };

export type Rubrique = 'lecons' | 'exercices' | 'reviser';
export const RUBRIQUES: Rubrique[] = ['lecons', 'exercices', 'reviser'];

const lecons = () => SCENARIOS.filter((s) => s.niveau === 'lecon');
const exercices = () => SCENARIOS.filter((s) => s.niveau !== 'lecon');

/* Pictogrammes simples, au trait */
const Icone = ({ nom }: { nom: 'adv' | 'lecon' | 'exo' | 'quiz' }) => {
  const p = { fill: 'none', stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true">
      {nom === 'adv' && <><path {...p} d="M3 12h26M3 22h26" /><path {...p} d="M8 22c8 0 12-1 21-10" /><path {...p} d="M7 9v16M13 9v16M19 9v16M25 9v16" opacity=".35" /></>}
      {nom === 'lecon' && <><path {...p} d="M5 7h9a3 3 0 0 1 3 3v15a2 2 0 0 0-2-2H5zM27 7h-9a3 3 0 0 0-3 3" /><path {...p} d="M27 7v16H17" /></>}
      {nom === 'exo' && <><rect {...p} x="6" y="5" width="20" height="23" rx="3" /><path {...p} d="M11 13l3 3 6-6M11 22h10" /></>}
      {nom === 'quiz' && <><circle {...p} cx="16" cy="16" r="11" /><path {...p} d="M12.5 12.5a3.5 3.5 0 1 1 5 3.2c-1 .5-1.5 1.2-1.5 2.3M16 22.5v.1" /></>}
    </svg>
  );
};

export function Accueil({ aller }: { aller: (h: string) => void }) {
  const cartes = [
    { h: 'aiguillage-3d', icone: 'adv' as const, titre: 'Appareils de voie en 3D', texte: 'Aiguillage, traversées, verrous, tangente, trains et déraillements.', vedette: true },
    { h: 'lecons', icone: 'lecon' as const, titre: 'Leçons guidées', texte: `${lecons().length} leçons pas à pas au poste.` },
    { h: 'exercices', icone: 'exo' as const, titre: 'Exercices', texte: `${exercices().length} situations notées, sans aide.` },
    { h: 'reviser', icone: 'quiz' as const, titre: 'Réviser', texte: `${QUIZ.length} quiz : signaux, règles, procédures.` },
  ];
  return (
    <div className="page">
      <header className="entete">
        <div className="marque">Sillon</div>
        <p>Apprendre la signalisation et le poste d’aiguillage, dans le navigateur.</p>
      </header>

      <main className="contenu">
        <h1 className="titre-page">Que voulez-vous faire ?</h1>
        <div className="cartes">
          {cartes.map((c) => (
            <button key={c.h} className={`carte${c.vedette ? ' vedette' : ''}`} onClick={() => aller(c.h)}>
              <span className="carte-icone"><Icone nom={c.icone} /></span>
              <span className="carte-texte">
                <strong>{c.titre}</strong>
                <span>{c.texte}</span>
              </span>
              <span className="fleche" aria-hidden="true">›</span>
            </button>
          ))}
        </div>

        <details className="a-savoir">
          <summary>À savoir avant de commencer</summary>
          <p>Sillon est un outil pédagogique <strong>indépendant</strong>, ni édité ni approuvé par l’ONCF ni par aucun exploitant. Il ne remplace pas la formation réglementaire. La gare de Bab Sillon est fictive. Les règles suivent les règlements S1A, S1B, S5A et S6A tels que résumés en formation, avec la pratique française comme référence. <strong>En cas de divergence, le document officiel fait foi.</strong></p>
          <p className="doux">Code source sous licence MIT, dérivé du simulateur libre « Adamfield ».</p>
        </details>
      </main>
    </div>
  );
}

const TITRES: Record<Rubrique, [string, string]> = {
  lecons: ['Leçons guidées', 'Chaque leçon vous guide étape par étape au poste de Bab Sillon. Commencez par la première.'],
  exercices: ['Exercices', 'Sans aide. Chaque faute est relevée avec son article ; le bilan donne la note et la ponctualité.'],
  reviser: ['Réviser', 'Des quiz courts, avec l’explication de chaque réponse.'],
};

export function Rubrique({ rubrique, aller, retour }: { rubrique: Rubrique; aller: (h: string) => void; retour: () => void }) {
  const [titre, intro] = TITRES[rubrique];
  return (
    <div className="page">
      <header className="entete entete-rubrique">
        <button className="petit retour" onClick={retour}>← Accueil</button>
        <div className="marque petite">Sillon</div>
      </header>
      <main className="contenu">
        <h1 className="titre-page">{titre}</h1>
        <p className="intro">{intro}</p>
        <div className="liste">
          {rubrique === 'lecons' && lecons().map((s, i) => (
            <button key={s.id} className="element" onClick={() => aller(s.id)}>
              <span className="numero">{i + 1}</span>
              <span className="element-texte">
                <strong>{s.titre.replace(/^Leçon \d — /, '')}</strong>
                <span>{s.resume}</span>
                <small>{s.articles.join(' · ')}</small>
              </span>
            </button>
          ))}
          {rubrique === 'exercices' && exercices().map((s) => {
            const m = meilleurScore(s.id);
            return (
              <button key={s.id} className="element" onClick={() => aller(s.id)}>
                <span className="element-texte">
                  <span className="meta"><span className={`etiquette-niveau ${s.niveau}`}>{NIVEAU[s.niveau]}</span>{m !== undefined && <span className="score">Meilleure note {m}/100</span>}</span>
                  <strong>{s.titre}</strong>
                  <span>{s.resume}</span>
                  <small>{s.articles.join(' · ')}</small>
                </span>
              </button>
            );
          })}
          {rubrique === 'reviser' && QUIZ.map((q) => {
            const m = meilleurQuiz(q.id);
            return (
              <button key={q.id} className="element" onClick={() => aller(q.id)}>
                <span className="element-texte">
                  <strong>{q.titre}</strong>
                  <span>{q.resume}</span>
                  <small>{q.questions.length} questions{m !== undefined ? ` · meilleur score ${m} %` : ''}</small>
                </span>
              </button>
            );
          })}
        </div>
      </main>
    </div>
  );
}
