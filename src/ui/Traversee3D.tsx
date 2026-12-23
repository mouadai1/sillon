import { useEffect, useRef, useState, type ReactNode } from 'react';
import './aiguillage.css';
import { FICHES, type Composant, type Fiche } from './adv/catalogue';
import type { SceneT, TypeTraversee, VueT } from './adv/traversee';
import type { Bilan } from './adv/degats';
import BilanDeraillement from './BilanDeraillement';

const TITRES: Record<TypeTraversee, [string, string]> = {
  TO: ['Traversée oblique', 'deux voies qui se coupent, sans communication'],
  TJS: ['Traversée-jonction simple', 'une jonction : de A vers B'],
  TJD: ['Traversée-jonction double', 'deux jonctions, quatre itinéraires'],
};
const VUES: { id: VueT; nom: string; jonction?: boolean }[] = [
  { id: 'ensemble', nom: 'Ensemble' },
  { id: 'obtus', nom: 'Cœur de traversée' },
  { id: 'aigu', nom: 'Cœur de croisement' },
  { id: 'ouest', nom: 'Aiguilles ouest', jonction: true },
  { id: 'est', nom: 'Aiguilles est', jonction: true },
];

export default function Traversee3D({ type, retour, selecteur }: { type: TypeTraversee; retour: () => void; selecteur: ReactNode }) {
  const hote = useRef<HTMLDivElement>(null);
  const api = useRef<SceneT | null>(null);
  const [etat, setEtat] = useState({ W: 0, E: 0, occupe: false });
  const [message, setMessage] = useState<{ t: string; grave: boolean } | null>(null);
  const [train, setTrain] = useState(false);
  const [piece, setPiece] = useState<{ nom: string; c: Composant } | null>(null);
  const [vue, setVue] = useState<VueT>('ensemble');
  const [noms, setNoms] = useState(false);
  const [ralenti, setRalenti] = useState(false);
  const [bilan, setBilan] = useState<Bilan | null>(null);
  const [sansWebGL, setSansWebGL] = useState(false);
  const [panneau, setPanneau] = useState(() => window.matchMedia('(min-width: 900px)').matches);

  useEffect(() => {
    const el = hote.current!;
    let detruit = false;
    let scene: SceneT | null = null;
    import('./adv/traversee').then(({ creerTraversee }) => {
      if (detruit) return;
      try {
        scene = creerTraversee(el, type, {
          etat: setEtat,
          piece: (nom, c) => setPiece({ nom, c }),
          message: (t, grave = false) => setMessage(t ? { t, grave } : null),
          train: setTrain,
          bilan: (b) => { setBilan(b); if (b) setPanneau(true); },
        });
        api.current = scene;
      } catch (e) {
        console.error(e);
        setSansWebGL(true);
      }
    });
    return () => {
      detruit = true;
      scene?.detruire();
      api.current = null;
    };
  }, [type]);

  const jonctions = type !== 'TO';
  const occupe = etat.occupe || train || sansWebGL || !!bilan;
  const W = Math.round(etat.W);
  const E = Math.round(etat.E);
  // Itinéraire établi depuis l’ouest, pour chaque voie
  const depuisA = type === 'TO' ? 'A → A' : W ? (E ? 'A → B (talonnerait l’est)' : 'A → B') : type === 'TJD' && E ? 'A → A (talonnerait l’est)' : 'A → A';
  const depuisB = type === 'TO' ? 'B → B' : type === 'TJD' && !W ? (E ? 'B → A' : 'B → A (talonnerait l’est)') : E ? 'B → B' : 'B → B (talonnerait l’est)';
  const fiche: Fiche = FICHES[piece?.c ?? 'traversee'];
  const routes: ['A' | 'B', 'A' | 'B'][] = type === 'TJD' ? [['A', 'A'], ['A', 'B'], ['B', 'A'], ['B', 'B']] : type === 'TJS' ? [['A', 'A'], ['A', 'B'], ['B', 'B']] : [];
  const choisirVue = (v: VueT) => { setVue(v); api.current?.vue(v); };
  const etatCote = (v: number, cote: 'W' | 'E') => {
    if (type === 'TJS') return cote === 'W' ? (v ? 'aiguillage A vers la jonction' : 'aiguillage A en voie directe') : (v ? 'aiguillage B en voie directe' : 'aiguillage B vers la jonction');
    return cote === 'W' ? (v ? 'A vers la jonction 1, B direct' : 'A direct, B vers la jonction 2') : (v ? 'A vers la jonction 2, B direct' : 'A direct, B vers la jonction 1');
  };

  return (
    <div className={`adv ${panneau ? 'panneau-ouvert' : ''}`}>
      <div className="adv-scene" ref={hote}>
        {sansWebGL && (
          <div className="sans-webgl">
            <strong>La vue 3D ne peut pas s’afficher sur cet appareil.</strong>
            <p>Ce navigateur n’a pas accès à WebGL. Ouvrez le lien dans Chrome ou Safari. Les fiches restent consultables.</p>
          </div>
        )}
      </div>

      <header className="adv-haut">
        <button className="adv-menu" onClick={retour} aria-label="Retour à l’accueil">←</button>
        {selecteur}
        <span className="adv-sous-titre">{TITRES[type][1]} · angle exagéré</span>
        <div className="adv-etat" aria-live="polite">
          <span className="pastille">Depuis A : <strong>{depuisA}</strong></span>
          <span className="pastille">Depuis B : <strong>{depuisB}</strong></span>
        </div>
      </header>

      {message && (
        <div className={`adv-toast ${message.grave ? 'grave' : ''}`} role="status">
          <span>{message.t}</span>
          <button className="fermer" onClick={() => setMessage(null)} aria-label="Fermer le message">×</button>
        </div>
      )}

      <div className="adv-bas">
        <div className="adv-actions">
          {jonctions && (
            <select className="adv-select itin" value="" onChange={(e) => { const [de, vers] = e.target.value.split('') as ['A' | 'B', 'A' | 'B']; if (de) api.current?.itineraire(de, vers); }} disabled={occupe} aria-label="Établir un itinéraire">
              <option value="">Itinéraire…</option>
              {routes.map(([de, vers]) => <option key={de + vers} value={de + vers}>De {de} vers {vers}</option>)}
            </select>
          )}
          <select className="adv-select itin train" value="" onChange={(e) => { const v = e.target.value; if (v) api.current?.jouerTrain(v === 'S' ? 'A' : (v as 'A' | 'B'), v === 'S'); }} disabled={occupe} aria-label="Faire passer un train">
            <option value="">▶ Train…</option>
            <option value="A">Train sur la voie A</option>
            <option value="B">Train sur la voie B</option>
            {jonctions && <option value="S">Manœuvre sous le train (déraillement)</option>}
          </select>
        </div>
        <nav className="adv-vues" aria-label="Vues">
          <select className="adv-select petit" value={vue} onChange={(e) => choisirVue(e.target.value as VueT)} disabled={sansWebGL} aria-label="Point de vue">
            {VUES.filter((v) => jonctions || !v.jonction).map((v) => <option key={v.id} value={v.id}>Vue : {v.nom}</option>)}
          </select>
          <button className={`puce ${ralenti ? 'actif' : ''}`} onClick={() => { api.current?.ralenti(!ralenti); setRalenti(!ralenti); }} disabled={sansWebGL} aria-pressed={ralenti}>Ralenti</button>
          <button className={`puce ${noms ? 'actif' : ''}`} onClick={() => { api.current?.noms(!noms); setNoms(!noms); }} disabled={sansWebGL} aria-pressed={noms}>Noms</button>
        </nav>
      </div>

      <aside className="adv-panneau" aria-label="Informations">
        <div className="adv-onglets" role="tablist">
          <button role="tab" aria-selected={panneau} className={panneau ? 'actif' : ''} onClick={() => setPanneau(true)}>Appareil et pièces</button>
          <button className="replier" onClick={() => setPanneau(!panneau)} aria-label={panneau ? 'Replier le panneau' : 'Déplier le panneau'}>{panneau ? '▾' : '▴'}</button>
        </div>
        {panneau && (
          <div className="adv-contenu">
            {jonctions && (
              <dl className="etat-liste">
                <dt>Côté ouest</dt>
                <dd>{etatCote(W, 'W')} <button className="puce" onClick={() => api.current?.manoeuvrer('W')} disabled={occupe}>Manœuvrer</button></dd>
                <dt>Côté est</dt>
                <dd>{etatCote(E, 'E')} <button className="puce" onClick={() => api.current?.manoeuvrer('E')} disabled={occupe}>Manœuvrer</button></dd>
              </dl>
            )}
            {bilan && (
              <>
                <BilanDeraillement bilan={bilan} voir={() => api.current?.voirPointDeMontee()} />
                <button className="puce" onClick={() => api.current?.reparer()}>Relever le train et remettre en état</button>
              </>
            )}
            <p className="doux petit-texte">Touchez une pièce pour la nommer ; « Noms » nomme tout autour du point regardé. {jonctions && 'Touchez un mécanisme pour manœuvrer son côté. '}Le liseré vert montre les itinéraires établis depuis l’ouest.</p>
            <div className="fiche fiche-choisie">
              {piece && <p className="piece-touchee">Pièce touchée : <strong>{piece.nom}</strong></p>}
              <h4>{fiche.nom}</h4>
              <p>{fiche.texte}</p>
              {fiche.ref && <small className="doux">{fiche.ref}</small>}
            </div>
            {piece && piece.c !== 'traversee' && (
              <button className="puce" onClick={() => setPiece(null)}>Fiche de l’appareil</button>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}
