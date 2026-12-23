import { useMemo, useState } from 'react';
import type { Quiz } from '../quiz/donnees';
import { Panneau } from './Panneau';
import { enregistrerQuiz } from './stockage';
import './quiz.css';

function melanger<T>(t: T[], graine: number): T[] {
  const a = [...t];
  let s = graine;
  for (let i = a.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = Math.floor((s / 233280) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function QuizVue({ quiz, retour }: { quiz: Quiz; retour: () => void }) {
  const [graine, setGraine] = useState(() => Math.floor(Math.random() * 10000));
  const questions = useMemo(() => melanger(quiz.questions, graine).map((q, i) => ({
    ...q,
    ordre: q.options.length === 2 ? ['Vrai', 'Faux'] : melanger(q.options, graine + i * 7),
  })), [quiz, graine]);
  const [i, setI] = useState(0);
  const [choix, setChoix] = useState<string | null>(null);
  const [bonnes, setBonnes] = useState<string[]>([]);
  const [fini, setFini] = useState(false);
  const q = questions[i];

  const repondre = (o: string) => {
    if (choix) return;
    setChoix(o);
    if (o === q.options[0]) setBonnes((b) => [...b, q.id]);
  };
  const suivant = () => {
    if (i + 1 >= questions.length) {
      setFini(true);
      enregistrerQuiz(quiz.id, Math.round(((bonnes.length) / questions.length) * 100));
      return;
    }
    setI(i + 1);
    setChoix(null);
  };
  const recommencer = () => {
    setGraine(Math.floor(Math.random() * 10000));
    setI(0);
    setChoix(null);
    setBonnes([]);
    setFini(false);
  };

  return (
    <div className="quiz">
      <header className="barre-quiz">
        <button className="petit" onClick={retour} aria-label="Retour">←</button>
        <strong>{quiz.titre}</strong>
        <span className="doux">{fini ? 'Terminé' : `${i + 1} / ${questions.length}`} · {bonnes.length} bonne{bonnes.length > 1 ? 's' : ''}</span>
      </header>
      <div className="progression"><i style={{ width: `${((fini ? questions.length : i) / questions.length) * 100}%` }} /></div>

      {fini ? (
        <section className="carte-quiz resultat">
          <h2>{Math.round((bonnes.length / questions.length) * 100)} %</h2>
          <p>{bonnes.length} bonnes réponses sur {questions.length}.</p>
          <h4>À revoir</h4>
          <ul>
            {questions.filter((x) => !bonnes.includes(x.id)).map((x) => (
              <li key={x.id}><strong>{x.question}</strong><br />{x.options[0]} <small className="doux">— {x.reference}</small></li>
            ))}
          </ul>
          <div className="actions">
            <button className="primaire" onClick={recommencer}>Recommencer</button>
            <button onClick={retour}>Menu</button>
          </div>
        </section>
      ) : (
        <section className="carte-quiz">
          {q.panneau && <div className="illustration"><Panneau {...q.panneau} taille={220} /></div>}
          <div className="enonce">
            <h2>{q.question}</h2>
            <div className="options">
              {q.ordre.map((o) => {
                const etat = !choix ? '' : o === q.options[0] ? 'bonne' : o === choix ? 'mauvaise' : 'neutre';
                return <button key={o} className={`option ${etat}`} onClick={() => repondre(o)} disabled={!!choix}>{o}</button>;
              })}
            </div>
            {choix && (
              <div className={`explication ${choix === q.options[0] ? 'ok' : 'ko'}`}>
                <strong>{choix === q.options[0] ? 'Exact.' : 'Non.'}</strong> {q.explication}
                <small className="doux"> — {q.reference}</small>
                <div className="actions"><button className="primaire" onClick={suivant}>{i + 1 >= questions.length ? 'Voir le résultat' : 'Question suivante'}</button></div>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
