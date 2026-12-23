// Effets d’un déraillement, communs au branchement et aux traversées :
// étincelles et ballast projeté, traces des roues sur les traverses,
// repères (point de montée, point de chute, pièces endommagées) et pièces teintées en rouge.
// Le bilan textuel (cause, déroulement, dégâts, mesures) est construit par bilanDeraillement().

import * as THREE from 'three';

export type CauseDeraillement = 'decollement' | 'entrebaillee' | 'echarpe-bogie' | 'echarpe-vehicule' | 'survitesse' | 'renversement';

export interface Bilan {
  titre: string;
  cause: string;
  deroulement: string[];
  degats: { piece: string; etat: string }[];
  materiel: string[];
  mesures: string[];
}

export interface ContexteBilan {
  cause: CauseDeraillement;
  kmh: number;
  verrou: 'vcc' | 'tringle1960' | 'attaque1950' | 'aucun' | 'tj';
  commande: string;
  appareil: 'branchement' | 'TJS' | 'TJD';
  /** Franchissement de la voie déviée (causes survitesse et renversement). */
  deviee?: { nom: string; vLim: number; R: number; gamma: number; insuffisance: number; report: number; talon: boolean };
}

function bilanDeviee(c: ContexteBilan): Bilan {
  const d = c.deviee!;
  const renv = c.cause === 'renversement';
  const n = (x: number, k = 0) => x.toLocaleString('fr-FR', { maximumFractionDigits: k, minimumFractionDigits: k });
  return {
    titre: renv ? 'Renversement en voie déviée (excès de vitesse)' : 'Déraillement en voie déviée (excès de vitesse)',
    cause: `Voie déviée d’un branchement ${d.nom} (rayon ≈ ${n(d.R)} m, vitesse limite ${d.vLim} km/h) franchie à ${c.kmh} km/h. Accélération non compensée γ = V²/R ≈ ${n(d.gamma, 2)} m/s², soit environ ${n(d.insuffisance)} mm d’insuffisance de dévers ; report de charge sur la file extérieure ≈ ${n(d.report * 100)} %.`,
    deroulement: renv
      ? [
        `Le train entre dans la voie déviée ${d.talon ? 'par le talon' : 'par la pointe'} sans ralentir. L’appareil n’a pas de dévers : toute la force centrifuge pousse les véhicules vers l’extérieur de la courbe.`,
        'Le poids se reporte sur les roues extérieures ; les roues intérieures se déchargent jusqu’à ne plus porter.',
        'POINT DE MONTÉE : les roues intérieures se soulèvent, les boudins extérieurs montent sur la file extérieure (lame courbe puis rail courbe).',
        'Le véhicule bascule vers l’extérieur de la courbe et se couche sur le ballast, en entraînant le suivant.',
        'Le gabarit de la voie voisine et les installations proches (signal, caténaire, poteaux) peuvent être engagés.',
      ]
      : [
        `Le train entre dans la voie déviée ${d.talon ? 'par le talon' : 'par la pointe'} trop vite. L’appareil n’a pas de dévers : la force centrifuge n’est pas compensée.`,
        'La roue extérieure du premier essieu est plaquée contre la file extérieure : à la pointe, c’est la lame courbe, attaquée sous un angle (choc, coup de lacet).',
        'POINT DE MONTÉE : l’effort latéral devient trop grand devant la charge verticale ; le boudin escalade le champignon de la lame courbe.',
        'POINT DE CHUTE : l’essieu tombe à l’extérieur de la courbe ; les roues labourent traverses et attaches.',
        'Le bogie se met en travers, le véhicule déraillé entraîne le suivant et s’arrête déporté vers l’extérieur.',
      ],
    degats: [
      { piece: 'Lame courbe (file extérieure)', etat: 'marquée, ébréchée ou déversée par le boudin qui l’a escaladée' },
      { piece: 'Rail courbe et rail intermédiaire extérieurs', etat: 'déversés, écartement élargi' },
      { piece: 'Coussinets, selles et attaches de la file extérieure', etat: 'cassés, tire-fonds arrachés' },
      { piece: 'Contre-rail et cœur', etat: 'à examiner (chocs latéraux)' },
      { piece: 'Traverses', etat: 'entaillées par les roues sur tout le parcours déraillé' },
      { piece: 'Ballast', etat: 'labouré et projeté' },
      ...(renv ? [{ piece: 'Installations voisines', etat: 'signal, caténaire et poteaux possiblement heurtés ; gabarit de la voie voisine engagé' }] : []),
    ],
    materiel: renv
      ? ['Caisses couchées : structure, vitrages, attelages arrachés', 'Bogies et essieux à examiner, organes de frein', 'Victimes possibles : alerte des secours prioritaire']
      : ['Boudins et bandages des roues extérieures marqués', 'Essieux, bogies, boîtes d’essieu et timonerie de frein à examiner', 'Attelage et caisse à vérifier'],
    mesures: [
      ...(renv ? ['Alerter les secours et protéger les personnes en priorité.'] : []),
      'Arrêter et retenir les circulations ; protéger l’obstacle, et la voie voisine si son gabarit est engagé.',
      'Aviser le poste et le régulateur ; l’appareil est mis en dérangement.',
      'Ne rien déplacer avant les constatations : point de montée, traces sur les traverses, position de chaque essieu, enregistrements de vitesse (bande, enregistreur).',
      'Rechercher pourquoi la vitesse limite de la voie déviée n’a pas été respectée : signalisation de l’itinéraire dévié (annonce, rappel de ralentissement), conduite.',
      'Remise en état : lames, rails et attaches remplacés, écartement et nivellement vérifiés avant reprise des circulations.',
    ],
  };
}

export function bilanDeraillement(c: ContexteBilan): Bilan {
  if ((c.cause === 'survitesse' || c.cause === 'renversement') && c.deviee) return bilanDeviee(c);
  const verrouNom = c.verrou === 'vcc' ? 'verrous carter-coussinet (VCC)' : c.verrou === 'tringle1960' ? 'verrou de tringle 1960' : c.verrou === 'attaque1950' ? 'appareil d’attaque et de calage' : c.verrou === 'tj' ? 'VCC des aiguilles extérieures' : '';
  const ou = c.appareil === 'branchement' ? 'l’aiguillage' : `l’aiguillage ouest de la ${c.appareil}`;
  const priseDePointe = c.cause === 'decollement' || c.cause === 'entrebaillee';
  const deroulement: string[] = priseDePointe
    ? [
      c.cause === 'decollement'
        ? `Le train aborde ${ou} en pointe à ${c.kmh} km/h. Rien ne tient l’aiguille en position : les chocs des essieux la font vibrer et la lame appliquée se décolle de sa contre-aiguille.`
        : `Le train aborde ${ou} en pointe pendant que les lames sont entre deux positions : aucune n’est appliquée.`,
      'POINT DE MONTÉE : le boudin de la roue de tête entre dans le vide entre la lame et la contre-aiguille. Il « prend la pointe » : la roue est guidée d’un côté, l’autre roue de l’essieu de l’autre.',
      'Le boudin écrase la pointe de lame et repousse la lame ; l’essieu ne suit plus aucune file. La roue monte sur le champignon, puis tombe à côté du rail.',
      'POINT DE CHUTE : les roues roulent sur les traverses et les attaches. Elles laissent des entailles régulières (une par traverse) qui permettent de retrouver le point de montée.',
      'Le bogie se met en travers et entraîne la caisse ; le véhicule déraillé freine sur le ballast et s’arrête, déporté vers l’entrevoie.',
    ]
    : [
      `L’aiguille est manœuvrée alors que le train est engagé sur ${ou} : l’enclenchement de transit est hors service.`,
      c.cause === 'echarpe-bogie'
        ? 'Les lames changent de côté entre deux essieux d’un même bogie : le premier essieu suit l’ancienne voie, le suivant est guidé vers l’autre.'
        : 'Les lames changent de côté entre les deux bogies d’un même véhicule : le bogie avant suit l’ancienne voie, le bogie arrière part vers l’autre.',
      'PRISE EN ÉCHARPE : le véhicule est tiré sur deux voies qui s’écartent. Les boudins forcent les lames et les roues montent sur les rails.',
      'POINT DE CHUTE : les roues quittent les rails et labourent traverses et ballast ; la caisse pivote en travers.',
      'Le véhicule s’arrête en travers ; il peut engager le gabarit de la voie voisine.',
    ];
  const degats: Bilan['degats'] = [
    { piece: 'Pointe de lame', etat: priseDePointe ? 'écrasée, ébréchée par le boudin' : 'forcée, ébréchée' },
    { piece: 'Lames d’aiguille', etat: 'tordues ou faussées : elles ne s’appliquent plus' },
    { piece: 'Tringles d’écartement', etat: 'faussées ou cassées ; l’écartement des lames n’est plus bon' },
    { piece: 'Tringle de manœuvre', etat: c.commande === 'moteur' ? 'faussée ; le moteur a forcé (embrayage à friction ou tringlerie à vérifier)' : 'faussée ; transmission à vérifier jusqu’au levier' },
    ...(verrouNom ? [{ piece: verrouNom.charAt(0).toUpperCase() + verrouNom.slice(1), etat: priseDePointe ? 'à examiner' : 'forcés par les lames : C-main, pièce de verrouillage ou plateau faussés' }] : []),
    { piece: 'Contrôle de l’aiguille', etat: 'perdu : contacts du contrôleur ouverts, le signal reste fermé' },
    { piece: 'Coussinets de glissement et butées', etat: 'cassés ou arrachés sous les lames' },
    { piece: 'Traverses', etat: 'entaillées par les roues, certaines fendues' },
    { piece: 'Attaches (tire-fonds, selles)', etat: 'arrachées ou cisaillées sur le parcours des roues' },
    { piece: 'Contre-aiguille et rails', etat: 'possiblement déversés ou déplacés (écartement à vérifier)' },
    { piece: 'Ballast', etat: 'labouré et projeté' },
  ];
  return {
    titre: priseDePointe ? 'Déraillement par prise de pointe' : 'Déraillement par prise en écharpe',
    cause: c.cause === 'decollement'
      ? `Aiguille prise en pointe à ${c.kmh} km/h sans être verrouillée : au-delà de 40 km/h, elle doit l’être (livret § 32.1).`
      : c.cause === 'entrebaillee'
        ? 'Lames entre deux positions à l’arrivée du train : l’aiguille n’était pas immobilisée dès l’approche.'
        : 'Aiguille manœuvrée sous le train : enclenchement de transit hors service.',
    deroulement,
    degats,
    materiel: [
      'Boudins et bandages des roues déraillées marqués',
      'Essieux, boîtes d’essieu et bogie à examiner (organes de frein, timonerie)',
      'Attelage et caisse à vérifier',
    ],
    mesures: [
      'Arrêter et retenir les circulations ; protéger l’obstacle, et la voie voisine si son gabarit est engagé.',
      'Aviser le poste et le régulateur ; l’aiguille est mise en dérangement.',
      'Ne rien déplacer avant les constatations : relever le point de montée, les traces sur les traverses et la position de chaque essieu.',
      'Faire examiner la voie et le matériel ; relevage par les moyens de secours.',
      'Remise en état : remplacer les pièces faussées, puis vérifier les cotes de l’aiguille (écartement, application des lames, verrouillage, contrôle).',
      'Reprise des circulations après accord de l’entretien, dans les conditions fixées par les consignes (vitesse réduite si nécessaire).',
    ],
  };
}

interface Particule { m: THREE.Mesh; v: THREE.Vector3; vie: number; duree: number }

export interface Effets {
  /** Trace de roue sur une traverse (x le long de la voie, lat). */
  trace: (x: number, lat: number) => void;
  /** Gerbe d’étincelles et de ballast. */
  gerbe: (p: THREE.Vector3, force?: number) => void;
  /** Repère étiqueté dans la scène (point de montée, pièce endommagée…). */
  repere: (p: THREE.Vector3, texte: string, fort?: boolean) => void;
  /** Teinte en rouge les objets (matériaux clonés, restaurés par effacer). */
  teinter: (objets: THREE.Object3D[]) => void;
  effacer: () => void;
  maj: (dt: number, camera: THREE.Camera, w: number, h: number) => void;
  /** Position du premier repère « fort » (point de montée), pour la vue. */
  pointDeMontee: () => THREE.Vector3 | null;
  detruire: () => void;
}

export function creerEffets(scene: THREE.Scene, calque: HTMLElement, pasTraverse: number, origine = 0, yTraverse = 0.001): Effets {
  // Traces : petites entailles sombres sur le dessus des traverses
  const MAX = 600;
  const traces = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.012, 0.07), new THREE.MeshStandardMaterial({ color: '#1b130c', roughness: 1 }), MAX);
  traces.count = 0;
  traces.userData.nom = 'Trace de roue sur la traverse (entaille)';
  scene.add(traces);
  const vues = new Set<string>();
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const trace = (x: number, lat: number) => {
    const xt = origine + Math.round((x - origine) / pasTraverse) * pasTraverse;
    const cle = `${xt.toFixed(2)}:${lat.toFixed(1)}`;
    if (vues.has(cle) || traces.count >= MAX || Math.abs(x - xt) > 0.15) return;
    vues.add(cle);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), (Math.random() - 0.5) * 0.5);
    m4.compose(new THREE.Vector3(xt, yTraverse, -lat), q, new THREE.Vector3(1, 1, 1));
    traces.setMatrixAt(traces.count++, m4);
    traces.instanceMatrix.needsUpdate = true;
  };

  // Particules
  const particules: Particule[] = [];
  const geoP = new THREE.BoxGeometry(1, 1, 1);
  const matEt = new THREE.MeshBasicMaterial({ color: '#ffb340', transparent: true });
  const matBal = new THREE.MeshStandardMaterial({ color: '#57524a', roughness: 1, transparent: true });
  const gerbe = (p: THREE.Vector3, force = 1) => {
    for (let i = 0; i < Math.round(16 * force); i++) {
      const etincelle = i % 3 !== 0;
      const m = new THREE.Mesh(geoP, (etincelle ? matEt : matBal).clone());
      const t = etincelle ? 0.018 : 0.035 + Math.random() * 0.03;
      m.scale.setScalar(t);
      m.position.copy(p);
      scene.add(m);
      const a = Math.random() * Math.PI * 2;
      const v = new THREE.Vector3(Math.cos(a) * (0.6 + Math.random() * 1.6), 1 + Math.random() * 2.2, Math.sin(a) * (0.6 + Math.random() * 1.6)).multiplyScalar(force);
      particules.push({ m, v, vie: 0, duree: etincelle ? 0.5 + Math.random() * 0.4 : 1.2 });
    }
  };

  // Repères
  const reps: { d: HTMLDivElement; p: THREE.Vector3; anneau: THREE.Mesh; fort: boolean }[] = [];
  const geoA = new THREE.RingGeometry(0.16, 0.22, 32);
  const repere = (p: THREE.Vector3, texte: string, fort = false) => {
    const d = document.createElement('div');
    d.className = `etiq degat${fort ? ' fort' : ''}`;
    d.textContent = texte;
    calque.appendChild(d);
    const anneau = new THREE.Mesh(geoA, new THREE.MeshBasicMaterial({ color: fort ? '#ff3b30' : '#ff8a65', transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthTest: false }));
    anneau.rotation.x = -Math.PI / 2;
    anneau.position.copy(p);
    anneau.renderOrder = 10;
    scene.add(anneau);
    reps.push({ d, p: p.clone(), anneau, fort });
  };

  // Teinte rouge
  const teintes: { m: THREE.Mesh; mat: THREE.Material | THREE.Material[] }[] = [];
  const teinter = (objets: THREE.Object3D[]) => {
    for (const o of objets) {
      o.traverse((x) => {
        const m = x as THREE.Mesh;
        if (!m.isMesh || teintes.some((t) => t.m === m)) return;
        const orig = m.material;
        const base = (Array.isArray(orig) ? orig[0] : orig) as THREE.MeshStandardMaterial;
        if (!base || !('emissive' in base)) return;
        const c = base.clone();
        c.emissive = new THREE.Color('#b3261e');
        c.emissiveIntensity = 0.55;
        teintes.push({ m, mat: orig });
        m.material = c;
      });
    }
  };

  const effacer = () => {
    traces.count = 0;
    vues.clear();
    for (const p of particules) { scene.remove(p.m); (p.m.material as THREE.Material).dispose(); }
    particules.length = 0;
    for (const r of reps) { r.d.remove(); scene.remove(r.anneau); (r.anneau.material as THREE.Material).dispose(); }
    reps.length = 0;
    for (const t of teintes) { (t.m.material as THREE.Material).dispose(); t.m.material = t.mat; }
    teintes.length = 0;
  };

  const v = new THREE.Vector3();
  let t = 0;
  const maj = (dt: number, camera: THREE.Camera, w: number, h: number) => {
    t += dt;
    for (let i = particules.length - 1; i >= 0; i--) {
      const p = particules[i];
      p.vie += dt;
      p.v.y -= 9.8 * dt;
      p.m.position.addScaledVector(p.v, dt);
      if (p.m.position.y < 0.01) { p.m.position.y = 0.01; p.v.multiplyScalar(0.3); }
      (p.m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - p.vie / p.duree);
      if (p.vie > p.duree) { scene.remove(p.m); (p.m.material as THREE.Material).dispose(); particules.splice(i, 1); }
    }
    for (const r of reps) {
      const s = 1 + 0.25 * Math.sin(t * 5 + r.p.x);
      r.anneau.scale.setScalar(r.fort ? s * 1.3 : s);
      v.copy(r.p).project(camera);
      const vis = v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05;
      r.d.style.display = vis ? '' : 'none';
      if (vis) r.d.style.transform = `translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h}px) translate(-50%, calc(-100% - 12px))`;
    }
  };

  return {
    trace, gerbe, repere, teinter, effacer, maj,
    pointDeMontee: () => reps.find((r) => r.fort)?.p.clone() ?? null,
    detruire: () => { effacer(); scene.remove(traces); },
  };
}
