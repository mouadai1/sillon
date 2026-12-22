// Traversées : traversée oblique (TO), traversée-jonction simple (TJS) et double (TJD).
// Deux voies A (horizontale) et B (inclinée de tg α) se coupent au centre.
// Quatre cœurs : deux cœurs de croisement (angles aigus, aux bouts du losange)
// et deux cœurs de traversée (angles obtus, au milieu). Les TJS/TJD ajoutent
// des jonctions courbes et leurs aiguilles. Angle exagéré pour la lisibilité.
// Repère : x le long de la voie A, lat à gauche, z = −lat.

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { balayer, lisse, RAIL, smax, smin, type Pt } from './scene';
import { nommer } from './pieces';
import { FICHES, type Composant } from './catalogue';
import { bilanDeraillement, creerEffets, type Bilan, type CauseDeraillement } from './degats';

export type TypeTraversee = 'TO' | 'TJS' | 'TJD';
export type VueT = 'ensemble' | 'obtus' | 'aigu' | 'ouest' | 'est';

const G = 1.435;
const H = G / 2;
const TANA = 0.2;
const ALPHA = Math.atan(TANA);
const HB = H / Math.cos(ALPHA);
const XMIN = -24;
const XMAX = 24;
const Y0 = 0.02;
const YR = 0.18;
const A = 4.5;                                   // pointe des aiguilles, depuis le centre, le long de chaque voie
const RJ = A / Math.tan(ALPHA / 2);              // rayon des jonctions
const LBT = 3.0;                                 // longueur des aiguilles (TJ : 9 m au plus ; ici réduite)
const OUVT = 0.11;
const FL = 0.117;                                // contre-rail : écart d’axe à axe (ornière + champignon)
const GAP = 0.12;

const V = (x: number, lat: number, y: number) => new THREE.Vector3(x, y, -lat);
// Files de rails des deux voies
const AL = () => H;
const AR = () => -H;
const BL = (x: number) => TANA * x + HB;
const BR = (x: number) => TANA * x - HB;
// Jonction 1 (A ouest → B est, tourne à gauche) : arcs de centre (−A, RJ), prolongés par leurs tangentes.
const arc = (r: number, droiteFin: (x: number) => number) => (x: number) => {
  const x0 = -A;
  const x1 = -A + r * Math.sin(ALPHA);
  if (x <= x0) return RJ - r;
  if (x >= x1) return droiteFin(x);
  return RJ - Math.sqrt(r * r - (x - x0) ** 2);
};
const C1L = arc(RJ - H, BL);
const C1R = arc(RJ + H, BR);
const C1 = arc(RJ, (x) => TANA * x);
const rot = (f: (x: number) => number) => (x: number) => -f(-x);
const C2L = rot(C1R);
const C2R = rot(C1L);
const C2 = rot(C1);

// Croisements
const XW = -(H + HB) / TANA;                     // cœur de croisement ouest : file droite de A × file gauche de B
const XOL = (H - HB) / TANA;                     // cœur de traversée gauche : file gauche de A × file gauche de B
const XOR = -XOL;                                // cœur de traversée droit

// Aiguilles : écart à la contre-aiguille, ouverture
const hwT = (u: number) => 0.006 + 0.029 * Math.min(1, Math.max(0, u) / 1.2);
const offT = (u: number) => 0.036 + hwT(u);
const dT = (u: number) => OUVT * Math.pow(Math.max(0, 1 - u / LBT), 1.3);
const profilLameT = (u: number, miroir: boolean): Pt[] => {
  const h = hwT(u);
  const t = Math.min(1, Math.max(0, u) / 1.2);
  const yt = YR - 0.012 * (1 - t);
  const yb = Y0 + 0.032;
  const web = Math.min(0.008, h * 0.9);
  const hb = yt - 0.036;
  const fs = Math.max(0.004, offT(u) - 0.0165);
  const p: Pt[] = [[-0.055, yb], [fs, yb], [fs, yb + 0.011], [web, yb + 0.024], [web, hb - 0.012], [h, hb], [h, yt],
    [-h, yt], [-h, hb], [-web, hb - 0.012], [-web, yb + 0.024], [-0.055, yb + 0.011]];
  return miroir ? p.map(([a, b]) => [-a, b] as Pt) : p;
};
const XTW = -A * Math.cos(ALPHA);
const XTE = A * Math.cos(ALPHA);
// Lames « ouest » (non tournées). p : position de l’extrémité (0 ou 1).
const lames = {
  // Aiguillage de la voie A, côté ouest (jonction 1). p = 0 : voie A directe ; 1 : jonction 1.
  aDroite: (p: number) => (x: number) => { const u = x + A; return C1L(x) - smax(C1L(x) - H, offT(u)) - p * dT(u); },
  aCourbe: (p: number) => (x: number) => { const u = x + A; return -H + smax(C1R(x) + H, offT(u)) + (1 - p) * dT(u); },
  // Aiguillage de la voie B, côté est (jonction 1). p = 0 : jonction 1 ; 1 : voie B directe.
  bCourbeEst: (p: number) => (x: number) => { const u = (XTE - x) / Math.cos(ALPHA); return BR(x) + smax(C1R(x) - BR(x), offT(u)) + p * dT(u); },
  // Aiguillage de la voie B, côté ouest (jonction 2). p = 0 : jonction 2 ; 1 : voie B directe.
  bDroiteOuest: (p: number) => (x: number) => { const u = (x - XTW) / Math.cos(ALPHA); return C2R(x) + smax(BR(x) - C2R(x), offT(u)) + (1 - p) * dT(u); },
};

export interface RappelsT {
  etat: (e: { W: number; E: number; occupe: boolean }) => void;
  piece: (nom: string, c: Composant) => void;
  message: (t: string | null, grave?: boolean) => void;
  train: (b: boolean) => void;
  bilan: (b: Bilan | null) => void;
}

export interface SceneT {
  manoeuvrer: (cote: 'W' | 'E') => void;
  itineraire: (de: 'A' | 'B', vers: 'A' | 'B') => void;
  jouerTrain: (de: 'A' | 'B', sousTrain?: boolean) => void;
  reparer: () => void;
  voirPointDeMontee: () => void;
  vue: (v: VueT) => void;
  noms: (b: boolean) => void;
  ralenti: (b: boolean) => void;
  detruire: () => void;
}

export function creerTraversee(el: HTMLElement, type: TypeTraversee, rappels: RappelsT): SceneT {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  el.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#0d1d20');
  scene.fog = new THREE.Fog('#0d1d20', 40, 90);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.03, 300);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.maxPolarAngle = Math.PI * 0.495;
  controls.minDistance = 0.4;
  controls.maxDistance = 60;
  scene.add(new THREE.HemisphereLight('#d6ecff', '#2b2a24', 1.15));
  const soleil = new THREE.DirectionalLight('#fff3dc', 2.1);
  soleil.position.set(-8, 22, 12);
  soleil.castShadow = true;
  soleil.shadow.mapSize.set(2048, 2048);
  Object.assign(soleil.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 60 });
  scene.add(soleil);

  const mat = (c: string, m = 0.3, r = 0.6, side: THREE.Side = THREE.FrontSide) => new THREE.MeshStandardMaterial({ color: c, metalness: m, roughness: r, side });
  const M = {
    rail: mat('#a7afb5', 0.3, 0.42, THREE.DoubleSide),
    lame: mat('#e4e9ed', 0.3, 0.32, THREE.DoubleSide),
    coeur: mat('#c2c8cc', 0.3, 0.45, THREE.DoubleSide),
    traverse: mat('#6b5137', 0.05, 0.9),
    ballast: mat('#3d3a35', 0, 1),
    fonte: mat('#5a6168', 0.4, 0.6),
    acier: mat('#4f86ab', 0.3, 0.5),
    acierFonce: mat('#35576d', 0.35, 0.5),
    plaque: mat('#d3d8da', 0.5, 0.25),
    moteur: mat('#5d6b3a', 0.3, 0.6),
    roue: mat('#2b2f33', 0.6, 0.45),
    boudin: mat('#bc4a3c', 0.5, 0.45),
    caisse: new THREE.MeshStandardMaterial({ color: '#1f5e88', metalness: 0.3, roughness: 0.5, transparent: true, opacity: 0.82 }),
  };
  const ajouter = <T extends THREE.Object3D>(o: T, c: Composant, nom?: string): T => {
    if (nom) nommer(o, nom);
    o.traverse((x) => { x.userData.composant = c; });
    scene.add(o);
    return o;
  };
  const bloc = (x0: number, x1: number, l0: number, l1: number, y0: number, y1: number, m: THREE.Material) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(l1 - l0)), m);
    b.position.copy(V((x0 + x1) / 2, (l0 + l1) / 2, (y0 + y1) / 2));
    b.castShadow = true;
    b.receiveShadow = true;
    return b;
  };
  const barreGeo = new THREE.CylinderGeometry(1, 1, 1, 10);
  const HAUT = new THREE.Vector3(0, 1, 0);
  const tendre = (b: THREE.Mesh, a: THREE.Vector3, c: THREE.Vector3, r: number) => {
    const d = c.clone().sub(a);
    const l = d.length();
    b.position.copy(a).addScaledVector(d, 0.5);
    b.quaternion.setFromUnitVectors(HAUT, d.normalize());
    b.scale.set(r, Math.max(l, 1e-4), r);
  };

  const jonctions = type !== 'TO';
  const double = type === 'TJD';

  // ---------------------------------------------------------------- Sol, ballast, traverses
  const sol = new THREE.Mesh(new THREE.PlaneGeometry(140, 90), mat('#24302a', 0, 1));
  sol.rotation.x = -Math.PI / 2;
  sol.position.y = -0.33;
  sol.receiveShadow = true;
  scene.add(sol);
  ajouter(bloc(XMIN - 2, XMAX + 2, BR(XMIN) - 1.5, BL(XMAX) + 1.5, -0.33, -0.08, M.ballast), 'traverses', 'Ballast');
  const mats: THREE.Matrix4[] = [];
  for (let x = XMIN; x <= XMAX + 0.01; x += 0.6) {
    const files = [AL(), AR(), BL(x), BR(x)];
    if (jonctions) files.push(C1L(x), C1R(x));
    if (double) files.push(C2L(x), C2R(x));
    const ecartees = Math.abs(TANA * x) > 3.1;
    const groupes = ecartees ? [[AL(), AR()], [BL(x), BR(x)]] : [files];
    for (const g of groupes) {
      const l0 = Math.min(...g) - 0.95;
      const l1 = Math.max(...g) + 0.95;
      mats.push(new THREE.Matrix4().compose(V(x, (l0 + l1) / 2, -0.08), new THREE.Quaternion(), new THREE.Vector3(0.26, 0.16, l1 - l0)));
    }
  }
  const trav = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), M.traverse, mats.length);
  mats.forEach((m, i) => trav.setMatrixAt(i, m));
  trav.castShadow = true;
  trav.receiveShadow = true;
  ajouter(trav, 'traverses', 'Traverse en bois (longue sous l’appareil)');

  // ---------------------------------------------------------------- Rails fixes
  const rail = (x0: number, x1: number, lat: (x: number) => number, c: Composant, nom: string, m = M.rail) => {
    if (x1 - x0 < 0.02) return null;
    const { geo } = balayer(Math.max(4, Math.ceil((x1 - x0) / 0.3)), x0, x1, lat, () => RAIL);
    const r = new THREE.Mesh(geo, m);
    r.castShadow = true;
    r.receiveShadow = true;
    return ajouter(r, c, nom);
  };
  // Une pièce et sa tournée de 180° (l’appareil est symétrique par rapport à son centre)
  const deux = (x0: number, x1: number, lat: (x: number) => number, c: Composant, nom: string, nomRot = nom, m = M.rail) => {
    rail(x0, x1, lat, c, nom, m);
    rail(-x1, -x0, rot(lat), c, nomRot, m);
  };
  // Pattes de lièvre au cœur de croisement ouest (file droite de A × file gauche de B)
  const ailA = (x: number) => smax(AR(), BL(x) + FL, 0.012);
  const ailB = (x: number) => smin(BL(x), AR() - FL, 0.012);
  // G1 : file droite de A, de l’ouest au cœur de traversée droit
  deux(XMIN, XW - 1.6, AR, 'contre-aiguille', 'Rail de la voie A (file droite)', 'Rail de la voie A (file gauche)');
  deux(XW - 1.6, XW + 2.4, ailA, 'pattes', 'Patte de lièvre du cœur de croisement');
  deux(XW + GAP, XOR - GAP, AR, 'coeur', 'Rail de la voie A — branche de la pointe de cœur, vers le cœur de traversée', 'Rail de la voie A — vers le cœur de traversée');
  // G6 : file gauche de B, de l’ouest au cœur de traversée gauche
  deux(XMIN, XW - 1.6, BL, 'contre-aiguille', 'Rail de la voie B (file gauche)', 'Rail de la voie B (file droite)');
  deux(XW - 1.6, XW + 2.4, ailB, 'pattes', 'Patte de lièvre du cœur de croisement');
  deux(XW + GAP, XOL - GAP, BL, 'coeur', 'Rail de la voie B — branche de la pointe de cœur, vers le cœur de traversée', 'Rail de la voie B — vers le cœur de traversée');
  // Pointes de cœur de croisement (remplissage entre les deux branches)
  for (const s of [1, -1]) {
    const forme = new THREE.Shape();
    const p = (x: number, l: number) => [s * x, -(s * l)] as const;
    forme.moveTo(...p(XW + 0.02, AR()));
    forme.lineTo(...p(XW + 0.8, AR() - 0.03));
    forme.lineTo(...p(XW + 0.8, BL(XW + 0.8) + 0.03));
    forme.closePath();
    const nez = new THREE.Mesh(new THREE.ExtrudeGeometry(forme, { depth: 0.07, bevelEnabled: false }), M.coeur);
    nez.rotation.x = Math.PI / 2;
    nez.position.y = YR;
    ajouter(nez, 'coeur', 'Pointe de cœur de croisement (rails assemblés ou acier au manganèse moulé)');
    const lac = bloc(s * (XW - 0.5), s * (XW + 0.1), s * AR() - 0.02, s * AR() + 0.02, YR - 0.002, YR, new THREE.MeshBasicMaterial({ color: '#ff8a65', transparent: true, opacity: 0.55 }));
    ajouter(lac, 'coeur', 'Lacune du cœur de croisement — le boudin y passe');
  }
  // Contre-rails des cœurs de croisement (sur les files opposées)
  deux(XW - 2.2, XW + 2.2, () => AL() - FL, 'contre-rails', 'Contre-rail (voie A) — face au cœur de croisement');
  deux(XW - 2.2, XW + 2.2, (x) => BR(x) + FL / Math.cos(ALPHA), 'contre-rails', 'Contre-rail (voie B) — face au cœur de croisement');
  for (const s of [1, -1]) {
    for (const x of [XW - 1.5, XW, XW + 1.5]) {
      for (const [lr, lc] of [[AL(), AL() - FL], [BR(x), BR(x) + FL]] as const) {
        const sg = Math.sign(lc - lr);
        ajouter(bloc(s * (x - 0.1), s * (x + 0.1), s * (lr - sg * 0.12), s * (lc + sg * 0.06), 0, Y0, M.fonte), 'contre-rails', 'Support de contre-rail (50 SM / 50 SL)');
        ajouter(bloc(s * (x - 0.05), s * (x + 0.05), s * (lr + sg * 0.01), s * (lc - sg * 0.01), Y0 + 0.05, Y0 + 0.11, M.acierFonce), 'contre-rails', 'Entretoise de liaison (contre-rail – rail)');
      }
    }
  }

  // Cœurs de traversée (angles obtus) : pointes, contre-rails coudés, lacunes, crapauds de butée
  for (const s of [1, -1]) {
    const X = s * XOL;
    const L = s * H;
    const enveloppeExt = (x: number) => (s > 0 ? Math.max(AL(), BL(x)) : Math.min(AR(), BR(x)));
    const enveloppeInt = (x: number) => (s > 0 ? Math.min(AL(), BL(x)) : Math.max(AR(), BR(x)));
    rail(X - 1.4, X + 1.4, (x) => enveloppeExt(x) + s * FL, 'coeur-traversee', 'Contre-rail coudé extérieur du cœur de traversée — guide une roue pour que l’autre ne heurte pas la pointe');
    rail(X - 1.4, X + 1.4, (x) => enveloppeInt(x) - s * FL, 'coeur-traversee', 'Contre-rail coudé intérieur du cœur de traversée');
    for (const sx of [-1, 1]) {
      const forme = new THREE.Shape();
      const x0 = X + sx * 0.06;
      const x1 = X + sx * 0.55;
      const pa = (x: number, l: number) => [x, -l] as const;
      const ra = s > 0 ? AL() : AR();
      const rb = s > 0 ? BL(x1) : BR(x1);
      forme.moveTo(...pa(x0, L));
      forme.lineTo(...pa(x1, Math.max(ra, rb) - 0.01));
      forme.lineTo(...pa(x1, Math.min(ra, rb) + 0.01));
      forme.closePath();
      const pointe = new THREE.Mesh(new THREE.ExtrudeGeometry(forme, { depth: 0.07, bevelEnabled: false }), M.coeur);
      pointe.rotation.x = Math.PI / 2;
      pointe.position.y = YR;
      ajouter(pointe, 'coeur-traversee', 'Pointe de traversée (cœur de traversée en rails assemblés ou acier moulé)');
    }
    ajouter(bloc(X - 0.09, X + 0.09, L - 0.025, L + 0.025, YR - 0.002, YR, new THREE.MeshBasicMaterial({ color: '#ff8a65', transparent: true, opacity: 0.55 })), 'coeur-traversee', 'Lacune du cœur de traversée — fonction de l’angle et de l’ornière');
    for (const x of [X - 0.9, X + 0.9]) {
      const le = enveloppeExt(x) + s * (FL + 0.06);
      ajouter(bloc(x - 0.07, x + 0.07, le - 0.04, le + 0.04, Y0, Y0 + 0.06, M.fonte), 'coeur-traversee', 'Crapaud de butée — empêche le déplacement transversal du cœur (pas d’entretoise entre les deux cœurs : isolement)');
    }
  }

  // ---------------------------------------------------------------- Voies sans jonction (TO, et côtés libres de la TJS)
  if (!jonctions) {
    deux(XMIN, XOL - GAP, AL, 'contre-aiguille', 'Rail de la voie A (file gauche)', 'Rail de la voie A (file droite)');
    // B : file droite à l’ouest jusqu’au cœur de traversée droit, file gauche à l’est depuis le cœur gauche
    deux(XMIN, XOR - GAP, BR, 'contre-aiguille', 'Rail de la voie B (file droite)', 'Rail de la voie B (file gauche)');
  }

  // ---------------------------------------------------------------- Jonctions et aiguilles
  interface Lame { maj: () => void; mesh: THREE.Mesh; x0: number; x1: number; lat: (x: number) => number }
  const lamesD: Lame[] = [];
  let W = 0;
  let E = type === 'TJS' ? 1 : 0;
  const lame = (x0: number, x1: number, fn: () => (x: number) => number, uDe: (x: number) => number, miroir: boolean, nom: string, rotation: boolean) => {
    const latF = (x: number) => (rotation ? -fn()(-x) : fn()(x));
    const b = balayer(40, rotation ? -x1 : x0, rotation ? -x0 : x1, latF, (x) => profilLameT(uDe(rotation ? -x : x), rotation ? !miroir : miroir));
    const m = new THREE.Mesh(b.geo, M.lame);
    m.castShadow = true;
    ajouter(m, 'aiguille', nom);
    const l: Lame = { maj: b.maj, mesh: m, x0, x1, lat: latF };
    lamesD.push(l);
    return l;
  };
  const coteO = (n: string) => `${n} — côté ouest`;
  const coteE = (n: string) => `${n} — côté est`;
  if (jonctions) {
    // Contre-aiguille courbe de la jonction 1 : file gauche de A, puis arc, puis file gauche de B
    rail(XMIN, XMAX, C1L, 'contre-aiguille', 'Contre-aiguille courbe : file gauche de A, puis rail extérieur de la jonction 1, puis file gauche de B');
    // Aiguillage A ouest : lame droite + rail de raccord jusqu’au cœur de traversée gauche
    const uAo = (x: number) => x + A;
    lame(-A, -A + LBT, () => lames.aDroite(W), uAo, false, coteO('Aiguille droite de la voie A (TJ)'), false);
    rail(-A + LBT, XOL - GAP, AL, 'intermediaires', 'Rail de raccord de la voie A, vers le cœur de traversée');
    // Jonction 1 : file droite = lame courbe (ouest), rail courbe, lame courbe (est)
    lame(-A, -A + LBT, () => lames.aCourbe(W), uAo, true, coteO('Aiguille courbe de la jonction 1 (intérieure)'), false);
    const xFin1 = -A + (RJ + H) * Math.sin(ALPHA);
    rail(-A + LBT, xFin1 - LBT * Math.cos(ALPHA), C1R, 'intermediaires', 'Rail courbe de la jonction 1 (file droite)');
    const uBe = (x: number) => (XTE - x) / Math.cos(ALPHA);
    lame(xFin1 - LBT * Math.cos(ALPHA), xFin1 + 0.05, () => lames.bCourbeEst(E), uBe, false, coteE('Aiguille courbe de la jonction 1 (intérieure)'), false);
    // Aiguillage B est : lame droite (file gauche de B) + raccord jusqu’au cœur de traversée gauche
    lame(XTE - LBT * Math.cos(ALPHA), XTE, () => (x: number) => {
      const u = (XTE - x) / Math.cos(ALPHA);
      return C1L(x) - smax(C1L(x) - BL(x), offT(u)) - (1 - E) * dT(u);
    }, uBe, false, coteE('Aiguille droite de la voie B (TJ)'), false);
    rail(XOL + GAP, XTE - LBT * Math.cos(ALPHA), BL, 'intermediaires', 'Rail de raccord de la voie B, vers le cœur de traversée');
    if (double) {
      // Tout ce qui précède, tourné de 180° : jonction 2 et aiguillages A est / B ouest.
      rail(XMIN, XMAX, C2R, 'contre-aiguille', 'Contre-aiguille courbe : file droite de B, puis rail extérieur de la jonction 2, puis file droite de A');
      lame(-A, -A + LBT, () => lames.aDroite(E), uAo, false, coteE('Aiguille droite de la voie A (TJ)'), true);
      rail(XOR + GAP, A - LBT, AR, 'intermediaires', 'Rail de raccord de la voie A, vers le cœur de traversée');
      lame(-A, -A + LBT, () => lames.aCourbe(E), uAo, true, coteE('Aiguille courbe de la jonction 2 (intérieure)'), true);
      rail(-(xFin1 - LBT * Math.cos(ALPHA)), A - LBT, C2L, 'intermediaires', 'Rail courbe de la jonction 2 (file gauche)');
      lame(xFin1 - LBT * Math.cos(ALPHA), xFin1 + 0.05, () => lames.bCourbeEst(W), uBe, false, coteO('Aiguille courbe de la jonction 2 (intérieure)'), true);
      lame(XTE - LBT * Math.cos(ALPHA), XTE, () => (x: number) => {
        const u = (XTE - x) / Math.cos(ALPHA);
        return C1L(x) - smax(C1L(x) - BL(x), offT(u)) - (1 - W) * dT(u);
      }, uBe, false, coteO('Aiguille droite de la voie B (TJ)'), true);
      rail(XTW + LBT * Math.cos(ALPHA), XOR - GAP, BR, 'intermediaires', 'Rail de raccord de la voie B, vers le cœur de traversée');
    } else {
      // TJS : la voie A à l’est et la voie B à l’ouest restent droites.
      rail(XOR + GAP, XMAX, AR, 'contre-aiguille', 'Rail de la voie A (file droite)');
      rail(XMIN, XOR - GAP, BR, 'contre-aiguille', 'Rail de la voie B (file droite)');
    }
  }
  // Voie A file gauche, de l’est au cœur de traversée gauche ; voie B file droite, de l’est au cœur droit (toujours)
  // (déjà posées par « deux » via les rotations de G1 et G6)

  // Coussinets de glissement, butées, tringles, verrous et mécanismes des aiguillages
  interface Aig { x0: number; x1: number; lames: Lame[]; cote: 'W' | 'E'; tringles: THREE.Mesh[]; xs: number[] }
  const aigs: Aig[] = [];
  if (jonctions) {
    const groupe = (cote: 'W' | 'E', ls: Lame[]) => {
      const xmin = Math.min(...ls.map((l) => {
        l.mesh.geometry.computeBoundingBox();
        return l.mesh.geometry.boundingBox!.min.x;
      }));
      const xmax = Math.max(...ls.map((l) => l.mesh.geometry.boundingBox!.max.x));
      const xs = cote === 'W' ? [xmin + 0.3, xmin + 1.5] : [xmax - 0.3, xmax - 1.5];
      const tr = xs.map(() => ajouter(new THREE.Mesh(barreGeo, M.acier), 'tringle1', 'Tringle d’écartement (acier forgé, rond de 35 mm)'));
      aigs.push({ x0: xmin, x1: xmax, lames: ls, cote, tringles: tr, xs });
      // Coussinets sous les lames
      for (let x = Math.ceil(xmin / 0.6) * 0.6; x < xmax; x += 0.6) {
        for (const l of ls) {
          const lat = l.lat(x);
          ajouter(bloc(x - 0.1, x + 0.1, lat - 0.18, lat + 0.18, Y0 - 0.005, Y0 + 0.03, M.plaque), 'coussinets', 'Coussinet de glissement en acier moulé — plaque de glissement');
        }
      }
    };
    const W1 = lamesD.filter((l) => l.mesh.userData.nom.includes('côté ouest'));
    const E1 = lamesD.filter((l) => l.mesh.userData.nom.includes('côté est'));
    // Chaque aiguillage : ses deux lames voisines
    const parPaires = (ls: Lame[]) => {
      const p: Lame[][] = [];
      const reste = [...ls];
      while (reste.length) {
        const a = reste.shift()!;
        const i = reste.findIndex((b) => Math.abs(Math.min(b.x0, b.x1) - Math.min(a.x0, a.x1)) < 0.6 || Math.abs(Math.max(b.x0, b.x1) - Math.max(a.x0, a.x1)) < 0.6);
        p.push(i >= 0 ? [a, reste.splice(i, 1)[0]] : [a]);
      }
      return p;
    };
    for (const pr of parPaires(W1)) groupe('W', pr);
    for (const pr of parPaires(E1)) groupe('E', pr);
  }
  // Verrous carter-coussinet (bâtis) aux pointes des aiguilles extérieures, mécanismes et tringles de manœuvre
  // Le mécanisme se pose à gauche (latMoteur > 0) ou à droite ; la tringle de manœuvre passe sous les rails.
  const latMoteur = (cote: 'W' | 'E', x: number) => (cote === 'W' ? C1L(x) + 1.35 : double ? C2R(x) - 1.35 : BL(x) + 1.35);
  const mecas: { cote: 'W' | 'E'; tm: THREE.Mesh; liaison: THREE.Mesh | null; x: number }[] = [];
  if (jonctions) {
    const vcc = (x: number, lat: number, sg: number, nom: string) => {
      const g = new THREE.Group();
      g.add(bloc(x - 0.12, x + 0.18, lat + sg * 0.08, lat + sg * 0.42, 0, 0.1, M.fonte));
      g.add(bloc(x - 0.125, x + 0.185, lat + sg * 0.075, lat + sg * 0.425, 0.1, 0.125, mat('#46606c', 0.3, 0.5)));
      ajouter(g, 'vcc', nom);
    };
    // Aiguillage A ouest : extérieures = contre-aiguilles des files extérieures
    vcc(-A, AL(), 1, 'VCC I 58 — aiguille extérieure (voie A, ouest)');
    vcc(-A, AR(), -1, double ? 'VCC I 58 — aiguille extérieure (voie A, ouest)' : 'VCC — aiguille de la TJS (voie A, ouest)');
    vcc(XTE, BR(XTE), -1, 'VCC I 58 — aiguille extérieure (voie B, est)');
    if (!double) vcc(XTE - 0.3, BL(XTE - 0.3), 1, 'VCC J 58 — aiguille intérieure de la TJS (écartement réduit, bâti et C-main plus petits)');
    if (double) {
      vcc(A, AR(), -1, 'VCC I 58 — aiguille extérieure (voie A, est)');
      vcc(A, AL(), 1, 'VCC I 58 — aiguille extérieure (voie A, est)');
      vcc(XTW, BL(XTW), 1, 'VCC I 58 — aiguille extérieure (voie B, ouest)');
    }
    for (const cote of ['W', 'E'] as const) {
      const x = cote === 'W' ? -A + 0.6 : A - 0.6;
      const latM = latMoteur(cote, x);
      const m = new THREE.Group();
      m.add(bloc(x - 0.3, x + 0.3, latM - 0.32, latM + 0.32, 0, 0.34, M.moteur));
      m.add(bloc(x - 0.31, x + 0.31, latM - 0.33, latM + 0.33, 0.34, 0.37, mat('#4c5830', 0.3, 0.6)));
      m.userData.cote = cote;
      ajouter(m, 'moteur', cote === 'W'
        ? (double ? 'Mécanisme électrique de la demi-TJD ouest (manœuvre ensemble les aiguilles des voies A et B)' : 'Mécanisme électrique de l’aiguillage A (TJS)')
        : (double ? 'Mécanisme électrique de la demi-TJD est' : 'Mécanisme électrique de l’aiguillage B (TJS)'));
      const tm = ajouter(new THREE.Mesh(barreGeo, M.acier), 'manoeuvre', 'Tringle de manœuvre');
      const liaison = double ? ajouter(new THREE.Mesh(barreGeo, M.acierFonce), 'tringle1', 'Liaison des premières tringles : les aiguilles intérieures suivent les extérieures') : null;
      mecas.push({ cote, tm, liaison, x });
    }
  }

  // ---------------------------------------------------------------- Itinéraire (liseré) et train
  const itin = (de: 'A' | 'B', w = W, e = E): { ok: boolean; vers: 'A' | 'B'; lat: (x: number) => number; talon: 'W' | 'E' | null; tExige: number | null } => {
    if (type === 'TO') return { ok: true, vers: de, lat: de === 'A' ? () => 0 : (x) => TANA * x, talon: null, tExige: null };
    if (de === 'A') {
      if (w < 0.5) {
        if (double && e > 0.5) return { ok: false, vers: 'A', lat: () => 0, talon: 'E', tExige: 0 };
        return { ok: true, vers: 'A', lat: () => 0, talon: null, tExige: null };
      }
      return { ok: e < 0.5, vers: 'B', lat: C1, talon: e < 0.5 ? null : 'E', tExige: 0 };
    }
    // départ de B à l’ouest
    if (!double || w > 0.5) return { ok: e > 0.5, vers: 'B', lat: (x) => TANA * x, talon: e > 0.5 ? null : 'E', tExige: 1 };
    return { ok: e > 0.5, vers: 'A', lat: C2, talon: e > 0.5 ? null : 'E', tExige: 1 };
  };
  const liseres: THREE.Mesh[] = [];
  const mLis = new THREE.MeshBasicMaterial({ color: '#52d273', transparent: true, opacity: 0.55, depthWrite: false });
  const ruban = (lat: (x: number) => number) => {
    const { geo } = balayer(160, XMIN + 1, XMAX - 1, lat, () => [[-0.3, YR + 0.006], [0.3, YR + 0.006], [0.3, YR + 0.008], [-0.3, YR + 0.008]]);
    const m = new THREE.Mesh(geo, mLis);
    m.visible = false;
    scene.add(m);
    return m;
  };
  const rubans = { AA: ruban(() => 0), BB: ruban((x) => TANA * x), AB: ruban(C1), BA: ruban(C2) };
  void liseres;

  const fabriquerEssieu = () => {
    const e = new THREE.Group();
    const axe = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, G + 0.2, 12), M.acier);
    axe.rotation.x = Math.PI / 2;
    axe.position.y = YR + 0.45;
    e.add(nommer(axe, 'Corps d’essieu'));
    for (const l of [-H, H]) {
      const roue = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.13, 28), M.roue);
      roue.rotation.x = Math.PI / 2;
      roue.position.copy(V(0, l, YR + 0.45));
      const boudin = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.028, 28), M.boudin);
      boudin.rotation.x = Math.PI / 2;
      boudin.position.copy(V(0, l - Math.sign(l) * 0.05, YR + 0.45));
      e.add(nommer(roue, 'Roue'), nommer(boudin, 'Boudin'));
    }
    return ajouter(e, 'essieu', 'Essieu');
  };
  const OFF = [0, 2.5, 8.5, 11];
  const essieux = OFF.map(() => fabriquerEssieu());
  const caisse = new THREE.Mesh(new THREE.BoxGeometry(12.4, 0.3, 2.6), M.caisse);
  ajouter(caisse, 'essieu', 'Wagon');
  const cacherTrain = () => { essieux.forEach((e) => { e.visible = false; }); caisse.visible = false; };
  cacherTrain();

  // ---------------------------------------------------------------- Étiquettes, sélection
  const calque = document.createElement('div');
  calque.className = 'etiquettes';
  el.appendChild(calque);
  const bulleEl = document.createElement('div');
  bulleEl.className = 'etiq bulle';
  bulleEl.style.display = 'none';
  calque.appendChild(bulleEl);
  const effets = creerEffets(scene, calque, 0.6, XMIN);
  let apresDeraillement = false;
  let trainDeraille = false;
  let bulle: { p: THREE.Vector3; fin: number } | null = null;
  const reperes: { d: HTMLDivElement; p: THREE.Vector3 }[] = [];
  const repere = (p: THREE.Vector3, t: string) => {
    const d = document.createElement('div');
    d.className = 'etiq repere';
    d.textContent = t;
    calque.appendChild(d);
    reperes.push({ d, p });
  };
  repere(V(XW, AR(), 0.6), 'CŒUR DE CROISEMENT');
  repere(V(-XW, -AR(), 0.6), 'CŒUR DE CROISEMENT');
  repere(V(XOL, AL(), 0.7), 'CŒUR DE TRAVERSÉE');
  repere(V(XOR, AR(), 0.7), 'CŒUR DE TRAVERSÉE');
  repere(V(XMIN + 3, 0, 0.5), 'VOIE A');
  repere(V(XMIN + 3, TANA * (XMIN + 3), 0.5), 'VOIE B');
  const nomDe = (o: THREE.Object3D): string => {
    for (let x: THREE.Object3D | null = o; x; x = x.parent) if (x.userData.nom) return x.userData.nom as string;
    const c = o.userData.composant as Composant | undefined;
    return c ? FICHES[c].nom : '';
  };
  let nomsActifs = false;
  let candidats: { o: THREE.Mesh; nom: string }[] = [];
  const pool: HTMLDivElement[] = [];
  const listerCandidats = () => {
    candidats = [];
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || !m.userData.composant || (m as unknown as THREE.InstancedMesh).isInstancedMesh) return;
      candidats.push({ o: m, nom: nomDe(m) });
    });
  };

  // ---------------------------------------------------------------- Mise à jour
  const poser = () => {
    for (const l of lamesD) l.maj();
    for (const a of aigs) {
      a.xs.forEach((x, i) => {
        const lats = a.lames.map((l) => l.lat(x));
        tendre(a.tringles[i], V(x, Math.min(...lats) - 0.04, Y0 + 0.075), V(x, Math.max(...lats) + 0.04, Y0 + 0.075), 0.0175);
      });
    }
    for (const m of mecas) {
      const la = aigs.filter((a) => a.cote === m.cote);
      if (!la.length) continue;
      const x = la[0].xs[0];
      const lats = la.flatMap((a) => a.lames.map((l) => l.lat(x)));
      const latM = latMoteur(m.cote, m.x);
      const gauche = latM > 0 && !(m.cote === 'E' && double);
      const bout = gauche ? Math.max(...lats) : Math.min(...lats);
      tendre(m.tm, V(x, latM, Y0 + 0.02), V(x, bout, Y0 + 0.02), 0.014);
      if (m.liaison) {
        const xl = la.reduce((t, a) => t + a.xs[0], 0) / la.length;
        const lats2 = la.flatMap((a) => a.lames.map((l) => l.lat(xl)));
        tendre(m.liaison, V(xl, Math.min(...lats2) - 0.04, Y0 + 0.11), V(xl, Math.max(...lats2) + 0.04, Y0 + 0.11), 0.012);
      }
    }
    // Liseré de l’itinéraire établi
    for (const r of Object.values(rubans)) r.visible = false;
    if (!anim) {
      if (type === 'TO') { rubans.AA.visible = true; rubans.BB.visible = true; }
      else {
        for (const de of ['A', 'B'] as const) {
          const it = itin(de);
          if (it.ok) rubans[`${de}${it.vers}` as 'AA'].visible = true;
        }
      }
    }
    rappels.etat({ W, E, occupe: !!anim || !!circulation });
  };

  // ---------------------------------------------------------------- Animation des manœuvres
  let anim: ((dt: number) => boolean) | null = null;
  let circulation: ((dt: number) => boolean) | null = null;
  let vitesse = 1;
  const manoeuvrer = (cote: 'W' | 'E', sousTrain = false) => {
    if (!jonctions || anim) return;
    if (apresDeraillement) return rappels.message('Appareil en dérangement après le déraillement : remise en état d’abord.', true);
    if (circulation && !sousTrain) return rappels.message('Un train occupe l’appareil : la manœuvre est enclenchée (transit).', true);
    if (type === 'TJS') {
      // TJS : à l’ouest, l’aiguillage de la voie A ; à l’est, celui de la voie B.
    }
    const de = cote === 'W' ? W : E;
    const vers = de > 0.5 ? 0 : 1;
    let t = 0;
    rappels.message(null);
    anim = (dt) => {
      t += dt * vitesse;
      const k = lisse(Math.min(1, t / 3));
      if (cote === 'W') W = de + (vers - de) * k; else E = de + (vers - de) * k;
      poser();
      if (t >= 3) { anim = null; poser(); return false; }
      return true;
    };
    poser();
  };
  const itineraire = (de: 'A' | 'B', vers: 'A' | 'B') => {
    if (!jonctions) return;
    let w = W;
    let e = E;
    if (type === 'TJD') {
      if (de === 'A' && vers === 'A') { w = 0; e = 0; }
      if (de === 'A' && vers === 'B') { w = 1; e = 0; }
      if (de === 'B' && vers === 'A') { w = 0; e = 1; }
      if (de === 'B' && vers === 'B') { w = 1; e = 1; }
    } else {
      if (de === 'A' && vers === 'A') w = 0;
      if (de === 'A' && vers === 'B') { w = 1; e = 0; }
      if (de === 'B' && vers === 'B') e = 1;
      if (de === 'B' && vers === 'A') return rappels.message('Pas de jonction de B vers A sur une TJS : elle n’a qu’une jonction.', true);
    }
    const aFaire: ('W' | 'E')[] = [];
    if (Math.round(W) !== w) aFaire.push('W');
    if (Math.round(E) !== e) aFaire.push('E');
    if (!aFaire.length) return rappels.message('L’itinéraire est déjà établi.');
    const suite = () => {
      const c = aFaire.shift();
      if (!c) return;
      manoeuvrer(c);
      const attente = () => (anim ? requestAnimationFrame(attente) : suite());
      requestAnimationFrame(attente);
    };
    suite();
  };

  const jouerTrain = (de: 'A' | 'B', sousTrain = false) => {
    if (circulation || anim) return;
    if (apresDeraillement) return rappels.message('Après le déraillement, l’appareil est en dérangement : faites d’abord la remise en état.', true);
    if (sousTrain && !jonctions) return;
    const it = itin(de);
    const parAiguille = de === 'A' && jonctions;          // chaque essieu prend la voie que donne l’aiguille ouest
    const xAig = -A + 0.4;
    const routes: ('A' | 'J' | null)[] = OFF.map(() => null);
    rappels.message(sousTrain
      ? 'Le train s’engage sur la voie A. On va manœuvrer le côté ouest sous le train : enclenchement de transit HORS SERVICE.'
      : it.ok
        ? `Train venant de la voie ${de} (côté ouest) : il sort sur la voie ${it.vers}.`
        : `Train venant de la voie ${de} : les aiguilles du côté est sont mal disposées — elles vont être TALONNÉES, forcées par les boudins.`, sousTrain || !it.ok);
    let tete = XMIN + 2;
    let v = 4.5;
    let derail = -1;
    let cause: CauseDeraillement | null = null;
    let ralentiAuto = 0;
    let chute = false;
    let etinc = 0;
    let manoeuvreFaite = false;
    const latAxe = (i: number, x: number) => {
      if (!parAiguille) return it.lat(x);
      const r = routes[i];
      return r === 'J' ? C1(x) : 0;
    };
    const derailler = (c: CauseDeraillement, x: number, lat: number) => {
      if (derail >= 0) return;
      derail = 0;
      cause = c;
      ralentiAuto = 2.4;
      const p = V(x, lat, YR + 0.01);
      effets.repere(p, c === 'entrebaillee' ? 'Point de montée : le boudin prend la pointe' : 'Prise en écharpe : les essieux partent sur deux voies', true);
      effets.gerbe(p, 1.2);
      rappels.message(c === 'entrebaillee'
        ? 'DÉRAILLEMENT. Les lames étaient entre deux positions quand l’essieu les a abordées : le boudin a pris la pointe.'
        : 'DÉRAILLEMENT. L’aiguille a changé de position sous le train : le véhicule est parti sur deux voies à la fois (prise en écharpe).', true);
    };
    rappels.train(true);
    circulation = (dtB) => {
      const dt = dtB * vitesse * (ralentiAuto > 0 ? 0.3 : 1);
      if (ralentiAuto > 0) ralentiAuto -= dtB * vitesse;
      if (derail >= 0) {
        v = Math.max(0, v - 2.5 * dt);
        derail = Math.min(1, derail + dt * 1.4);
      }
      tete += v * dt;
      const xs = OFF.map((o) => tete - o);
      if (parAiguille) {
        xs.forEach((x, i) => {
          if (routes[i] !== null || x < xAig) return;
          routes[i] = W < 0.08 ? 'A' : W > 0.92 ? 'J' : W > 0.5 ? 'J' : 'A';
          if (W >= 0.08 && W <= 0.92) derailler(sousTrain ? 'echarpe-vehicule' : 'entrebaillee', xAig, W > 0.5 ? H - 0.04 : -H + 0.04);
        });
        if (derail < 0) {
          for (const [a, b, c] of [[0, 1, 'echarpe-bogie'], [2, 3, 'echarpe-bogie'], [1, 2, 'echarpe-vehicule']] as const) {
            if (routes[a] && routes[b] && routes[a] !== routes[b] && Math.abs(latAxe(a, xs[a]) - latAxe(b, xs[b])) > 0.06) {
              derailler(c, xs[b], latAxe(b, xs[b]));
              break;
            }
          }
        }
        if (sousTrain && !manoeuvreFaite && xs[1] > xAig + 0.6) {
          manoeuvreFaite = true;
          manoeuvrer('W', true);
        }
      }
      const k = derail < 0 ? 0 : lisse(derail);
      const places = xs.map((x, i) => {
        const l = latAxe(i, x) + k * (i < 2 ? 0.62 : 0.3);
        const e = essieux[i];
        e.visible = x > XMIN && x < XMAX;
        e.position.copy(V(x, l, -0.2 * lisse(Math.min(1, Math.max(0, k * 1.6 - 0.4)))));
        e.rotation.set(0, Math.atan2(latAxe(i, x + 0.3) - latAxe(i, x - 0.3), 0.6) + k * 0.1, k * 0.12);
        return { x, l };
      });
      const c0 = { x: (places[0].x + places[1].x) / 2, l: (places[0].l + places[1].l) / 2 };
      const c1 = { x: (places[2].x + places[3].x) / 2, l: (places[2].l + places[3].l) / 2 };
      const xc = (c0.x + c1.x) / 2;
      caisse.visible = xc > XMIN && xc < XMAX - 2;
      caisse.position.copy(V(xc, (c0.l + c1.l) / 2, 1.3 - 0.2 * k));
      caisse.rotation.set(k * 0.14, Math.atan2(c0.l - c1.l, c0.x - c1.x), 0, 'YXZ');
      // Traces des roues et étincelles une fois les roues tombées
      if (derail >= 0.35) {
        etinc -= dt;
        const gerbe = etinc <= 0 && v > 0.2;
        if (gerbe) etinc = 0.12;
        places.forEach((p, i) => {
          const yaw = essieux[i].rotation.y;
          for (const sg of [1, -1]) {
            const lw = p.l + sg * H * Math.cos(yaw);
            effets.trace(p.x - sg * H * Math.sin(yaw), lw);
            if (gerbe && Math.random() < 0.35) effets.gerbe(V(p.x, lw, 0.05), 0.5);
          }
        });
        if (!chute) {
          chute = true;
          effets.repere(V(places[0].x, places[0].l + H, 0.02), 'Point de chute : les roues tombent sur les traverses');
        }
      }
      if (derail >= 0) {
        if (v === 0 && derail >= 1) {
          circulation = null;
          trainDeraille = true;
          apresDeraillement = true;
          constater(cause ?? 'entrebaillee');
          rappels.train(false);
          poser();
          return false;
        }
        return true;
      }
      // Talonnage : le premier essieu force l’extrémité mal disposée
      if (!it.ok && it.tExige !== null && tete > 1.2 && tete < A + 3) {
        E += (it.tExige - E) * Math.min(1, dt * 8);
        poser();
      }
      if (tete - OFF[OFF.length - 1] > XMAX - 1) {
        cacherTrain();
        circulation = null;
        rappels.train(false);
        if (!it.ok) { E = it.tExige ?? E; rappels.message('Train passé, mais l’appareil a été talonné. Non talonnable : verrous et tringlerie faussés, dérangement — signal fermé, examen par l’agent d’entretien, boulon de calage. Avec un Saxby (talonnable et renversable), les aiguilles restent dans la position imposée et le contrôle est perdu jusqu’à la vérification.', true); }
        else rappels.message(sousTrain ? 'Train passé.' : 'Train passé.');
        poser();
        return false;
      }
      return true;
    };
  };

  const pieces = (ids: Composant[], x0: number, x1: number) => {
    const res: THREE.Object3D[] = [];
    const b = new THREE.Box3();
    const c = new THREE.Vector3();
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || (m as unknown as THREE.InstancedMesh).isInstancedMesh || !ids.includes(m.userData.composant)) return;
      b.setFromObject(m).getCenter(c);
      if (c.x >= x0 && c.x <= x1) res.push(m);
    });
    return res;
  };
  const constater = (cause: CauseDeraillement) => {
    effets.teinter(pieces(['aiguille', 'tringle1', 'manoeuvre', 'coussinets', 'vcc'], -A - 0.8, -A + LBT + 0.3));
    effets.repere(V(-A + 0.25, W > 0.5 ? -H + 0.08 : H - 0.08, YR + 0.02), 'Pointe de lame écrasée');
    const ao = aigs.find((a) => a.cote === 'W');
    if (ao) effets.repere(V(ao.xs[0], 0, Y0 + 0.1), 'Tringles d’écartement faussées');
    effets.repere(V(-A + 0.6, latMoteur('W', -A + 0.6) - 0.6, Y0 + 0.04), 'Tringle de manœuvre faussée — contrôle perdu');
    effets.repere(V(-A + 2.2, -H - 0.1, Y0 + 0.03), 'Coussinets cassés');
    effets.repere(V(-A + 7, 1.6, 0.02), 'Traverses entaillées, attaches arrachées');
    rappels.bilan(bilanDeraillement({ cause, kmh: 16, verrou: 'tj', commande: 'moteur', appareil: type === 'TJD' ? 'TJD' : 'TJS' }));
  };
  const reparer = () => {
    if (!apresDeraillement || circulation || anim) return;
    apresDeraillement = false;
    trainDeraille = false;
    effets.effacer();
    cacherTrain();
    W = Math.round(W);
    E = Math.round(E);
    rappels.bilan(null);
    rappels.message('Remise en état : lames, tringles, coussinets et attaches remplacés, appareil vérifié. Le train a été relevé.');
    poser();
  };

  // ---------------------------------------------------------------- Caméra
  let vol: { p0: THREE.Vector3; p1: THREE.Vector3; c0: THREE.Vector3; c1: THREE.Vector3; t: number } | null = null;
  const voler = (p: THREE.Vector3, c: THREE.Vector3) => {
    const k = camera.aspect < 1.05 ? Math.min(1.8, 0.95 / camera.aspect) : 1;
    const p1 = c.clone().add(p.clone().sub(c).multiplyScalar(k));
    vol = { p0: camera.position.clone(), p1, c0: controls.target.clone(), c1: c, t: 0 };
  };
  const vue = (v: VueT) => {
    const cibles: Record<VueT, [THREE.Vector3, THREE.Vector3]> = {
      ensemble: [new THREE.Vector3(-10, 8.5, 10.5), new THREE.Vector3(0.5, 0, -0.3)],
      obtus: [new THREE.Vector3(XOL - 2.2, 2.2, -H + 2.4), new THREE.Vector3(XOL, 0, -H)],
      aigu: [new THREE.Vector3(XW - 2.5, 2.4, -AR() + 2.6), new THREE.Vector3(XW + 0.4, 0, -AR())],
      ouest: [new THREE.Vector3(-A - 3, 3.2, 3.6), new THREE.Vector3(-A + 1.4, 0, 0.3)],
      est: [new THREE.Vector3(A + 3, 3.2, -3.6), new THREE.Vector3(A - 1.4, 0, -0.3)],
    };
    voler(...cibles[v]);
  };

  // ---------------------------------------------------------------- Pointeur
  const ray = new THREE.Raycaster();
  const pointeur = new THREE.Vector2();
  let depart = { x: 0, y: 0 };
  const bas = (e: PointerEvent) => { depart = { x: e.clientX, y: e.clientY }; };
  const haut = (e: PointerEvent) => {
    if (Math.hypot(e.clientX - depart.x, e.clientY - depart.y) > 7) return;
    const r = renderer.domElement.getBoundingClientRect();
    pointeur.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(pointeur, camera);
    const hit = ray.intersectObjects(scene.children, true).find((h) => {
      for (let x: THREE.Object3D | null = h.object; x; x = x.parent) if (!x.visible) return false;
      return !!h.object.userData.composant;
    });
    if (!hit) return;
    const nom = nomDe(hit.object);
    bulle = { p: hit.point.clone(), fin: performance.now() + 4500 };
    bulleEl.textContent = nom;
    rappels.piece(nom, hit.object.userData.composant as Composant);
    const c = hit.object.userData.composant as Composant;
    if (c === 'moteur' && jonctions) {
      for (let x: THREE.Object3D | null = hit.object; x; x = x.parent) if (x.userData.cote) { manoeuvrer(x.userData.cote); break; }
    }
  };
  renderer.domElement.addEventListener('pointerdown', bas);
  renderer.domElement.addEventListener('pointerup', haut);
  const ro = new ResizeObserver(() => {
    const w = el.clientWidth;
    const h = el.clientHeight;
    renderer.setSize(w, h);
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
  });
  ro.observe(el);
  {
    const w = el.clientWidth;
    const h = el.clientHeight;
    renderer.setSize(w, h);
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
  }
  vue('ensemble');
  if (vol) { camera.position.copy((vol as { p1: THREE.Vector3 }).p1); controls.target.copy((vol as { c1: THREE.Vector3 }).c1); vol = null; }

  // ---------------------------------------------------------------- Boucle
  const vec = new THREE.Vector3();
  const boite = new THREE.Box3();
  const pt = new THREE.Vector3();
  let dernierNoms = 0;
  let id = 0;
  let avant = performance.now();
  const boucle = (t: number) => {
    const dt = Math.min(0.05, (t - avant) / 1000);
    avant = t;
    if (anim && !anim(dt)) anim = null;
    if (circulation && !circulation(dt)) circulation = null;
    void trainDeraille;
    if (vol) {
      vol.t = Math.min(1, vol.t + dt / 0.75);
      const k = lisse(vol.t);
      camera.position.lerpVectors(vol.p0, vol.p1, k);
      controls.target.lerpVectors(vol.c0, vol.c1, k);
      if (vol.t >= 1) vol = null;
    }
    controls.update();
    renderer.render(scene, camera);
    const w = el.clientWidth;
    const h = el.clientHeight;
    const proj = (p: THREE.Vector3, d: HTMLDivElement, decal = '') => {
      vec.copy(p).project(camera);
      const vis = vec.z < 1 && Math.abs(vec.x) < 1.05 && Math.abs(vec.y) < 1.05;
      d.style.display = vis ? '' : 'none';
      if (vis) d.style.transform = `translate(${((vec.x + 1) / 2) * w}px, ${((1 - vec.y) / 2) * h}px) translate(-50%, ${decal || '-100%'})`;
    };
    for (const r of reperes) proj(r.p, r.d);
    effets.maj(dt, camera, w, h);
    if (bulle && performance.now() < bulle.fin) proj(bulle.p, bulleEl, 'calc(-100% - 10px)');
    else if (bulle) { bulle = null; bulleEl.style.display = 'none'; }
    if (nomsActifs && t - dernierNoms > 120) {
      dernierNoms = t;
      const cible = controls.target;
      const portee = Math.max(0.9, camera.position.distanceTo(cible) * 0.9);
      const liste: { nom: string; p: THREE.Vector3; d: number }[] = [];
      for (const { o, nom } of candidats) {
        if (!nom) continue;
        let vis = true;
        for (let x: THREE.Object3D | null = o; x; x = x.parent) if (!x.visible) { vis = false; break; }
        if (!vis) continue;
        if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
        boite.copy(o.geometry.boundingBox!).applyMatrix4(o.matrixWorld);
        boite.clampPoint(cible, pt);
        const d = pt.distanceTo(cible);
        if (d <= portee) liste.push({ nom, p: pt.clone(), d });
      }
      liste.sort((a, b) => a.d - b.d);
      const vus = new Set<string>();
      const rects: number[][] = [];
      let n = 0;
      for (const e of liste) {
        if (n >= 26) break;
        const court = e.nom.split(' — ')[0];
        if (vus.has(court)) continue;
        vec.copy(e.p).project(camera);
        if (vec.z > 1 || Math.abs(vec.x) > 0.98 || Math.abs(vec.y) > 0.98) continue;
        const sx = ((vec.x + 1) / 2) * w;
        const sy = ((1 - vec.y) / 2) * h;
        const lw = court.length * 6.4 + 14;
        const r = [sx - lw / 2, sy - 22, sx + lw / 2, sy];
        if (rects.some((q) => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1])) continue;
        rects.push(r);
        vus.add(court);
        let d = pool[n];
        if (!d) { d = document.createElement('div'); d.className = 'etiq nom-piece'; calque.appendChild(d); pool.push(d); }
        d.textContent = court;
        d.style.display = '';
        d.style.transform = `translate(${sx}px, ${sy}px) translate(-50%, -100%)`;
        n++;
      }
      for (let i = n; i < pool.length; i++) pool[i].style.display = 'none';
    }
    id = requestAnimationFrame(boucle);
  };
  poser();
  id = requestAnimationFrame(boucle);

  return {
    manoeuvrer,
    itineraire,
    jouerTrain,
    vue,
    noms: (b) => { nomsActifs = b; if (b) listerCandidats(); else pool.forEach((d) => { d.style.display = 'none'; }); },
    ralenti: (b) => { vitesse = b ? 0.3 : 1; },
    reparer,
    voirPointDeMontee: () => {
      const p = effets.pointDeMontee();
      if (p) voler(p.clone().add(new THREE.Vector3(-2.6, 2.4, 2.6)), p);
    },
    detruire: () => {
      effets.detruire();
      cancelAnimationFrame(id);
      ro.disconnect();
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', bas);
      renderer.domElement.removeEventListener('pointerup', haut);
      renderer.dispose();
      el.removeChild(renderer.domElement);
      el.removeChild(calque);
    },
  };
}
