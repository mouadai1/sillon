import { useEffect, useMemo, useRef, useState } from 'react';
import { Simulation, type Bilan, type ResultatPPCA, type VueSimulation } from '../engine/Simulation';
import { babSillon } from '../gares/bab-sillon';
import type { PositionAiguille, Scenario, TypeAction } from '../engine/types';
import { TCO } from './TCO';
import { Panneau } from './Panneau';
import { enregistrerScore } from './stockage';
import './poste.css';

const hhmm = (s: number, sec = true) => {
  const h = Math.floor(s / 3600) % 24;
  const m = Math.floor(s / 60) % 60;
  const x = Math.floor(s) % 60;
  return sec ? `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
};

type Onglet = 'radio' | 'itineraires' | 'mesures' | 'circulations' | 'journal';

export function Poste({ scenario, retour }: { scenario: Scenario; retour: () => void }) {
  const [essai, setEssai] = useState(0);
  const sim = useMemo(() => new Simulation(babSillon, scenario), [scenario, essai]);
  const [vue, setVue] = useState<VueSimulation>(() => sim.vue());
  const [acceleration, setAcceleration] = useState(1);
  const [onglet, setOnglet] = useState<Onglet>(scenario.guide ? 'itineraires' : 'radio');
  const [origine, setOrigine] = useState<string | null>(null);
  const [toast, setToast] = useState<{ texte: string; ok: boolean; ref?: string } | null>(null);
  const [etape, setEtape] = useState(0);
  const [bilan, setBilan] = useState<Bilan | null>(null);
  const [ppca, setPpca] = useState<ResultatPPCA | null>(null);
  const dernier = useRef(performance.now());
  const lus = useRef(0);

  useEffect(() => {
    setVue(sim.vue());
    setEtape(0);
    setBilan(null);
    setOrigine(null);
    setPpca(null);
    lus.current = 0;
  }, [sim]);

  // Boucle de simulation.
  useEffect(() => {
    let id = 0;
    let cumul = 0;
    dernier.current = performance.now();
    const boucle = (t: number) => {
      const dt = Math.min((t - dernier.current) / 1000, 0.25);
      dernier.current = t;
      sim.acceleration = acceleration;
      sim.avancer(dt * acceleration);
      cumul += dt;
      if (cumul > 0.1) {
        cumul = 0;
        setVue(sim.vue());
      }
      id = requestAnimationFrame(boucle);
    };
    id = requestAnimationFrame(boucle);
    return () => cancelAnimationFrame(id);
  }, [sim, acceleration]);

  // Fin d'exercice.
  useEffect(() => {
    if (vue.termine && !bilan) {
      const b = sim.bilan();
      setBilan(b);
      if (scenario.niveau !== 'lecon') enregistrerScore(scenario.id, b.score);
    }
  }, [vue.termine, bilan, sim, scenario]);

  // Guide : validation automatique des étapes.
  const guide = scenario.guide;
  const etapeCourante = guide?.[etape];
  useEffect(() => {
    if (etapeCourante?.condition && etapeCourante.condition(sim) && etape < (guide?.length ?? 0) - 1) setEtape((e) => e + 1);
  }, [vue, etapeCourante, etape, guide, sim]);

  const afficher = (r: { ok: boolean; message: string; reference?: string }) => {
    setToast({ texte: r.message, ok: r.ok, ref: r.reference });
    setVue(sim.vue());
  };
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  const reseau = sim.reseau;
  const destinations = useMemo(
    () => new Set(origine ? reseau.itineraires.filter((i) => i.origine === origine).map((i) => i.destination) : []),
    [origine, reseau],
  );
  const itinerairesOrigine = origine ? reseau.itineraires.filter((i) => i.origine === origine) : [];

  const choisirSignal = (id: string) => {
    if (origine && destinations.has(id)) {
      const it = reseau.itineraires.find((i) => i.origine === origine && i.destination === id)!;
      afficher(sim.formerItineraire(it.id));
      setOrigine(null);
      return;
    }
    sim.selection = { nature: 'signal', id };
    const s = reseau.signal.get(id)!;
    setOrigine(s.fonction === 'carre' && origine !== id ? id : null);
    setVue(sim.vue());
  };

  const nonTraites = vue.messages.filter((m) => !m.traite);
  // Un conducteur qui appelle passe avant tout : on bascule sur la radio.
  const enAttente = useRef(0);
  useEffect(() => {
    if (nonTraites.length > enAttente.current) setOnglet('radio');
    enAttente.current = nonTraites.length;
  }, [nonTraites.length]);
  const nouveaux = vue.messages.length - lus.current;
  useEffect(() => {
    if (onglet === 'radio') lus.current = vue.messages.length;
  }, [onglet, vue.messages.length]);

  const sel = vue.selection;
  const fautesCrit = vue.fautes.filter((f) => f.gravite === 'critique').length;

  return (
    <div className="poste">
      <header className="barre">
        <button className="petit" onClick={retour} aria-label="Retour">←</button>
        <div className="titre">
          <strong>{scenario.titre}</strong>
          <span className="doux">{babSillon.nom} — gare-école fictive</span>
        </div>
        <div className="horloge" aria-label="Heure">{hhmm(vue.horloge)}</div>
        <div className="vitesses" role="group" aria-label="Vitesse de simulation">
          <button className={vue.enMarche ? '' : 'primaire'} onClick={() => { sim.enMarche = !sim.enMarche; setVue(sim.vue()); }} disabled={vue.termine}>
            {vue.enMarche ? '❚❚' : '▶'}
          </button>
          <button className="petit" title="Accélération du temps" aria-label={`Accélération ×${acceleration}, toucher pour changer`}
            onClick={() => setAcceleration(({ 1: 4, 4: 8, 8: 16, 16: 1 } as Record<number, number>)[acceleration] ?? 1)}>×{acceleration}</button>
        </div>
        <div className={`note ${fautesCrit ? 'mauvaise' : ''}`} title="Note courante">{vue.score}<small>/100</small></div>
        <button className="petit" onClick={() => setBilan(sim.bilan())}>Terminer</button>
      </header>

      <div className="corps-poste">
        <main className="zone-tco">
          {guide && etapeCourante && (
            <section className="guide" aria-live="polite">
              <div className="guide-entete">
                <span>Étape {etape + 1} / {guide.length}</span>
                <strong>{etapeCourante.titre}</strong>
              </div>
              {etapeCourante.texte.split('\n').map((l, i) => <p key={i}>{l}</p>)}
              <div className="guide-actions">
                {etape > 0 && <button className="petit" onClick={() => setEtape(etape - 1)}>Précédent</button>}
                {!etapeCourante.condition && etape < guide.length - 1 && <button className="petit primaire" onClick={() => setEtape(etape + 1)}>Suivant</button>}
                {etapeCourante.condition && <span className="doux">À vous — l’étape se valide d’elle-même.</span>}
              </div>
            </section>
          )}
          <div className="cadre-tco scroll">
            <TCO
              reseau={reseau}
              vue={vue}
              origine={origine}
              destinations={destinations}
              surbrillance={etapeCourante?.surbrillance ?? []}
              onSignal={choisirSignal}
              onAiguille={(id) => { sim.selection = { nature: 'aiguille', id }; setOrigine(null); setVue(sim.vue()); setOnglet('mesures'); }}
              onZone={(id) => { sim.selection = { nature: 'zone', id }; setOrigine(null); setVue(sim.vue()); }}
              onTrain={(n) => { sim.selection = { nature: 'train', id: n }; setOrigine(null); setVue(sim.vue()); setOnglet('circulations'); }}
            />
          </div>
          {origine && (
            <div className="choix-dest">
              <span>Itinéraire depuis <strong>{reseau.signal.get(origine)!.label}</strong> :</span>
              {itinerairesOrigine.map((it) => (
                <button key={it.id} className="petit" onClick={() => { afficher(sim.formerItineraire(it.id)); setOrigine(null); }}>
                  → {it.destinationLabel}{it.devie ? ` · ${it.vitesse}` : ''}
                </button>
              ))}
              <button className="petit" onClick={() => setOrigine(null)}>Annuler</button>
            </div>
          )}
          {toast && (
            <div className={`toast ${toast.ok ? 'ok' : 'ko'}`} role="status">
              {toast.texte}{toast.ref && <small> — {toast.ref}</small>}
            </div>
          )}
          <Detail sim={sim} vue={vue} afficher={afficher} setPpca={setPpca} />
          <Legende />
        </main>

        <aside className="panneau-lateral">
          <nav className="onglets" role="tablist">
            {([
              ['radio', `Radio${nonTraites.length ? ` (${nonTraites.length})` : nouveaux > 0 && onglet !== 'radio' ? ' •' : ''}`],
              ['itineraires', 'Itinéraires'],
              ['mesures', 'Mesures'],
              ['circulations', 'Trains'],
              ['journal', 'Journal'],
            ] as [Onglet, string][]).map(([id, l]) => (
              <button key={id} role="tab" aria-selected={onglet === id} className={`onglet ${onglet === id ? 'actif' : ''} ${id === 'radio' && nonTraites.length ? 'alerte' : ''}`} onClick={() => setOnglet(id)}>{l}</button>
            ))}
          </nav>
          <div className="contenu-onglet">
            {onglet === 'radio' && <Radio sim={sim} vue={vue} afficher={afficher} />}
            {onglet === 'itineraires' && <Itineraires sim={sim} vue={vue} afficher={afficher} />}
            {onglet === 'mesures' && <Mesures sim={sim} vue={vue} afficher={afficher} ppca={ppca} setPpca={setPpca} />}
            {onglet === 'circulations' && <Circulations sim={sim} vue={vue} />}
            {onglet === 'journal' && <Journal vue={vue} />}
          </div>
        </aside>
      </div>

      {bilan && (
        <Debrief
          bilan={bilan}
          scenario={scenario}
          fermer={() => setBilan(null)}
          recommencer={() => { setEssai((e) => e + 1); setAcceleration(1); }}
          retour={retour}
          termine={vue.termine}
        />
      )}
      {sel.nature === null && null}
    </div>
  );
}

// ---------------------------------------------------------------------------

type Afficher = (r: { ok: boolean; message: string; reference?: string }) => void;

function Detail({ sim, vue, afficher, setPpca }: { sim: Simulation; vue: VueSimulation; afficher: Afficher; setPpca: (p: ResultatPPCA) => void }) {
  const sel = vue.selection;
  const r = sim.reseau;
  if (sel.nature === 'signal') {
    const s = r.signal.get(sel.id)!;
    const ind = vue.indications[s.id];
    const forme = vue.formes.find((f) => f.origine === s.id);
    const oeilletonAllume = s.oeilleton && ind?.nom.startsWith('Sémaphore');
    return (
      <section className="detail">
        <Panneau feux={ind?.feux ?? []} plaque={s.plaque} circulaire={s.ecranCirculaire} oeilleton={s.oeilleton} oeilletonAllume={oeilletonAllume} taille={130} />
        <div>
          <h3>{s.label} <span className="doux">— {s.fonction === 'carre' ? 'carré' : s.fonction === 'semaphore_bal' ? 'signal de B.A.L.' : 'avertissement'}, sens {s.sens === 'G2D' ? 'vers Kénitra' : 'vers Casablanca'}</span></h3>
          <p className="indication">{ind?.nom}{ind?.vitesseImposee ? ` · ${ind.vitesseImposee} km/h` : ''}</p>
          {ind?.conditionsFranchissement && <p className="doux">{ind.conditionsFranchissement}</p>}
          {s.fonction === 'carre' && (
            <div className="actions">
              {forme && <button className="petit" onClick={() => afficher(sim.detruireItineraire(forme.id))}>Détruire {forme.origine} → {forme.destinationLabel}</button>}
              <button className="petit" onClick={() => { const p = sim.verifierPPCA(s.id); setPpca(p); afficher({ ok: p.ok, message: `PPCA ${s.label} : ${p.ok ? 'conditions remplies' : 'conditions NON remplies — voir Mesures'}`, reference: 'S6A art. 203' }); }}>Vérifier PPCA</button>
            </div>
          )}
          {s.fonction === 'semaphore_bal' && <p className="doux">Signal automatique : il se commande par l’occupation des zones, pas par l’agent.</p>}
        </div>
      </section>
    );
  }
  if (sel.nature === 'aiguille') {
    const a = r.aiguille.get(sel.id)!;
    const e = vue.aiguilles[a.id];
    return (
      <section className="detail texte">
        <h3>{a.label} <span className="doux">— {e.position}, {e.mouvement ? 'en mouvement' : e.controle ? 'contrôlée' : 'SANS CONTRÔLE'}</span></h3>
        <p className="doux">
          Déviée : {a.vitesseDeviee} km/h · {e.enclenchee ? 'enclenchée par un itinéraire' : e.immobilisee ? 'immobilisée : zone isolée occupée' : 'libre'}
          {e.derangement && ' · EN DÉRANGEMENT'}{e.boulon && ` · boulon de calage posé (${e.boulon})`}
        </p>
        <div className="actions">
          <button className="petit" onClick={() => afficher(sim.manoeuvrerAiguille(a.id))}>Commander en {e.position === 'directe' ? 'déviée' : 'directe'}</button>
          <span className="doux">Mesures de dérangement : onglet Mesures.</span>
        </div>
      </section>
    );
  }
  if (sel.nature === 'zone') {
    const z = r.zone.get(sel.id)!;
    return (
      <section className="detail texte">
        <h3>{z.label} <span className="doux">— {vue.occupation[z.id] ? 'occupée' : 'libre'}{vue.trace[z.id] ? ', enclenchée' : ''}</span></h3>
        <p className="doux">Circuit de voie · {r.longueur(z.id)} m · {z.vitesse} km/h. Une lampe rouge ne prouve pas qu’un train est là, et l’absence de rouge ne prouve pas que la zone est libre (S6A art. 301).</p>
        <div className="actions">
          <button className="petit" onClick={() => afficher(sim.confirmerTrainComplet(z.id))}>Confirmer le dernier train complet</button>
          <button className="petit" onClick={() => afficher(sim.reconnaissanceZone(z.id))}>Reconnaissance sur le terrain</button>
        </div>
      </section>
    );
  }
  return (
    <section className="detail texte vide">
      <p className="doux">Touchez un carré pour former un itinéraire, une aiguille ou une zone pour agir dessus.</p>
    </section>
  );
}

function Legende() {
  return (
    <ul className="legende">
      <li><i style={{ background: 'var(--rail)' }} /> zone libre</li>
      <li><i style={{ background: 'var(--trace)' }} /> enclenchée par un itinéraire</li>
      <li><i style={{ background: 'var(--occ)' }} /> occupée</li>
      <li><i style={{ background: 'var(--train)' }} /> train</li>
      <li><i className="anneau" /> aiguille sans contrôle</li>
    </ul>
  );
}

function Radio({ sim, vue, afficher }: { sim: Simulation; vue: VueSimulation; afficher: Afficher }) {
  const msgs = [...vue.messages].reverse();
  if (!msgs.length) return <p className="doux">Aucun message. Les conducteurs arrêtés devant un carré fermé se font reconnaître ici.</p>;
  return (
    <ul className="radio">
      {msgs.map((m) => (
        <li key={m.id} className={m.traite ? 'traite' : 'actif'}>
          <div className="entete"><strong>{m.de}</strong><span className="doux">{hhmm(m.t, false)}</span></div>
          <p>{m.texte}</p>
          {!m.traite && m.reponses.length > 0 && (
            <div className="actions">
              {m.reponses.map((r) => (
                <button key={r.action} className="petit" onClick={() => afficher(sim.repondre(m.id, r.action as TypeAction | 'attendre'))}>{r.libelle}</button>
              ))}
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

function Itineraires({ sim, vue, afficher }: { sim: Simulation; vue: VueSimulation; afficher: Afficher }) {
  const r = sim.reseau;
  const origines = [...new Set(r.itineraires.map((i) => i.origine))];
  return (
    <div className="itineraires">
      <p className="doux">Tableau des itinéraires — l’annexe de la consigne d’établissement de cette gare-école.</p>
      {origines.map((o) => (
        <div key={o} className="groupe">
          <h4>{r.signal.get(o)!.label} <span className="doux">{r.signal.get(o)!.sens === 'G2D' ? 'vers Kénitra' : 'vers Casablanca'}</span></h4>
          {r.itineraires.filter((i) => i.origine === o).map((it) => {
            const f = vue.formes.find((x) => x.id === it.id);
            return (
              <div key={it.id} className={`ligne-it ${f ? 'forme' : ''}`}>
                <span className="num">{it.numero}</span>
                <span className="dest">→ {it.destinationLabel}<small className="doux"> {it.devie ? `dévié ${it.vitesse} · aig. ${it.aiguilles.filter((a) => a.position === 'deviee').map((a) => a.id).join(', ')}` : 'direct'}</small></span>
                {f ? (
                  <button className="petit" onClick={() => afficher(sim.detruireItineraire(it.id))} disabled={f.engage}>
                    {f.destruction !== null ? `${Math.ceil(f.destruction)} s` : f.engage ? 'parcouru' : 'Détruire'}
                  </button>
                ) : (
                  <button className="petit" onClick={() => afficher(sim.formerItineraire(it.id))}>Former</button>
                )}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

function Mesures({ sim, vue, afficher, ppca, setPpca }: { sim: Simulation; vue: VueSimulation; afficher: Afficher; ppca: ResultatPPCA | null; setPpca: (p: ResultatPPCA) => void }) {
  const sel = vue.selection;
  const r = sim.reseau;
  const a = sel.nature === 'aiguille' ? r.aiguille.get(sel.id)! : null;
  const pos: PositionAiguille[] = ['directe', 'deviee'];
  const actifs = vue.derangements.filter((d) => !d.releve);
  const dernier = ppca ?? vue.dernierPPCA;
  return (
    <div className="mesures">
      {actifs.length > 0 && (
        <div className="bloc alerte">
          <h4>Dérangements en cours</h4>
          {actifs.map((d) => <p key={d.id}>{hhmm(d.depuis, false)} — {d.libelle}</p>)}
        </div>
      )}

      <div className="bloc">
        <h4>Après tout dérangement <span className="doux">S6A art. 112-113</span></h4>
        <div className="actions">
          <button className="petit" onClick={() => afficher(sim.inscrireCarnet())}>Inscrire au carnet</button>
          <button className="petit" onClick={() => afficher(sim.aviser('signalisation'))}>Aviser Signalisation</button>
          <button className="petit" onClick={() => afficher(sim.aviser('voie'))}>Aviser Voie</button>
        </div>
        {vue.agents.length > 0 && <p className="doux">{vue.agents.map((x) => `Agent ${x.type} : ${x.surPlace ? 'sur place' : `attendu à ${hhmm(x.arrivee, false)}`}`).join(' · ')}</p>}
      </div>

      <div className="bloc">
        <h4>Voie unique <span className="doux">S5A</span></h4>
        <p className="doux">
          {vue.voieUnique.autorisationEnvoi ? 'Voie libre obtenue de Gare B.' : vue.voieUnique.demandeEnCours ? 'Demande en cours…' : 'Pas de voie libre en main.'}
          {vue.voieUnique.trainEnvoye && ` Train ${vue.voieUnique.trainEnvoye} engagé vers B.`}
          {vue.voieUnique.trainAttendu && ` Train ${vue.voieUnique.trainAttendu} attendu de B.`}
        </p>
        <div className="actions">
          <button className="petit" onClick={() => afficher(sim.demanderVoieLibre())}>Demander voie libre à Gare B</button>
          <button className="petit" onClick={() => afficher(sim.rendreVoieLibre())}>Rendre voie libre à Gare B</button>
        </div>
      </div>

      {a ? (
        <div className="bloc">
          <h4>{a.label} <span className="doux">S6A art. 218, 311</span></h4>
          <div className="actions">
            <button className="petit" onClick={() => afficher(sim.examinerAiguille(a.id))}>Examiner</button>
            {pos.map((p) => <button key={'m' + p} className="petit" onClick={() => afficher(sim.manoeuvreALaMain(a.id, p))}>À la main : {p}</button>)}
            {pos.map((p) => <button key={'b' + p} className="petit" onClick={() => afficher(sim.poserBoulonCalage(a.id, p))}>Boulon de calage : {p}</button>)}
            <button className="petit" onClick={() => afficher(sim.annulerVerrou(a.id))}>Annuler le verrou</button>
          </div>
        </div>
      ) : (
        <p className="doux">Sélectionnez une aiguille sur le TCO pour les mesures d’aiguille ; un carré pour vérifier le PPCA ; une zone pour la reconnaître.</p>
      )}

      {sel.nature === 'signal' && r.signal.get(sel.id)!.fonction === 'carre' && (
        <div className="actions">
          <button className="petit" onClick={() => { const p = sim.verifierPPCA(sel.id); setPpca(p); afficher({ ok: p.ok, message: `PPCA ${p.ok ? 'remplies' : 'NON remplies'}`, reference: 'S6A art. 203' }); }}>
            Vérifier PPCA de {r.signal.get(sel.id)!.label}
          </button>
        </div>
      )}

      {dernier && (
        <div className={`bloc ${dernier.ok ? '' : 'alerte'}`}>
          <h4>Dernier PPCA — {r.signal.get(dernier.signal)!.label}</h4>
          <ul className="ppca">
            {dernier.items.map((i, k) => (
              <li key={k} className={i.ok ? 'ok' : 'ko'}><strong>{i.code}</strong> {i.libelle}<br /><small>{i.detail}</small></li>
            ))}
          </ul>
        </div>
      )}

      {vue.enCours.length > 0 && (
        <div className="bloc">
          <h4>En cours sur le terrain</h4>
          {vue.enCours.map((e, i) => <p key={i} className="doux">{e.libelle} — fin vers {hhmm(e.fin, false)}</p>)}
        </div>
      )}
    </div>
  );
}

function Circulations({ sim, vue }: { sim: Simulation; vue: VueSimulation }) {
  const prevus = sim.scenario.trains.filter((h) => !vue.trains.some((t) => t.numero === h.numero) && !sim.trainSorti(h.numero));
  return (
    <div className="circulations">
      {vue.trains.map((t) => (
        <div key={t.uid} className={`train ${vue.selection.nature === 'train' && vue.selection.id === t.numero ? 'choisi' : ''}`}>
          <div className="entete"><strong>{t.numero}</strong><span>{Math.round(t.vitesse)} km/h</span></div>
          <p>{t.designation} — vers {t.destination}</p>
          <p className="doux">{t.situation}{t.retard > 180 ? ` · retard ${Math.round(t.retard / 60)} min` : ''}</p>
        </div>
      ))}
      {prevus.length > 0 && <h4>À venir</h4>}
      {prevus.map((h) => {
        const lim = babSillon.limites.find((l) => l.id === h.entree)!;
        return (
          <div key={h.numero} className="train prevu">
            <div className="entete"><strong>{h.numero}</strong><span className="doux">{hhmm(sim.scenario.heureDebut + h.heureEntree, false)}</span></div>
            <p>{h.designation} — entre côté {lim.destination}{h.voiePrevue ? `, voie prévue ${h.voiePrevue}` : ''}</p>
            <p className="doux">{h.arret ? `arrêt, départ ${hhmm(sim.scenario.heureDebut + h.arret.depart, false)}` : `sans arrêt, passage ${hhmm(sim.scenario.heureDebut + (h.passage ?? 0), false)}`}</p>
          </div>
        );
      })}
    </div>
  );
}

function Journal({ vue }: { vue: VueSimulation }) {
  return (
    <ul className="journal">
      {[...vue.journal].reverse().slice(0, 120).map((e, i) => (
        <li key={i} className={`j-${e.nature}`}><span className="doux">{hhmm(e.t, false)}</span> {e.message}{e.reference && <small className="doux"> — {e.reference}</small>}</li>
      ))}
    </ul>
  );
}

function Debrief({ bilan, scenario, fermer, recommencer, retour, termine }: { bilan: Bilan; scenario: Scenario; fermer: () => void; recommencer: () => void; retour: () => void; termine: boolean }) {
  const ordre = { critique: 0, faute: 1, remarque: 2 } as const;
  const fautes = [...bilan.fautes].sort((a, b) => ordre[a.gravite] - ordre[b.gravite]);
  const lecon = scenario.niveau === 'lecon';
  return (
    <div className="voile" role="dialog" aria-modal="true" aria-label="Bilan">
      <div className="bilan">
        <div className={`verdict ${bilan.reussi ? 'reussi' : 'echec'}`}>
          <span>{lecon ? 'Leçon terminée' : bilan.reussi ? 'Réussi' : 'À reprendre'}</span>
          <strong>{bilan.score}<small>/100</small></strong>
        </div>
        <h2>{scenario.titre}</h2>
        {fautes.length === 0 ? (
          <p>Aucune faute relevée. {lecon ? '' : 'Le service a été assuré dans les règles.'}</p>
        ) : (
          <ol className="fautes">
            {fautes.map((f, i) => (
              <li key={i} className={f.gravite}>
                <div><span className="badge">{f.gravite === 'critique' ? 'Sécurité' : f.gravite === 'faute' ? 'Faute' : 'Remarque'}</span> {f.libelle}</div>
                <small className="doux">{f.reference}</small>
                {f.explication && <p>{f.explication}</p>}
              </li>
            ))}
          </ol>
        )}
        {bilan.ponctualite.length > 0 && (
          <div className="ponctualite">
            <h4>Ponctualité</h4>
            {bilan.ponctualite.map((p) => (
              <div key={p.numero} className="barre-retard">
                <span>{p.numero}</span>
                <div><i style={{ width: `${Math.min(100, (p.retard / 900) * 100)}%`, background: p.retard > 180 ? 'var(--occ)' : 'var(--ok)' }} /></div>
                <span>{p.sorti ? (p.retard > 0 ? `+${Math.round(p.retard / 60)} min` : 'à l’heure') : 'non acheminé'}</span>
              </div>
            ))}
          </div>
        )}
        <div className="actions">
          {!termine && <button onClick={fermer}>Reprendre</button>}
          <button className="primaire" onClick={recommencer}>Recommencer</button>
          <button onClick={retour}>Menu</button>
        </div>
      </div>
    </div>
  );
}
