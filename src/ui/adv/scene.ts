// Scène 3D de l’appareil de voie : branchement simple à gauche.
// Repère : x le long de la voie (pointe en x = 0, vers le cœur en x > 0),
// y vers le haut, « lat » positif à gauche quand on regarde par la pointe.
// three.js utilise z = −lat.
// L’angle de déviation et l’ouverture des lames sont exagérés pour la lecture
// sur téléphone ; les cotes affichées (mm) sont celles du livret.

import * as THREE from 'three';
import { bilanDeraillement, creerEffets, type Bilan, type CauseDeraillement } from './degats';
import { dynamique, geometrie, tangente, type Dynamique, type Tangente } from './catalogue';
import { creerAttaque50, creerLevierI, creerLevierL, creerSaxby, creerVcc, creerVerrou60, nommer, VCC, type Kit } from './pieces';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  ACTION, analyser, enclenchementDe, FICHES, mecaInitiale, presents, sequence, sequenceVerrou, signalOuvrable,
  type Composant, type Config, type Meca, type Phase, type Var,
} from './catalogue';

export const G = 1.435;
let R = 110;                           // rayon de la voie déviée (fixé par la tangente)
const LB = 7.5;
const OUV = 0.24;                      // ouverture à la pointe, exagérée ×1,5 pour qu’on la voie
const XMIN = -26;
let XMAX = 48;
const X_POSTE = -9;                     // bout de la transmission (le poste est raccourci)
const Y0 = 0.02;                       // dessous des rails (dessus des coussinets)
const YR = 0.18;                       // dessus des rails
const X_VCC = 0.3;                     // VCC et pièce de bois 3A
const X_ACC = 0.52;                    // tringle d’accouplement
const X_T1 = 0.82;                     // 1re tringle d’écartement
const X_T2 = 2.7;                      // 2e tringle
const X_COUPE = 1.8;
const X_SIG = -4.5;                    // signal de protection (carré), à gauche de la voie
const f = (x: number) => (x <= 0 ? 0 : R - Math.sqrt(R * R - x * x));
let XC = Math.sqrt(2 * R * G - G * G);
/** Fixe la géométrie (rayon, position du cœur, longueur de la scène) d’après la tangente. À appeler avant creerScene. */
export function appliquerTangente(tg: number) {
  const g = geometrie(tg);
  R = g.R;
  XC = g.L;
  XMAX = Math.max(48, XC + 30);
}
export const lisse = (u: number) => u * u * (3 - 2 * u);
export const smax = (a: number, b: number, e = 0.03) => (a + b + Math.sqrt((a - b) ** 2 + e * e)) / 2;
export const smin = (a: number, b: number, e = 0.01) => (a + b - Math.sqrt((a - b) ** 2 + e * e)) / 2;
const hw = (x: number) => 0.006 + 0.029 * Math.min(1, Math.max(0, x) / 2.2);  // demi-champignon de la lame
const off = (x: number) => 0.036 + hw(x);
// Aiguilles flexibles à talon encastré (les plus courantes : la lame fléchit) ou articulées (elle pivote au talon).
let EXPO = 1.3;
const dOuv = (x: number) => OUV * Math.pow(Math.max(0, 1 - x / LB), EXPO);
/** Axe de la lame gauche (droite, voie directe) et de la lame droite (courbe, voie déviée). */
const latG = (x: number, s: number) => G / 2 + f(x) - smax(f(x), off(x)) - s * dOuv(x);
const latD = (x: number, s: number) => -G / 2 + smax(f(x), off(x)) + (1 - s) * dOuv(x);
const V = (x: number, lat: number, y: number) => new THREE.Vector3(x, y, -lat);
/** Distance vers l’extérieur depuis l’axe d’une contre-aiguille (σ = +1 à gauche, −1 à droite). */
const latW = (sigma: number, w: number, x = 0) => sigma * (G / 2 + w) + (sigma > 0 ? f(x) : 0);

export type Pt = [number, number];
export const RAIL: Pt[] = [
  [-0.075, 0], [0.075, 0], [0.075, 0.011], [0.014, 0.03], [0.0085, 0.045], [0.0085, 0.11], [0.035, 0.122], [0.036, 0.16],
  [-0.036, 0.16], [-0.035, 0.122], [-0.0085, 0.11], [-0.0085, 0.045], [-0.014, 0.03], [-0.075, 0.011],
].map(([u, y]) => [u, y + Y0] as Pt);

/** Profil de la lame (u positif vers sa contre-aiguille) : patin dissymétrique, champignon rogné à la pointe. */
const profilLame = (x: number): Pt[] => {
  const h = hw(x);
  const t = Math.min(1, Math.max(0, x) / 2.2);
  const yt = YR - 0.012 * (1 - t);
  const yb = Y0 + 0.032;
  const fs = Math.max(0.004, off(x) - 0.0165);
  const web = Math.min(0.008, h * 0.9);
  const hb = yt - 0.036;
  return [[-0.055, yb], [fs, yb], [fs, yb + 0.011], [web, yb + 0.024], [web, hb - 0.012], [h, hb], [h, yt],
    [-h, yt], [-h, hb], [-web, hb - 0.012], [-web, yb + 0.024], [-0.055, yb + 0.011]];
};

/** Balayage d’un profil le long d’une courbe lat(x) ; maj() recalcule (lames mobiles). */
export function balayer(n: number, x0: number, x1: number, lat: (x: number) => number, profil: (x: number) => Pt[], miroir = false) {
  const m = profil(x0).length;
  const cap = THREE.ShapeUtils.triangulateShape(profil(x0).map(([u, y]) => new THREE.Vector2(u, y)), []);
  const nv = m * (n + 1) * 2 + 2 * m;
  const pos = new Float32Array(nv * 3);
  const idx: number[] = [];
  for (let j = 0; j < m; j++) {
    for (let k = 0; k < n; k++) {
      const a = (j * (n + 1) + k) * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const b0 = m * (n + 1) * 2;
  for (const t of cap) idx.push(b0 + t[0], b0 + t[2], b0 + t[1], b0 + m + t[0], b0 + m + t[1], b0 + m + t[2]);
  const geo = new THREE.BufferGeometry();
  const attr = new THREE.BufferAttribute(pos, 3);
  geo.setAttribute('position', attr);
  geo.setIndex(idx);
  const ecrire = (i: number, x: number, l: number, nx: number, nl: number, p: Pt) => {
    const u = miroir ? -p[0] : p[0];
    pos[i * 3] = x + u * nx;
    pos[i * 3 + 1] = p[1];
    pos[i * 3 + 2] = -(l + u * nl);
  };
  const maj = () => {
    for (let k = 0; k <= n; k++) {
      const x = x0 + ((x1 - x0) * k) / n;
      const l = lat(x);
      const dl = (lat(x + 1e-3) - lat(x - 1e-3)) / 2e-3;
      const no = 1 / Math.sqrt(1 + dl * dl);
      const P = profil(x);
      for (let j = 0; j < m; j++) {
        const i = (j * (n + 1) + k) * 2;
        ecrire(i, x, l, -dl * no, no, P[j]);
        ecrire(i + 1, x, l, -dl * no, no, P[(j + 1) % m]);
      }
      if (k === 0 || k === n) for (let j = 0; j < m; j++) ecrire(b0 + (k ? m : 0) + j, x, l, -dl * no, no, P[j]);
    }
    attr.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    geo.computeBoundingBox();
  };
  maj();
  return { geo, maj };
}

export type Vue = 'ensemble' | 'pointe' | 'coupe' | 'verrou' | 'commande' | 'controleur' | 'coeur';
export type Passage = 'pointe' | 'talon' | 'talonnage';
export type { Bilan } from './degats';

export interface Rappels {
  meca: (m: Meca, phases: Phase[] | null, phase: number) => void;
  choisir: (c: Composant) => void;
  message: (t: string | null, grave?: boolean) => void;
  occupe: (b: boolean) => void;
  vue?: (v: Vue) => void;
  piece?: (nom: string) => void;
  signal?: (ouvert: boolean) => void;
  train?: (b: boolean) => void;
  deraille?: (b: boolean) => void;
  bilan?: (b: Bilan | null) => void;
}

export interface SceneAPI {
  configurer: (c: Config) => void;
  manoeuvrer: (aLaMain?: boolean) => void;
  verrou: () => void;
  jouerTrain: (p: Passage | 'sous-train') => void;
  vitesseTrain: (kmh: number) => void;
  enclenchement: (b: boolean) => void;
  relever: () => void;
  voirPointDeMontee: () => void;
  signal: () => void;
  noms: (b: boolean) => void;
  aiguilles: (t: 'flexibles' | 'articulees') => void;
  boulon: (b: boolean) => void;
  reparer: () => void;
  surligner: (c: Composant | null) => void;
  zoomer: (c: Composant) => void;
  vue: (v: Vue) => void;
  ecorche: (b: boolean) => void;
  ralenti: (b: boolean) => void;
  detruire: () => void;
}

export function creerScene(el: HTMLElement, rappels: Rappels, config0: Config, tgId = '0.11'): SceneAPI {
  const tgCourante: Tangente = tangente(tgId);
  appliquerTangente(tgCourante.tg);
  const renderer = new THREE.WebGLRenderer({ antialias: true }); // lève une exception sans WebGL
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.localClippingEnabled = true;
  el.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#0d1d20');
  scene.fog = new THREE.Fog('#0d1d20', 45, 100);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.03, 300);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.maxPolarAngle = Math.PI * 0.495;
  controls.minDistance = 0.35;
  controls.maxDistance = 60;

  scene.add(new THREE.HemisphereLight('#d6ecff', '#2b2a24', 1.15));
  const soleil = new THREE.DirectionalLight('#fff3dc', 2.1);
  soleil.position.set(-10, 22, 12);
  soleil.castShadow = true;
  soleil.shadow.mapSize.set(2048, 2048);
  Object.assign(soleil.shadow.camera, { left: -16, right: 26, top: 16, bottom: -16, near: 1, far: 60 });
  soleil.target.position.set(6, 0, 0);
  scene.add(soleil, soleil.target);

  const mat = (c: string, m = 0.3, r = 0.6, side: THREE.Side = THREE.FrontSide) =>
    new THREE.MeshStandardMaterial({ color: c, metalness: m, roughness: r, side });
  const M = {
    rail: mat('#a7afb5', 0.3, 0.42, THREE.DoubleSide),
    lame: mat('#e4e9ed', 0.3, 0.32, THREE.DoubleSide),
    traverse: mat('#8e8a80', 0.05, 0.9),
    bois: mat('#6b5137', 0.05, 0.9),
    ballast: mat('#3d3a35', 0, 1),
    acier: mat('#4f86ab', 0.3, 0.5),
    acierFonce: mat('#35576d', 0.35, 0.5),
    fonte: mat('#5a6168', 0.4, 0.6),
    bronze: mat('#c08a3e', 0.6, 0.35),
    fourrure: mat('#f1efe6', 0, 0.8),
    cee: mat('#d6dde2', 0.6, 0.3),
    moteur: mat('#5d6b3a', 0.3, 0.6),
    rotor: mat('#b5662d', 0.6, 0.4),
    capot: new THREE.MeshStandardMaterial({ color: '#46606c', metalness: 0.3, roughness: 0.5, transparent: true, opacity: 1 }),
    coeur: mat('#c2c8cc', 0.3, 0.45, THREE.DoubleSide),
    boulon: mat('#e2b13c', 0.6, 0.4),
    roue: mat('#2b2f33', 0.6, 0.45),
    boudin: mat('#bc4a3c', 0.5, 0.45),
    chassis: mat('#1f5e88', 0.4, 0.5),
    ressort: mat('#d9c25a', 0.6, 0.35),
    plaque: mat('#d3d8da', 0.5, 0.25),
    jaune: mat('#e7c34a', 0.2, 0.6),
    rouge: mat('#c9473d', 0.3, 0.5),
  };

  const objets = {} as Record<Composant, THREE.Object3D[]>;
  const tag = <T extends THREE.Object3D>(o: T, c: Composant): T => {
    o.traverse((x) => { x.userData.composant = c; });
    (objets[c] ??= []).push(o);
    return o;
  };
  const ajouter = <T extends THREE.Object3D>(o: T, c: Composant, parent: THREE.Object3D = scene): T => {
    parent.add(o);
    return tag(o, c);
  };
  const boite = (sx: number, sy: number, sz: number, m: THREE.Material, ombre = true) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m);
    b.castShadow = ombre;
    b.receiveShadow = true;
    return b;
  };
  const cyl = (r: number, h: number, m: THREE.Material, seg = 18) => {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), m);
    c.castShadow = true;
    return c;
  };
  /** Boîte posée par ses bornes : x, lat, y (lat converti en z). */
  const bloc = (x0: number, x1: number, l0: number, l1: number, y0: number, y1: number, m: THREE.Material) => {
    const b = boite(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(l1 - l0), m);
    b.position.copy(V((x0 + x1) / 2, (l0 + l1) / 2, (y0 + y1) / 2));
    return b;
  };
  /** Barre cylindrique unitaire, à orienter avec tendre(). */
  const barreGeo = new THREE.CylinderGeometry(1, 1, 1, 10);
  const barre = (r: number, m: THREE.Material) => {
    const b = new THREE.Mesh(barreGeo, m);
    b.castShadow = true;
    b.userData.r = r;
    return b;
  };
  const HAUT = new THREE.Vector3(0, 1, 0);
  const tendre = (b: THREE.Mesh, a: THREE.Vector3, c: THREE.Vector3) => {
    const d = c.clone().sub(a);
    const l = d.length();
    b.position.copy(a).addScaledVector(d, 0.5);
    b.quaternion.setFromUnitVectors(HAUT, d.normalize());
    b.scale.set(b.userData.r, Math.max(l, 1e-4), b.userData.r);
  };

  // ---------------------------------------------------------------- Sol, traverses
  const sol = new THREE.Mesh(new THREE.PlaneGeometry(160, 90), mat('#24302a', 0, 1));
  sol.rotation.x = -Math.PI / 2;
  sol.position.y = -0.33;
  sol.receiveShadow = true;
  scene.add(sol);
  const ballast = bloc(XMIN - 2, XMAX + 2, -G / 2 - 1.9, G / 2 + f(XMAX) + 2.4, -0.33, -0.08, M.ballast);
  ajouter(nommer(ballast, 'Ballast'), 'traverses');
  ballast.castShadow = false;

  const positionsTraverses: { x: number; l0: number; l1: number }[] = [];
  for (let x = XMIN; x <= XMAX; x += 0.6) {
    const xr = Math.round(x * 100) / 100;
    if (Math.abs(xr - 0.6) < 0.01) continue;              // place de la pièce 3A et des tringles
    if (xr < XC + 4.5) positionsTraverses.push({ x: xr, l0: -G / 2 - 0.95, l1: G / 2 + Math.min(f(xr), f(XC + 4)) + 0.95 });
    else {
      positionsTraverses.push({ x: xr, l0: -G / 2 - 0.95, l1: G / 2 + 0.95 });
      positionsTraverses.push({ x: xr, l0: f(xr) - G / 2 - 0.95, l1: f(xr) + G / 2 + 0.95 });
    }
  }
  const traverses = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), M.traverse, positionsTraverses.length);
  const mtx = new THREE.Matrix4();
  positionsTraverses.forEach((t, i) => {
    mtx.compose(V(t.x, (t.l0 + t.l1) / 2, -0.08), new THREE.Quaternion(), new THREE.Vector3(0.26, 0.16, t.l1 - t.l0));
    traverses.setMatrixAt(i, mtx);
  });
  traverses.castShadow = true;
  traverses.receiveShadow = true;
  ajouter(nommer(traverses, 'Traverse'), 'traverses');
  // Pièce de bois 3A sous les VCC
  ajouter(nommer(bloc(X_VCC - 0.13, X_VCC + 0.13, -G / 2 - 1.3, G / 2 + 1.3, -0.16, 0, M.bois), 'Pièce de bois 3A (2600 × 350 × 150) sous les verrous — ballast 60 mm sous son dessus'), 'traverses');

  // ---------------------------------------------------------------- Rails
  const rail = (x0: number, x1: number, lat: (x: number) => number, c: Composant, m = M.rail) => {
    const { geo } = balayer(Math.max(4, Math.ceil((x1 - x0) / 0.35)), x0, x1, lat, () => RAIL);
    const r = new THREE.Mesh(geo, m);
    r.castShadow = true;
    r.receiveShadow = true;
    return ajouter(r, c);
  };
  nommer(rail(XMIN, XMAX, () => -G / 2, 'contre-aiguille'), 'Contre-aiguille de droite — partie usinée pour recevoir l’aiguille');
  nommer(rail(XMIN, XMAX, (x) => G / 2 + f(x), 'contre-aiguille'), 'Contre-aiguille de gauche — partie usinée pour recevoir l’aiguille');
  const FLANC = 0.117;
  const railA = (x: number) => smax(G / 2, -G / 2 + f(x) + FLANC, 0.012);     // file directe gauche → patte de lièvre
  const railB = (x: number) => smin(-G / 2 + f(x), G / 2 - FLANC, 0.012);     // file déviée droite → patte de lièvre
  nommer(rail(LB, XC - 1.4, railA, 'intermediaires'), 'Rail intermédiaire droit (voie directe)');
  nommer(rail(LB, XC - 1.4, railB, 'intermediaires'), 'Rail intermédiaire courbe (voie déviée)');
  nommer(rail(XC - 1.4, XC + 2.6, railA, 'pattes'), 'Patte de lièvre — porte la roue au droit de la lacune');
  nommer(rail(XC - 1.4, XC + 2.6, railB, 'pattes'), 'Patte de lièvre — porte la roue au droit de la lacune');
  nommer(rail(XC + 0.12, XC + 4, () => G / 2, 'coeur', M.coeur), 'Cœur de croisement — branche de la voie directe');
  nommer(rail(XC + 0.12, XC + 4, (x) => -G / 2 + f(x), 'coeur', M.coeur), 'Cœur de croisement — branche de la voie déviée');
  nommer(rail(XC + 4, XMAX, () => G / 2, 'intermediaires'), 'Rail de la voie directe');
  nommer(rail(XC + 4, XMAX, (x) => -G / 2 + f(x), 'intermediaires'), 'Rail de la voie déviée');
  {
    // Pointe de cœur : remplissage entre les deux branches
    const forme = new THREE.Shape();
    forme.moveTo(XC + 0.02, -(G / 2));
    forme.lineTo(XC + 0.9, -(G / 2 + 0.03));
    forme.lineTo(XC + 0.9, -(-G / 2 + f(XC + 0.9) - 0.03));
    forme.closePath();
    const g = new THREE.ExtrudeGeometry(forme, { depth: 0.07, bevelEnabled: false });
    const nez = new THREE.Mesh(g, M.coeur);
    nez.rotation.x = Math.PI / 2;
    nez.position.y = YR;
    ajouter(nommer(nez, 'Pointe de cœur (cœur monobloc en acier au manganèse ou rails assemblés)'), 'coeur');
    // Lacunes : la file est interrompue pour laisser passer le boudin de l’autre file
    for (const l of [G / 2 + 0.06, G / 2 - 0.06]) {
      const lac = bloc(XC - 0.7, XC + 0.1, l - 0.02, l + 0.02, YR - 0.002, YR, new THREE.MeshBasicMaterial({ color: '#ff8a65', transparent: true, opacity: 0.55 }));
      ajouter(nommer(lac, 'Lacune — interruption inévitable de la file, le boudin y passe'), 'coeur');
    }
  }
  nommer(rail(XC - 2.5, XC + 2.5, () => -G / 2 + FLANC, 'contre-rails'), 'Contre-rail (voie directe) — usiné, surélevé, guide la face arrière de la roue');
  nommer(rail(XC - 2.5, XC + 2.5, (x) => G / 2 + f(x) - FLANC, 'contre-rails'), 'Contre-rail (voie déviée) — usiné, surélevé, guide la face arrière de la roue');
  // Supports de contre-rail (50 SM / 50 SL) et entretoises de liaison
  for (const x of [XC - 1.8, XC, XC + 1.8]) {
    for (const [lr, lcr] of [[-G / 2, -G / 2 + FLANC], [G / 2 + f(x), G / 2 + f(x) - FLANC]] as const) {
      const sg = Math.sign(lcr - lr);
      ajouter(nommer(bloc(x - 0.11, x + 0.11, lr - sg * 0.12, lcr + sg * 0.06, 0, Y0, M.fonte), 'Support de contre-rail (type 50 SM / 50 SL)'), 'contre-rails');
      ajouter(nommer(bloc(x - 0.06, x + 0.06, lr + sg * 0.01, lcr - sg * 0.01, Y0 + 0.05, Y0 + 0.11, M.acierFonce), 'Entretoise de liaison (contre-rail – rail)'), 'contre-rails');
    }
  }

  // Lames (géométrie recalculée à chaque mouvement)
  const meca: Meca = mecaInitiale(config0);
  const lameG = balayer(60, 0, LB, (x) => latG(x, meca.s), profilLame);
  const lameD = balayer(60, 0, LB, (x) => latD(x, meca.s), profilLame, true);
  [lameG, lameD].forEach((l, i) => {
    const o = new THREE.Mesh(l.geo, M.lame);
    o.castShadow = true;
    ajouter(nommer(o, i ? 'Aiguille de droite (lame courbe) — donne la voie déviée quand elle est appliquée' : 'Aiguille de gauche (lame droite) — donne la voie directe quand elle est appliquée'), 'aiguille');
  });

  // Selles sous les rails de la voie courante, tire-fonds (instanciés : peu coûteux)
  const selles: THREE.Matrix4[] = [];
  const tirefonds: THREE.Matrix4[] = [];
  const posee = (x: number, l: number, y: number, sx: number, sy: number, sz: number, liste: THREE.Matrix4[]) =>
    liste.push(new THREE.Matrix4().compose(V(x, l, y), new THREE.Quaternion(), new THREE.Vector3(sx, sy, sz)));
  for (const t of positionsTraverses) {
    const files: number[] = [];
    if (t.x < -0.25) files.push(-G / 2, G / 2);
    else if (t.x > LB + 0.35) {
      files.push(-G / 2, G / 2 + f(t.x));
      if (t.x < XC - 1.2) files.push(G / 2, -G / 2 + f(t.x));
      else if (t.x > XC + 2.8) files.push(G / 2, -G / 2 + f(t.x));
    }
    for (const l of files) {
      if (Math.abs(l - (t.l0 + t.l1) / 2) > (t.l1 - t.l0) / 2) continue;
      posee(t.x, l, Y0 / 2, 0.2, Y0, 0.34, selles);
      for (const s2 of [-1, 1]) posee(t.x, l + s2 * 0.12, Y0 + 0.012, 0.03, 0.025, 0.03, tirefonds);
    }
  }
  const instancier = (liste: THREE.Matrix4[], m: THREE.Material, c: Composant, nom: string, geo: THREE.BufferGeometry = new THREE.BoxGeometry(1, 1, 1)) => {
    const im = new THREE.InstancedMesh(geo, m, Math.max(1, liste.length));
    liste.forEach((mx, i) => im.setMatrixAt(i, mx));
    im.receiveShadow = true;
    ajouter(nommer(im, nom), c);
    return im;
  };
  instancier(selles, M.fonte, 'traverses', 'Selle normale (sous le rail de la voie courante)');

  // Coussinets de glissement (acier moulé) : ils portent aiguille et contre-aiguille
  const tfAiguillage: THREE.Matrix4[] = [];
  for (const t of positionsTraverses) {
    if (t.x < -0.2 || t.x > LB + 0.3) continue;
    for (const sigma of [1, -1]) {
      const st = sigma > 0 ? G / 2 + f(t.x) : -G / 2;
      const sl = sigma > 0 ? latG(t.x, 0) : latD(t.x, 1);
      const interieur = sl - sigma * (0.06 + dOuv(t.x) + 0.06);
      const g = new THREE.Group();
      g.add(nommer(bloc(t.x - 0.11, t.x + 0.11, st + sigma * 0.16, interieur, 0, Y0, M.fonte), 'Coussinet de glissement en acier moulé'));
      g.add(nommer(bloc(t.x - 0.1, t.x + 0.1, st - sigma * 0.078, interieur, Y0, Y0 + 0.032, M.plaque), 'Plaque de glissement — le patin de l’aiguille y glisse'));
      g.add(nommer(bloc(t.x - 0.05, t.x + 0.05, st + sigma * 0.07, st + sigma * 0.13, Y0, Y0 + 0.03, M.fonte), 'Crapaud — serre le patin de la contre-aiguille'));
      ajouter(g, 'coussinets');
      for (const l of [st + sigma * 0.14, interieur + sigma * 0.03]) for (const dx of [-0.06, 0.06]) posee(t.x + dx, l, Y0 + 0.012, 0.03, 0.025, 0.03, tfAiguillage);
    }
  }
  instancier([...tirefonds, ...tfAiguillage], M.acierFonce, 'traverses', 'Tire-fond', new THREE.CylinderGeometry(0.6, 0.6, 1, 6));
  // Butées (fixées sur l’âme de la contre-aiguille) et crapauds de butée
  for (const x of [1.2, 2.4, 3.6, 4.8, 6.0]) {
    for (const sigma of [1, -1]) {
      const st = sigma > 0 ? G / 2 + f(x) : -G / 2;
      const sl = sigma > 0 ? latG(x, 0) : latD(x, 1);
      const dist = Math.abs(st - sl);
      ajouter(nommer(bloc(x - 0.07, x + 0.07, st - sigma * 0.0085, st - sigma * (dist - 0.009), Y0 + 0.07, Y0 + 0.11, M.acierFonce), 'Butée — la lame appliquée s’y appuie : pas de fléchissement au passage des trains'), 'butees');
      ajouter(nommer(bloc(x - 0.04, x + 0.04, st + sigma * 0.08, st + sigma * 0.13, Y0, Y0 + 0.04, M.fonte), 'Crapaud de butée'), 'butees');
    }
  }
  // Talon : flexibles à talon encastré (entretoises de talon) ou articulées (pattes d’articulation)
  const talonEncastre = new THREE.Group();
  for (const x of [LB - 1.2, LB - 0.6, LB]) {
    for (const sigma of [1, -1]) {
      const st = sigma > 0 ? G / 2 + f(x) : -G / 2;
      const sl = sigma > 0 ? latG(x, 0) : latD(x, 0);
      const e = new THREE.Group();
      e.add(bloc(x - 0.1, x - 0.07, st - sigma * 0.0085, sl + sigma * 0.008, Y0 + 0.05, Y0 + 0.13, M.acierFonce));
      e.add(bloc(x + 0.07, x + 0.1, st - sigma * 0.0085, sl + sigma * 0.008, Y0 + 0.05, Y0 + 0.13, M.acierFonce));
      e.add(bloc(x - 0.1, x + 0.1, st - sigma * 0.0085, sl + sigma * 0.008, Y0 + 0.08, Y0 + 0.1, M.acierFonce));
      talonEncastre.add(nommer(e, sigma > 0 ? 'Entretoise de talon de l’aiguille droite (acier moulé)' : 'Entretoise de talon de l’aiguille courbe (acier moulé)'));
      const pl = bloc(x - 0.11, x + 0.11, sl + sigma * 0.009, sl + sigma * 0.02, Y0 + 0.06, Y0 + 0.12, M.acier);
      talonEncastre.add(nommer(pl, 'Plaque d’entretoise'));
    }
  }
  ajouter(talonEncastre, 'entretoises');
  const talonArticule = new THREE.Group();
  for (const sigma of [1, -1]) {
    const l = sigma > 0 ? latG(LB, 0) : latD(LB, 0);
    for (const cote of [1, -1]) talonArticule.add(nommer(bloc(LB - 0.3, LB + 0.3, l + cote * 0.009, l + cote * 0.021, Y0 + 0.06, Y0 + 0.13, M.acierFonce), 'Patte d’articulation (talon articulé)'));
    const axeT = cyl(0.014, 0.08, M.plaque, 10);
    axeT.position.copy(V(LB, l, Y0 + 0.095));
    talonArticule.add(nommer(axeT, 'Axe d’articulation du talon'));
  }
  ajouter(talonArticule, 'talon');

  // ---------------------------------------------------------------- Tringles d’écartement
  // Acier forgé, rond de 35 mm ; chapes aux extrémités, pattes d’écartement sur les lames.
  const tringle = (x: number, c: Composant, nom: string, oreille: boolean) => {
    const corps = barre(0.0175, M.acier);
    ajouter(nommer(corps, nom), c);
    const chapes = [0, 1].map(() => ajouter(nommer(boite(0.06, 0.05, 0.07, M.acier), 'Chape de la tringle'), c));
    const pattes = [0, 1].map(() => ajouter(nommer(boite(0.09, 0.06, 0.025, M.acierFonce), 'Patte d’écartement (boulonnée sur l’âme de la lame)'), c));
    const manchon = ajouter(nommer(cyl(0.026, 0.09, M.acierFonce, 10), 'Manchon de réglage'), c);
    const or = oreille ? ajouter(nommer(boite(0.08, 0.02, 0.07, M.acier), 'Oreille — la tringle de manœuvre s’y attelle'), c) : null;
    return { corps, chapes, pattes, manchon, or, x };
  };
  const tringles = [tringle(X_T1, 'tringle1', '1re tringle d’écartement « à oreille »', true), tringle(X_T2, 'tringle2', '2e tringle d’écartement', false)];
  // Tringle spéciale du verrou 1960 : trois tronçons, deux encoches.
  const speciale = new THREE.Group();
  const tronconsSp = [0, 1, 2].map(() => {
    const b = boite(0.07, 0.035, 1, M.acier);
    speciale.add(b);
    return b;
  });
  ajouter(nommer(speciale, 'Tringle spéciale (à la place de la 1re tringle) — une encoche par position'), 'speciale');

  // ---------------------------------------------------------------- VCC I 58 (un par aiguille)
  const lampe = (couleur = '#3b4a4f') => {
    const m = new THREE.MeshStandardMaterial({ color: couleur, emissive: '#000000', roughness: 0.4 });
    return new THREE.Mesh(new THREE.SphereGeometry(0.014, 12, 8), m);
  };
  const lampeEtat = (l: THREE.Mesh, on: boolean, couleur = '#52d273') => {
    const m = l.material as THREE.MeshStandardMaterial;
    m.color.set(on ? couleur : '#3b4a4f');
    m.emissive.set(on ? couleur : '#000000');
    m.emissiveIntensity = on ? 1.4 : 0;
  };
  const kit: Kit = {
    V, bloc, boite, cyl, barre, tendre, ajouter, lampe, mat, scene,
    lampeEtat,
    M: M as unknown as Record<string, THREE.Material>,
  };
  const wDe = (sigma: number, s: number) => (sigma > 0 ? latG(X_VCC, s) : -latD(X_VCC, s)) - G / 2;
  const vccs = [1, -1].map((sigma) => ({
    sigma,
    v: creerVcc(kit, sigma, X_VCC, G, wDe(sigma, sigma > 0 ? 0 : 1), wDe(sigma, sigma > 0 ? 1 : 0), Y0),
  }));
  for (const sigma of [1, -1]) {
    const wa = wDe(sigma, sigma > 0 ? 0 : 1);
    const wo = wDe(sigma, sigma > 0 ? 1 : 0);
    const pl = bloc(X_VCC - 0.05, X_VCC + 0.05, latW(sigma, wo - 0.12), latW(sigma, wa - 0.02), -0.004, 0.003, M.fourrure);
    ajouter(nommer(pl, 'Patte de glissement à fourrure synthétique — porte l’aiguille par la main pendant sa course'), 'patte-glissement');
  }
  const accouplement = barre(0.014, M.acier);
  ajouter(nommer(accouplement, 'Tringle d’accouplement des ensembles C-main (réglée selon la température)'), 'accouplement');

  // ---------------------------------------------------------------- Paulvé 1973 (G et D)
  interface Paulve { sigma: number; bielle: THREE.Mesh; came: THREE.Mesh; lampes: THREE.Mesh[] }
  const paulves: Paulve[] = [];
  for (const sigma of [1, -1]) {
    const L = (w: number) => latW(sigma, w);
    const g = new THREE.Group();
    g.add(nommer(bloc(-0.42, -0.18, L(0.24), L(0.5), 0, 0.14, M.capot), `Contrôleur conduit Paulvé 1973 — ${sigma > 0 ? 'EG 50 P' : 'ED 50 P'} (pose extérieure, en pointe), capot cadenassable`));
    g.add(nommer(bloc(-0.45, -0.15, L(0.22), L(0.52), -0.02, 0, M.fonte), 'Équerre de fixation du contrôleur'));
    ajouter(g, 'paulve');
    const came = cyl(0.035, 0.02, M.bronze, 8);
    came.position.copy(V(-0.3, L(0.37), 0.07));
    ajouter(nommer(came, 'Came du contrôleur Paulvé (tourne avec l’axe de came)'), 'paulve');
    const bielle = barre(0.007, M.acier);
    ajouter(nommer(bielle, 'Bielle — la ferrure de pointe de l’aiguille fait tourner l’axe de came (« conduit »)'), 'paulve');
    const lampes = [lampe(), lampe()];
    lampes[0].position.copy(V(-0.34, L(0.37), 0.155));
    lampes[1].position.copy(V(-0.26, L(0.37), 0.155));
    ajouter(nommer(lampes[0], 'Contacts d’application 1-2 et 5-6 (5 à 6 mm)'), 'paulve');
    ajouter(nommer(lampes[1], 'Contacts d’ouverture 3-4 et 7-8 (72 à 75 mm)'), 'paulve');
    paulves.push({ sigma, bielle, came, lampes });
  }

  // ---------------------------------------------------------------- Verrou de tringle indépendant 1960 et contrôleur 1949
  const LR = (w: number) => latW(-1, w);
  const xM = () => (cfg.verrou === 'vcc' ? X_ACC : X_T1);
  const verrou60 = creerVerrou60(kit, X_T1, Y0);
  const tigeVerrou = barre(0.01, M.acier);
  ajouter(nommer(tigeVerrou, 'Transmission rigide du verrou (manœuvre indépendante de l’aiguillage)'), 'verrou1960');
  const levierVerrou = creerLevierI(kit, X_VCC - 0.9, LR(1.25), '#2f6fb3', 'Levier I du verrou (manœuvre indépendante)', 'verrou1960');
  const c49 = new THREE.Group();
  c49.add(bloc(X_T1 - 0.5, X_T1 - 0.34, 0.2, 0.36, 0, 0.1, M.capot));
  ajouter(nommer(c49, 'Contrôleur 1949 — dit à distance que le verrou est lancé'), 'c1949');
  const arbre49 = new THREE.Group();
  arbre49.position.copy(V(X_T1 - 0.42, 0.28, 0.05));
  for (let i = 0; i < 3; i++) {
    const galette = cyl(0.035, 0.01, M.plaque, 6);
    galette.rotation.x = Math.PI / 2;
    galette.position.z = (i - 1) * 0.025;
    arbre49.add(galette);
  }
  ajouter(nommer(arbre49, 'Arbre et galettes du contrôleur 1949 (type commutateur 1945)'), 'c1949');
  const fourche = barre(0.006, M.acier);
  ajouter(nommer(fourche, 'Fourche — entraîne directement l’arbre (pas de bielle) ; téton engagé de 4 mm au moins'), 'c1949');
  const lampes49 = [lampe(), lampe()];
  lampes49[0].position.copy(V(X_T1 - 0.46, 0.28, 0.115));
  lampes49[1].position.copy(V(X_T1 - 0.38, 0.28, 0.115));
  lampes49.forEach((l) => ajouter(nommer(l, 'Circuits du contrôleur 1949 (voyant)'), 'c1949'));

  // ---------------------------------------------------------------- Appareil d’attaque et de calage 1950
  const attaque = creerAttaque50(kit, X_T1, LR);
  const D0att = (latD(X_T1, 0) - 0.03) - attaque.boutRepos;
  // Écart, au repos, entre l’extrémité droite de la tringle d’accouplement et l’organe de commande
  vccs[1].v.maj({ lameLat: latD(X_VCC, 0), theta: 2 * VCC.THETA1, piston: { app: false, ouv: true } });
  const D0vcc = -vccs[1].v.bout.z - LR(1.0);          // 1.0 = W_ORG, extrémité de la tringle côté organe

  // ---------------------------------------------------------------- Tringle de manœuvre (+ tringle élastique)
  const tmLame = barre(0.014, M.acier);
  const tmOrgane = barre(0.014, M.acier);
  ajouter(nommer(tmLame, 'Tringle de manœuvre — côté aiguillage (attelée à l’oreille ou à la tringle d’accouplement)'), 'manoeuvre');
  ajouter(nommer(tmOrgane, 'Tringle de manœuvre — côté commande'), 'manoeuvre');
  const tube = barre(0.028, new THREE.MeshStandardMaterial({ color: '#7fa7c0', transparent: true, opacity: 0.35, metalness: 0.2 }));
  ajouter(nommer(tube, 'Tringle élastique tubulaire — tube'), 'elastique');
  const helice = new THREE.CatmullRomCurve3(Array.from({ length: 181 }, (_, i) => {
    const t = i / 180;
    const a = t * Math.PI * 2 * 9;
    return new THREE.Vector3(Math.cos(a) * 0.02, t - 0.5, Math.sin(a) * 0.02);
  }));
  const ressortTNR = new THREE.Mesh(new THREE.TubeGeometry(helice, 220, 0.004, 6), M.ressort);
  ressortTNR.userData.r = 1;
  ajouter(nommer(ressortTNR, 'Tringle élastique tubulaire — ressort (se comprime au talonnage)'), 'elastique');

  // ---------------------------------------------------------------- Commandes
  const W_ORG = 1.0;                       // extrémité côté organe de la tringle de manœuvre (repos)
  // Moteur
  const moteurG = new THREE.Group();
  const carter = bloc(-0.3, 0.3, LR(1.0), LR(1.65), 0, 0.34, M.capot);
  moteurG.add(nommer(carter, 'Carter du mécanisme électrique'));
  moteurG.add(nommer(bloc(-0.32, 0.32, LR(0.98), LR(1.67), -0.03, 0, M.fonte), 'Châssis du mécanisme (solidaire de l’appareil de voie)'));
  const rotorG = new THREE.Group();
  rotorG.position.copy(V(0, LR(1.48), 0.16));
  const stator = cyl(0.085, 0.3, M.moteur, 20);
  stator.rotation.z = Math.PI / 2;
  rotorG.add(stator);
  const rotor = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const b = boite(0.32, 0.012, 0.02, M.rotor, false);
    b.position.set(0, Math.cos((i * Math.PI) / 3) * 0.09, Math.sin((i * Math.PI) / 3) * 0.09);
    rotor.add(b);
  }
  rotorG.add(rotor);
  nommer(rotorG, 'Moteur électrique 400 V triphasé (≈ 900 VA, MJ81)');
  moteurG.add(rotorG);
  const pignon = cyl(0.035, 0.03, M.bronze, 10);
  const roueDentee = cyl(0.09, 0.03, M.bronze, 22);
  pignon.position.copy(V(0.2, LR(1.48), 0.16));
  pignon.rotation.z = Math.PI / 2;
  roueDentee.position.copy(V(0.2, LR(1.36), 0.24));
  roueDentee.rotation.z = Math.PI / 2;
  moteurG.add(nommer(pignon, 'Pignon moteur'), nommer(roueDentee, 'Roue dentée du réducteur'));
  const plateauMot = new THREE.Group();
  plateauMot.position.copy(V(0, LR(1.25), 0.06));
  plateauMot.add(cyl(0.08, 0.02, M.fonte, 24));
  const maneton = cyl(0.012, 0.05, M.jaune, 10);
  maneton.position.set(0.075, 0.02, 0);
  plateauMot.add(maneton);
  nommer(maneton, 'Maneton');
  moteurG.add(nommer(plateauMot, 'Plateau-manivelle'));
  const barreMot = boite(0.04, 0.03, 0.36, M.acier);
  moteurG.add(nommer(barreMot, 'Barre de manœuvre du mécanisme'));
  const cames = new THREE.Group();
  cames.position.copy(V(-0.2, LR(1.3), 0.18));
  for (let i = 0; i < 4; i++) {
    const k = cyl(0.03, 0.012, M.plaque, 5);
    k.rotation.z = Math.PI / 2;
    k.position.x = (i - 1.5) * 0.022;
    cames.add(k);
  }
  moteurG.add(nommer(cames, 'Bloc de contacts à cames (contrôle de fin de course)'));
  const manivelle = new THREE.Group();
  manivelle.position.copy(V(-0.15, LR(1.55), 0.34));
  const mv1 = boite(0.02, 0.22, 0.02, M.rouge);
  mv1.position.y = 0.11;
  const mv2 = boite(0.2, 0.02, 0.02, M.rouge);
  mv2.position.set(0.1, 0.22, 0);
  const mv3 = boite(0.02, 0.1, 0.02, M.rouge);
  mv3.position.set(0.2, 0.27, 0);
  manivelle.add(mv1, mv2, mv3);
  manivelle.visible = false;
  moteurG.add(nommer(manivelle, 'Manivelle de manœuvre à la main'));
  ajouter(moteurG, 'moteur');

  // Appareil « L » à contrepoids et levier talonnable « Saxby »
  const levierL = creerLevierL(kit, LR(1.4));
  const manetonL = barre(0.012, M.acier);
  ajouter(nommer(manetonL, 'Tringle de manœuvre — chape attelée au bras du moyeu'), 'levier-l');
  const saxby = creerSaxby(kit, LR(1.45), '101');
  const manetonS = barre(0.012, M.acier);
  ajouter(nommer(manetonS, 'Tringle de manœuvre — chape réglable côté levier'), 'saxby');

  // Transmission rigide, renvoi d’équerre, levier I au poste
  const W_TR = 1.15;
  const tubeTR = barre(0.022, M.acier);
  ajouter(nommer(tubeTR, 'Tube de transmission rigide (TR)'), 'renvoi');
  for (let x = X_POSTE + 1.6; x < -0.3; x += 1.8) {
    const p = new THREE.Group();
    p.add(bloc(x - 0.04, x + 0.04, LR(W_TR - 0.05), LR(W_TR + 0.05), -0.08, 0.1, M.fonte));
    const galet = cyl(0.025, 0.06, M.plaque, 12);
    galet.rotation.x = Math.PI / 2;
    galet.position.copy(V(x, LR(W_TR), 0.1 - 0.046));
    p.add(galet);
    ajouter(nommer(p, 'Support à galet de guidage de la TR'), 'renvoi');
  }
  const renvoi = new THREE.Group();
  const equerre = new THREE.Shape();
  equerre.moveTo(0, 0);
  equerre.lineTo(-0.28, 0);
  equerre.lineTo(-0.28, 0.05);
  equerre.lineTo(0.05, 0.05);
  equerre.lineTo(0.05, -0.28);
  equerre.lineTo(0, -0.28);
  equerre.closePath();
  const eq = new THREE.Mesh(new THREE.ExtrudeGeometry(equerre, { depth: 0.02, bevelEnabled: false }), M.jaune);
  eq.rotation.x = -Math.PI / 2;
  renvoi.add(eq);
  const pivotRenvoi = cyl(0.02, 0.06, M.fonte);
  renvoi.add(pivotRenvoi);
  ajouter(nommer(renvoi, 'Renvoi d’équerre — transforme le mouvement longitudinal en transversal'), 'renvoi');
  // Au poste (raccourci) : levier d’aiguille et, à 160 mm, levier du signal qui la protège.
  const levierI = creerLevierI(kit, X_POSTE + 0.7, LR(W_TR), '#2b2f33', 'Levier « I » à crans droit (3) — aiguille', 'levier-i');
  const levierSignal = creerLevierI(kit, X_POSTE + 0.7, LR(W_TR + 0.16), '#c9473d', 'Levier de signal (carré) — rouge', 'toc');
  const tocPiece = boite(0.06, 0.03, 0.17, M.jaune);
  tocPiece.position.set(0.0, 0.5, -0.08);
  levierSignal.levier.add(nommer(tocPiece, 'Toc — ferrure en équerre : levier de signal renversé, il bloque le levier d’aiguille'));
  tag(tocPiece, 'toc');

  // Funiculaire : deux fils, poulie de renvoi
  const W_F1 = 1.05;
  const W_F2 = 1.3;
  const fils = [W_F1, W_F2].map((w) => {
    const b = barre(0.004, M.plaque);
    tendre(b, V(X_POSTE + 0.7, LR(w), 0.12), V(-0.45, LR(w), 0.12));
    ajouter(nommer(b, 'Fil d’acier de la transmission funiculaire (TF)'), 'funiculaire');
    return b;
  });
  void fils;
  const perles = [W_F1, W_F2].flatMap((w, i) => [0, 1, 2, 3, 4].map((k) => {
    const p = boite(0.06, 0.018, 0.018, i ? M.rouge : M.jaune);
    ajouter(nommer(p, 'Repère de mouvement du fil'), 'funiculaire');
    return { p, w, x0: X_POSTE + 1.3 + k * 1.7, sens: i ? -1 : 1 };
  }));
  const poulie = new THREE.Group();
  poulie.position.copy(V(-0.32, LR((W_F1 + W_F2) / 2), 0.12));
  const roueP = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.012, 8, 32), M.plaque);
  roueP.rotation.x = Math.PI / 2;
  const rayon = boite(0.25, 0.012, 0.02, M.jaune);
  poulie.add(roueP, rayon);
  ajouter(nommer(poulie, 'Poulie de renvoi'), 'funiculaire');
  const levierV = creerLevierI(kit, X_POSTE + 0.7, LR(W_TR), '#2b2f33', 'Levier à crans de la transmission funiculaire (balancier amplificateur)', 'funiculaire');
  const levierSignalF = creerLevierI(kit, X_POSTE + 0.7, LR(W_TR + 0.16), '#c9473d', 'Levier de signal (carré) — rouge', 'toc');
  const tocF = tocPiece.clone();
  levierSignalF.levier.add(nommer(tocF, 'Toc — ferrure en équerre'));
  tag(tocF, 'toc');
  const bielleOrg = barre(0.012, M.acier);
  ajouter(nommer(bielleOrg, 'Bielle de liaison transmission – appareil'), 'manoeuvre');

  // ---------------------------------------------------------------- Boulon de calage
  const boulon = new THREE.Group();
  const tige = cyl(0.016, 0.28, M.boulon);
  tige.rotation.x = Math.PI / 2;
  const tete = cyl(0.035, 0.03, M.boulon, 6);
  tete.rotation.x = Math.PI / 2;
  tete.position.z = 0.15;
  boulon.add(tige, tete);
  boulon.visible = false;
  ajouter(nommer(boulon, 'Boulon de calage (sur la lame collée, chambrée de la 1re tringle)'), 'boulon');

  // ---------------------------------------------------------------- Essieux
  const fabriquerEssieu = () => {
    const e = new THREE.Group();
    const axe = nommer(cyl(0.07, G + 0.2, M.acier), 'Corps d’essieu');
    axe.rotation.x = Math.PI / 2;
    axe.position.y = YR + 0.45;
    e.add(axe);
    const roues: THREE.Mesh[] = [];
    for (const l of [-G / 2, G / 2]) {
      const roue = nommer(cyl(0.45, 0.13, M.roue, 32), 'Roue — table de roulement (bandage)');
      roue.rotation.x = Math.PI / 2;
      roue.position.copy(V(0, l, YR + 0.45));
      const boudin = nommer(cyl(0.48, 0.028, M.boudin, 32), 'Boudin — côté intérieur de la voie, guidé par la lame appliquée');
      boudin.rotation.x = Math.PI / 2;
      boudin.position.copy(V(0, l - Math.sign(l) * 0.05, YR + 0.45));
      e.add(roue, boudin);
      roues.push(roue);
    }
    return { e, roues };
  };
  // Train d’essai : un locotracteur et un wagon plat, quatre bogies, huit essieux.
  const OFFSETS = [0, 2.5, 8.5, 11, 12.5, 15, 21, 23.5];      // distance de chaque essieu à la tête (m)
  const BOGIES = [[0, 1], [2, 3], [4, 5], [6, 7]];
  const VEHICULES = [[0, 1], [2, 3]];
  const essieux = OFFSETS.map(() => {
    const { e, roues } = fabriquerEssieu();
    ajouter(nommer(e, 'Essieu monté'), 'essieu');
    return { e, roues };
  });
  const chassisBogies = BOGIES.map(() => {
    const b = boite(3.4, 0.22, G + 0.45, M.fonte);
    ajouter(nommer(b, 'Châssis de bogie'), 'essieu');
    return b;
  });
  const caisseM = (c: string) => new THREE.MeshStandardMaterial({ color: c, metalness: 0.3, roughness: 0.5, transparent: true, opacity: 0.82 });
  const vehicules = VEHICULES.map((_, k) => {
    const g = new THREE.Group();
    const longueur = 12.4;
    const plancher = boite(longueur, 0.22, 2.6, caisseM(k ? '#7a6a4f' : '#1f5e88'));
    plancher.position.y = 1.28;
    g.add(plancher);
    if (k === 0) {
      const cabine = boite(3.0, 1.7, 2.5, caisseM('#2f78a8'));
      cabine.position.set(4.2, 2.25, 0);
      const capotL = boite(6.5, 1.1, 1.9, caisseM('#1f5e88'));
      capotL.position.set(-1.0, 1.95, 0);
      g.add(cabine, capotL);
    } else {
      for (const z of [-1.25, 1.25]) {
        const ridelle = boite(longueur, 0.35, 0.06, caisseM('#8d7b5a'));
        ridelle.position.set(0, 1.55, z);
        g.add(ridelle);
      }
    }
    ajouter(nommer(g, k ? 'Wagon plat' : 'Locotracteur'), 'essieu');
    return g;
  });
  // Coupe : profil des deux roues (bandage et boudin) posé dans le plan de coupe.
  const essieuCoupe = new THREE.Group();
  const profilsRoues = [1, -1].map((sigma) => {
    const g = new THREE.Group();
    const bandage = new THREE.Shape();
    // u positif vers l’intérieur de la voie (côté boudin)
    bandage.moveTo(-0.07, YR + 0.004);
    bandage.lineTo(0.033, YR);
    bandage.lineTo(0.033, YR + 0.12);
    bandage.lineTo(-0.07, YR + 0.12);
    bandage.closePath();
    const boudin = new THREE.Shape();
    boudin.moveTo(0.033, YR);
    boudin.quadraticCurveTo(0.036, YR - 0.024, 0.048, YR - 0.028);
    boudin.quadraticCurveTo(0.063, YR - 0.026, 0.065, YR - 0.004);
    boudin.lineTo(0.065, YR + 0.12);
    boudin.lineTo(0.033, YR + 0.12);
    boudin.closePath();
    const ex = { depth: 0.012, bevelEnabled: false };
    const m1 = new THREE.Mesh(new THREE.ExtrudeGeometry(bandage, ex), new THREE.MeshStandardMaterial({ color: '#59636b', side: THREE.DoubleSide, roughness: 0.5 }));
    const m2 = new THREE.Mesh(new THREE.ExtrudeGeometry(boudin, ex), new THREE.MeshStandardMaterial({ color: '#d0503f', side: THREE.DoubleSide, roughness: 0.5, emissive: '#3a0d08' }));
    g.add(m1, m2);
    g.rotation.y = Math.PI / 2;
    if (sigma > 0) g.scale.x = -1;
    essieuCoupe.add(g);
    return { g, sigma };
  });
  essieuCoupe.visible = false;
  ajouter(essieuCoupe, 'essieu');

  // ---------------------------------------------------------------- Itinéraire donné (ruban)
  // Bande de l’itinéraire donné, après la 2e tringle (pour ne pas cacher les mécanismes),
  // avec des chevrons dans le sens de marche.
  const ruban = (lat: (x: number) => number) => {
    const g = new THREE.Group();
    const m = new THREE.MeshBasicMaterial({ color: '#52d273', transparent: true, opacity: 0.38, depthWrite: false });
    const { geo } = balayer(Math.ceil((XMAX - 4) / 0.4), 3.1, XMAX - 1, lat, () => [[-0.3, YR + 0.004], [0.3, YR + 0.004], [0.3, YR + 0.006], [-0.3, YR + 0.006]]);
    g.add(new THREE.Mesh(geo, m));
    const chevron = new THREE.Shape();
    chevron.moveTo(0.45, 0);
    chevron.lineTo(-0.15, 0.42);
    chevron.lineTo(-0.15, 0.22);
    chevron.lineTo(0.17, 0);
    chevron.lineTo(-0.15, -0.22);
    chevron.lineTo(-0.15, -0.42);
    chevron.closePath();
    const gc = new THREE.ShapeGeometry(chevron);
    const mc = new THREE.MeshBasicMaterial({ color: '#52d273', transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide });
    for (let x = 3.6; x < XMAX - 2; x += 2.4) {
      const c = new THREE.Mesh(gc, mc);
      const ang = Math.atan2(lat(x + 0.05) - lat(x - 0.05), 0.1);
      c.rotation.set(-Math.PI / 2, 0, ang);
      c.position.copy(V(x, lat(x), YR + 0.012));
      c.renderOrder = 2;
      g.add(c);
    }
    g.userData.mats = [m, mc];
    scene.add(g);
    return g;
  };
  // Liserés sur le champignon des rails que suivent les roues : on voit la direction de la pointe au cœur.
  const liseres = { D: [] as THREE.Mesh[], V: [] as THREE.Mesh[] };
  const mLisere = new THREE.MeshBasicMaterial({ color: '#52d273', transparent: true, opacity: 0.9, depthWrite: false });
  const profilLisere = (): Pt[] => [[-0.02, YR + 0.002], [0.02, YR + 0.002], [0.02, YR + 0.005], [-0.02, YR + 0.005]];
  const lisere = (route: 'D' | 'V', x0: number, x1: number, lat: (x: number) => number) => {
    const b = balayer(Math.max(6, Math.ceil((x1 - x0) / 0.4)), x0, x1, lat, profilLisere);
    const m = new THREE.Mesh(b.geo, mLisere);
    m.renderOrder = 3;
    m.userData.maj = b.maj;
    scene.add(m);
    liseres[route].push(m);
  };
  lisere('D', -6, XMAX - 0.5, () => -G / 2);
  lisere('D', -6, 0, () => G / 2);
  lisere('D', 0, LB, (x) => latG(x, meca.s) - hw(x) * 0);
  lisere('D', LB, XMAX - 0.5, () => G / 2);
  lisere('V', -6, XMAX - 0.5, (x) => G / 2 + f(x));
  lisere('V', -6, 0, () => -G / 2);
  lisere('V', 0, LB, (x) => latD(x, meca.s));
  lisere('V', LB, XMAX - 0.5, (x) => -G / 2 + f(x));
  const rubanDirect = ruban(() => 0);
  const rubanDevie = ruban(f);

  // ---------------------------------------------------------------- Signal, toc, serrure S
  const sig = new THREE.Group();
  sig.position.copy(V(X_SIG, G / 2 + 1.15, 0));
  const mat2 = cyl(0.05, 3.3, M.fonte, 10);
  mat2.position.y = 1.65;
  const ecran = boite(0.1, 1.15, 0.5, mat('#121516', 0.2, 0.7));
  ecran.position.set(0, 3.35, 0);
  const cadre = boite(0.08, 1.3, 0.62, mat('#e9ecea', 0.1, 0.6));
  cadre.position.set(0.02, 3.35, 0);
  sig.add(nommer(mat2, 'Mât du signal'), nommer(cadre, 'Cadre (panneau) du signal'), nommer(ecran, 'Écran du signal'));
  const feu = (y: number, z: number, c: string) => {
    const m = new THREE.MeshStandardMaterial({ color: '#2a2f30', emissive: '#000000', roughness: 0.35 });
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 10), m);
    l.position.set(-0.06, 3.35 + y, z);
    l.userData.couleur = c;
    sig.add(nommer(l, c === '#ff3b30' ? 'Feu rouge (carré : deux feux rouges)' : c === '#3ddc68' ? 'Feu vert (voie libre)' : 'Feu jaune (rappel de ralentissement 30 : deux feux horizontaux)'));
    return l;
  };
  const feux = { r1: feu(0.42, 0, '#ff3b30'), j1: feu(0.16, -0.14, '#ffc81e'), j2: feu(0.16, 0.14, '#ffc81e'), v: feu(-0.1, 0, '#3ddc68'), r2: feu(-0.38, 0, '#ff3b30') };
  ajouter(sig, 'signal');
  const allumer = (l: THREE.Mesh, on: boolean) => {
    const m = l.material as THREE.MeshStandardMaterial;
    m.color.set(on ? l.userData.couleur : '#2a2f30');
    m.emissive.set(on ? l.userData.couleur : '#000000');
    m.emissiveIntensity = on ? 2.2 : 0;
  };
  // Serrure S à pêne saillant (sur le Saxby, par le plongeur) ; la clé disparaît quand elle est prisonnière au poste.
  const serrure = new THREE.Group();
  serrure.add(nommer(boite(0.12, 0.12, 0.07, M.jaune), 'Serrure « S » à pêne saillant'));
  const cle = cyl(0.012, 0.09, M.plaque, 8);
  cle.rotation.z = Math.PI / 2;
  cle.position.set(-0.08, 0, 0);
  serrure.add(nommer(cle, 'Clé de la serrure S (libre quand le levier n’est pas enclenché)'));
  ajouter(serrure, 'serrure');
  // Voyant « commande coupée » sur le moteur
  const voyantMoteur = lampe();
  voyantMoteur.scale.setScalar(1.6);
  ajouter(nommer(voyantMoteur, 'Voyant « commande coupée » (enclenchement électrique)'), 'moteur');

  // ---------------------------------------------------------------- Flèches : sens de déplacement des lames
  const fleches = [0, 1].map(() => {
    const g = new THREE.Group();
    const mf = new THREE.MeshBasicMaterial({ color: '#c9a7ff', depthTest: false, transparent: true });
    const tige = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.3, 10), mf);
    tige.position.y = -0.1;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.16, 14), mf);
    cone.position.y = 0.12;
    tige.renderOrder = cone.renderOrder = 11;
    g.add(tige, cone);
    g.visible = false;
    scene.add(g);
    return g;
  });

  // ---------------------------------------------------------------- Repères « touchez-moi »
  const anneau = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d')!;
    g.strokeStyle = '#c9a7ff';
    g.lineWidth = 10;
    g.beginPath();
    g.arc(64, 64, 50, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = '#a67cff';
    g.beginPath();
    g.arc(64, 64, 16, 0, Math.PI * 2);
    g.fill();
    return new THREE.CanvasTexture(c);
  })();
  const reperes: { s: THREE.Sprite; c: Composant; pos: () => THREE.Vector3 }[] = [];
  const repere = (c: Composant, pos: () => THREE.Vector3) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: anneau, depthTest: false, transparent: true }));
    s.renderOrder = 10;
    s.userData.composant = c;
    scene.add(s);
    reperes.push({ s, c, pos });
  };
  repere('moteur', () => V(xM(), LR(1.32), 0.6));
  repere('levier-l', () => V(xM(), LR(1.4), 1.15));
  repere('saxby', () => V(xM(), LR(1.4), 1.15));
  repere('levier-i', () => V(X_POSTE + 0.7, LR(W_TR), 1.45));
  repere('funiculaire', () => V(X_POSTE + 0.7, LR(W_TR), 1.45));
  repere('renvoi', () => V(xM(), LR(W_TR), 0.35));
  repere('attaque', () => V(X_T1, LR(0.68), 0.45));
  repere('verrou1960', () => V(X_VCC - 0.25, LR(1.25), 0.95));
  repere('signal', () => V(X_SIG, G / 2 + 1.15, 4.3));

  // ---------------------------------------------------------------- Étiquettes
  const calque = document.createElement('div');
  calque.className = 'etiquettes';
  const effets = creerEffets(scene, calque, 0.6, XMIN);
  let apresDeraillement = false;
  el.appendChild(calque);
  const etiquettes: { d: HTMLDivElement; pos: () => THREE.Vector3; texte: () => string; vis?: () => boolean; loin: number }[] = [];
  const etiquette = (pos: () => THREE.Vector3, texte: () => string, classe = '', vis?: () => boolean) => {
    const d = document.createElement('div');
    d.className = `etiq ${classe}`;
    calque.appendChild(d);
    etiquettes.push({ d, pos, texte, vis, loin: classe.startsWith('lame') ? 11 : 26 });
  };

  // ---------------------------------------------------------------- État
  let cfg = config0;
  let typeAiguilles: 'flexibles' | 'articulees' = 'flexibles';
  let vitesse = 1;
  let boulonPose = false;
  let file: Phase[] | null = null;
  let iPhase = 0;
  let tPhase = 0;
  let finFile: (() => void) | null = null;
  let passage: ((dt: number) => boolean) | null = null;
  let vol: { p0: THREE.Vector3; p1: THREE.Vector3; c0: THREE.Vector3; c1: THREE.Vector3; t: number } | null = null;
  let coupe = false;
  const plan = new THREE.Plane(new THREE.Vector3(1, 0, 0), -X_COUPE);

  const analyse = () => analyser(cfg, meca);
  const cote = (x: 'G' | 'D') => (x === 'G' ? 'gauche' : 'droite');
  etiquette(() => V(-0.6, 0, 0.55), () => 'POINTE', 'repere');
  etiquette(() => V(LB, 0.1, 0.55), () => 'TALON', 'repere');
  etiquette(() => V(XC + 0.5, G / 2, 0.55), () => 'CŒUR', 'repere');
  for (const x of ['G', 'D'] as const) {
    etiquette(
      () => V(1.2, x === 'G' ? latG(1.2, meca.s) : latD(1.2, meca.s), 0.42),
      () => {
        const a = analyse();
        const ec = x === 'G' ? a.ecartG : a.ecartD;
        return ec <= 1 ? `Lame ${cote(x)} — APPLIQUÉE` : `Lame ${cote(x)} — ouverte ${ec} mm`;
      },
      `lame lame-${x}`,
    );
  }
  etiquette(() => V(X_SIG, G / 2 + 1.15, 4.15), () => (signalOuvert ? (analyse().appliquee === 'D' ? 'Signal ouvert — R30 (déviée)' : 'Signal ouvert — voie libre') : 'Carré fermé'), 'signal');
  etiquette(() => {
    const t = enclenchementDe(cfg).type;
    return t === 'toc' ? V(X_POSTE + 0.7, LR(W_TR), 1.75) : t === 'serrure' ? V(xM(), LR(1.4), 1.35) : V(xM(), LR(1.32), 0.8);
  }, () => {
    const t = enclenchementDe(cfg).type;
    return t === 'toc' ? '🔒 toc engagé' : t === 'serrure' ? '🔒 serrure S — clé au poste' : '🔒 commande coupée';
  }, 'verrouille', () => signalOuvert || (enclenchement && !!train));
  // Direction donnée, écrite juste après la pointe (visible en vue rapprochée).
  etiquette(() => V(3.4, analyse().appliquee === 'D' ? f(3.4) : 0, 0.5), () => {
    const a = analyse();
    if (!a.appliquee) return 'entrebâillée — aucune direction';
    return a.appliquee === 'D' ? '↰ donne la voie déviée (gauche)' : 'donne la voie directe ↑';
  }, 'route', () => !file);
  etiquette(() => V(12, 0, 0.4), () => 'voie directe →', 'route', () => analyse().appliquee === 'G');
  etiquette(() => V(14, f(14), 0.4), () => '↰ voie déviée (gauche)', 'route', () => analyse().appliquee === 'D');

  // ---------------------------------------------------------------- Mise à jour des pièces
  const poser = () => {
    lameG.maj();
    lameD.maj();
    const a = analyse();
    for (const tr of tringles) {
      const lg = latG(tr.x, meca.s);
      const ld = latD(tr.x, meca.s);
      const y = Y0 + 0.075;
      tendre(tr.corps, V(tr.x, ld - 0.04, y), V(tr.x, lg + 0.04, y));
      tr.chapes[0].position.copy(V(tr.x, lg - 0.045, y));
      tr.chapes[1].position.copy(V(tr.x, ld + 0.045, y));
      tr.pattes[0].position.copy(V(tr.x, lg - 0.02, y));
      tr.pattes[1].position.copy(V(tr.x, ld + 0.02, y));
      tr.manchon.rotation.x = Math.PI / 2;
      tr.manchon.position.copy(V(tr.x, (lg + ld) / 2 + 0.12, y));
      tr.or?.position.copy(V(tr.x, ld + 0.07, y - 0.02));
    }

    // Tringle spéciale : encoches alignées sur la languette (lat = 0) en fin de course.
    {
      const lG = latG(X_T1, meca.s) + 0.03;
      const lD = latD(X_T1, meca.s) - 0.03;
      const c = (latG(X_T1, meca.s) + latD(X_T1, meca.s)) / 2;
      const c0 = (latG(X_T1, 0) + latD(X_T1, 0)) / 2;
      const c1 = (latG(X_T1, 1) + latD(X_T1, 1)) / 2;
      const e0 = c - c0;   // position de l’encoche « directe » quand la languette est en lat 0
      const e1 = c - c1;
      const bornes = [lD, Math.min(e0, e1) - 0.055, Math.min(e0, e1) + 0.055, Math.max(e0, e1) - 0.055, Math.max(e0, e1) + 0.055, lG];
      tronconsSp.forEach((b, i) => {
        const l0 = bornes[i * 2];
        const l1 = bornes[i * 2 + 1];
        b.scale.z = Math.max(0.001, l1 - l0);
        b.position.copy(V(X_T1, (l0 + l1) / 2, Y0 + 0.075));
      });
    }
    verrou60.maj(meca.lang);
    tendre(tigeVerrou, verrou60.pion(), V(X_VCC - 0.9, LR(1.25), 0.12));
    levierVerrou.maj(meca.lang, false);
    arbre49.rotation.z = meca.lang * 1.4;
    tendre(fourche, verrou60.pion(), V(X_T1 - 0.42, 0.28, 0.05));

    // VCC : rotation du C dans un plan parallèle au déplacement des aiguilles (axe vertical)
    for (const { sigma, v } of vccs) {
      const cc = sigma > 0 ? meca.cG : meca.cD;
      const appliqueeIci = sigma > 0 ? meca.s < 0.5 : meca.s > 0.5;
      const theta = VCC.THETA1 * (appliqueeIci ? cc : 2 - cc);
      const x = sigma > 0 ? 'G' : 'D';
      v.maj({
        lameLat: sigma > 0 ? latG(X_VCC, meca.s) : latD(X_VCC, meca.s),
        theta,
        piston: {
          app: a.contacts.some((k) => k.nom === `${x} — application` && k.etabli),
          ouv: a.contacts.some((k) => k.nom === `${x} — ouverture` && k.etabli),
        },
      });
    }
    tendre(accouplement, vccs[0].v.bout, vccs[1].v.bout);

    // Paulvé
    paulves.forEach((p) => {
      const lame = p.sigma > 0 ? latG(0.1, meca.s) : latD(0.1, meca.s);
      tendre(p.bielle, V(0.1, lame, 0.01), V(-0.18, latW(p.sigma, 0.3), 0.01));
      const ec = p.sigma > 0 ? a.ecartG : a.ecartD;
      p.came.rotation.y = ec / 40;
      const nom = p.sigma > 0 ? 'EG' : 'ED';
      lampeEtat(p.lampes[0], a.contacts.some((k) => k.nom.startsWith(nom) && k.nom.includes('1-2') && k.etabli));
      lampeEtat(p.lampes[1], a.contacts.some((k) => k.nom.startsWith(nom) && k.nom.includes('3-4') && k.etabli), '#f3c33c');
    });
    lampesC49(a.contacts.some((k) => k.etabli));

    // Tringle de manœuvre : un tronçon suit les lames, l’autre la commande.
    // Rigides, ils se rejoignent ; sur une TNR, l’écart est pris par la tringle élastique.
    const x = xM();
    const C = dOuv(x);
    const attaqueOn = cfg.verrou === 'attaque1950';
    const YT = 0.004;
    const attache = cfg.verrou === 'vcc' ? -vccs[1].v.bout.z : latD(X_T1, meca.s) - 0.03;
    const D0 = cfg.verrou === 'vcc' ? D0vcc : attaqueOn ? D0att : (latD(X_T1, 0) - 0.03) - LR(W_ORG);
    // Rigide : l’organe suit les lames. TNR : il reste où la commande l’a mis, la tringle élastique prend l’écart.
    const bout = cfg.talon === 'TNR' ? LR(W_ORG + C * meca.cmd) : attache - D0;
    const e1 = attache - D0 / 2;
    const e2 = bout + D0 / 2;
    attaque.maj(meca.cmd, bout);
    tendre(tmLame, V(x, attache, YT), V(x, e1, YT));
    tendre(tmOrgane, V(x, e2, YT), V(x, bout, YT));
    tendre(tube, V(x, Math.max(e1, e2) + 0.06, YT), V(x, Math.min(e1, e2) - 0.06, YT));
    tendre(ressortTNR, V(x, Math.max(e1, e2) + 0.05, YT), V(x, Math.min(e1, e2) - 0.05, YT));

    // Organes
    const cmdOrg = meca.cmd;
    const xo = x;
    const wb = -bout - G / 2;
    moteurG.position.x = xo;
    rotor.rotation.x = cmdOrg * 60;
    pignon.rotation.y = cmdOrg * 60;
    roueDentee.rotation.y = -cmdOrg * 22;
    plateauMot.rotation.y = cmdOrg * Math.PI;
    barreMot.position.copy(V(0, LR(wb + 0.18), 0.06));
    cames.rotation.x = cmdOrg * 2.2;
    manivelle.rotation.y = cmdOrg * 40;
    // Leviers à pied d’œuvre : ils basculent le long de la voie, d’un côté à l’autre.
    levierL.maj(xo, cmdOrg, cfg.talon === 'TNR', signalOuvert || (enclenchement && !!train));
    tendre(manetonL, levierL.attelage(), V(xo, bout, YT));
    saxby.maj(xo, cmdOrg);
    tendre(manetonS, saxby.attelage(), V(xo, bout, YT));
    // Transmission rigide : les tubes glissent le long de la voie ; le renvoi tourne.
    const dx = cmdOrg * 0.25;
    tendre(tubeTR, V(X_POSTE + 0.9 + dx, LR(W_TR), 0.12), V(xo - 0.28 + dx, LR(W_TR), 0.12));
    renvoi.position.copy(V(xo, LR(W_TR), 0.12));
    // Avec l’appareil d’attaque, la TR attaque directement la commande de calage : pas de renvoi d’équerre.
    renvoi.visible = cfg.commande === 'levier-i' && !attaqueOn;
    renvoi.rotation.y = 0.45 - cmdOrg * 0.9;
    levierI.maj(cmdOrg, !!file && cfg.commande === 'levier-i');
    levierV.maj(cmdOrg, !!file && cfg.commande === 'funiculaire');
    levierSignal.maj(signalOuvert ? 1 : 0, false);
    levierSignalF.maj(signalOuvert ? 1 : 0, false);
    poulie.rotation.y = cmdOrg * 3;
    perles.forEach(({ p, w, x0, sens: sg }) => p.position.copy(V(Math.min(-0.5, x0 + sg * cmdOrg * 0.5), LR(w), 0.12)));
    const versOrgane = cfg.commande === 'funiculaire'
      ? V(-0.32 + Math.cos(cmdOrg * 3) * 0.12, LR((W_F1 + W_F2) / 2) - Math.sin(cmdOrg * 3) * 0.12, 0.12)
      : V(xo, LR(W_TR) + (cmdOrg - 0.5) * 0.06, 0.12);
    tendre(bielleOrg, versOrgane, attaqueOn ? attaque.entree : V(xo, bout, YT));
    bielleOrg.visible = cfg.commande === 'levier-i' || cfg.commande === 'funiculaire';

    // Boulon de calage : sur la lame collée, dans la chambrée de la 1re tringle.
    const colle = a.appliquee ?? 'G';
    const lb = colle === 'G' ? latG(X_T1 + 0.12, meca.s) : latD(X_T1 + 0.12, meca.s);
    boulon.position.copy(V(X_T1 + 0.12, lb + (colle === 'G' ? -0.1 : 0.1), Y0 + 0.08));

    // Ruban de l’itinéraire
    const couleur = a.controle === true ? '#52d273' : '#f3c33c';
    for (const r of [rubanDirect, rubanDevie]) for (const m of r.userData.mats as THREE.MeshBasicMaterial[]) m.color.set(couleur);
    // Signal et enclenchements
    const encl = signalOuvert || (enclenchement && !!train);
    const p0 = presents(cfg);
    const ouvertDevie = signalOuvert && a.appliquee === 'D';
    allumer(feux.r1, !signalOuvert);
    allumer(feux.r2, !signalOuvert);
    allumer(feux.v, signalOuvert && !ouvertDevie);
    allumer(feux.j1, ouvertDevie);
    allumer(feux.j2, ouvertDevie);
    serrure.position.copy(V(xM() + 0.42, LR(1.45) - 0.08, 0.32));
    serrure.visible = cfg.commande === 'saxby' && p0.has('serrure');
    cle.visible = !encl;
    voyantMoteur.position.copy(V(xM() + 0.2, LR(1.2), 0.36));
    lampeEtat(voyantMoteur, encl, '#ff3b30');

    // Pendant la translation : une flèche au-dessus de chaque lame, dans le sens du mouvement.
    const translation = !!file && !!file[iPhase]?.effets.s;
    const versDeviee = translation && file![iPhase].effets.s![1] > file![iPhase].effets.s![0];
    fleches.forEach((g, i) => {
      g.visible = translation;
      if (!translation) return;
      const xf = 0.9;
      g.position.copy(V(xf, i ? latD(xf, meca.s) : latG(xf, meca.s), 0.42));
      g.rotation.set(-Math.PI / 2, 0, 0);          // la flèche pointe vers −z = +lat (gauche)
      if (versDeviee) g.rotation.set(Math.PI / 2, 0, 0);
    });
    mLisere.color.set(couleur);
    for (const m of [liseres.D[2], liseres.V[2]]) m.userData.maj();
    liseres.D.forEach((m) => { m.visible = a.appliquee === 'G' && !file; });
    liseres.V.forEach((m) => { m.visible = a.appliquee === 'D' && !file; });
    rubanDirect.visible = a.appliquee === 'G' && !file;
    rubanDevie.visible = a.appliquee === 'D' && !file;

    // Essieu de la coupe
    if (coupe) {
      // Voie directe : lame gauche + contre-aiguille droite ; déviée : contre-aiguille gauche + lame droite.
      const devie = a.appliquee === 'D';
      const lG = devie ? G / 2 + f(X_COUPE) : latG(X_COUPE, meca.s);
      const lD = devie ? latD(X_COUPE, meca.s) : -G / 2;
      for (const { g, sigma } of profilsRoues) g.position.copy(V(X_COUPE + 0.004, sigma > 0 ? lG : lD, 0));
    }
  };
  const lampesC49 = (on: boolean) => lampes49.forEach((l) => lampeEtat(l, on));

  // ---------------------------------------------------------------- Visibilité selon la configuration
  const configurer = (c: Config) => {
    const etaitDevie = meca.s > 0.5;
    cfg = c;
    Object.assign(meca, mecaInitiale(c));
    meca.s = etaitDevie ? 1 : 0;
    meca.cmd = meca.s;
    if (c.verrou === 'attaque1950') { meca.calG = meca.s ? 1 : 0; meca.calD = meca.s ? 0 : 1; }
    file = null;
    passage = null;
    train = null;
    trainDeraille = false;
    signalOuvert = false;
    signalAuto = false;
    rappels.signal?.(false);
    rappels.train?.(false);
    rappels.deraille?.(false);
    const p = presents(c);
    for (const [k, objs] of Object.entries(objets)) {
      const vis = p.has(k as Composant);
      for (const o of objs) o.visible = vis;
    }
    boulon.visible = boulonPose;
    cacherTrain();
    talonArticule.visible = typeAiguilles === 'articulees';
    talonEncastre.visible = typeAiguilles !== 'articulees';
    if (nomsActifs) listerCandidats();
    essieuCoupe.visible = coupe;
    for (const r of reperes) r.s.visible = p.has(r.c) && !(r.c === 'renvoi' && c.commande !== 'levier-i');
    // Sur un VCC, les tringles d’écartement restent ; la 1re est remplacée par la spéciale pour le verrou 1960.
    rappels.occupe(false);
    poser();
    signaler();
  };

  // ---------------------------------------------------------------- Surlignage, écorché
  let surligne: Composant | null = null;
  const surligner = (c: Composant | null) => {
    surligne = c;
    for (const [k, objs] of Object.entries(objets)) {
      for (const o of objs) {
        o.traverse((x) => {
          const mesh = x as THREE.Mesh;
          if (!mesh.isMesh) return;
          const sel = k === surligne;
          if (sel && !mesh.userData.matPropre) {
            const m = mesh.material as THREE.MeshStandardMaterial;
            if (!('emissive' in m)) return;
            mesh.userData.matPropre = m;
            const m2 = m.clone();
            m2.emissive = new THREE.Color('#7a4dff');
            m2.emissiveIntensity = m === M.capot ? 0.25 : 0.5;
            if (m === M.capot) { m2.transparent = true; m2.opacity = Math.min(m.opacity, 0.35); m2.depthWrite = false; }
            mesh.material = m2;
          } else if (!sel && mesh.userData.matPropre) {
            mesh.material = mesh.userData.matPropre;
            delete mesh.userData.matPropre;
          }
        });
      }
    }
  };
  const appliquerEcorche = (b: boolean) => {
    M.capot.opacity = b ? 0.16 : 1;
    M.capot.depthWrite = !b;
    M.capot.needsUpdate = true;
  };

  // ---------------------------------------------------------------- Caméra
  const voler = (p: THREE.Vector3, c: THREE.Vector3, adapter = true) => {
    // Écran en portrait (téléphone) : on recule pour garder le même champ en largeur.
    const k = adapter && camera.aspect < 1.05 ? Math.min(1.8, 0.95 / camera.aspect) : 1;
    const p1 = c.clone().add(p.clone().sub(c).multiplyScalar(k));
    vol = { p0: camera.position.clone(), p1, c0: controls.target.clone(), c1: c, t: 0 };
  };
  const definirCoupe = (b: boolean) => {
    coupe = b;
    renderer.clippingPlanes = b ? [plan] : [];
    essieuCoupe.visible = b;
    poser();
  };
  const vue = (v: Vue) => {
    definirCoupe(v === 'coupe');
    const z = (lat: number) => -lat;
    const xo = xM();
    switch (v) {
      case 'ensemble': voler(new THREE.Vector3(-7.5, 8.5, 9), new THREE.Vector3(8, 0, -1.5)); break;
      case 'pointe': voler(new THREE.Vector3(-2.4, 2.3, 2.4), new THREE.Vector3(1.4, 0, -0.1)); break;
      case 'coupe': {
        // Assez loin pour voir les deux files, quel que soit le format de l’écran.
        // Cadré sur la file de droite (lame, contre-aiguille, roue) ; on glisse pour voir l’autre.
        const demi = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
        const d = Math.max(0.55, Math.max(0.36 / (demi * camera.aspect), 0.2 / demi));
        const zc = G / 2 - 0.08;
        voler(new THREE.Vector3(X_COUPE - d, 0.2, zc), new THREE.Vector3(X_COUPE, 0.12, zc), false);
        break;
      }
      case 'coeur': voler(new THREE.Vector3(XC - 3.5, 3.6, 3.2), new THREE.Vector3(XC + 1, 0, -0.8)); break;
      case 'verrou':
        if (cfg.verrou === 'vcc') voler(new THREE.Vector3(X_VCC - 0.32, 0.78, z(LR(0.62))), new THREE.Vector3(X_VCC + 0.08, 0.02, z(LR(0.1))));
        else if (cfg.verrou === 'tringle1960') voler(new THREE.Vector3(X_T1 - 0.9, 0.9, 0.55), new THREE.Vector3(X_T1 - 0.1, 0.05, 0));
        else if (cfg.verrou === 'attaque1950') voler(new THREE.Vector3(X_T1 - 0.75, 1.55, z(LR(2.1))), new THREE.Vector3(X_T1 - 0.42, 0.08, z(LR(0.8))));
        else voler(new THREE.Vector3(X_T1 - 1.4, 1.2, 1.6), new THREE.Vector3(X_T1, 0.05, 0));
        break;
      case 'commande':
        if (cfg.commande === 'levier-i' || cfg.commande === 'funiculaire') voler(new THREE.Vector3(X_POSTE + 2.4, 1.6, z(LR(W_TR + 2.2))), new THREE.Vector3(X_POSTE + 0.7, 0.55, z(LR(W_TR + 0.08))));
        else voler(new THREE.Vector3(xo - 1.3, 1.25, z(LR(2.6))), new THREE.Vector3(xo, 0.18, z(LR(1.25))));
        break;
      case 'controleur':
        if (cfg.controleur === 'vcc1980') voler(new THREE.Vector3(X_VCC - 0.55, 0.5, z(LR(0.6))), new THREE.Vector3(X_VCC - 0.05, 0.12, z(LR(0.15))));
        else if (cfg.controleur === 'paulve') voler(new THREE.Vector3(-0.95, 0.6, z(LR(0.85))), new THREE.Vector3(-0.2, 0.05, z(LR(0.2))));
        else if (cfg.controleur === 'c1949') voler(new THREE.Vector3(X_VCC - 0.6, 0.6, -0.7), new THREE.Vector3(X_VCC + 0.1, 0.05, -0.2));
        else voler(new THREE.Vector3(-2.4, 2.3, 2.4), new THREE.Vector3(1.4, 0, -0.1));
        break;
    }
    if (v !== 'ensemble' && v !== 'coeur' && v !== 'coupe') appliquerEcorche(true);
  };
  const zoomer = (c: Composant) => {
    const objs = (objets[c] ?? []).filter((o) => o.visible);
    if (!objs.length) return;
    definirCoupe(false);
    const box = new THREE.Box3();
    objs.forEach((o) => box.expandByObject(o));
    if (c === 'traverses' || c === 'contre-aiguille') return vue('ensemble');
    const centre = box.getCenter(new THREE.Vector3());
    const taille = box.getSize(new THREE.Vector3()).length();
    const dir = camera.position.clone().sub(controls.target).normalize();
    if (dir.y < 0.35) dir.y = 0.35;
    dir.normalize();
    voler(centre.clone().addScaledVector(dir, Math.min(14, Math.max(0.55, taille * 1.4))), centre);
    appliquerEcorche(true);
  };

  // ---------------------------------------------------------------- Animations
  let dernierEnvoi = 0;
  const signaler = (force = true) => {
    const t = performance.now();
    if (!force && t - dernierEnvoi < 90) return;
    dernierEnvoi = t;
    rappels.meca({ ...meca }, file, iPhase);
  };
  const jouer = (phases: Phase[], fin?: () => void) => {
    file = phases;
    iPhase = 0;
    tPhase = 0;
    finFile = fin ?? null;
    rappels.occupe(true);
    signaler();
  };
  const avancerFile = (dt: number) => {
    if (!file) return;
    const ph = file[iPhase];
    tPhase += dt * vitesse;
    const k = lisse(Math.min(1, tPhase / ph.duree));
    for (const [v, [a, b]] of Object.entries(ph.effets) as [Var, [number, number]][]) meca[v] = a + (b - a) * k;
    if (tPhase >= ph.duree) {
      iPhase++;
      tPhase = 0;
      if (iPhase >= file.length) {
        file = null;
        rappels.occupe(false);
        const fin = finFile;
        finFile = null;
        poser();
        signaler();
        fin?.();
        return;
      }
    }
    poser();
    signaler(false);
  };

  const occupe = () => !!file || !!passage;
  const manoeuvrer = (aLaMain = false) => {
    if (file) return;
    if (passage && train) {
      if (enclenchement) {
        train.refus = true;
        return rappels.message(`Commande refusée : le train approche ou occupe la zone de l’aiguille. L’enclenchement d’approche et de transit la tient immobile jusqu’à ce que le dernier essieu ait dégagé la zone. (${enclenchementDe(cfg).nom})`, true);
      }
    } else if (passage) return;
    if (signalOuvert) return rappels.message(enclenchementDe(cfg).refus, true);
    if (boulonPose) return rappels.message('Boulon de calage posé : l’aiguille est immobilisée. Retirez-le avant toute manœuvre.', true);
    if (meca.avarie) return rappels.message('Aiguille talonnée : verrou et tringlerie endommagés. Elle reste en dérangement jusqu’à la remise en état par l’agent d’entretien.', true);
    if (cfg.verrou === 'tringle1960' && meca.lang > 0.02) return rappels.message('Verrou de tringle lancé : la languette tient la tringle spéciale. Retirez d’abord le verrou (touchez le verrou ou son levier rouge).', true);
    rappels.message(aLaMain ? 'Manœuvre à la main : la manivelle entraîne le mécanisme. Après manœuvre, s’assurer que l’aiguille a obéi et qu’elle colle (S6A art. 210).' : null);
    manivelle.visible = aLaMain && cfg.commande === 'moteur';
    if (passage) rappels.message('Enclenchement hors service : l’aiguille se manœuvre sous le train !', true);
    jouer(sequence(cfg, meca, aLaMain), () => { manivelle.visible = false; });
  };
  const actionVerrou = () => {
    if (occupe() || cfg.verrou !== 'tringle1960') return;
    if (signalOuvert && meca.lang > 0.5) return rappels.message('Verrou enclenché : le signal qui protège l’aiguille est ouvert. Refermez d’abord le signal.', true);
    if (meca.lang < 0.5 && meca.s > 0.01 && meca.s < 0.99) return rappels.message('L’aiguille n’est pas en fin de course : la languette ne trouve pas l’encoche.', true);
    rappels.message(null);
    jouer(sequenceVerrou(meca));
  };

  // ---------------------------------------------------------------- Signal de protection
  let signalOuvert = false;
  let signalAuto = false;
  const fermerSignalAuto = () => {
    if (signalAuto) { signalOuvert = false; signalAuto = false; rappels.signal?.(false); poser(); }
  };
  const basculerSignal = () => {
    if (file || passage) return;
    if (signalOuvert) {
      signalOuvert = false;
      rappels.message('Signal fermé : l’aiguille est libérée, on peut la manœuvrer.');
    } else {
      const refus = signalOuvrable(cfg, meca, boulonPose);
      if (refus) return rappels.message(refus, true);
      signalOuvert = true;
      const e = enclenchementDe(cfg);
      rappels.message(`Signal ouvert : l’aiguille est enclenchée (${e.nom.toLowerCase()}). ${e.texte}`);
    }
    rappels.signal?.(signalOuvert);
    poser();
  };

  // ---------------------------------------------------------------- Circulation du train
  let kmh = 30;
  let enclenchement = true;
  const X_DEC = 0.6;                       // là où le boudin rencontre les lames
  const ZONE: [number, number] = [-0.3, LB + 1.2];
  type Branche = 'D' | 'V' | 'X';
  interface Train {
    sens: 1 | -1;
    tete: number;
    v: number;
    branches: (Branche | null)[];
    deraille: number[];                    // progression du déraillement par véhicule (−1 : non)
    cote: number[];
    mode: Passage | 'sous-train';
    force: boolean;
    retour: number;
    sBase: number | null;
    decolle: boolean;
    manoeuvreDemandee: boolean;
    refus: boolean;
    t: number;
    cause: CauseDeraillement | null;
    ralenti: number;
    chute: boolean[];
    etincelle: number;
    dyn: Dynamique | null;
    renverse: boolean;
  }
  let train: Train | null = null;
  let trainDeraille = false;
  const cacherTrain = () => {
    for (const { e } of essieux) e.visible = false;
    for (const b of chassisBogies) b.visible = false;
    for (const v of vehicules) v.visible = false;
  };
  const latBranche = (b: Branche | null, x: number) => (b === 'V' && x > 0 ? f(x) : 0);
  const verrouilleNow = () => analyse().vitessePointe.startsWith('Verrouillée');
  const finTrain = (msg: string, grave = false) => {
    passage = null;
    rappels.train?.(false);
    if (msg) rappels.message(msg, grave);
    poser();
    signaler();
  };

  const placerTrain = (tr: Train, dt: number) => {
    const pos = OFFSETS.map((o, i) => {
      const x = tr.tete - tr.sens * o;
      return { x, l: latBranche(tr.branches[i], x) };
    });
    const vehOf = (i: number) => (i < 4 ? 0 : 1);
    pos.forEach((p, i) => {
      const { e, roues } = essieux[i];
      const d = tr.deraille[vehOf(i)];
      const k = d < 0 ? 0 : lisse(Math.min(1, d));
      // Le bogie de tête du véhicule part le plus loin : le véhicule se met en travers.
      const ecart = (i % 4 < 2) === (tr.sens === 1) ? 0.62 : 0.3;
      const l = p.l + k * ecart * tr.cote[vehOf(i)];
      e.visible = p.x > XMIN && p.x < XMAX;
      e.position.copy(V(p.x, l, -0.2 * lisse(Math.min(1, Math.max(0, k * 1.6 - 0.4)))));
      const b = tr.branches[i];
      e.rotation.set(0, b === 'V' && p.x > 0 ? Math.atan(p.x / Math.sqrt(R * R - p.x * p.x)) : 0, k * 0.12 * tr.cote[vehOf(i)]);
      roues.forEach((r) => { r.rotation.y += (tr.sens * tr.v * dt) / 0.45; });
      p.l = l;
    });
    const centres = BOGIES.map(([a, b]) => ({ x: (pos[a].x + pos[b].x) / 2, l: (pos[a].l + pos[b].l) / 2, dx: pos[a].x - pos[b].x, dl: pos[a].l - pos[b].l }));
    centres.forEach((c, i) => {
      const m = chassisBogies[i];
      const d = tr.deraille[i < 2 ? 0 : 1];
      const k = d < 0 ? 0 : lisse(Math.min(1, d));
      m.visible = c.x > XMIN && c.x < XMAX;
      m.position.copy(V(c.x, c.l, YR + 0.62 - 0.24 * k));
      m.rotation.set(0, Math.atan2(c.dl * Math.sign(c.dx || 1), Math.abs(c.dx) || 1), 0);
    });
    VEHICULES.forEach(([a, b], k) => {
      const g = vehicules[k];
      const ca = centres[a];
      const cb = centres[b];
      const x = (ca.x + cb.x) / 2;
      const l = (ca.l + cb.l) / 2;
      const dx = ca.x - cb.x;
      const dl = ca.l - cb.l;
      const d = tr.deraille[k];
      const kd = d < 0 ? 0 : lisse(Math.min(1, d));
      g.visible = x > XMIN - 4 && x < XMAX + 4;
      if (tr.renverse) {
        // Couché vers l’extérieur de la courbe (à droite) : il pivote sur la file extérieure.
        const kr = lisse(Math.min(1, Math.max(0, d * 1.1)));
        g.position.copy(V(x, l - 1.3 * kr, -0.2 * kr));
        g.rotation.set(1.42 * kr, Math.atan2(dl * Math.sign(dx), Math.abs(dx)) - kd * 0.05, 0, 'YXZ');
      } else {
        g.position.copy(V(x, l, -0.24 * kd));
        g.rotation.set(kd * 0.14 * tr.cote[k], Math.atan2(dl * Math.sign(dx), Math.abs(dx)) + kd * 0.06 * tr.cote[k], 0, 'YXZ');
      }
      // Locotracteur : cabine en tête dans le sens de marche
      if (k === 0) g.scale.x = tr.sens;
    });
    return pos;
  };

  const jouerTrain = (p: Passage | 'sous-train') => {
    if (file || passage) return;
    const a = analyse();
    if (!a.appliquee) return rappels.message('Aiguille entrebâillée : aucun train ne doit s’y engager.', true);
    if (trainDeraille) relever();
    if (apresDeraillement) return rappels.message('Après le déraillement, l’aiguille est en dérangement : voie, lames, tringlerie et attaches sont endommagées. Faites d’abord la remise en état (onglet Train).', true);
    rappels.message(null);
    const devie = a.appliquee === 'D';
    const sens: 1 | -1 = p === 'pointe' || p === 'sous-train' ? 1 : -1;
    const b0: Branche | null = sens === 1 ? null : (p === 'talonnage' ? !devie : devie) ? 'V' : 'D';
    const tr: Train = {
      sens, tete: sens === 1 ? -12 : Math.max(24, XC + 10), v: (kmh / 3.6) * 0.45,
      branches: OFFSETS.map(() => b0), deraille: [-1, -1], cote: [1, 1],
      mode: p, force: false, retour: 0, sBase: null, decolle: false, manoeuvreDemandee: false, refus: false, t: 0,
      cause: null, ralenti: 0, chute: [false, false], etincelle: 0, dyn: null, renverse: false,
    };
    train = tr;
    trainDeraille = false;
    rappels.train?.(true);
    if (enclenchement && sens === 1 && !signalOuvert && !signalOuvrable(cfg, meca, boulonPose)) {
      signalOuvert = true;
      signalAuto = true;
      rappels.signal?.(true);
      poser();
    }
    if (p === 'talonnage') {
      rappels.message(`Le train arrive EN TALON par la voie ${b0 === 'V' ? 'déviée' : 'directe'}, alors que l’aiguille donne l’autre voie : talonnage.`);
    } else if (p === 'sous-train') {
      rappels.message(enclenchement
        ? 'Le train s’engage en pointe. On va tenter de manœuvrer l’aiguille sous le train — l’enclenchement est en service.'
        : 'Le train s’engage en pointe. On va manœuvrer l’aiguille sous le train — enclenchement HORS SERVICE.');
    }
    passage = (dt) => avancerTrain(tr, dt);
  };

  const avancerTrain = (tr: Train, dtBrut: number): boolean => {
    // Ralenti automatique au moment du déraillement, pour voir comment il se produit.
    const dt = dtBrut * vitesse * (tr.ralenti > 0 ? 0.3 : 1);
    if (tr.ralenti > 0) tr.ralenti -= dtBrut * vitesse;
    tr.t += dt;
    const derailleQuelque = tr.deraille.some((d) => d >= 0);
    if (derailleQuelque) {
      tr.v = Math.max(0, tr.v - (tr.renverse ? 5 : 2.8) * dt);   // déraillé : il glisse longtemps sur le ballast ; couché : il s’arrête plus vite
      tr.deraille = tr.deraille.map((d) => (d >= 0 ? Math.min(1, d + dt * 1.4) : d));
    }
    tr.tete += tr.sens * tr.v * dt;
    const pos = OFFSETS.map((o) => tr.tete - tr.sens * o);
    if (tr.sens === 1 && signalOuvert && tr.tete > X_SIG + 0.5) {
      // Fermeture automatique du signal au passage du train ; l’enclenchement de transit reste.
      signalOuvert = false;
      signalAuto = false;
      rappels.signal?.(false);
      poser();
    }

    // En pointe : chaque essieu prend la direction que donnent les lames quand son boudin les atteint.
    if (tr.sens === 1) {
      pos.forEach((x, i) => {
        if (tr.branches[i] !== null || x < X_DEC) return;
        tr.branches[i] = meca.s < 0.08 ? 'D' : meca.s > 0.92 ? 'V' : 'X';
        const k = i < 4 ? 0 : 1;
        if (tr.branches[i] === 'X' && tr.deraille[k] < 0) {
          tr.deraille[k] = 0;
          tr.cote[k] = meca.s > 0.5 ? 1 : -1;
          tr.branches[i] = meca.s > 0.5 ? 'V' : 'D';
          debutDeraillement(tr, tr.decolle ? 'decollement' : 'entrebaillee', X_DEC, tr.cote[k] > 0 ? G / 2 - 0.04 : -G / 2 + 0.04);
          rappels.message(tr.decolle
            ? `DÉRAILLEMENT. À ${kmh} km/h, sans verrou, les vibrations ont fait décoller la lame appliquée : le boudin s’est engagé entre la lame et la contre-aiguille (il a « pris la pointe »). C’est pourquoi une aiguille prise en pointe à plus de 40 km/h doit être verrouillée (livret § 32.1). Illustration simplifiée.`
            : 'DÉRAILLEMENT. Les lames étaient entre deux positions quand l’essieu les a abordées : le boudin a « pris la pointe ». Il fallait que l’aiguille soit immobilisée dès l’approche du train (enclenchement d’approche et de transit).', true);
        }
      });
      // Essieux d’un même bogie, ou bogies d’un même véhicule, sur deux voies : le véhicule déraille.
      BOGIES.forEach(([a, b], ib) => {
        const k = ib < 2 ? 0 : 1;
        if (tr.deraille[k] >= 0) return;
        const ba = tr.branches[a];
        const bb = tr.branches[b];
        if (ba && bb && ba !== bb && Math.abs(latBranche(ba, pos[a]) - latBranche(bb, pos[b])) > 0.05) {
          tr.deraille[k] = 0;
          tr.cote[k] = 1;
          debutDeraillement(tr, 'echarpe-bogie', pos[b], latBranche(bb, pos[b]));
          rappels.message('DÉRAILLEMENT. L’aiguille a changé de position sous le train : les essieux d’un même bogie sont partis sur deux voies différentes (prise en écharpe). L’enclenchement de transit, qui immobilise l’aiguille tant que sa zone est occupée, empêche exactement cela.', true);
        }
      });
      VEHICULES.forEach(([ba, bb], k) => {
        if (tr.deraille[k] >= 0) return;
        const ea = BOGIES[ba][0];
        const eb = BOGIES[bb][0];
        const ra = tr.branches[ea];
        const rb = tr.branches[eb];
        if (ra && rb && ra !== rb && Math.abs(latBranche(ra, pos[ea]) - latBranche(rb, pos[eb])) > 0.25) {
          tr.deraille[k] = 0;
          tr.cote[k] = 1;
          debutDeraillement(tr, 'echarpe-vehicule', pos[eb], latBranche(rb, pos[eb]));
          rappels.message('DÉRAILLEMENT. Les deux bogies du véhicule ont pris deux voies différentes : l’aiguille a été manœuvrée entre le passage du premier et du second bogie. L’enclenchement de transit l’aurait interdit.', true);
        }
      });
      // Sans verrou, au-delà de 40 km/h : les lames vibrent ; la lame appliquée finit par décoller.
      const surLames = pos.some((x) => x > -0.5 && x < LB);
      if (surLames && !verrouilleNow() && !file && tr.deraille.every((d) => d < 0)) {
        tr.sBase ??= meca.s;
        const ampli = kmh > 40 ? 0.018 + (kmh - 40) / 4000 : 0.006;
        let base = tr.sBase;
        const x2 = pos[2];
        if (kmh > 40 && x2 > X_DEC - 1.6 && x2 < X_DEC) {
          if (!tr.decolle) rappels.message(`À ${kmh} km/h, l’aiguille non verrouillée vibre sous les essieux : la lame appliquée se décolle…`, true);
          tr.decolle = true;
        }
        if (tr.decolle) base = tr.sBase + (0.5 - tr.sBase) * lisse(Math.min(1, (x2 - (X_DEC - 1.6)) / 1.4));
        meca.s = Math.max(0, Math.min(1, base + ampli * Math.sin(tr.t * 47)));
        poser();
        signaler(false);
      } else if (!surLames && tr.sBase !== null && !tr.decolle) {
        meca.s = tr.sBase;
        tr.sBase = null;
        poser();
        signaler(false);
      }
      // Scénario « manœuvre sous le train » : quand le 1er bogie est passé, avant le 2e.
      if (tr.mode === 'sous-train' && !tr.manoeuvreDemandee && pos[1] > X_DEC + 0.4) {
        tr.manoeuvreDemandee = true;
        manoeuvrer();
      }
    } else {
      // En talon : les essieux suivent leur voie ; si les lames sont mal disposées, ils les forcent.
      const b0 = tr.branches[0]!;
      const cible = b0 === 'V' ? 1 : 0;
      const dansZone = pos.some((x) => x > ZONE[0] && x < ZONE[1]);
      if (dansZone && Math.abs(meca.s - cible) > 0.02 && tr.retour === 0) {
        if (!tr.force) {
          tr.force = true;
          const msg = cfg.talon === 'TNR'
            ? 'Le premier essieu talonne : sur une TNR, le levier reste immobilisé, la tringle élastique tubulaire se comprime et laisse basculer l’aiguille sous le train.'
            : cfg.talon === 'TR'
              ? 'Le premier essieu talonne : sur une TR, le levier Saxby et l’aiguille basculent avec le train.'
              : `TALONNAGE d’une aiguille non talonnable${cfg.verrou === 'vcc' ? ' verrouillée par VCC' : cfg.verrou === 'tringle1960' ? ' tenue par un verrou de tringle' : ''} : les roues forcent les lames, verrou et tringlerie sont endommagés.`;
          rappels.message(msg, cfg.talon === 'non');
        }
        meca.s += (cible - meca.s) * Math.min(1, dt * 9);
        if (Math.abs(meca.s - cible) < 0.03) meca.s = cible;
        if (cfg.talon === 'TR') meca.cmd = meca.s;
        if (cfg.talon === 'non') meca.avarie = true;
        poser();
        signaler(false);
      }
      // TNR : le dernier essieu passé, le ressort ramène l’aiguille.
      const toutPasse = pos.every((x) => x < ZONE[0]);
      if (tr.force && cfg.talon === 'TNR' && toutPasse && tr.retour < 1) {
        tr.retour = Math.min(1, tr.retour + dt * 1.6);
        meca.s = cible + (meca.cmd - cible) * lisse(tr.retour);
        poser();
        signaler(false);
      }
    }
    deviee(tr, pos);
    const placees = placerTrain(tr, dt);
    if (tr.cause) suivreDeraillement(tr, placees, dt);

    // Fin
    if (tr.deraille.some((d) => d >= 0) && tr.v === 0 && tr.deraille.every((d) => d < 0 || d >= 1)) {
      trainDeraille = true;
      train = null;
      fermerSignalAuto();
      constaterDegats(tr);
      rappels.deraille?.(true);
      finTrain('');
      return false;
    }
    const sorti = tr.sens === 1 ? tr.tete > XMAX - 1 : tr.tete < XMIN + 1;
    if (sorti && !(tr.force && cfg.talon === 'TNR' && tr.retour < 1)) {
      if (tr.sBase !== null && !tr.decolle) meca.s = tr.sBase;
      if (tr.force && cfg.talon === 'TR') { meca.s = Math.round(meca.s); meca.cmd = meca.s; }
      if (tr.force && cfg.talon === 'TNR') meca.s = meca.cmd;
      train = null;
      fermerSignalAuto();
      cacherTrain();
      const a = analyse();
      let msg = '';
      if (tr.mode === 'talonnage' || tr.force) {
        msg = cfg.talon === 'TNR'
          ? 'Train passé. L’aiguille TNR a repris sa position d’origine : le ressort l’a ramenée, le levier n’a pas bougé. Contrôle retrouvé.'
          : cfg.talon === 'TR'
            ? `Train passé. L’aiguille TR est RESTÉE dans la position donnée par le train : elle est maintenant ${a.position}, et le levier a basculé avec elle.`
            : 'Train passé, mais l’aiguille est en dérangement : verrou et tringlerie endommagés, plus de contrôle. Arrêter et retenir les circulations, examen, boulon de calage, franchissement au pas (S6A art. 218 a).';
      } else if (tr.sens === 1) {
        msg = `Passage en pointe à ${kmh} km/h : la lame appliquée a guidé les boudins vers la voie ${a.appliquee === 'D' ? 'déviée' : 'directe'}.${verrouilleNow() ? ' Aiguille verrouillée : elle n’a pas bougé.' : kmh <= 40 ? ' Sans verrou, mais à 40 km/h au plus.' : ''}`;
      } else {
        msg = 'Passage en talon, aiguille bien disposée : les roues ont suivi la continuité préétablie.';
      }
      if (tr.dyn) msg = `${msg} Voie déviée ${tgCourante.nom} à ${kmh} km/h (limite ${tgCourante.vDeviee}) : γ = ${fmt(tr.dyn.gamma, 2)} m/s². ${tr.dyn.texte}`;
      else if (tr.branches[0] === 'D') msg = `${msg} Voie directe : la tangente ne limite pas la vitesse.`;
      if (tr.refus) msg = `La commande donnée sous le train a été refusée (enclenchement) : l’aiguille n’a pas bougé. ${msg}`;
      finTrain(msg, (cfg.talon === 'non' && tr.force) || (!!tr.dyn && tr.dyn.niveau !== 'normal'));
      return false;
    }
    return true;
  };

  // ---------------------------------------------------------------- Déraillement : comment, où, quels dégâts
  const debutDeraillement = (tr: Train, cause: CauseDeraillement, x: number, lat: number) => {
    if (tr.cause) return;
    tr.cause = cause;
    tr.ralenti = 2.4;
    const p = V(x, lat, YR + 0.01);
    effets.repere(p, cause === 'decollement' || cause === 'entrebaillee' ? 'Point de montée : le boudin prend la pointe'
      : cause === 'survitesse' ? 'Point de montée : le boudin escalade la file extérieure'
        : cause === 'renversement' ? 'Point de montée : les roues intérieures se soulèvent, le véhicule bascule'
          : 'Prise en écharpe : les essieux partent sur deux voies', true);
    effets.gerbe(p, 1.2);
  };
  const suivreDeraillement = (tr: Train, pos: { x: number; l: number }[], dt: number) => {
    tr.etincelle -= dt;
    const gerbe = tr.etincelle <= 0 && tr.v > 0.2;
    if (gerbe) tr.etincelle = 0.12;
    pos.forEach((p, i) => {
      const k = i < 4 ? 0 : 1;
      const d = tr.deraille[k];
      if (d < 0.35 || !essieux[i].e.visible) return;
      const yaw = essieux[i].e.rotation.y;
      for (const s of [1, -1]) {
        const lw = p.l + s * (G / 2) * Math.cos(yaw);
        effets.trace(p.x - s * (G / 2) * Math.sin(yaw), lw);
        if (gerbe && Math.random() < 0.35) effets.gerbe(V(p.x, lw, 0.05), 0.5);
      }
      if (!tr.chute[k]) {
        tr.chute[k] = true;
        effets.repere(V(p.x, p.l + tr.cote[k] * G / 2, 0.02), 'Point de chute : les roues tombent sur les traverses');
      }
    });
  };
  // ---------------------------------------------------------------- Voie déviée : effet de la vitesse selon la tangente
  const fmt = (x: number, k = 0) => x.toLocaleString('fr-FR', { maximumFractionDigits: k, minimumFractionDigits: k });
  const deviee = (tr: Train, pos: number[]) => {
    if (tr.branches[0] !== 'V' || tr.deraille.some((d) => d >= 0 && tr.cause !== 'survitesse' && tr.cause !== 'renversement')) return;
    if (!tr.dyn) {
      tr.dyn = dynamique(tgCourante, kmh);
      const d = tr.dyn;
      const grave = d.niveau !== 'normal';
      rappels.message(`Voie déviée ${tgCourante.nom} (R ≈ ${fmt(R)} m, limite ${tgCourante.vDeviee} km/h) à ${kmh} km/h : γ = ${fmt(d.gamma, 2)} m/s², insuffisance de dévers ≈ ${fmt(d.insuffisance)} mm, report de charge ${fmt(d.report * 100)} %. ${d.texte}`, grave);
    }
    const d = tr.dyn;
    if (d.niveau !== 'deraillement' && d.niveau !== 'renversement') return;
    // Point de montée : sur la lame courbe en pointe, vers le cœur en talon.
    const xm = tr.sens === 1 ? 2.6 : XC - 3;
    VEHICULES.forEach(([ba], k) => {
      if (tr.deraille[k] >= 0) return;
      const e = BOGIES[ba][0];
      const atteint = tr.sens === 1 ? pos[e] > xm : pos[e] < xm;
      if (!atteint) return;
      tr.deraille[k] = 0;
      tr.cote[k] = -1;                                  // vers l’extérieur de la courbe (à droite)
      if (d.niveau === 'renversement') tr.renverse = true;
      if (k === 0) debutDeraillement(tr, d.niveau === 'renversement' ? 'renversement' : 'survitesse', xm, -G / 2 + f(xm) + 0.02);
    });
  };
  const pieces = (ids: Composant[], x0: number, x1: number) => {
    const res: THREE.Object3D[] = [];
    const b = new THREE.Box3();
    const c = new THREE.Vector3();
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || (m as unknown as THREE.InstancedMesh).isInstancedMesh || !ids.includes(m.userData.composant)) return;
      for (let x: THREE.Object3D | null = m; x; x = x.parent) if (!x.visible) return;
      b.setFromObject(m).getCenter(c);
      if (c.x >= x0 && c.x <= x1) res.push(m);
    });
    return res;
  };
  const constaterDegats = (tr: Train) => {
    const cause = tr.cause ?? 'entrebaillee';
    meca.avarie = true;
    apresDeraillement = true;
    if ((cause === 'survitesse' || cause === 'renversement') && tr.dyn) {
      const xm = tr.sens === 1 ? 2.6 : XC - 3;
      effets.teinter(pieces(['aiguille', 'coussinets', 'butees', 'intermediaires', 'contre-rails'], tr.sens === 1 ? -1 : XC - 12, tr.sens === 1 ? LB + 6 : XC + 3));
      effets.repere(V(xm + 0.6, -G / 2 + f(xm + 0.6) - 0.05, YR + 0.02), tr.sens === 1 ? 'Lame courbe ébréchée : le boudin y est monté' : 'Rail courbe extérieur escaladé');
      effets.repere(V(xm + 5, -G / 2 + f(xm + 5) - 0.25, Y0 + 0.03), 'File extérieure déversée, écartement élargi');
      effets.repere(V(xm + 8, -G / 2 + f(xm + 8) - 0.6, 0.02), 'Attaches arrachées, traverses entaillées');
      if (cause === 'renversement') effets.repere(V(tr.tete - tr.sens * 6, f(Math.max(0, tr.tete - tr.sens * 6)) - 2.6, 1.2), 'Véhicule couché vers l’extérieur de la courbe');
      rappels.bilan?.(bilanDeraillement({
        cause, kmh, verrou: cfg.verrou, commande: cfg.commande, appareil: 'branchement',
        deviee: { nom: tgCourante.nom, vLim: tgCourante.vDeviee, R, gamma: tr.dyn.gamma, insuffisance: tr.dyn.insuffisance, report: tr.dyn.report, talon: tr.sens === -1 },
      }));
      poser();
      signaler(false);
      return;
    }
    const touchees: Composant[] = ['aiguille', 'tringle1', 'tringle2', 'speciale', 'manoeuvre', 'coussinets', 'butees', 'patte-glissement', 'accouplement'];
    if (cause === 'echarpe-bogie' || cause === 'echarpe-vehicule') touchees.push('vcc', 'piece-verrou', 'c-main', 'verrou1960', 'attaque', 'elastique');
    effets.teinter(pieces(touchees, -1, LB + 0.6));
    const aG = meca.s < 0.5;
    effets.repere(V(0.25, aG ? G / 2 - 0.08 : -G / 2 + 0.08, YR + 0.02), 'Pointe de lame écrasée');
    effets.repere(V(X_T1, 0, Y0 + 0.1), 'Tringles d’écartement faussées');
    effets.repere(V(2.2, -G / 2 - 0.05, Y0 + 0.03), 'Coussinets et butées cassés');
    effets.repere(V(-0.6, -G / 2 - 0.7, Y0 + 0.05), 'Tringle de manœuvre faussée — contrôle perdu');
    effets.repere(V(LB + 2.4, G / 2 + 0.3, 0.02), 'Traverses entaillées, attaches arrachées');
    rappels.bilan?.(bilanDeraillement({ cause, kmh, verrou: cfg.verrou, commande: cfg.commande, appareil: 'branchement' }));
    poser();
    signaler(false);
  };

  const relever = () => {
    trainDeraille = false;
    train = null;
    cacherTrain();
    rappels.deraille?.(false);
    rappels.message(null);
  };

  // ---------------------------------------------------------------- Noms des pièces
  const nomDe = (o: THREE.Object3D): string => {
    for (let x: THREE.Object3D | null = o; x; x = x.parent) if (x.userData.nom) return x.userData.nom as string;
    const c = o.userData.composant as Composant | undefined;
    return c ? FICHES[c].nom : '';
  };
  const bulleEl = document.createElement('div');
  bulleEl.className = 'etiq bulle';
  bulleEl.style.display = 'none';
  calque.appendChild(bulleEl);
  let bulle: { p: THREE.Vector3; fin: number } | null = null;
  let nomsActifs = false;
  let candidats: { o: THREE.Mesh; nom: string }[] = [];
  const pool: HTMLDivElement[] = [];
  const listerCandidats = () => {
    candidats = [];
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || !m.userData.composant || (m as unknown as THREE.InstancedMesh).isInstancedMesh) return;
      const nom = nomDe(m);
      if (nom) candidats.push({ o: m, nom });
    });
  };
  const boiteTmp = new THREE.Box3();
  const pt = new THREE.Vector3();
  let dernierNoms = 0;
  const placerNoms = (w: number, h: number) => {
    const t = performance.now();
    if (t - dernierNoms < 120) return;
    dernierNoms = t;
    const cible = controls.target;
    const dCam = camera.position.distanceTo(cible);
    const portee = Math.max(0.9, dCam * 0.9);
    const liste: { nom: string; p: THREE.Vector3; d: number }[] = [];
    for (const { o, nom } of candidats) {
      let vis = true;
      for (let x: THREE.Object3D | null = o; x; x = x.parent) if (!x.visible) { vis = false; break; }
      if (!vis) continue;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      boiteTmp.copy(o.geometry.boundingBox!).applyMatrix4(o.matrixWorld);
      boiteTmp.clampPoint(cible, pt);
      const d = pt.distanceTo(cible);
      if (d > portee) continue;
      liste.push({ nom, p: pt.clone(), d });
    }
    liste.sort((a, b) => a.d - b.d);
    const vus = new Set<string>();
    const rects: [number, number, number, number][] = [];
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
      const r: [number, number, number, number] = [sx - lw / 2, sy - 22, sx + lw / 2, sy];
      if (rects.some((q) => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1])) continue;
      rects.push(r);
      vus.add(court);
      let el = pool[n];
      if (!el) {
        el = document.createElement('div');
        el.className = 'etiq nom-piece';
        calque.appendChild(el);
        pool.push(el);
      }
      el.textContent = court;
      el.style.display = '';
      el.style.transform = `translate(${sx}px, ${sy}px) translate(-50%, -100%)`;
      n++;
    }
    for (let i = n; i < pool.length; i++) pool[i].style.display = 'none';
  };

  // ---------------------------------------------------------------- Pointeur : toucher = agir
  const ray = new THREE.Raycaster();
  const pointeur = new THREE.Vector2();
  let depart = { x: 0, y: 0, t: 0 };
  let dernierTap = { t: 0, c: '' };
  const bas = (e: PointerEvent) => { depart = { x: e.clientX, y: e.clientY, t: performance.now() }; };
  const haut = (e: PointerEvent) => {
    if (Math.hypot(e.clientX - depart.x, e.clientY - depart.y) > 7) return;
    const r = renderer.domElement.getBoundingClientRect();
    pointeur.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(pointeur, camera);
    const hits = ray.intersectObjects(scene.children, true).filter((h) => {
      let o: THREE.Object3D | null = h.object;
      while (o) { if (!o.visible) return false; o = o.parent; }
      if (coupe && h.point.x < X_COUPE) return false;
      return !!h.object.userData.composant;
    });
    // Les repères (sprites) passent devant tout.
    const hit = hits.find((h) => (h.object as THREE.Sprite).isSprite) ?? hits[0];
    if (!hit) return;
    const c = hit.object.userData.composant as Composant;
    const nom = nomDe(hit.object);
    bulle = { p: hit.point.clone(), fin: performance.now() + 4500 };
    bulleEl.textContent = nom;
    rappels.piece?.(nom);
    const maintenant = performance.now();
    if (dernierTap.c === c && maintenant - dernierTap.t < 380) zoomer(c);
    dernierTap = { t: maintenant, c };
    rappels.choisir(c);
    const act = ACTION[c];
    if (act === 'manoeuvrer') manoeuvrer();
    else if (act === 'verrou') actionVerrou();
    else if (act === 'signal') basculerSignal();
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

  // ---------------------------------------------------------------- Boucle
  const vec = new THREE.Vector3();
  let id = 0;
  let avant = performance.now();
  let horloge = 0;
  const boucle = (t: number) => {
    const dt = Math.min(0.05, (t - avant) / 1000);
    avant = t;
    horloge += dt;
    avancerFile(dt);
    if (passage && !passage(dt)) passage = null;
    if (vol) {
      vol.t = Math.min(1, vol.t + dt / 0.75);
      const k = lisse(vol.t);
      camera.position.lerpVectors(vol.p0, vol.p1, k);
      controls.target.lerpVectors(vol.c0, vol.c1, k);
      if (vol.t >= 1) vol = null;
    }
    controls.update();
    const pulse = 1 + 0.18 * Math.sin(horloge * 4);
    for (const r of reperes) {
      r.s.material.opacity = coupe ? 0 : 1;
      if (!r.s.visible) continue;
      r.s.position.copy(r.pos());
      const d = camera.position.distanceTo(r.s.position);
      const k = Math.min(0.32, Math.max(0.06, d * 0.045)) * pulse;
      r.s.scale.set(k, k, k);
    }
    renderer.render(scene, camera);
    const w = el.clientWidth;
    const h = el.clientHeight;
    effets.maj(dt, camera, w, h);
    for (const e of etiquettes) {
      const vis = (e.vis ? e.vis() : true) && !coupe;
      vec.copy(e.pos()).project(camera);
      const dedans = vis && vec.z < 1 && Math.abs(vec.x) < 1.05 && Math.abs(vec.y) < 1.05;
      e.d.style.display = dedans ? '' : 'none';
      if (!dedans) continue;
      const dist = camera.position.distanceTo(e.pos());
      e.d.style.opacity = dist > e.loin ? '0' : dist > e.loin * 0.65 ? '0.6' : '1';
      e.d.style.transform = `translate(${((vec.x + 1) / 2) * w}px, ${((1 - vec.y) / 2) * h}px) translate(-50%, -100%)`;
      const txt = e.texte();
      if (e.d.textContent !== txt) e.d.textContent = txt;
    }
    if (bulle && performance.now() < bulle.fin) {
      vec.copy(bulle.p).project(camera);
      bulleEl.style.display = vec.z < 1 ? '' : 'none';
      bulleEl.style.transform = `translate(${((vec.x + 1) / 2) * w}px, ${((1 - vec.y) / 2) * h}px) translate(-50%, calc(-100% - 10px))`;
    } else if (bulle) {
      bulle = null;
      bulleEl.style.display = 'none';
    }
    if (nomsActifs) placerNoms(w, h);
    id = requestAnimationFrame(boucle);
  };
  configurer(config0);
  ro.disconnect();
  {
    const w = el.clientWidth;
    const h = el.clientHeight;
    renderer.setSize(w, h);
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
  }
  ro.observe(el);
  vue('ensemble');
  const premier = vol as { p1: THREE.Vector3; c1: THREE.Vector3 } | null;
  if (premier) { camera.position.copy(premier.p1); controls.target.copy(premier.c1); vol = null; }
  appliquerEcorche(false);
  id = requestAnimationFrame(boucle);

  return {
    configurer,
    manoeuvrer,
    verrou: actionVerrou,
    jouerTrain,
    vitesseTrain: (v) => { kmh = v; },
    enclenchement: (b) => { enclenchement = b; },
    relever,
    voirPointDeMontee: () => {
      const p = effets.pointDeMontee();
      if (p) voler(p.clone().add(new THREE.Vector3(-2.6, 2.4, 2.6)), p);
    },
    signal: () => basculerSignal(),
    noms: (b) => {
      nomsActifs = b;
      if (b) { listerCandidats(); dernierNoms = 0; } else pool.forEach((e) => { e.style.display = 'none'; });
    },
    aiguilles: (t) => {
      EXPO = t === 'articulees' ? 1 : 1.3;
      talonArticule.visible = t === 'articulees';
      talonEncastre.visible = t !== 'articulees';
      typeAiguilles = t;
      poser();
    },
    boulon: (b) => { boulonPose = b; boulon.visible = b; poser(); },
    reparer: () => {
      if (occupe()) return;
      meca.avarie = false;
      if (apresDeraillement) {
        apresDeraillement = false;
        effets.effacer();
        rappels.bilan?.(null);
        if (trainDeraille) relever();
      }
      meca.cmd = meca.s > 0.5 ? 1 : 0;
      meca.s = meca.cmd;
      if (cfg.verrou === 'tringle1960') meca.lang = 1;
      rappels.message('Remise en état par l’agent d’entretien : verrou et tringlerie remplacés, aiguille vérifiée.');
      poser();
      signaler();
    },
    surligner,
    zoomer,
    vue,
    ecorche: appliquerEcorche,
    ralenti: (b) => { vitesse = b ? 0.3 : 1; },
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

