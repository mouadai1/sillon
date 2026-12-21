import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Simulation } from '../engine/Simulation';
import { gareModele, scenarioModele } from '../gares/gare-modele-casa-kenitra';
import { PlanDeVoies } from './PlanDeVoies';
import type { VueSimulation } from '../engine/types';

const hhmmss = (s: number) => {
  const h = Math.floor(s / 3600) % 24;
  const m = Math.floor(s / 60) % 60;
  const sec = Math.floor(s) % 60;
  return [h, m, sec].map((n) => String(n).padStart(2, '0')).join(':');
};

export function App() {
  const sim = useMemo(() => new Simulation(gareModele, scenarioModele), []);
  const [vue, setVue] = useState<VueSimulation>(() => sim.vue());
  const [acceleration, setAcceleration] = useState(1);
  const [message, setMessage] = useState<string | null>(null);
  const dernier = useRef(performance.now());

  useEffect(() => {
    let brut = 0;
    const boucle = (t: number) => {
      const dt = Math.min((t - dernier.current) / 1000, 0.25);
      dernier.current = t;
      sim.avancer(dt * acceleration);
      brut += dt;
      if (brut > 0.1) {
        brut = 0;
        setVue(sim.vue());
      }
      brutId = requestAnimationFrame(boucle);
    };
    let brutId = requestAnimationFrame(boucle);
    return () => cancelAnimationFrame(brutId);
  }, [sim, acceleration]);

  const basculer = useCallback(() => {
    sim.enMarche = !sim.enMarche;
    setVue(sim.vue());
  }, [sim]);

  const etablir = useCallback(
    (id: string) => {
      const r = sim.etablirItineraire(id);
      setMessage(r.ok ? null : `${r.motif}${r.reference ? ` — ${r.reference}` : ''}`);
      setVue(sim.vue());
    },
    [sim],
  );

  const annuler = useCallback(
    (id: string) => {
      const r = sim.annulerItineraire(id);
      setMessage(r.ok ? null : `${r.motif}${r.reference ? ` — ${r.reference}` : ''}`);
      setVue(sim.vue());
    },
    [sim],
  );

  const signalSelectionne = vue.selection.nature === 'signal' ? vue.selection.id : null;
  const indication = signalSelectionne ? vue.indications[signalSelectionne] : null;

  return (
    <div className="app">
      <header className="barre">
        <div>
          <h1>Sillon</h1>
          <div className="sous">{gareModele.nom}</div>
        </div>
        <div className="horloge">{hhmmss(vue.horloge)}</div>
        <button onClick={basculer}>{vue.enMarche ? 'Pause' : 'Démarrer'}</button>
        {[1, 2, 4, 8].map((v) => (
          <button key={v} onClick={() => setAcceleration(v)} disabled={acceleration === v}>
            ×{v}
          </button>
        ))}
        <div className="avert">
          Outil pédagogique — projet indépendant, sans lien avec l'ONCF. Le document officiel fait foi.
        </div>
      </header>

      <div className="corps">
        <main className="plan">
          <PlanDeVoies
            gare={gareModele}
            vue={vue}
            onSignal={(id) => { sim.selectionner('signal', id); setVue(sim.vue()); }}
            onAppareil={(id) => { sim.selectionner('appareil', id); setVue(sim.vue()); }}
          />
          {message && <p style={{ color: '#d1242f', fontSize: 13 }}>⚠ {message}</p>}
          {indication && (
            <div style={{ fontSize: 13, marginTop: 12 }}>
              <strong>{signalSelectionne}</strong> — {indication.nom}
              {indication.vitesseImposee !== null && ` · ${indication.vitesseImposee} km/h`}
              {indication.conditionsFranchissement && (
                <p style={{ color: '#8b949e', maxWidth: 680 }}>{indication.conditionsFranchissement}</p>
              )}
            </div>
          )}
        </main>

        <aside className="lateral">
          <div className="bloc">
            <h2>Tableau des itinéraires</h2>
            {gareModele.itineraires.map((it) => {
              const etabli = vue.itineraires.some((e) => e.itineraireId === it.id);
              return (
                <div className="it" key={it.id}>
                  <span>
                    <strong>{it.numero}</strong> · {it.designation}
                  </span>
                  <button onClick={() => (etabli ? annuler(it.id) : etablir(it.id))}>
                    {etabli ? 'Détruire' : 'Établir'}
                  </button>
                </div>
              );
            })}
          </div>

          <div className="bloc">
            <h2>Circulations</h2>
            {vue.trains.length === 0 && <div className="sous">Aucune circulation en zone</div>}
            {vue.trains.map((t) => (
              <div className="it" key={t.uid}>
                <span>{t.numero} · {t.designation}</span>
                <span className="sous">{Math.round(t.vitesse)} km/h</span>
              </div>
            ))}
          </div>

          <div className="bloc journal">
            <h2>Journal</h2>
            {[...vue.journal].reverse().slice(0, 40).map((e, i) => (
              <div key={i} className={`j-${e.nature}`}>
                {hhmmss(e.t)} — {e.message}
              </div>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
