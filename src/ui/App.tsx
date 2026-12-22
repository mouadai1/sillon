import { lazy, Suspense, useEffect, useState } from 'react';
import { SCENARIOS } from '../scenarios';
import { QUIZ } from '../quiz/donnees';
import { Accueil } from './Accueil';
import { Poste } from './Poste';
import { QuizVue } from './QuizVue';
import { Garde } from './Garde';

const Aiguillage3D = lazy(() => import('./Aiguillage3D'));

const lireHash = () => decodeURIComponent(location.hash.replace(/^#/, ''));

export function App() {
  const [route, setRoute] = useState(lireHash());
  useEffect(() => {
    const f = () => { setRoute(lireHash()); window.scrollTo(0, 0); };
    addEventListener('hashchange', f);
    return () => removeEventListener('hashchange', f);
  }, []);
  const aller = (h: string) => { location.hash = h; };
  const retour = () => { location.hash = 'accueil'; };

  return <Garde key={route} retour={retour}>{ecran()}</Garde>;

  function ecran() {
    const scenario = SCENARIOS.find((s) => s.id === route);
    if (scenario) return <Poste key={scenario.id} scenario={scenario} retour={retour} />;
    const quiz = QUIZ.find((q) => q.id === route);
    if (quiz) return <QuizVue key={quiz.id} quiz={quiz} retour={retour} />;
    if (route.split('/')[0] === 'aiguillage-3d') {
      return (
        <Suspense fallback={<p style={{ padding: 24 }}>Chargement de la vue 3D…</p>}>
          <Aiguillage3D retour={retour} />
        </Suspense>
      );
    }
    return <Accueil aller={aller} />;
  }
}
