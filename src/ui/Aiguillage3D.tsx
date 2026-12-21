import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import './aiguillage.css';

// Branchement simple à gauche. L'angle est exagéré (rayon 110 m) pour que
// l'œil distingue la voie déviée sur un écran de téléphone.

const G = 1.435;            // écartement
const R = 110;              // rayon de la voie déviée
const LB = 7.5;             // longueur des aiguilles
const OUV = 0.16;           // ouverture à la pointe (exagérée)
const XMIN = -8;
const XMAX = 32;
const f = (x: number) => (x <= 0 ? 0 : R - Math.sqrt(R * R - x * x));
const XC = Math.sqrt(2 * R * G - G * G); // abscisse du cœur

type Composant =
  | 'contre-aiguille' | 'aiguille' | 'tringles' | 'vcc' | 'moteur' | 'intermediaires'
  | 'coeur' | 'pattes' | 'contre-rails' | 'traverses' | 'boulon';

const FICHES: Record<Composant, { nom: string; texte: string; ref?: string }> = {
  'contre-aiguille': { nom: 'Contre-aiguille', texte: 'Rail fixe contre lequel l’aiguille vient s’appliquer. Le bâti du VCC y est fixé, à la place du coussinet de pointe, sans percer le rail.' },
  aiguille: { nom: 'Aiguilles (lames)', texte: 'Parties mobiles, flexibles, effilées à la pointe. L’aiguille appliquée dirige les roues ; l’aiguille ouverte laisse passer le boudin. Une aiguille est « à gauche » si, regardée par la pointe, elle donne la direction de gauche. Ornière : plus petite distance entre aiguille ouverte et contre-aiguille.', ref: 'Livret § 32.1, 33.1' },
  tringles: { nom: 'Tringles d’écartement', texte: 'Elles relient les deux aiguilles : quand l’une est appliquée, l’autre est ouverte. C’est dans la chambrée de la première tringle que se pose le boulon de calage.', ref: 'S6A annexe 1' },
  vcc: { nom: 'Verrou carter-coussinet (VCC)', texte: 'Verrouille l’aiguille appliquée contre sa contre-aiguille et cale l’aiguille ouverte. Manœuvre en trois temps : déverrouillage-décalage, translation, verrouillage-calage. Le contrôle n’est donné qu’au bout de la chaîne : aiguille appliquée ET verrouillée. Appliquée mais non verrouillée : aucun contrôle.', ref: 'Livret § 32.2, 32.5' },
  moteur: { nom: 'Moteur d’aiguille', texte: 'Le mécanisme électrique manœuvre l’aiguille, la cale et la contrôle en fin de course. Moteur en dérangement : on dispose l’aiguille avec son dispositif de manœuvre à main ; si elle obéit et contrôle normalement, le franchissement se fait dans les conditions normales.', ref: 'S6A art. 218 c' },
  intermediaires: { nom: 'Rails intermédiaires', texte: 'Ils relient le talon des aiguilles au croisement : un rail droit pour la voie directe, un rail courbe pour la voie déviée.' },
  coeur: { nom: 'Cœur de croisement', texte: 'Il assure la continuité de la voie au croisement de deux files de rails opposées. Sur LGV, les appareils de très petit angle (tg 0,0154 et 0,0218) ont un cœur à pointe mobile, verrouillé comme un VCC.', ref: 'Livret § 33.1' },
  pattes: { nom: 'Pattes de lièvre', texte: 'Les deux rails qui encadrent la pointe de cœur. Ils portent la roue au droit de la lacune, là où la file de rail est interrompue.' },
  'contre-rails': { nom: 'Contre-rails', texte: 'Face au cœur, sur les files extérieures. Ils retiennent l’essieu par la face arrière de la roue, pour que le boudin de la roue opposée ne heurte pas la pointe de cœur ni ne s’engage dans la mauvaise ornière.' },
  traverses: { nom: 'Traverses et ballast', texte: 'Sous l’appareil, les traverses s’allongent pour porter les deux voies. Le ballast est réglé 60 mm sous le dessus de la pièce qui porte les bâtis des VCC.', ref: 'Livret § 32.2' },
  boulon: { nom: 'Boulon de calage', texte: 'Immobilisation provisoire d’une aiguille en dérangement, en attendant l’agent d’entretien. En principe sur la LAME COLLÉE, au plus près de la pointe, dans la chambrée de la première tringle d’écartement, appuyé contre une pièce fixe qui s’oppose à son déplacement vers la pointe.', ref: 'S6A annexe 1' },
};

const PHASES = [
  { nom: 'Position de départ', detail: 'Aiguille appliquée verrouillée, aiguille ouverte calée. Contrôle donné.' },
  { nom: '1er temps — déverrouillage, décalage', detail: 'Les deux « C » tournent ensemble : la tête du C appliqué quitte la pièce de verrouillage, celle du C ouvert sort de la chambre de calage. Contrôle perdu.' },
  { nom: '2e temps — translation', detail: 'Les tringles d’écartement déplacent les deux aiguilles. Le galet du C de l’aiguille qui était ouverte roule dans le couloir.' },
  { nom: '3e temps — verrouillage, calage', detail: 'Nouvelle rotation : l’aiguille arrivée à l’application est verrouillée, l’autre est calée.' },
  { nom: 'Contrôle obtenu', detail: 'Le contrôleur ne ferme ses contacts d’application que lorsque la tête du C recouvre environ la moitié de la pièce de verrouillage.' },
];

type Passage = 'pointe' | 'talon' | 'talonnage';

export default function Aiguillage3D({ retour }: { retour: () => void }) {
  const hote = useRef<HTMLDivElement>(null);
  const api = useRef<{
    manoeuvrer: () => void;
    passer: (p: Passage) => void;
    surligner: (c: Composant | null) => void;
    boulon: (b: boolean) => void;
    vue: (v: 'ensemble' | 'pointe' | 'coeur') => void;
  } | null>(null);
  const [position, setPosition] = useState<'directe' | 'deviee'>('directe');
  const [phase, setPhase] = useState(0);
  const [controle, setControle] = useState(true);
  const [choisi, setChoisi] = useState<Composant | null>('vcc');
  const [talonnable, setTalonnable] = useState<'non' | 'TNR'>('non');
  const [boulon, setBoulon] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [occupe, setOccupe] = useState(false);
  const [sansWebGL, setSansWebGL] = useState(false);
  const etat = useRef({ position, talonnable, boulon });
  etat.current = { position, talonnable, boulon };

  useEffect(() => {
    const el = hote.current!;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0d1d20');
    scene.fog = new THREE.Fog('#0d1d20', 40, 90);
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 300);
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true });
    } catch {
      // Pas de WebGL (appareil ancien, mode économie, navigateur intégré) :
      // on le dit, sans faire tomber le reste de l'application.
      setSansWebGL(true);
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    el.appendChild(renderer.domElement);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.minDistance = 2;
    controls.maxDistance = 60;

    scene.add(new THREE.HemisphereLight('#cfe7ff', '#2b2a24', 1.1));
    const soleil = new THREE.DirectionalLight('#fff3dc', 2.2);
    soleil.position.set(-12, 22, 14);
    soleil.castShadow = true;
    soleil.shadow.mapSize.set(2048, 2048);
    Object.assign(soleil.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30 });
    scene.add(soleil);

    const mat = (c: string, m = 0.3, r = 0.6) => new THREE.MeshStandardMaterial({ color: c, metalness: m, roughness: r });
    const M = {
      rail: mat('#a9b0b6', 0.25, 0.45),
      lame: mat('#dfe5ea', 0.3, 0.35),
      traverse: mat('#8e8a80', 0.05, 0.9),
      ballast: mat('#3d3a35', 0, 1),
      acier: mat('#4f86ab', 0.25, 0.5),
      moteur: mat('#5d6b3a', 0.3, 0.6),
      coeur: mat('#c2c8cc', 0.3, 0.45),
      boulon: mat('#e2b13c', 0.6, 0.4),
      roue: mat('#2b2f33', 0.7, 0.4),
      chassis: mat('#1f5e88', 0.4, 0.5),
    };
    const groupes: Record<Composant, THREE.Object3D[]> = {
      'contre-aiguille': [], aiguille: [], tringles: [], vcc: [], moteur: [], intermediaires: [],
      coeur: [], pattes: [], 'contre-rails': [], traverses: [], boulon: [],
    };
    const tag = (o: THREE.Object3D, c: Composant) => { o.userData.composant = c; groupes[c].push(o); return o; };

    // Sol
    const sol = new THREE.Mesh(new THREE.PlaneGeometry(140, 80), mat('#24302a', 0, 1));
    sol.rotation.x = -Math.PI / 2;
    sol.position.y = -0.32;
    sol.receiveShadow = true;
    scene.add(sol);
    const ballast = new THREE.Mesh(new THREE.BoxGeometry(XMAX - XMIN + 4, 0.3, 9), M.ballast);
    ballast.position.set((XMIN + XMAX) / 2, -0.2, 2.2);
    ballast.receiveShadow = true;
    tag(ballast, 'traverses');
    scene.add(ballast);

    // Un rail = suite de boîtes orientées le long d'une courbe z(x).
    const railLe = (x0: number, x1: number, z: (x: number) => number, m: THREE.Material, c: Composant, h = 0.15, w = 0.072) => {
      const g = new THREE.Group();
      const n = Math.max(2, Math.ceil((x1 - x0) / 0.5));
      for (let i = 0; i < n; i++) {
        const xa = x0 + ((x1 - x0) * i) / n;
        const xb = x0 + ((x1 - x0) * (i + 1)) / n;
        const za = z(xa);
        const zb = z(xb);
        const l = Math.hypot(xb - xa, zb - za);
        const b = new THREE.Mesh(new THREE.BoxGeometry(l + 0.01, h, w), m);
        b.position.set((xa + xb) / 2, h / 2, (za + zb) / 2);
        b.rotation.y = -Math.atan2(zb - za, xb - xa);
        b.castShadow = true;
        tag(b, c);
        g.add(b);
      }
      scene.add(g);
      return g;
    };

    // Traverses
    for (let x = XMIN; x <= XMAX; x += 0.62) {
      const zmax = G / 2 + Math.min(f(x), f(XC + 4)) + 0.95;
      const zmin = -G / 2 - 0.95;
      const t = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, zmax - zmin), M.traverse);
      t.position.set(x, -0.06, (zmax + zmin) / 2);
      t.receiveShadow = true;
      t.castShadow = true;
      tag(t, 'traverses');
      scene.add(t);
    }
    // Voie déviée au-delà : traverses propres
    for (let x = XC + 4.6; x <= XMAX; x += 0.62) {
      const zc = f(x);
      const t = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, G + 1.9), M.traverse);
      t.position.set(x, -0.06, zc);
      tag(t, 'traverses');
      scene.add(t);
    }

    // Contre-aiguilles (rails extérieurs) et files extérieures
    railLe(XMIN, XMAX, () => -G / 2, M.rail, 'contre-aiguille');
    railLe(XMIN, XMAX, (x) => G / 2 + f(x), M.rail, 'contre-aiguille');

    // Aiguilles : décalage s ∈ [0,1] — 0 = directe, 1 = déviée.
    const lames: { b: THREE.Mesh; x: number; cote: 'g' | 'd' }[] = [];
    const nL = 15;
    for (const cote of ['g', 'd'] as const) {
      for (let i = 0; i < nL; i++) {
        const xa = (LB * i) / nL;
        const xb = (LB * (i + 1)) / nL;
        const x = (xa + xb) / 2;
        const effile = 0.025 + 0.047 * Math.min(1, x / 2.5);
        const b = new THREE.Mesh(new THREE.BoxGeometry(xb - xa + 0.01, 0.15, effile), M.lame);
        b.castShadow = true;
        tag(b, 'aiguille');
        scene.add(b);
        lames.push({ b, x, cote });
      }
    }
    const ouverture = (x: number) => OUV * Math.max(0, 1 - x / LB);
    const zLame = (cote: 'g' | 'd', x: number, s: number) =>
      cote === 'g'
        ? G / 2 - 0.045 - s * ouverture(x)                    // lame droite (voie directe), côté gauche
        : -G / 2 + 0.045 + f(x) + (1 - s) * ouverture(x);     // lame courbe (voie déviée), côté droit
    // Tringles d'écartement
    const tringles = [0.55, 2.1].map((x) => {
      const t = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, G - 0.1), M.acier);
      t.position.set(x, 0.07, 0);
      tag(t, 'tringles');
      scene.add(t);
      return { t, x };
    });
    // VCC : bâti + « C » de chaque côté
    const cees: THREE.Mesh[] = [];
    for (const z of [-G / 2 - 0.2, G / 2 + 0.2]) {
      const bati = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.2, 0.34), M.acier);
      bati.position.set(0.35, 0.05, z);
      tag(bati, 'vcc');
      scene.add(bati);
      const c = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.035, 8, 16, Math.PI * 1.3), mat('#d6dde2', 0.8, 0.3));
      c.position.set(0.35, 0.22, z);
      c.rotation.x = Math.PI / 2;
      tag(c, 'vcc');
      scene.add(c);
      cees.push(c);
    }
    // Moteur et tringle de manœuvre
    const moteur = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.45, 0.6), M.moteur);
    moteur.position.set(0.9, 0.12, -G / 2 - 1.35);
    moteur.castShadow = true;
    tag(moteur, 'moteur');
    scene.add(moteur);
    const tm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 1.3), M.acier);
    tm.position.set(0.55, 0.07, -G / 2 - 0.6);
    tag(tm, 'moteur');
    scene.add(tm);

    // Rails intermédiaires
    railLe(LB, XC - 1.2, () => G / 2 - 0.045, M.rail, 'intermediaires');
    railLe(LB, XC - 1.2, (x) => -G / 2 + 0.045 + f(x), M.rail, 'intermediaires');
    // Cœur : pointe + prolongements
    const coeurForme = new THREE.Shape();
    const zc = G / 2;
    coeurForme.moveTo(XC, zc);
    coeurForme.lineTo(XC + 4, zc + 0.12);
    coeurForme.lineTo(XC + 4, zc - 0.05);
    const cg = new THREE.ExtrudeGeometry(coeurForme, { depth: 0.15, bevelEnabled: false });
    const coeur = new THREE.Mesh(cg, M.coeur);
    coeur.rotation.x = Math.PI / 2;
    coeur.position.y = 0.15;
    coeur.castShadow = true;
    tag(coeur, 'coeur');
    scene.add(coeur);
    railLe(XC + 4, XMAX, () => G / 2 - 0.045, M.rail, 'coeur');
    railLe(XC + 4, XMAX, (x) => -G / 2 + 0.045 + f(x), M.rail, 'coeur');
    // Pattes de lièvre
    railLe(XC - 1.2, XC + 2.2, (x) => G / 2 - 0.045 - (x > XC ? (x - XC) * 0.06 : 0) - 0.1, M.rail, 'pattes');
    railLe(XC - 1.2, XC + 2.2, (x) => -G / 2 + 0.045 + f(x) + (x > XC ? (x - XC) * 0.06 : 0) + 0.1, M.rail, 'pattes');
    // Contre-rails
    railLe(XC - 2.5, XC + 2.5, () => -G / 2 + 0.12, M.rail, 'contre-rails', 0.13, 0.06);
    railLe(XC - 2.5, XC + 2.5, (x) => G / 2 + f(x) - 0.12, M.rail, 'contre-rails', 0.13, 0.06);

    // Boulon de calage (masqué par défaut)
    const boulon = new THREE.Group();
    const tige = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.5, 12), M.boulon);
    tige.rotation.x = Math.PI / 2;
    const tete = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.06, 6), M.boulon);
    tete.rotation.x = Math.PI / 2;
    tete.position.z = 0.27;
    boulon.add(tige, tete);
    boulon.visible = false;
    boulon.traverse((o) => tag(o, 'boulon'));
    scene.add(boulon);

    // Bogie
    const bogie = new THREE.Group();
    const roues: THREE.Mesh[] = [];
    for (const dx of [-1.25, 1.25]) {
      const essieu = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, G + 0.2, 10), M.acier);
      essieu.rotation.x = Math.PI / 2;
      essieu.position.set(dx, 0.45, 0);
      bogie.add(essieu);
      for (const dz of [-G / 2, G / 2]) {
        const roue = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.13, 24), M.roue);
        roue.rotation.x = Math.PI / 2;
        roue.position.set(dx, 0.6, dz);
        const boudin = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.03, 24), mat('#bc4a3c', 0.6, 0.4));
        boudin.rotation.x = Math.PI / 2;
        boudin.position.set(dx, 0.6, dz + (dz < 0 ? 0.07 : -0.07));
        bogie.add(roue, boudin);
        roues.push(roue);
      }
    }
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.3, G + 0.6), M.chassis);
    chassis.position.y = 1.05;
    bogie.add(chassis);
    bogie.visible = false;
    bogie.traverse((o) => { o.castShadow = true; });
    scene.add(bogie);

    // État animé
    let s = 0;                  // décalage des lames
    let rotC = 0;               // rotation des C
    let anim: ((dt: number) => boolean) | null = null;
    let surligne: Composant | null = null;

    const poserLames = () => {
      for (const l of lames) {
        const z0 = zLame(l.cote, l.x - 0.25, s);
        const z1 = zLame(l.cote, l.x + 0.25, s);
        l.b.position.set(l.x, 0.075, (z0 + z1) / 2);
        l.b.rotation.y = -Math.atan2(z1 - z0, 0.5);
      }
      for (const { t, x } of tringles) {
        const za = zLame('g', x, s);
        const zb = zLame('d', x, s);
        t.position.z = (za + zb) / 2;
      }
      cees.forEach((c, i) => { c.rotation.z = (i ? 1 : -1) * rotC; });
      const appliquee: 'g' | 'd' = s < 0.5 ? 'g' : 'd';
      boulon.position.set(1.1, 0.12, appliquee === 'g' ? G / 2 + 0.25 : -G / 2 - 0.25);
    };
    poserLames();

    const surligner = (c: Composant | null) => {
      surligne = c;
      for (const [k, objs] of Object.entries(groupes)) {
        for (const o of objs) {
          const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
          if (!m || !('emissive' in m)) continue;
          const sel = k === surligne;
          if (sel && !o.userData.matPropre) {
            o.userData.matPropre = m;
            const m2 = m.clone();
            m2.emissive = new THREE.Color('#7a4dff');
            m2.emissiveIntensity = 0.85;
            (o as THREE.Mesh).material = m2;
          } else if (!sel && o.userData.matPropre) {
            (o as THREE.Mesh).material = o.userData.matPropre;
            delete o.userData.matPropre;
          }
        }
      }
    };

    const vue = (v: 'ensemble' | 'pointe' | 'coeur') => {
      const cibles = {
        ensemble: { p: [-6, 8.5, 10], c: [7, 0, 1] },
        pointe: { p: [-2.5, 3.2, 3.6], c: [1.2, 0, 0] },
        coeur: { p: [XC - 3, 4.5, -4.5], c: [XC + 1, 0, 0.8] },
      }[v];
      camera.position.set(...(cibles.p as [number, number, number]));
      controls.target.set(...(cibles.c as [number, number, number]));
      controls.update();
    };
    vue('ensemble');

    const manoeuvrer = () => {
      if (anim) return;
      if (etat.current.boulon) {
        setMessage('Boulon de calage posé : l’aiguille est immobilisée. Retirez-le avant toute manœuvre.');
        return;
      }
      setMessage(null);
      const de = s;
      const vers = s < 0.5 ? 1 : 0;
      let t = 0;
      setControle(false);
      setOccupe(true);
      anim = (dt) => {
        t += dt;
        if (t < 1.1) { setPhase(1); rotC = Math.min(1, t / 1.1) * 1.2; }
        else if (t < 3.1) { setPhase(2); rotC = 1.2; s = de + (vers - de) * ((t - 1.1) / 2); }
        else if (t < 4.2) { setPhase(3); s = vers; rotC = 1.2 * (1 - (t - 3.1) / 1.1); }
        else {
          rotC = 0;
          s = vers;
          poserLames();
          setPhase(4);
          setControle(true);
          setPosition(vers ? 'deviee' : 'directe');
          setOccupe(false);
          return false;
        }
        poserLames();
        return true;
      };
    };

    const passer = (p: Passage) => {
      if (anim) return;
      setMessage(null);
      const devie = s > 0.5;
      // Branche empruntée : en pointe et en talon, celle donnée par l'aiguille ;
      // talonnage : l'autre branche, prise côté talon.
      const brancheDeviee = p === 'talonnage' ? !devie : devie;
      const enTalon = p !== 'pointe';
      const z = (x: number) => (brancheDeviee ? f(x) : 0);
      let x = enTalon ? XMAX - 1 : XMIN + 1;
      const v = 5.5;
      bogie.visible = true;
      setOccupe(true);
      let force = false;
      anim = (dt) => {
        x += (enTalon ? -1 : 1) * v * dt;
        const ang = Math.atan2(z(x + 0.5) - z(x - 0.5), 1);
        bogie.position.set(x, 0, z(x));
        bogie.rotation.y = -ang;
        roues.forEach((r) => { r.rotation.y += (enTalon ? -1 : 1) * v * dt / 0.45; });
        if (p === 'talonnage' && x < LB && !force) {
          force = true;
          const nonTalonnable = etat.current.talonnable === 'non';
          setControle(false);
          setMessage(nonTalonnable
            ? 'TALONNAGE : les roues forcent les lames. Aiguille non talonnable, verrouillée par VCC : verrou et tringlerie endommagés. Dérangement — arrêter et retenir les circulations, examen, boulon de calage, franchissement au pas (S6A art. 218 a).'
            : 'Talonnage d’une aiguille TNR : le levier reste immobilisé, la tringle élastique laisse basculer l’aiguille sous le train, puis elle reprend sa position.');
        }
        if (force) {
          const cible = brancheDeviee ? 1 : 0;
          const avancement = Math.max(0, Math.min(1, (LB - x) / LB));
          s = s + (cible - s) * Math.min(1, avancement * 3);
          poserLames();
        }
        if ((enTalon && x < XMIN + 1) || (!enTalon && x > XMAX - 1)) {
          bogie.visible = false;
          setOccupe(false);
          if (force) {
            if (etat.current.talonnable === 'TNR') {
              s = brancheDeviee ? 0 : 1;
              poserLames();
              setControle(true);
            } else {
              setPosition(s > 0.5 ? 'deviee' : 'directe');
            }
          }
          return false;
        }
        return true;
      };
    };

    api.current = {
      manoeuvrer,
      passer,
      surligner,
      boulon: (b) => { boulon.visible = b; poserLames(); },
      vue,
    };
    surligner('vcc');

    // Sélection à la souris / au doigt
    const ray = new THREE.Raycaster();
    const pointeur = new THREE.Vector2();
    let depart = { x: 0, y: 0 };
    const bas = (e: PointerEvent) => { depart = { x: e.clientX, y: e.clientY }; };
    const haut = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - depart.x, e.clientY - depart.y) > 6) return;
      const r = renderer.domElement.getBoundingClientRect();
      pointeur.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(pointeur, camera);
      const hit = ray.intersectObjects(scene.children, true).find((h) => h.object.userData.composant);
      if (hit) setChoisi(hit.object.userData.composant as Composant);
    };
    renderer.domElement.addEventListener('pointerdown', bas);
    renderer.domElement.addEventListener('pointerup', haut);

    const ro = new ResizeObserver(() => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    });
    ro.observe(el);

    let id = 0;
    let avant = performance.now();
    const boucle = (t: number) => {
      const dt = Math.min(0.05, (t - avant) / 1000);
      avant = t;
      if (anim && !anim(dt)) anim = null;
      controls.update();
      renderer.render(scene, camera);
      id = requestAnimationFrame(boucle);
    };
    id = requestAnimationFrame(boucle);

    return () => {
      cancelAnimationFrame(id);
      ro.disconnect();
      controls.dispose();
      renderer.dispose();
      el.removeChild(renderer.domElement);
    };
  }, []);

  useEffect(() => { api.current?.surligner(choisi); }, [choisi]);
  useEffect(() => { api.current?.boulon(boulon); }, [boulon, position]);

  const fiche = choisi ? FICHES[choisi] : null;
  return (
    <div className="aig3d">
      <header className="barre-quiz">
        <button className="petit" onClick={retour}>← Menu</button>
        <strong>Appareil de voie — branchement simple à gauche</strong>
        <span className="doux">Angle exagéré pour la lisibilité. Glissez pour tourner, pincez pour zoomer.</span>
      </header>
      <div className="aig3d-corps">
        <div className="scene" ref={hote}>
          {sansWebGL && (
            <div className="sans-webgl">
              <strong>La vue 3D ne peut pas s’afficher sur cet appareil.</strong>
              <p>Ce navigateur n’a pas accès à WebGL (appareil ancien, mode économie d’énergie, ou navigateur intégré à une application). Ouvrez le lien dans Chrome ou Safari. Les fiches des composants restent consultables à côté.</p>
            </div>
          )}
          <div className="etat-aig">
            <span>Position <strong>{position}</strong></span>
            <span className={controle ? 'ok' : 'ko'}>{controle ? 'Contrôle obtenu' : 'SANS CONTRÔLE'}</span>
          </div>
          <div className="vues">
            <button className="petit" onClick={() => api.current?.vue('ensemble')}>Ensemble</button>
            <button className="petit" onClick={() => api.current?.vue('pointe')}>Pointe</button>
            <button className="petit" onClick={() => api.current?.vue('coeur')}>Cœur</button>
          </div>
        </div>
        <aside className="aig3d-panneau">
          <section>
            <h3>Manœuvre</h3>
            <button className="primaire" onClick={() => api.current?.manoeuvrer()} disabled={occupe || sansWebGL}>
              Manœuvrer vers {position === 'directe' ? 'déviée' : 'directe'}
            </button>
            <ol className="phases">
              {PHASES.map((p, i) => (
                <li key={i} className={i === phase ? 'actif' : i < phase ? 'fait' : ''}>
                  <strong>{p.nom}</strong>
                  {i === phase && <p>{p.detail}</p>}
                </li>
              ))}
            </ol>
          </section>
          <section>
            <h3>Faire passer un essieu</h3>
            <div className="actions">
              <button className="petit" onClick={() => api.current?.passer('pointe')} disabled={occupe || sansWebGL}>En pointe</button>
              <button className="petit" onClick={() => api.current?.passer('talon')} disabled={occupe || sansWebGL}>En talon (bien disposée)</button>
              <button className="petit" onClick={() => api.current?.passer('talonnage')} disabled={occupe || sansWebGL}>Talonnage (mal disposée)</button>
            </div>
            <div className="actions">
              <span className="doux">Aiguille :</span>
              <button className={`petit ${talonnable === 'non' ? 'actif' : ''}`} onClick={() => setTalonnable('non')}>non talonnable (VCC)</button>
              <button className={`petit ${talonnable === 'TNR' ? 'actif' : ''}`} onClick={() => setTalonnable('TNR')}>TNR</button>
            </div>
            <label className="case">
              <input id="boulon" type="checkbox" checked={boulon} onChange={(e) => setBoulon(e.target.checked)} /> Boulon de calage posé
            </label>
            {message && <p className="message-aig">{message}</p>}
          </section>
          <section>
            <h3>Composants</h3>
            <div className="puces">
              {(Object.keys(FICHES) as Composant[]).map((c) => (
                <button key={c} className={`petit ${choisi === c ? 'actif' : ''}`} onClick={() => setChoisi(c)}>{FICHES[c].nom}</button>
              ))}
            </div>
            {fiche && (
              <div className="fiche">
                <h4>{fiche.nom}</h4>
                <p>{fiche.texte}</p>
                {fiche.ref && <small className="doux">{fiche.ref}</small>}
              </div>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
