import { useEffect, useMemo, useRef, useState } from 'react';
import './aiguillage.css';
import {
  analyser, COMMANDES, CONFIG_DEFAUT, CONTROLEURS, FAMILLES, FICHES, mecaInitiale, presents, regler, TALONS, VERROUS,
  type Choix, type Composant, type Config, type Fiche, type Meca, type Phase,
} from './adv/catalogue';
import type { Passage, SceneAPI, Vue } from './adv/scene';

const VUES: { id: Vue; nom: string }[] = [
  { id: 'ensemble', nom: 'Ensemble' },
  { id: 'pointe', nom: 'Pointe' },
  { id: 'verrou', nom: 'Verrou' },
  { id: 'commande', nom: 'Commande' },
  { id: 'controleur', nom: 'Contrôleur' },
  { id: 'coupe', nom: 'Coupe' },
  { id: 'coeur', nom: 'Cœur' },
];

const NOMS_CLES: Record<keyof Config, string> = { commande: 'la commande', verrou: 'le verrouillage', controleur: 'le contrôleur', talon: 'la talonnabilité' };

function Rangee<T extends string>({ titre, choix, valeur, changer }: { titre: string; choix: Choix<T>[]; valeur: T; changer: (v: T) => void }) {
  return (
    <div className="rangee">
      <span className="rangee-titre">{titre}</span>
      <div className="puces" role="radiogroup" aria-label={titre}>
        {choix.map((c) => (
          <button key={c.id} role="radio" aria-checked={valeur === c.id} className={`petit ${valeur === c.id ? 'actif' : ''}`} onClick={() => changer(c.id)}>
            {c.court}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function Aiguillage3D({ retour }: { retour: () => void }) {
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
          choisir: (c) => setChoisi(c),
          message: (t, grave = false) => setMessage(t ? { t, grave } : null),
          occupe: setOccupe,
          vue: setVue,
        }, CONFIG_DEFAUT);
        api.current = scene;
        scene.surligner('aiguille');
      } catch {
        // Pas de WebGL (appareil ancien, mode économie, navigateur intégré) :
        // les réglages et les fiches restent utilisables.
        setSansWebGL(true);
      }
    });
    return () => {
      detruit = true;
      scene?.detruire();
      api.current = null;
    };
  }, []);

  useEffect(() => { api.current?.surligner(choisi); }, [choisi]);

  const a = useMemo(() => analyser(config, meca), [config, meca]);
  const p = useMemo(() => presents(config), [config]);

  const changer = <K extends keyof Config>(cle: K, valeur: Config[K]) => {
    if (occupe) return;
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
  const basculerEcorche = () => {
    api.current?.ecorche(!ecorche);
    setEcorche(!ecorche);
  };
  const basculerRalenti = () => {
    api.current?.ralenti(!ralenti);
    setRalenti(!ralenti);
  };
  const poserBoulon = (b: boolean) => {
    setBoulon(b);
    api.current?.boulon(b);
  };
  const passer = (x: Passage) => api.current?.passer(x);
  const zoomer = (c: Composant) => {
    setVue('ensemble');
    api.current?.zoomer(c);
    setEcorche(true);
  };

  const fiche: Fiche = FICHES[choisi];
  const vers = a.appliquee === 'D' ? 'la voie directe (aiguille à droite)' : 'la voie déviée (aiguille à gauche)';
  const listePhases = phases ?? dernieres;
  const phaseCourante = phases ? phases[phase] : null;
  const desactive = occupe || sansWebGL;
  const etatControle = a.controle === null ? 'Pas de contrôle à distance' : a.controle ? 'Contrôle obtenu' : 'SANS CONTRÔLE';

  return (
    <div className="aig3d">
      <header className="barre-quiz">
        <button className="petit" onClick={retour}>← Menu</button>
        <strong>Appareil de voie — branchement simple à gauche</strong>
        <span className="doux">Touchez les pièces : le moteur ou le levier manœuvre, le verrou se lance. Deux touches rapides : zoom. Angle et ouverture exagérés.</span>
      </header>
      <div className="aig3d-corps">
        <div className="scene" ref={hote}>
          {sansWebGL && (
            <div className="sans-webgl">
              <strong>La vue 3D ne peut pas s’afficher sur cet appareil.</strong>
              <p>Ce navigateur n’a pas accès à WebGL (appareil ancien, mode économie d’énergie, ou navigateur intégré à une application). Ouvrez le lien dans Chrome ou Safari. Les réglages, l’état de l’aiguille et les fiches restent consultables à côté.</p>
            </div>
          )}
          <div className="hud">
            <div className="hud-ligne">
              <span className="hud-pos">Aiguille <strong>{a.position}</strong></span>
              <span className={a.controle === null ? 'neutre' : a.controle ? 'ok' : 'ko'}>{etatControle}</span>
            </div>
            {phaseCourante && <div className="hud-phase">{phaseCourante.nom}</div>}
          </div>
          {vue === 'coupe' && (
            <div className="legende-coupe">
              <strong>Coupe au droit d’un coussinet de glissement</strong>
              <span>Le patin de la lame glisse sur la plaque du coussinet, jamais sur la traverse. Appliquée, son champignon se loge contre celui de la contre-aiguille et son âme s’appuie sur les butées : l’effort de la roue passe dans la contre-aiguille. De l’autre côté, le boudin passe dans l’ornière, entre lame ouverte et contre-aiguille.</span>
            </div>
          )}
          <div className="vues">
            {VUES.map((v) => (
              <button key={v.id} className={`petit ${vue === v.id ? 'actif' : ''}`} onClick={() => choisirVue(v.id)} disabled={sansWebGL}>{v.nom}</button>
            ))}
            <button className={`petit ${ecorche ? 'actif' : ''}`} onClick={basculerEcorche} disabled={sansWebGL} aria-pressed={ecorche}>Écorché</button>
            <button className={`petit ${ralenti ? 'actif' : ''}`} onClick={basculerRalenti} disabled={sansWebGL} aria-pressed={ralenti}>Ralenti</button>
          </div>
        </div>

        <aside className="aig3d-panneau">
          <section>
            <h3>Équipement de l’aiguille</h3>
            <Rangee titre="Commande" choix={COMMANDES} valeur={config.commande} changer={(v) => changer('commande', v)} />
            <Rangee titre="Verrouillage" choix={VERROUS} valeur={config.verrou} changer={(v) => changer('verrou', v)} />
            <Rangee titre="Contrôleur" choix={CONTROLEURS} valeur={config.controleur} changer={(v) => changer('controleur', v)} />
            <Rangee titre="Talonnage" choix={TALONS} valeur={config.talon} changer={(v) => changer('talon', v)} />
            {note && <p className="note-aig">{note}</p>}
          </section>

          <section className="etat-carte" aria-live="polite">
            <h3>Où en est l’aiguille</h3>
            <dl>
              <dt>Position</dt>
              <dd><strong>{a.position}</strong> <span className="doux">(regardée par la pointe)</span></dd>
              <dt>Direction donnée</dt>
              <dd>{a.direction}</dd>
              <dt>Lame gauche</dt>
              <dd>{a.ecartG <= 1 ? 'appliquée' : `ouverte — ${a.ecartG} mm à la 1re tringle`}</dd>
              <dt>Lame droite</dt>
              <dd>{a.ecartD <= 1 ? 'appliquée' : `ouverte — ${a.ecartD} mm à la 1re tringle`}</dd>
              <dt>Ce qui la tient</dt>
              <dd>{a.tenue.length ? <ul>{a.tenue.map((t) => <li key={t}>{t}</li>)}</ul> : '—'}</dd>
              <dt>Contrôle</dt>
              <dd>
                <span className={a.controle === null ? 'neutre' : a.controle ? 'ok' : 'ko'}>{etatControle}</span>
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
          </section>

          <section>
            <h3>Manœuvre</h3>
            <div className="actions">
              <button className="primaire" onClick={() => api.current?.manoeuvrer()} disabled={desactive}>
                Manœuvrer vers {vers}
              </button>
              {config.commande === 'moteur' && (
                <button className="petit" onClick={() => api.current?.manoeuvrer(true)} disabled={desactive}>À la manivelle</button>
              )}
              {config.verrou === 'tringle1960' && (
                <button className="petit" onClick={() => api.current?.verrou()} disabled={desactive}>
                  {meca.lang > 0.5 ? 'Retirer le verrou' : 'Lancer le verrou'}
                </button>
              )}
            </div>
            {listePhases.length > 0 && (
              <ol className="phases">
                {listePhases.map((ph, i) => (
                  <li key={ph.nom} className={phases ? (i === phase ? 'actif' : i < phase ? 'fait' : '') : 'fait'}>
                    <strong>{ph.nom}</strong>
                    {(phases ? i === phase : true) && <p>{ph.detail}</p>}
                  </li>
                ))}
              </ol>
            )}
            {message && <p className={message.grave ? 'message-aig' : 'info-aig'}>{message.t}</p>}
          </section>

          <section>
            <h3>Faire passer un essieu</h3>
            <div className="actions">
              <button className="petit" onClick={() => passer('pointe')} disabled={desactive}>En pointe</button>
              <button className="petit" onClick={() => passer('talon')} disabled={desactive}>En talon (bien disposée)</button>
              <button className="petit" onClick={() => passer('talonnage')} disabled={desactive}>Talonnage (mal disposée)</button>
            </div>
            <label className="case">
              <input type="checkbox" checked={boulon} onChange={(e) => poserBoulon(e.target.checked)} disabled={sansWebGL} /> Boulon de calage posé
            </label>
            {meca.avarie && (
              <button className="petit" onClick={() => api.current?.reparer()} disabled={desactive}>Remise en état (agent d’entretien)</button>
            )}
          </section>

          <section>
            <h3>Composants</h3>
            {FAMILLES.map((fam) => {
              const liste = (Object.keys(FICHES) as Composant[]).filter((c) => FICHES[c].famille === fam && p.has(c));
              if (!liste.length) return null;
              return (
                <div className="famille" key={fam}>
                  <span className="rangee-titre">{fam}</span>
                  <div className="puces">
                    {liste.map((c) => (
                      <button key={c} className={`petit ${choisi === c ? 'actif' : ''}`} onClick={() => setChoisi(c)}>{FICHES[c].nom}</button>
                    ))}
                  </div>
                </div>
              );
            })}
            <div className="fiche">
              <h4>{fiche.nom}</h4>
              <p>{fiche.texte}</p>
              <div className="fiche-pied">
                {fiche.ref && <small className="doux">{fiche.ref}</small>}
                <button className="petit" onClick={() => zoomer(choisi)} disabled={sansWebGL}>Voir de près</button>
              </div>
            </div>
          </section>

          <section>
            <h3>Ce que vous avez choisi</h3>
            {[COMMANDES.find((c) => c.id === config.commande)!, VERROUS.find((c) => c.id === config.verrou)!,
              CONTROLEURS.find((c) => c.id === config.controleur)!, TALONS.find((c) => c.id === config.talon)!].map((c) => (
              <div className="fiche" key={c.nom}>
                <h4>{c.nom}</h4>
                <p>{c.texte}</p>
                {c.ref && <small className="doux">{c.ref}</small>}
              </div>
            ))}
          </section>
        </aside>
      </div>
    </div>
  );
}
