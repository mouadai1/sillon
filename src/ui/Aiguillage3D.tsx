import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import './aiguillage.css';
import {
  analyser, COMMANDES, CONFIG_DEFAUT, CONTROLEURS, dynamique, enclenchementDe, FAMILLES, FICHES, geometrie, mecaInitiale, presents, regler, TALONS,
  TANGENTE_DEFAUT, tangente, TANGENTES, VERROUS, type Choix, type Composant, type Config, type Fiche, type Meca, type Phase,
} from './adv/catalogue';
import type { Bilan, Passage, SceneAPI, Vue } from './adv/scene';
import BilanDeraillement from './BilanDeraillement';
import type { TypeTraversee } from './adv/traversee';

const Traversee3D = lazy(() => import('./Traversee3D'));
type Appareil = 'BS' | TypeTraversee;
const APPAREILS: { id: Appareil; nom: string }[] = [
  { id: 'BS', nom: 'Branchement simple' },
  { id: 'TO', nom: 'Traversée oblique' },
  { id: 'TJS', nom: 'Traversée-jonction simple' },
  { id: 'TJD', nom: 'Traversée-jonction double' },
];

export default function Aiguillage3D({ retour }: { retour: () => void }) {
  const [appareil, setAppareil] = useState<Appareil>(() => {
    const h = typeof location !== 'undefined' ? location.hash.split('/')[1]?.toUpperCase() : '';
    return (APPAREILS.some((a) => a.id === h) ? h : 'BS') as Appareil;
  });
  const choisir = (a: Appareil) => {
    setAppareil(a);
    try { history.replaceState(null, '', a === 'BS' ? '#aiguillage-3d' : `#aiguillage-3d/${a.toLowerCase()}`); } catch { /* aperçu */ }
  };
  const selecteur = (
    <select className="adv-select" value={appareil} onChange={(e) => choisir(e.target.value as Appareil)} aria-label="Appareil de voie">
      {APPAREILS.map((a) => <option key={a.id} value={a.id}>{a.nom}</option>)}
    </select>
  );
  if (appareil === 'BS') return <Branchement retour={retour} selecteur={selecteur} />;
  return (
    <Suspense fallback={<div className="adv" />}>
      <Traversee3D key={appareil} type={appareil} retour={retour} selecteur={selecteur} />
    </Suspense>
  );
}

const VUES: { id: Vue; nom: string }[] = [
  { id: 'ensemble', nom: 'Ensemble' },
  { id: 'pointe', nom: 'Pointe' },
  { id: 'verrou', nom: 'Verrou' },
  { id: 'commande', nom: 'Commande' },
  { id: 'controleur', nom: 'Contrôleur' },
  { id: 'coupe', nom: 'Coupe' },
  { id: 'coeur', nom: 'Cœur' },
];
type Onglet = 'equipement' | 'etat' | 'train' | 'enclenchement' | 'pieces';
const ONGLETS: { id: Onglet; nom: string }[] = [
  { id: 'equipement', nom: 'Équipement' },
  { id: 'etat', nom: 'État' },
  { id: 'train', nom: 'Train' },
  { id: 'enclenchement', nom: 'Enclenchement' },
  { id: 'pieces', nom: 'Pièces' },
];
const NOMS_CLES: Record<keyof Config, string> = { commande: 'la commande', verrou: 'le verrouillage', controleur: 'le contrôleur', talon: 'la talonnabilité' };

function Rangee<T extends string>({ titre, choix, valeur, changer, bloque }: { titre: string; choix: Choix<T>[]; valeur: T; changer: (v: T) => void; bloque?: boolean }) {
  return (
    <div className="rangee">
      <span className="rangee-titre">{titre}</span>
      <div className="puces" role="radiogroup" aria-label={titre}>
        {choix.map((c) => (
          <button key={c.id} role="radio" aria-checked={valeur === c.id} className={`puce ${valeur === c.id ? 'actif' : ''}`} onClick={() => changer(c.id)} disabled={bloque}>
            {c.court}
          </button>
        ))}
      </div>
    </div>
  );
}

const grand = () => typeof window !== 'undefined' && window.matchMedia('(min-width: 900px)').matches;

function Branchement({ retour, selecteur }: { retour: () => void; selecteur: ReactNode }) {
  const hote = useRef<HTMLDivElement>(null);
  const api = useRef<SceneAPI | null>(null);
  const [config, setConfig] = useState<Config>(CONFIG_DEFAUT);
  const [meca, setMeca] = useState<Meca>(() => mecaInitiale(CONFIG_DEFAUT));
  const [phases, setPhases] = useState<Phase[] | null>(null);
  const [phase, setPhase] = useState(0);
  const [dernieres, setDernieres] = useState<Phase[]>([]);
  const [message, setMessage] = useState<{ t: string; grave: boolean } | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [occupe, setOccupe] = useState(false);
  const [choisi, setChoisi] = useState<Composant>('aiguille');
  const [ecorche, setEcorche] = useState(false);
  const [ralenti, setRalenti] = useState(false);
  const [vue, setVue] = useState<Vue>('ensemble');
  const [boulon, setBoulon] = useState(false);
  const [sansWebGL, setSansWebGL] = useState(false);
  const [trainEnCours, setTrainEnCours] = useState(false);
  const [deraille, setDeraille] = useState(false);
  const [bilan, setBilan] = useState<Bilan | null>(null);
  const [kmh, setKmh] = useState(30);
  const [enclenche, setEnclenche] = useState(true);
  const [signalOuvert, setSignalOuvert] = useState(false);
  const [onglet, setOnglet] = useState<Onglet>('equipement');
  const [noms, setNoms] = useState(false);
  const [piece, setPiece] = useState<string | null>(null);
  const [typeAig, setTypeAig] = useState<'flexibles' | 'articulees'>('flexibles');
  const [panneau, setPanneau] = useState(grand);
  const [tgId, setTgId] = useState(TANGENTE_DEFAUT);
  const reprise = useRef({ config, kmh, enclenche, typeAig });
  reprise.current = { config, kmh, enclenche, typeAig };
  const panneauRef = useRef(panneau);
  panneauRef.current = panneau;

  useEffect(() => {
    const el = hote.current!;
    let detruit = false;
    let scene: SceneAPI | null = null;
    import('./adv/scene').then(({ creerScene }) => {
      if (detruit) return;
      try {
        scene = creerScene(el, {
          meca: (m, ph, i) => {
            setMeca(m);
            setPhases(ph);
            setPhase(i);
            if (ph) setDernieres(ph);
          },
          choisir: (c) => {
            setChoisi(c);
            setPiece(null);
            if (panneauRef.current) setOnglet('pieces');
          },
          message: (t, grave = false) => setMessage(t ? { t, grave } : null),
          occupe: setOccupe,
          vue: setVue,
          piece: setPiece,
          signal: setSignalOuvert,
          train: setTrainEnCours,
          deraille: setDeraille,
          bilan: (b) => {
            setBilan(b);
            if (b) { setOnglet('train'); setPanneau(true); }
          },
        }, reprise.current.config, tgId);
        api.current = scene;
        // La scène est reconstruite quand la tangente change : on lui redonne les réglages en cours.
        const r = reprise.current;
        scene.vitesseTrain(r.kmh);
        scene.enclenchement(r.enclenche);
        if (r.typeAig === 'articulees') scene.aiguilles('articulees');
        setMeca(mecaInitiale(r.config));
        setBilan(null);
        setDeraille(false);
        setTrainEnCours(false);
        scene.surligner('aiguille');
      } catch (e) {
        // Pas de WebGL : les réglages, l’état et les fiches restent utilisables.
        console.error(e);
        setSansWebGL(true);
      }
    });
    return () => {
      detruit = true;
      scene?.detruire();
      api.current = null;
    };
  }, [tgId]);

  useEffect(() => { api.current?.surligner(choisi); }, [choisi]);

  const a = useMemo(() => analyser(config, meca), [config, meca]);
  const p = useMemo(() => presents(config), [config]);
  const encl = useMemo(() => enclenchementDe(config), [config]);

  const changer = <K extends keyof Config>(cle: K, valeur: Config[K]) => {
    if (occupe || trainEnCours) return;
    const { config: c, ajuste } = regler(config, cle, valeur);
    setConfig(c);
    setNote(ajuste.length ? `Pour rester réaliste, ${ajuste.map((k) => NOMS_CLES[k]).join(' et ')} ${ajuste.length > 1 ? 'ont été adaptés' : 'a été adapté(e)'}.` : null);
    setMessage(null);
    setDernieres([]);
    if (api.current) api.current.configurer(c);
    else setMeca(mecaInitiale(c));
    if (!presents(c).has(choisi)) setChoisi('aiguille');
  };
  const choisirVue = (v: Vue) => {
    setVue(v);
    api.current?.vue(v);
    if (v !== 'ensemble' && v !== 'coeur' && v !== 'coupe') setEcorche(true);
  };
  const basculerEcorche = () => { api.current?.ecorche(!ecorche); setEcorche(!ecorche); };
  const basculerRalenti = () => { api.current?.ralenti(!ralenti); setRalenti(!ralenti); };
  const basculerNoms = () => { api.current?.noms(!noms); setNoms(!noms); };
  const choisirAiguilles = (t: 'flexibles' | 'articulees') => { setTypeAig(t); api.current?.aiguilles(t); };
  const poserBoulon = (b: boolean) => { setBoulon(b); api.current?.boulon(b); };
  const jouerTrain = (x: Passage | 'sous-train') => {
    api.current?.jouerTrain(x);
    if (!grand()) setPanneau(false);
  };
  const choisirKmh = (v: number) => { setKmh(v); api.current?.vitesseTrain(v); };
  const basculerEnclenche = (b: boolean) => { setEnclenche(b); api.current?.enclenchement(b); };
  const zoomer = (c: Composant) => {
    setVue('ensemble');
    api.current?.zoomer(c);
    setEcorche(true);
    if (!grand()) setPanneau(false);
  };
  const ouvrirOnglet = (o: Onglet) => {
    if (panneau && onglet === o && !grand()) setPanneau(false);
    else { setOnglet(o); setPanneau(true); }
  };

  const fiche: Fiche = FICHES[choisi];
  const vers = a.appliquee === 'D' ? 'voie directe' : 'voie déviée';
  const listePhases = phases ?? dernieres;
  const phaseCourante = phases ? phases[phase] : null;
  const desactive = occupe || sansWebGL || trainEnCours;
  const etatControle = a.controle === null ? 'Pas de contrôle à distance' : a.controle ? 'Contrôle obtenu' : 'SANS CONTRÔLE';
  const classeControle = a.controle === null ? 'neutre' : a.controle ? 'ok' : 'ko';
  const caseEnclenche = (
    <label className="case">
      <input type="checkbox" checked={enclenche} onChange={(e) => basculerEnclenche(e.target.checked)} disabled={sansWebGL} />
      Enclenchement d’approche et de transit en service
    </label>
  );

  return (
    <div className={`adv ${panneau ? 'panneau-ouvert' : ''}`}>
      <div className="adv-scene" ref={hote}>
        {sansWebGL && (
          <div className="sans-webgl">
            <strong>La vue 3D ne peut pas s’afficher sur cet appareil.</strong>
            <p>Ce navigateur n’a pas accès à WebGL (appareil ancien, mode économie d’énergie, ou navigateur intégré à une application). Ouvrez le lien dans Chrome ou Safari. Les réglages, l’état de l’aiguille et les fiches restent consultables.</p>
          </div>
        )}
      </div>

      <header className="adv-haut">
        <button className="adv-menu" onClick={retour} aria-label="Retour à l’accueil">←</button>
        {selecteur}
        <span className="adv-sous-titre">déviation à gauche · {tangente(tgId).nom} · ouverture des lames exagérée</span>
        <div className="adv-etat" aria-live="polite">
          <span className="pastille">Aiguille <strong>{a.position}</strong></span>
          <span className={`pastille ${classeControle}`}>{etatControle}</span>
          <span className={`pastille ${signalOuvert ? 'ok' : 'rouge'}`}>{signalOuvert ? 'Signal ouvert' : 'Carré fermé'}</span>
          {phaseCourante && <span className="pastille phase">{phaseCourante.nom}</span>}
        </div>
      </header>

      {message && (
        <div className={`adv-toast ${message.grave ? 'grave' : ''}`} role="status">
          <span>{message.t}</span>
          <button className="fermer" onClick={() => setMessage(null)} aria-label="Fermer le message">×</button>
        </div>
      )}
      {vue === 'coupe' && (
        <div className="adv-legende">
          <strong>Coupe au droit d’un coussinet de glissement</strong>
          <span>Le patin de la lame glisse sur la plaque du coussinet, jamais sur la traverse. Appliquée, son champignon se loge contre celui de la contre-aiguille et son âme s’appuie sur les butées : l’effort de la roue passe dans la contre-aiguille. De l’autre côté, le boudin passe dans l’ornière, entre lame ouverte et contre-aiguille.</span>
        </div>
      )}

      <div className="adv-bas">
        <div className="adv-actions">
          <button className="adv-manoeuvre" onClick={() => api.current?.manoeuvrer()} disabled={occupe || sansWebGL}>
            {trainEnCours ? 'Manœuvrer sous le train' : <>Manœuvrer <small>vers la {vers}</small></>}
          </button>
          <button className={`adv-rond ${signalOuvert ? 'vert' : 'rouge'}`} onClick={() => api.current?.signal()} disabled={desactive}>
            Signal <small>{signalOuvert ? 'fermer' : 'ouvrir'}</small>
          </button>
          {config.verrou === 'tringle1960' && (
            <button className="adv-rond" onClick={() => api.current?.verrou()} disabled={desactive}>{meca.lang > 0.5 ? 'Retirer le verrou' : 'Lancer le verrou'}</button>
          )}
          {!trainEnCours && (
            <button className="adv-rond train" onClick={() => ouvrirOnglet('train')} disabled={sansWebGL}>▶ Trains</button>
          )}
        </div>
        <nav className="adv-vues" aria-label="Vues">
          <select className="adv-select petit" value={vue} onChange={(e) => choisirVue(e.target.value as Vue)} disabled={sansWebGL} aria-label="Point de vue">
            {VUES.map((v) => <option key={v.id} value={v.id}>Vue : {v.nom}</option>)}
          </select>
          <button className={`puce ${noms ? 'actif' : ''}`} onClick={basculerNoms} disabled={sansWebGL} aria-pressed={noms}>Noms</button>
          <details className="adv-plus">
            <summary className="puce">Plus</summary>
            <div className="adv-plus-menu">
              <button className={`puce ${ecorche ? 'actif' : ''}`} onClick={basculerEcorche} disabled={sansWebGL} aria-pressed={ecorche}>Écorché</button>
              <button className={`puce ${ralenti ? 'actif' : ''}`} onClick={basculerRalenti} disabled={sansWebGL} aria-pressed={ralenti}>Ralenti</button>
              {config.commande === 'moteur' && (
                <button className="puce" onClick={() => api.current?.manoeuvrer(true)} disabled={desactive}>Manœuvre à la manivelle</button>
              )}
            </div>
          </details>
        </nav>
      </div>

      <aside className="adv-panneau" aria-label="Réglages et informations">
        <div className="adv-onglets" role="tablist">
          {ONGLETS.map((o) => (
            <button key={o.id} role="tab" aria-selected={panneau && onglet === o.id} className={panneau && onglet === o.id ? 'actif' : ''} onClick={() => ouvrirOnglet(o.id)}>{o.nom}</button>
          ))}
          <button className="replier" onClick={() => setPanneau(!panneau)} aria-label={panneau ? 'Replier le panneau' : 'Déplier le panneau'}>{panneau ? '▾' : '▴'}</button>
        </div>
        {panneau && (
          <div className="adv-contenu">
            {onglet === 'equipement' && (
              <>
                <Rangee titre="Commande" choix={COMMANDES} valeur={config.commande} changer={(v) => changer('commande', v)} bloque={occupe || trainEnCours} />
                <Rangee titre="Verrouillage" choix={VERROUS} valeur={config.verrou} changer={(v) => changer('verrou', v)} bloque={occupe || trainEnCours} />
                <Rangee titre="Contrôleur" choix={CONTROLEURS} valeur={config.controleur} changer={(v) => changer('controleur', v)} bloque={occupe || trainEnCours} />
                <Rangee titre="Talonnage" choix={TALONS} valeur={config.talon} changer={(v) => changer('talon', v)} bloque={occupe || trainEnCours} />
                <Rangee titre="Tangente" choix={TANGENTES.map((t) => ({ id: t.id, nom: t.nom, court: `${t.nom} · ${t.vDeviee} km/h`, texte: t.note }))} valeur={tgId} changer={setTgId} bloque={occupe || trainEnCours} />
                <FicheTangente id={tgId} />
                <Rangee titre="Aiguilles" choix={[
                  { id: 'flexibles', nom: 'Flexibles à talon encastré', court: 'Flexibles, talon encastré', texte: '' },
                  { id: 'articulees', nom: 'Articulées', court: 'Articulées (pattes d’articulation)', texte: '' },
                ]} valeur={typeAig} changer={choisirAiguilles} bloque={occupe || trainEnCours} />
                <p className="doux petit-texte">Les aiguilles flexibles à talon encastré sont les plus utilisées : la lame fléchit, son talon est tenu par des entretoises. L’aiguille articulée pivote sur ses pattes d’articulation.</p>
                {note && <p className="note-aig">{note}</p>}
                {[COMMANDES.find((c) => c.id === config.commande)!, VERROUS.find((c) => c.id === config.verrou)!,
                  CONTROLEURS.find((c) => c.id === config.controleur)!, TALONS.find((c) => c.id === config.talon)!].map((c) => (
                  <details className="fiche" key={c.nom}>
                    <summary>{c.nom}</summary>
                    <p>{c.texte}</p>
                    {c.ref && <small className="doux">{c.ref}</small>}
                  </details>
                ))}
              </>
            )}

            {onglet === 'etat' && (
              <>
                <dl className="etat-liste">
                  <dt>Position</dt>
                  <dd><strong>{a.position}</strong> <span className="doux">(regardée par la pointe)</span></dd>
                  <dt>Direction</dt>
                  <dd>{a.direction}</dd>
                  <dt>Lame gauche</dt>
                  <dd>{a.ecartG <= 1 ? 'appliquée' : `ouverte — ${a.ecartG} mm à la 1re tringle`}</dd>
                  <dt>Lame droite</dt>
                  <dd>{a.ecartD <= 1 ? 'appliquée' : `ouverte — ${a.ecartD} mm à la 1re tringle`}</dd>
                  <dt>Tenue par</dt>
                  <dd>{a.tenue.length ? <ul>{a.tenue.map((t) => <li key={t}>{t}</li>)}</ul> : '—'}{signalOuvert && <p className="encl-note">+ {encl.nom} : signal ouvert</p>}</dd>
                  <dt>Contrôle</dt>
                  <dd>
                    <span className={classeControle}>{etatControle}</span>
                    {a.contacts.length > 0 && (
                      <table className="contacts">
                        <tbody>
                          {a.contacts.map((k) => (
                            <tr key={k.nom}>
                              <td><span className={`voyant ${k.etabli ? 'on' : ''}`} aria-hidden="true" /> {k.nom}<small className="doux">{k.aide}</small></td>
                              <td className={k.etabli ? 'etabli' : ''}>{k.etabli ? 'établi' : 'ouvert'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                    {a.controle === null && <p className="doux petit-texte">S’assurer que l’aiguille a obéi : à pied d’œuvre par observation directe ; à distance sans contrôle, si l’on n’a constaté ni résistance ni facilité anormales (S6A art. 210).</p>}
                  </dd>
                  <dt>En pointe</dt>
                  <dd>{a.vitessePointe}</dd>
                </dl>
                {listePhases.length > 0 && (
                  <>
                    <h4 className="sous-titre">Déroulement de la manœuvre</h4>
                    <ol className="phases">
                      {listePhases.map((ph, i) => (
                        <li key={ph.nom} className={phases ? (i === phase ? 'actif' : i < phase ? 'fait' : '') : 'fait'}>
                          <strong>{ph.nom}</strong>
                          <p>{ph.detail}</p>
                        </li>
                      ))}
                    </ol>
                  </>
                )}
              </>
            )}

            {onglet === 'train' && (
              <>
                <div className="rangee">
                  <span className="rangee-titre">Vitesse</span>
                  <div className="puces" role="radiogroup" aria-label="Vitesse du train">
                    {[30, 40, 60, 80, 100, 130, 160, 230].map((v) => (
                      <button key={v} role="radio" aria-checked={kmh === v} className={`puce ${kmh === v ? 'actif' : ''}`} onClick={() => choisirKmh(v)} disabled={trainEnCours}>{v} km/h</button>
                    ))}
                  </div>
                </div>
                <Prevision id={tgId} kmh={kmh} deviee={a.appliquee === 'D'} />
                {caseEnclenche}
                <div className="jeu">
                  <button onClick={() => jouerTrain('pointe')} disabled={desactive}><b>▶ En pointe</b><span>la lame appliquée guide les roues ; au-delà de 40 km/h, essayez sans verrou</span></button>
                  <button onClick={() => jouerTrain('talon')} disabled={desactive}><b>▶ En talon</b><span>aiguille bien disposée : les roues suivent la continuité</span></button>
                  <button onClick={() => jouerTrain('talonnage')} disabled={desactive}><b>▶ Talonnage</b><span>aiguille mal disposée : comparez non talonnable, TNR et TR</span></button>
                  <button onClick={() => jouerTrain('sous-train')} disabled={desactive}><b>▶ Manœuvre sous le train</b><span>avec puis sans enclenchement</span></button>
                </div>
                <p className="doux petit-texte">Le temps est ralenti (environ ×2) ; le bouton Ralenti le ralentit encore. Pendant le passage, le bouton Manœuvrer reste actif.</p>
                <label className="case">
                  <input type="checkbox" checked={boulon} onChange={(e) => poserBoulon(e.target.checked)} disabled={sansWebGL || trainEnCours} /> Boulon de calage posé
                </label>
                {bilan && <BilanDeraillement bilan={bilan} voir={() => api.current?.voirPointDeMontee()} />}
                <div className="actions">
                  {meca.avarie && <button className="puce" onClick={() => api.current?.reparer()} disabled={desactive}>Remise en état (agent d’entretien)</button>}
                  {deraille && <button className="puce" onClick={() => api.current?.relever()} disabled={occupe}>Relever le train</button>}
                </div>
              </>
            )}

            {onglet === 'enclenchement' && (
              <>
                <div className={`signal-carte ${signalOuvert ? 'ouvert' : ''}`}>
                  <div className="feux" aria-hidden="true">
                    <i className={signalOuvert ? '' : 'r'} />
                    <i className={signalOuvert && a.appliquee === 'G' ? 'v' : ''} />
                    <i className={signalOuvert ? '' : 'r'} />
                  </div>
                  <div>
                    <strong>{signalOuvert ? 'Signal ouvert' : 'Carré fermé'}</strong>
                    <p>{signalOuvert ? `Itinéraire établi vers la ${a.appliquee === 'D' ? 'voie déviée (rappel 30)' : 'voie directe'} : l’aiguille est enclenchée.` : 'L’aiguille est libre : on peut la manœuvrer.'}</p>
                    <button className="puce" onClick={() => api.current?.signal()} disabled={desactive}>{signalOuvert ? 'Fermer le signal' : 'Ouvrir le signal'}</button>
                  </div>
                </div>
                <div className="fiche">
                  <h4>{encl.nom}</h4>
                  <p>{encl.texte}</p>
                  <small className="doux">{encl.ref}</small>
                </div>
                {caseEnclenche}
                <p className="doux petit-texte">À essayer : ouvrez le signal puis manœuvrez — refus. Fermez-le — la manœuvre passe. Le signal ne s’ouvre que si l’aiguille est contrôlée. En service, l’enclenchement d’approche et de transit garde l’aiguille immobile tant qu’un train approche ou occupe sa zone (onglet Train, « Manœuvre sous le train »).</p>
              </>
            )}

            {onglet === 'pieces' && (
              <>
                <p className="doux petit-texte">Touchez n’importe quelle pièce dans la vue : son nom s’affiche. Le bouton « Noms » nomme tout ce qui est autour du point regardé.</p>
                <div className="fiche fiche-choisie">
                  {piece && <p className="piece-touchee">Pièce touchée : <strong>{piece}</strong></p>}
                  <h4>{fiche.nom}</h4>
                  <p>{fiche.texte}</p>
                  <div className="fiche-pied">
                    {fiche.ref && <small className="doux">{fiche.ref}</small>}
                    <button className="puce" onClick={() => zoomer(choisi)} disabled={sansWebGL}>Voir de près</button>
                  </div>
                </div>
                {FAMILLES.map((fam) => {
                  const liste = (Object.keys(FICHES) as Composant[]).filter((c) => FICHES[c].famille === fam && p.has(c));
                  if (!liste.length) return null;
                  return (
                    <div className="rangee" key={fam}>
                      <span className="rangee-titre">{fam}</span>
                      <div className="puces">
                        {liste.map((c) => (
                          <button key={c} className={`puce ${choisi === c ? 'actif' : ''}`} onClick={() => setChoisi(c)}>{FICHES[c].nom}</button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}

const fr = (x: number, k = 0) => x.toLocaleString('fr-FR', { maximumFractionDigits: k, minimumFractionDigits: k });
const NIVEAUX = {
  normal: ['ok', 'Normal'],
  inconfort: ['moyen', 'Excès : inconfort, chocs'],
  risque: ['fort', 'Efforts très élevés'],
  deraillement: ['grave', 'Déraillement'],
  renversement: ['grave', 'Renversement'],
} as const;

/** Paramètres de la tangente choisie et réaction du train selon la vitesse, en voie déviée et en voie directe. */
function FicheTangente({ id }: { id: string }) {
  const t = tangente(id);
  const g = geometrie(t.tg);
  return (
    <div className="fiche-tangente">
      <dl className="etat-liste">
        <dt>Angle</dt><dd>{t.nom} = 1/{fr(g.unSur, 1)} · α ≈ {fr(g.alphaDeg, 2)}°</dd>
        <dt>Rayon déviée</dt><dd>≈ {fr(g.R)} m <span className="doux">(théorique)</span></dd>
        <dt>Pointe → cœur</dt><dd>≈ {fr(g.L, 1)} m</dd>
        <dt>V déviée</dt><dd><strong>{t.vDeviee} km/h</strong></dd>
        <dt>V directe</dt><dd>celle de la ligne (verrou si &gt; 40 km/h en pointe)</dd>
      </dl>
      <p className="doux petit-texte">{t.note}</p>
      <table className="table-vitesses">
        <thead><tr><th>Vitesse</th><th>γ (m/s²)</th><th>Report</th><th>Voie déviée</th><th>Voie directe</th></tr></thead>
        <tbody>
          {[30, 40, 60, 80, 100, 130, 160, 230].map((v) => {
            const d = dynamique(t, v);
            const [c, txt] = NIVEAUX[d.niveau];
            return (
              <tr key={v} className={v === t.vDeviee ? 'limite' : ''}>
                <th>{v} km/h</th>
                <td>{fr(d.gamma, 2)}</td>
                <td>{fr(d.report * 100)} %</td>
                <td><span className={`niv ${c}`}>{txt}</span></td>
                <td><span className="niv ok">{v > 40 ? 'Normal si verrouillée' : 'Normal'}</span></td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="doux petit-texte">La voie déviée n’a pas de dévers : toute l’accélération γ = V²/R agit sur les voyageurs et sur la file extérieure. Report = part de la charge passée sur les roues extérieures (100 % : renversement). Modèle simplifié et seuils pédagogiques (déraillement à partir de γ ≈ 2 m/s²) ; vitesses indicatives : la vitesse applicable est celle des documents de la ligne.</p>
    </div>
  );
}

function Prevision({ id, kmh, deviee }: { id: string; kmh: number; deviee: boolean }) {
  const t = tangente(id);
  if (!deviee) {
    return <p className="prevision"><strong>Aiguille sur la voie directe.</strong> La tangente ({t.nom}) ne limite pas la vitesse : à {kmh} km/h, passage normal{kmh > 40 ? ' si l’aiguille est verrouillée (en pointe)' : ''}.</p>;
  }
  const d = dynamique(t, kmh);
  const [c, txt] = NIVEAUX[d.niveau];
  return (
    <p className="prevision">
      <strong>Aiguille sur la voie déviée ({t.nom}, limite {t.vDeviee} km/h).</strong> À {kmh} km/h : γ = {fr(d.gamma, 2)} m/s², insuffisance de dévers ≈ {fr(d.insuffisance)} mm, report {fr(d.report * 100)} % → <span className={`niv ${c}`}>{txt}</span>.
      <span className="doux"> Déraillement à partir de ≈ {fr(d.vDeraillement)} km/h, renversement ≈ {fr(d.vRenversement)} km/h.</span>
    </p>
  );
}
