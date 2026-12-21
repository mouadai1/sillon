import { useMemo } from 'react';
import { Simulation } from '../engine/Simulation';
import { babSillon } from '../gares/bab-sillon';
import { SCENARIOS } from '../scenarios';
import { QUIZ } from '../quiz/donnees';
import { TCO } from './TCO';
import { meilleurQuiz, meilleurScore } from './stockage';
import './accueil.css';

const NIVEAU: Record<string, string> = { lecon: 'Leçon guidée', initiation: 'Initiation', intermediaire: 'Intermédiaire', avance: 'Avancé' };

export function Accueil({ aller }: { aller: (h: string) => void }) {
  // Vignette : la gare-école à 7 h 04, deux itinéraires formés, un train à l'approche.
  const apercu = useMemo(() => {
    const sim = new Simulation(babSillon, { ...SCENARIOS[4], guide: undefined });
    sim.formerItineraire('C13-1');
    sim.formerItineraire('C24-2');
    sim.enMarche = true;
    sim.avancer(95);
    return { sim, vue: sim.vue() };
  }, []);
  const lecons = SCENARIOS.filter((s) => s.niveau === 'lecon');
  const exercices = SCENARIOS.filter((s) => s.niveau !== 'lecon');

  return (
    <div className="accueil">
      <section className="bande tete">
        <div className="titre-accueil">
          <h1>Sillon</h1>
          <p>Un poste d’aiguillage dans le navigateur, pour apprendre la signalisation de type français : former les itinéraires, tenir les enclenchements, et traiter les dérangements avec les bons documents.</p>
          <div className="actions">
            <button className="primaire" onClick={() => aller('lecon-1')}>Commencer par la leçon 1</button>
            <button onClick={() => aller('ex-pointe')}>Prendre le service</button>
          </div>
        </div>
        <figure className="apercu">
          <div className="scroll">
            <TCO reseau={apercu.sim.reseau} vue={apercu.vue} origine={null} destinations={new Set()} surbrillance={[]}
              onSignal={() => aller('lecon-1')} onAiguille={() => aller('lecon-1')} onZone={() => aller('lecon-1')} onTrain={() => aller('lecon-1')} />
          </div>
          <figcaption>Bab Sillon, gare-école fictive : trois voies banalisées en B.A.L., une voie d’évitement, un embranchement de voie unique en cantonnement téléphonique.</figcaption>
        </figure>
      </section>

      <section className="bande">
        <h2>Leçons guidées</h2>
        <div className="liste">
          {lecons.map((s, i) => (
            <button key={s.id} className="ligne" onClick={() => aller(s.id)}>
              <span className="num">{i + 1}</span>
              <span className="texte"><strong>{s.titre.replace(/^Leçon \d — /, '')}</strong><small>{s.resume}</small></span>
              <span className="ref doux">{s.articles.join(' · ')}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="bande">
        <h2>Exercices évalués</h2>
        <p className="doux">Sans aide. Chaque faute est relevée avec son article ; le bilan donne la note et la ponctualité.</p>
        <div className="liste">
          {exercices.map((s) => {
            const m = meilleurScore(s.id);
            return (
              <button key={s.id} className="ligne" onClick={() => aller(s.id)}>
                <span className={`niveau ${s.niveau}`}>{NIVEAU[s.niveau]}</span>
                <span className="texte"><strong>{s.titre}</strong><small>{s.resume}</small></span>
                <span className="ref">{m !== undefined ? <strong className="score">{m}/100</strong> : <span className="doux">{s.articles.join(' · ')}</span>}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="bande deux">
        <div>
          <h2>Réviser</h2>
          <div className="liste">
            {QUIZ.map((q) => {
              const m = meilleurQuiz(q.id);
              return (
                <button key={q.id} className="ligne" onClick={() => aller(q.id)}>
                  <span className="texte"><strong>{q.titre}</strong><small>{q.resume} {q.questions.length} questions.</small></span>
                  <span className="ref">{m !== undefined ? <strong className="score">{m} %</strong> : null}</span>
                </button>
              );
            })}
          </div>
        </div>
        <div>
          <h2>Appareil de voie en 3D</h2>
          <button className="carte-3d" onClick={() => aller('aiguillage-3d')}>
            <svg viewBox="0 0 320 120" aria-hidden="true">
              <rect width="320" height="120" fill="#0a1719" />
              {Array.from({ length: 22 }, (_, i) => <rect key={i} x={8 + i * 14} y={30} width={6} height={60 + Math.max(0, i - 6) * 2} fill="#3b3a36" />)}
              <line x1="0" y1="45" x2="320" y2="45" stroke="#9aa2a8" strokeWidth="4" />
              <line x1="0" y1="78" x2="320" y2="78" stroke="#9aa2a8" strokeWidth="4" />
              <path d="M60 78 Q 200 74 320 112" stroke="#9aa2a8" strokeWidth="4" fill="none" />
              <path d="M60 45 Q 200 44 320 80" stroke="#9aa2a8" strokeWidth="4" fill="none" />
              <path d="M60 50 L 150 46" stroke="#a67cff" strokeWidth="5" />
              <path d="M60 73 L 150 76" stroke="#a67cff" strokeWidth="5" />
              <rect x="40" y="88" width="30" height="16" fill="#5d6b3a" />
            </svg>
            <span><strong>Branchement simple</strong>Aiguilles, VCC en trois temps, cœur, contre-rails, talonnage, boulon de calage.</span>
          </button>
        </div>
      </section>

      <section className="bande avertissement">
        <h2>À savoir</h2>
        <p>Sillon est un outil pédagogique <strong>indépendant</strong>. Il n’est ni édité, ni approuvé par l’ONCF ni par aucun exploitant ferroviaire, et il ne remplace pas la formation réglementaire. La gare de Bab Sillon est fictive ; ses itinéraires ne décrivent aucune installation réelle. Les règles appliquées suivent les règlements S1A, S1B, S5A et S6A tels que résumés en formation, avec la pratique française (SNCF) comme référence de comparaison. <strong>En cas de divergence, le document officiel fait foi.</strong></p>
        <p className="doux">Code source : licence MIT. Architecture dérivée du simulateur libre « Adamfield » (licence MIT).</p>
      </section>
    </div>
  );
}
