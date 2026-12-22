// Organes détaillés de l’appareil de voie, d’après les documents de formation :
// VCC I 58 (bâti, C-main, chambres), verrou de tringle 1960 (socle, plateau,
// guide), appareil d’attaque et de calage 1950 (commande de calage, balancier),
// levier « I » à crans (flasques, verrou, contre-poignée, toc, serrure S),
// levier talonnable « Saxby » (rappel à ressorts, lisse), appareil « L » à
// contrepoids (moyeu, lentille, broche). Les numéros entre parenthèses sont
// les repères des figures.
// Repère : x le long de la voie, y vers le haut, lat à gauche (z = −lat).

import * as THREE from 'three';
import type { Composant } from './catalogue';

export interface Kit {
  V: (x: number, lat: number, y: number) => THREE.Vector3;
  bloc: (x0: number, x1: number, l0: number, l1: number, y0: number, y1: number, m: THREE.Material) => THREE.Mesh;
  boite: (sx: number, sy: number, sz: number, m: THREE.Material, ombre?: boolean) => THREE.Mesh;
  cyl: (r: number, h: number, m: THREE.Material, seg?: number) => THREE.Mesh;
  barre: (r: number, m: THREE.Material) => THREE.Mesh;
  tendre: (b: THREE.Mesh, a: THREE.Vector3, c: THREE.Vector3) => void;
  ajouter: <T extends THREE.Object3D>(o: T, c: Composant, parent?: THREE.Object3D) => T;
  lampe: () => THREE.Mesh;
  lampeEtat: (l: THREE.Mesh, on: boolean, couleur?: string) => void;
  M: Record<string, THREE.Material>;
  mat: (c: string, m?: number, r?: number) => THREE.MeshStandardMaterial;
  scene: THREE.Scene;
}

/** Nomme un objet et ses maillages qui n’ont pas encore de nom. */
export const nommer = <T extends THREE.Object3D>(o: T, nom: string): T => {
  o.traverse((x) => { if (!x.userData.nom) x.userData.nom = nom; });
  return o;
};

const lisse = (u: number) => u * u * (3 - 2 * u);

// ============================================================================
// VCC I 58
// ============================================================================

export interface VccEtat {
  /** Axe de la lame au droit du verrou, pour ce côté. */
  lameLat: number;
  /** Rotation du C : 0 tête sur la pièce de verrouillage, θ1 couloir, 2θ1 chambre de calage. */
  theta: number;
  piston: { app: boolean; ouv: boolean };
}

export const VCC = {
  LC: 0.4,              // de l’axe (22) à la tête du C
  THETA1: 0.2,          // rotation qui amène la tête devant le couloir
  BRAS: 0.22,           // bras de manœuvre, de l’axe à l’articulation élastique
  RECUL: 0.07,          // l’axe (22) est côté intérieur de la voie par rapport à la lame
};

/**
 * Un verrou carter-coussinet. σ = +1 : aiguille gauche ; −1 : aiguille droite.
 * wApp / wOuv : position (vers l’extérieur, depuis l’axe de la contre-aiguille) de la lame appliquée / ouverte.
 */
export function creerVcc(k: Kit, sigma: number, X: number, G: number, wApp: number, wOuv: number, Y0: number) {
  const { V, bloc, boite, cyl, ajouter, M } = k;
  const L = (w: number) => sigma * (G / 2 + w);
  const P = (dx: number, w: number, y: number) => V(X + dx, L(w), y);
  const { LC, THETA1, RECUL } = VCC;
  const wVerr = wApp - RECUL + LC;                                           // tête : chambre de verrouillage
  const wCal = wOuv - RECUL + LC * Math.cos(2 * THETA1);                     // tête : chambre de calage
  const xCoul = LC * Math.sin(THETA1);
  const xCal = LC * Math.sin(2 * THETA1);
  const ext = wVerr + 0.07;

  // Bâti complet (1) avec tôle d’assise (2)
  const bati = new THREE.Group();
  bati.add(nommer(bloc(X - 0.13, X + xCal + 0.09, L(-0.34), L(ext + 0.02), -0.012, 0, M.acierFonce), 'Tôle d’assise (2)'));
  bati.add(nommer(bloc(X - 0.09, X + 0.09, L(-0.34), L(-0.03), 0.02, Y0 + 0.032, M.plaque), 'Table d’appui de l’aiguille appliquée (1a)'));
  bati.add(nommer(bloc(X - 0.09, X + xCal + 0.06, L(0.08), L(ext), 0, 0.012, M.fonte), 'Bâti en acier moulé (1)'));
  bati.add(nommer(bloc(X - 0.09, X - 0.07, L(0.08), L(ext), 0, 0.1, M.fonte), 'Bâti (1) — paroi'));
  bati.add(nommer(bloc(X + xCal + 0.04, X + xCal + 0.06, L(0.08), L(ext), 0, 0.1, M.fonte), 'Bâti (1) — paroi'));
  bati.add(nommer(bloc(X - 0.09, X + xCal + 0.06, L(ext - 0.02), L(ext), 0, 0.1, M.fonte), 'Bâti (1) — paroi extérieure'));
  // Les chambres et le couloir (sols repérés en couleur)
  bati.add(nommer(bloc(X - 0.045, X + 0.045, L(wVerr - 0.02), L(ext - 0.02), 0.012, 0.016, k.mat('#6d5a3a', 0.2, 0.8)), 'Chambre de verrouillage (côté extérieur)'));
  bati.add(nommer(bloc(X + xCoul - 0.032, X + xCoul + 0.032, L(wCal), L(wVerr + 0.02), 0.012, 0.016, k.mat('#3c6470', 0.2, 0.8)), 'Couloir (le galet de la tête du C y roule)'));
  bati.add(nommer(bloc(X + xCal - 0.035, X + xCal + 0.035, L(wCal - 0.03), L(wCal + 0.03), 0.012, 0.016, k.mat('#4f6a3a', 0.2, 0.8)), 'Chambre de calage (côté intérieur)'));
  bati.add(nommer(bloc(X + xCal - 0.04, X + xCal + 0.04, L(wCal + 0.03), L(wCal + 0.05), 0, 0.075, M.fonte), 'Cloison de la chambre de calage'));
  // Trous de fixation (1b) : tire-fonds sur la pièce de bois 3A
  for (const [dx, w] of [[-0.06, 0.12], [-0.06, ext - 0.04], [xCal + 0.03, 0.12], [xCal + 0.03, ext - 0.04]] as const) {
    const t = cyl(0.016, 0.03, M.acierFonce, 6);
    t.position.copy(P(dx, w, 0.022));
    bati.add(nommer(t, 'Tire-fond 23 × 215 dans un trou de fixation (1b)'));
  }
  ajouter(bati, 'vcc');

  // Pièce de verrouillage (7) en bronze, vis à tête crénelée (8)
  const piece = bloc(X - 0.035, X + 0.035, L(wVerr - 0.052), L(wVerr - 0.024), 0, 0.075, M.bronze);
  ajouter(nommer(piece, 'Pièce de verrouillage en bronze (7)'), 'piece-verrou');
  const vis8 = cyl(0.009, 0.012, M.acierFonce, 8);
  vis8.position.copy(P(0, wVerr - 0.038, 0.081));
  ajouter(nommer(vis8, 'Vis à tête crénelée (8), freinée par une vis sans tête (9)'), 'piece-verrou');

  // Boulon creux spécial (4), rondelle ressort (5), écrou Frenvis (6) — traverse l’âme de la contre-aiguille
  const boulonCreux = cyl(0.014, 0.17, M.acierFonce, 12);
  boulonCreux.rotation.x = Math.PI / 2;
  boulonCreux.position.copy(P(-0.05, 0.03, Y0 + 0.08));
  ajouter(nommer(boulonCreux, 'Boulon creux spécial (4) — le piston du contrôleur le traverse'), 'vcc');
  const rondelle = cyl(0.026, 0.006, M.plaque, 16);
  rondelle.rotation.x = Math.PI / 2;
  rondelle.position.copy(P(-0.05, 0.1, Y0 + 0.08));
  ajouter(nommer(rondelle, 'Rondelle ressort (5) — face concave côté bâti'), 'vcc');
  const ecrou = cyl(0.024, 0.02, M.fonte, 6);
  ecrou.rotation.x = Math.PI / 2;
  ecrou.position.copy(P(-0.05, 0.115, Y0 + 0.08));
  ajouter(nommer(ecrou, 'Écrou Frenvis 27 × 3 (6) — sans rallonge, 80 daN au plus sur une clé de 50 cm'), 'vcc');

  // Capot (15) en fonte malléable, targette plombable (16), volet (17)
  const capot = new THREE.Group();
  capot.add(bloc(X - 0.095, X + xCal + 0.065, L(0.075), L(ext + 0.005), 0.1, 0.125, M.capot));
  capot.add(bloc(X - 0.095, X + xCal + 0.065, L(ext - 0.005), L(ext + 0.005), 0.0, 0.125, M.capot));
  ajouter(nommer(capot, 'Capot (15) en fonte malléable'), 'vcc');
  const targette = cyl(0.008, 0.08, M.jaune, 8);
  targette.rotation.z = Math.PI / 2;
  targette.position.copy(P(xCal * 0.5, ext + 0.012, 0.09));
  ajouter(nommer(targette, 'Targette plombable (16) — articulation du volet'), 'vcc');
  const volet = bloc(X - 0.03, X + xCal + 0.02, L(ext + 0.012), L(ext + 0.018), 0.01, 0.085, M.capot);
  ajouter(nommer(volet, 'Volet (17) — empêche l’entrée des corps étrangers, laisse sortir la neige'), 'vcc');

  // Ensemble C-main
  const main = new THREE.Group();
  const corpsMain = boite(0.16, 0.035, 0.07, M.acier);
  corpsMain.position.y = 0.025;
  main.add(nommer(corpsMain, 'Main de manœuvre (19) en acier moulé'));
  for (const dx of [-0.065, 0.065]) {
    const patte = boite(0.03, 0.05, 0.03, M.acier);
    patte.position.set(dx, 0.06, 0);
    main.add(nommer(patte, 'Patte de fixation de la main (sur l’âme de l’aiguille)'));
    const bt = cyl(0.009, 0.06, M.acierFonce, 8);
    bt.rotation.x = Math.PI / 2;
    bt.position.set(dx, 0.065, 0);
    main.add(nommer(bt, 'Boulon à tête marteau Ø 16 (fixation de la main sur l’aiguille)'));
  }
  const axe22 = cyl(0.014, 0.07, M.plaque, 12);
  axe22.position.y = 0.02;
  main.add(nommer(axe22, 'Axe (22) du C, emmanché dur sur la main, bague (23)'));
  const graisseur = cyl(0.006, 0.02, M.jaune, 6);
  graisseur.position.set(0.03, 0.05, 0);
  main.add(nommer(graisseur, 'Graisseur à bille (25)'));
  ajouter(main, 'c-main');

  const C = new THREE.Group();
  const oz = -sigma;                                       // l’extérieur, dans le repère three.js
  const bras = boite(LC, 0.014, 0.04, k.mat('#d6dde2', 0.6, 0.3));
  bras.position.set(0, 0.008, oz * LC / 2);
  bras.rotation.y = Math.PI / 2;
  C.add(nommer(bras, 'C de verrouillage (18) en acier moulé'));
  const tete = boite(0.05, 0.05, 0.03, k.mat('#e4e9ed', 0.6, 0.3));
  tete.position.set(0, 0.04, oz * LC);
  C.add(nommer(tete, 'Tête du C (20) — sa saillie prend sur la pièce de verrouillage'));
  const encoche = boite(0.012, 0.02, 0.02, M.acierFonce);
  encoche.position.set(0.026, 0.055, oz * LC);
  C.add(nommer(encoche, 'Encoche d’entraînement du doigt du contrôleur'));
  const galet = cyl(0.014, 0.03, M.fonte, 12);
  galet.position.set(0.03, 0.035, oz * (LC - 0.005));
  C.add(nommer(galet, 'Galet de roulement (21) de la tête du C'));
  const crosse = boite(0.03, 0.07, 0.025, k.mat('#d6dde2', 0.6, 0.3));
  crosse.position.set(0, 0.045, oz * (RECUL - 0.02));
  C.add(nommer(crosse, 'Crosse et talon du C — au contact de l’aiguille, s’opposent à l’entrebâillement'));
  const brasMan = boite(VCC.BRAS, 0.02, 0.03, k.mat('#d6dde2', 0.6, 0.3));
  brasMan.position.set(VCC.BRAS / 2, 0.06, 0);
  C.add(nommer(brasMan, 'Bras de manœuvre du C'));
  const artic = cyl(0.02, 0.04, k.mat('#2b2b2b', 0, 0.9), 12);
  artic.position.set(VCC.BRAS, 0.06, 0);
  C.add(nommer(artic, 'Articulation élastique (attelage de la tringle d’accouplement)'));
  ajouter(C, 'c-main');

  // Contrôleur de VCC 1980, fixé sur le bâti par trois vis en bronze (10)(11)(12)
  const ctrl = new THREE.Group();
  ctrl.add(nommer(bloc(X - 0.12, X - 0.0, L(0.1), L(0.28), 0.1, 0.19, M.capot), 'Contrôleur de VCC 1980 — capot inox'));
  ctrl.add(nommer(bloc(X - 0.12, X - 0.0, L(0.1), L(0.28), 0.1, 0.105, M.bronze), 'Bâti du contrôleur, bronze d’aluminium'));
  for (const w of [0.13, 0.19, 0.25]) {
    const v = cyl(0.007, 0.012, M.bronze, 6);
    v.position.copy(P(-0.06, w, 0.196));
    ctrl.add(nommer(v, 'Vis en bronze de fixation du contrôleur (10)(11)(12)'));
  }
  const blocApp = boite(0.05, 0.035, 0.05, k.mat('#c9c2b0', 0.1, 0.6));
  blocApp.position.copy(P(-0.06, 0.15, 0.135));
  ctrl.add(nommer(blocApp, 'Bloc de contacts d’application (un seul type)'));
  const blocDec = boite(0.05, 0.035, 0.05, k.mat('#b0c2c9', 0.1, 0.6));
  blocDec.position.copy(P(-0.06, 0.23, 0.135));
  ctrl.add(nommer(blocDec, 'Bloc de décollage (droit ou gauche)'));
  ajouter(ctrl, 'ctrl-vcc');
  const piston = k.barre(0.0065, M.plaque);
  ajouter(nommer(piston, 'Piston du contrôleur (125 mm) — poussé par l’aiguille appliquée'), 'ctrl-vcc');
  const came = cyl(0.022, 0.016, M.bronze, 10);
  ajouter(nommer(came, 'Came du contrôleur'), 'ctrl-vcc');
  const doigt = k.barre(0.005, M.jaune);
  ajouter(nommer(doigt, 'Doigt de manœuvre du contrôleur (se loge dans l’encoche du C)'), 'ctrl-vcc');
  const lampes = [k.lampe(), k.lampe()];
  lampes[0].position.copy(P(-0.08, 0.15, 0.2));
  lampes[1].position.copy(P(-0.08, 0.23, 0.2));
  ajouter(nommer(lampes[0], 'Contacts d’application (voyant)'), 'ctrl-vcc');
  ajouter(nommer(lampes[1], 'Contacts d’ouverture / décollage (voyant)'), 'ctrl-vcc');

  const tmp = new THREE.Vector3();
  return {
    wVerr, wCal, xCoul, xCal,
    /** Extrémité du bras de manœuvre (pour la tringle d’accouplement). */
    bout: new THREE.Vector3(),
    maj(e: VccEtat) {
      const wl = sigma * e.lameLat - G / 2;
      const p = P(0, wl - RECUL, 0);
      main.position.copy(P(0, wl - 0.04, Y0 - 0.005));
      C.position.copy(p);
      C.rotation.set(0, -sigma * e.theta, 0);
      // Le pivot porte le bras ; on en déduit l’extrémité
      this.bout.set(VCC.BRAS, 0.06, 0).applyEuler(C.rotation).add(C.position);
      // Contrôleur : piston repoussé par l’aiguille, came entraînée par le doigt
      const pointe = Math.max(-0.055, wl + 0.008);
      k.tendre(piston, P(-0.05, pointe, Y0 + 0.08), P(-0.05, 0.2, Y0 + 0.08));
      came.position.copy(P(-0.06, 0.2, 0.15));
      came.rotation.set(0, (pointe + 0.055) * 30 + e.theta * 3, 0);
      tmp.set(0.026, 0.06, oz * LC).applyEuler(C.rotation).add(C.position);
      k.tendre(doigt, P(-0.06, 0.2, 0.15), tmp);
      k.lampeEtat(lampes[0], e.piston.app);
      k.lampeEtat(lampes[1], e.piston.ouv, '#f3c33c');
    },
  };
}

// ============================================================================
// Verrou de tringle indépendant 1960
// ============================================================================

export function creerVerrou60(k: Kit, X: number, Y0: number) {
  const { V, cyl, ajouter, M, boite } = k;
  const XC = X - 0.2;                      // axe du plateau
  const socle = new THREE.Group();
  const s1 = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.13, 0.03, 28), M.fonte);
  s1.position.copy(V(XC, 0, 0.015));
  socle.add(nommer(s1, 'Socle (1)'));
  const s1b = boite(0.34, 0.025, 0.1, M.fonte);
  s1b.position.copy(V(XC + 0.05, 0, 0.012));
  socle.add(nommer(s1b, 'Socle (1) — semelle et éléments de fixation (1a)'));
  const liaison = boite(0.06, 0.02, 0.16, M.fonte);
  liaison.position.copy(V(XC - 0.1, -0.1, 0.02));
  socle.add(nommer(liaison, 'Pièce de liaison (1b)'));
  ajouter(socle, 'verrou1960');
  // Guide de la tringle d’écartement (3)
  const guide = new THREE.Group();
  for (const dl of [-0.18, 0.18]) {
    const g = boite(0.11, 0.02, 0.035, M.acier);
    g.position.copy(V(X, dl, Y0 + 0.1));
    const j1 = boite(0.012, 0.08, 0.035, M.acier);
    j1.position.copy(V(X - 0.05, dl, Y0 + 0.06));
    const j2 = j1.clone();
    j2.position.copy(V(X + 0.05, dl, Y0 + 0.06));
    guide.add(g, j1, j2);
  }
  ajouter(nommer(guide, 'Guide de la tringle d’écartement (3)'), 'verrou1960');
  // Plateau de verrouillage (2) : disque, secteur (2a) qui entre dans l’encoche de la tringle
  const plateau = new THREE.Group();
  plateau.position.copy(V(XC, 0, Y0 + 0.06));
  const disque = cyl(0.085, 0.025, M.jaune, 28);
  plateau.add(nommer(disque, 'Plateau de verrouillage (2)'));
  const secteur = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.03, 24, 1, false, Math.PI / 2 - 0.22, 0.44), M.jaune);
  secteur.position.y = 0.012;
  plateau.add(nommer(secteur, 'Secteur de verrouillage (2a) — il entre dans l’encoche de la tringle'));
  const pion = cyl(0.012, 0.05, M.acierFonce, 10);
  pion.position.set(-0.06, 0.03, 0.04);
  plateau.add(nommer(pion, 'Élément supérieur de fixation (2d) — attelage de la transmission'));
  const moyeu = cyl(0.03, 0.05, M.acierFonce, 12);
  plateau.add(nommer(moyeu, 'Partie inférieure du plateau (2b), élément de fixation (2c)'));
  ajouter(plateau, 'verrou1960');
  return {
    plateau,
    /** Point d’attelage de la tringle de commande du verrou. */
    pion: () => pion.getWorldPosition(new THREE.Vector3()),
    maj(lance: number) {
      // Retiré : secteur tourné à l’écart ; lancé : secteur pointé vers la tringle (le long de +x).
      plateau.rotation.y = -Math.PI / 2 + (Math.PI / 2) * lisse(Math.min(1, Math.max(0, lance)));
    },
  };
}

// ============================================================================
// Appareil d’attaque et de calage 1950
// ============================================================================

export function creerAttaque50(k: Kit, X: number, latExt: (w: number) => number) {
  const { V, bloc, cyl, ajouter, M, boite } = k;
  const BRAS = 0.23;                        // bras réglable du balancier (230 pour une course de 140)
  const ENTRAXE = 0.442;                    // entre commande et balancier
  const RC = 0.2;                           // rayon du galet de la commande
  const W = 0.82;                           // à l’extérieur de la voie, en bout des pièces de bois
  const xb = X - BRAS;                      // axe du balancier
  const xc = xb - ENTRAXE;                  // axe de la commande de calage
  const lW = latExt(W);
  const grp = new THREE.Group();
  grp.add(nommer(bloc(xc - 0.12, xb + 0.12, latExt(W - 0.16), latExt(W + 0.16), 0.05, 0.07, M.fonte), 'Support (3)'));
  for (const xx of [xc - 0.05, xb + 0.05]) grp.add(nommer(bloc(xx - 0.06, xx + 0.06, latExt(W - 0.2), latExt(W + 0.2), -0.1, 0.05, M.fonte), 'Console (4) fixée sur la pièce de bois'));
  for (const s of [-1, 1]) {
    const b = cyl(0.014, 0.06, M.acierFonce, 6);
    b.rotation.x = Math.PI / 2;
    b.position.copy(V(xc - 0.09, lW + s * 0.1, 0.1));
    grp.add(nommer(b, 'Butée réglable (2 butées) de la commande de calage'));
  }
  ajouter(grp, 'attaque');
  const capot = new THREE.Group();
  capot.add(bloc(xc - 0.14, xb + 0.14, latExt(W - 0.18), latExt(W + 0.18), 0.07, 0.3, M.capot));
  ajouter(nommer(capot, 'Capot de protection (5) et couvercle (6)'), 'attaque');

  // Commande de calage (reliée à la TR) : arbre vertical, bras à galet, bras orientable
  const commande = new THREE.Group();
  commande.position.copy(V(xc, lW, 0.07));
  const arbre = cyl(0.03, 0.2, M.acierFonce, 14);
  arbre.position.y = 0.1;
  commande.add(nommer(arbre, 'Arbre de la commande de calage (1)'));
  const brasG = boite(RC, 0.03, 0.05, M.acier);
  brasG.position.set(RC / 2, 0.09, 0);
  commande.add(nommer(brasG, 'Bras inférieur de la commande de calage'));
  const galet = cyl(0.025, 0.05, M.jaune, 16);
  galet.position.set(RC, 0.11, 0);
  commande.add(nommer(galet, 'Galet de la commande de calage'));
  const brasO = boite(0.15, 0.025, 0.04, M.acier);
  brasO.position.set(-0.075, 0.17, 0);
  commande.add(nommer(brasO, 'Bras orientable (attelage de la transmission rigide)'));
  ajouter(commande, 'attaque');

  // Balancier de calage : fourche (deux parties circulaires et échancrure), bras réglable
  const balancier = new THREE.Group();
  balancier.position.copy(V(xb, lW, 0.07));
  const axeB = cyl(0.03, 0.2, M.acierFonce, 14);
  axeB.position.y = 0.1;
  balancier.add(nommer(axeB, 'Axe du balancier de calage (2)'));
  const brasR = boite(BRAS, 0.03, 0.05, M.jaune);
  brasR.position.set(BRAS / 2, 0.09, 0);
  balancier.add(nommer(brasR, 'Bras réglable du balancier (attelage de la tringle de manœuvre)'));
  // Fourche : deux branches qui laissent l’échancrure entre elles
  const LF = ENTRAXE - RC + 0.03;
  for (const s of [-1, 1]) {
    const branche = boite(LF, 0.03, 0.035, M.acier);
    branche.position.set(-LF / 2, 0.11, s * 0.045);
    balancier.add(nommer(branche, 'Fourche du balancier de calage'));
  }
  // Parties circulaires : arcs centrés sur l’axe de la commande (position calée)
  for (const s of [-1, 1]) {
    const arc = new THREE.Mesh(new THREE.TorusGeometry(RC + 0.03, 0.012, 6, 20, 0.5), M.plaque);
    arc.rotation.x = Math.PI / 2;
    arc.position.set(-ENTRAXE, 0.11, 0);
    arc.rotation.z = s > 0 ? 0.05 : -0.55;
    balancier.add(nommer(arc, s > 0 ? '1re partie circulaire de la fourche (calage)' : '2e partie circulaire de la fourche (calage)'));
  }
  const echancrure = boite(0.06, 0.008, 0.055, k.mat('#2b2b2b', 0, 0.9));
  echancrure.position.set(-LF + 0.03, 0.095, 0);
  balancier.add(nommer(echancrure, 'Échancrure de la fourche (le galet y entre : translation)'));
  ajouter(balancier, 'attaque');

  // Angles : la commande tourne de ±2α1 ; le balancier ne bouge que quand le galet est dans l’échancrure.
  const A1 = 1.07;
  const psiDe = (alpha: number) => {
    const a = Math.max(-A1, Math.min(A1, alpha));
    return Math.atan2(RC * Math.sin(a), ENTRAXE - RC * Math.cos(a));
  };
  return {
    /** Extrémité du bras réglable (tringle de manœuvre), position latérale. */
    boutLat: 0,
    /** Point d’attelage de la transmission sur le bras orientable. */
    entree: new THREE.Vector3(),
    courseLat: 2 * BRAS * Math.sin(psiDe(A1)),
    /** Position latérale du bout du bras réglable, aiguillage en position de départ. */
    boutRepos: lW - BRAS * Math.sin(psiDe(A1)),
    maj(cmd: number, boutLat: number) {
      const alpha = -2 * A1 + 4 * A1 * cmd;
      commande.rotation.y = -alpha;
      // Le balancier suit la tringle de manœuvre (rigide, attelée aux lames).
      const psi = Math.asin(Math.max(-1, Math.min(1, (boutLat - lW) / BRAS)));
      balancier.rotation.y = psi;
      this.boutLat = boutLat;
      this.entree.set(-0.15, 0.17, 0).applyEuler(commande.rotation).add(commande.position);
    },
    xBout: X,
  };
}

// ============================================================================
// Levier « I » à crans (au poste ou à pied d’œuvre) et levier de signal voisin
// ============================================================================

export function creerLevierI(k: Kit, x: number, lat: number, couleur: string, nomLevier: string, comp: Composant) {
  const { V, boite, cyl, ajouter, M } = k;
  const g = new THREE.Group();
  g.position.copy(V(x, lat, 0));
  // Support (1) en A, deux flasques à crans (2)
  for (const dz of [-0.035, 0.035]) {
    const flasque = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.018, 28, 1, false, -0.55, 1.1), M.fonte);
    flasque.rotation.x = Math.PI / 2;
    flasque.rotation.z = Math.PI / 2;
    flasque.position.set(0, 0.27, dz);
    g.add(nommer(flasque, 'Flasque à crans (2)'));
  }
  for (const s of [-1, 1]) {
    const pied = boite(0.05, 0.46, 0.1, M.fonte);
    pied.position.set(s * 0.14, 0.2, 0);
    pied.rotation.z = s * 0.38;
    g.add(nommer(pied, 'Support (1)'));
  }
  const semelle = boite(0.46, 0.03, 0.16, M.fonte);
  semelle.position.y = 0.015;
  g.add(nommer(semelle, 'Support (1) — semelle, quatre tire-fonds 20 × 135'));
  for (const s of [-1, 1]) {
    const butee = boite(0.03, 0.04, 0.1, M.acierFonce);
    butee.position.set(s * 0.25, 0.53, 0);
    g.add(nommer(butee, s < 0 ? 'Butée (1a) — limite la rotation à 60°' : 'Butée (1b) — limite la rotation à 60°'));
  }
  // Levier (3) tournant sur l’axe (7)
  const levier = new THREE.Group();
  levier.position.y = 0.27;
  const tige = boite(0.035, 1.25, 0.03, k.mat(couleur, 0.3, 0.5));
  tige.position.y = 0.42;
  levier.add(nommer(tige, nomLevier));
  const poignee = cyl(0.022, 0.12, M.jaune);
  poignee.position.y = 1.08;
  levier.add(nommer(poignee, 'Poignée'));
  const contre = boite(0.02, 0.24, 0.02, M.acier);
  contre.position.set(0.04, 0.95, 0);
  contre.rotation.z = -0.22;
  levier.add(nommer(contre, 'Contre-poignée (4) — on la serre pour dégager le verrou'));
  const tigeV = boite(0.008, 0.5, 0.008, M.plaque);
  tigeV.position.set(0.028, 0.6, 0);
  levier.add(nommer(tigeV, 'Tige (6) du verrou'));
  const ressort = cyl(0.012, 0.12, M.ressort, 8);
  ressort.position.set(0.028, 0.42, 0);
  levier.add(nommer(ressort, 'Ressort (9) de rappel du verrou dans les crans'));
  const verrou = boite(0.03, 0.06, 0.05, M.acierFonce);
  verrou.position.set(0, 0.155, 0);
  levier.add(nommer(verrou, 'Verrou (5) — entre dans les crans des flasques en fin de course'));
  const brasInf = boite(0.035, 0.34, 0.03, k.mat(couleur, 0.3, 0.5));
  brasInf.position.y = -0.15;
  levier.add(nommer(brasInf, 'Bras inférieur — chape de la transmission rigide (course 200 mm)'));
  const axe = cyl(0.02, 0.12, M.plaque, 12);
  axe.rotation.x = Math.PI / 2;
  levier.add(nommer(axe, 'Axe (7), vis à bout pointu (8), graisseurs (11)'));
  g.add(levier);
  ajouter(g, comp);
  return {
    g, levier, verrou,
    maj(pos: number, enMouvement: boolean) {
      // 60° de rotation, symétrique par rapport à la verticale
      levier.rotation.z = (0.5 - pos) * (Math.PI / 3);
      verrou.position.y = enMouvement ? 0.2 : 0.155;
    },
  };
}

// ============================================================================
// Levier talonnable et renversable à ressorts « Saxby » surbaissé
// ============================================================================

export function creerSaxby(k: Kit, latBase: number, numero: string) {
  const { V, boite, cyl, ajouter, M, barre, tendre } = k;
  const g = new THREE.Group();
  const rel = (x: number, y: number) => new THREE.Vector3(x, y, 0);
  // Bâti (1) : deux flasques et deux entretoises, axes (2) et (3)
  for (const dz of [-0.06, 0.06]) {
    const f = boite(0.56, 0.16, 0.012, M.fonte);
    f.position.set(0.12, 0.1, dz);
    g.add(nommer(f, 'Bâti (1) — flasque'));
  }
  for (const xx of [-0.12, 0.38]) {
    const e = boite(0.03, 0.03, 0.12, M.fonte);
    e.position.set(xx, 0.17, 0);
    g.add(nommer(e, 'Bâti (1) — entretoise'));
  }
  const axe2 = cyl(0.018, 0.16, M.plaque, 12);
  axe2.rotation.x = Math.PI / 2;
  axe2.position.set(0, 0.1, 0);
  g.add(nommer(axe2, 'Axe (2) du levier'));
  const axe3 = cyl(0.022, 0.16, M.plaque, 12);
  axe3.rotation.x = Math.PI / 2;
  axe3.position.set(0.32, 0.08, 0);
  g.add(nommer(axe3, 'Axe (3) — l’arbre du rappel y coulisse'));
  // Lisse de protection (21), peinte en blanc, avec la plaque du numéro d’aiguille
  const blanc = k.mat('#eef1ee', 0.1, 0.6);
  const lisseG = new THREE.Group();
  for (const [a, b] of [[rel(-0.45, 0), rel(-0.45, 0.9)], [rel(-0.45, 0.9), rel(0.7, 0.9)], [rel(0.7, 0.9), rel(0.7, 0)]] as const) {
    const t = barre(0.022, blanc);
    tendre(t, a, b);
    lisseG.add(t);
  }
  const plaqueNum = boite(0.2, 0.12, 0.012, blanc);
  plaqueNum.position.set(0.12, 0.9, 0.025);
  lisseG.add(plaqueNum);
  const tex = (() => {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 72;
    const x = c.getContext('2d')!;
    x.fillStyle = '#fff';
    x.fillRect(0, 0, 128, 72);
    x.strokeStyle = '#111';
    x.lineWidth = 5;
    x.strokeRect(6, 6, 116, 60);
    x.fillStyle = '#111';
    x.font = 'bold 40px sans-serif';
    x.textAlign = 'center';
    x.fillText(numero, 64, 52);
    return new THREE.CanvasTexture(c);
  })();
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.1), new THREE.MeshBasicMaterial({ map: tex }));
  face.position.set(0.12, 0.9, 0.032);
  lisseG.add(face);
  g.add(nommer(lisseG, `Lisse de protection (21), peinte en blanc — plaque du numéro d’aiguille ${numero}`));
  // Levier de manœuvre (4)
  const levier = new THREE.Group();
  levier.position.set(0, 0.1, 0);
  const tige = boite(0.04, 0.95, 0.03, k.mat('#e0822f', 0.3, 0.5));
  tige.position.y = 0.47;
  levier.add(nommer(tige, 'Levier de manœuvre (4)'));
  const poignee = cyl(0.02, 0.12, M.jaune);
  poignee.position.y = 0.95;
  levier.add(nommer(poignee, 'Poignée'));
  const brasInf = boite(0.035, 0.16, 0.03, k.mat('#e0822f', 0.3, 0.5));
  brasInf.position.y = -0.07;
  levier.add(nommer(brasInf, 'Bras inférieur — attelage de la tringle de manœuvre (côté opposé au rappel)'));
  const plongeur = boite(0.02, 0.18, 0.02, M.acierFonce);
  plongeur.position.set(0.04, 0.4, 0);
  levier.add(nommer(plongeur, 'Plongeur d’enclenchement (serrure S à pêne saillant)'));
  g.add(levier);
  // Dispositif de rappel (6) : chape (8), arbre (9), ressorts (10)(11), amortisseur Mégiflex (16)
  const arbre = barre(0.012, M.jaune);
  g.add(nommer(arbre, 'Arbre (9) du dispositif de rappel'));
  const chape = boite(0.05, 0.04, 0.05, M.jaune);
  g.add(nommer(chape, 'Chape (8) attelée au levier par l’axe (7)'));
  const ressorts = [0, 1].map((i) => {
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.006, 6, 18), k.mat('#4fb45a', 0.4, 0.4));
    g.add(nommer(r, i ? 'Ressort (11)' : 'Ressort (10) — comprimés entre les pièces (12) et (13)'));
    return r;
  });
  const spires: THREE.Mesh[] = [];
  for (let i = 0; i < 8; i++) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.006, 6, 18), k.mat('#4fb45a', 0.4, 0.4));
    g.add(nommer(r, 'Ressorts (10) et (11) — rappel nul à mi-course, 220 daN en fin de course'));
    spires.push(r);
  }
  const amort = cyl(0.035, 0.04, k.mat('#222', 0, 0.9), 14);
  g.add(nommer(amort, 'Amortisseur de fin de course : anneau Mégiflex (16), plaques d’appui (17)(18), écrou (20)'));
  const plaqueId = boite(0.08, 0.05, 0.005, M.plaque);
  plaqueId.position.set(0.32, 0.08, 0.085);
  g.add(nommer(plaqueId, 'Plaque d’identification (type 220 daN, n° d’appareil)'));
  void ressorts;
  ajouter(g, 'saxby');
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  return {
    g,
    maj(x: number, cmd: number) {
      g.position.copy(V(x, latBase, 0));
      const lam = 0.35 * (1 - 2 * cmd);
      levier.rotation.z = lam;
      // Axe (7) sur le levier, 0,11 au-dessus de l’axe (2)
      a.set(-0.11 * Math.sin(lam), 0.1 + 0.11 * Math.cos(lam), 0);
      b.set(0.32, 0.08, 0);
      const d = b.clone().sub(a).normalize();
      const fin = b.clone().addScaledVector(d, 0.14);
      tendre(arbre, a, fin);
      chape.position.copy(a);
      spires.forEach((sp, i) => {
        const p = a.clone().lerp(b, 0.15 + (i / 8) * 0.75);
        sp.position.copy(p);
        sp.lookAt(p.clone().add(d).applyMatrix4(g.matrixWorld));
        sp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d);
      });
      amort.position.copy(fin);
      amort.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
    },
    /** Point du bras inférieur où s’attelle la tringle de manœuvre (repère monde). */
    attelage(): THREE.Vector3 {
      return new THREE.Vector3(0.14 * Math.sin(levier.rotation.z), 0.1 - 0.14 * Math.cos(levier.rotation.z), 0).add(g.position);
    },
  };
}

// ============================================================================
// Appareil de manœuvre d’aiguillage « L » à contrepoids (avec levier de manœuvre)
// ============================================================================

export function creerLevierL(k: Kit, latBase: number) {
  const { V, boite, cyl, ajouter, M } = k;
  const g = new THREE.Group();
  const support = boite(0.36, 0.05, 0.2, M.fonte);
  support.position.y = 0.025;
  g.add(nommer(support, 'Support (1)'));
  for (const dz of [-0.07, 0.07]) {
    const palier = boite(0.12, 0.22, 0.03, M.fonte);
    palier.position.set(0, 0.14, dz);
    g.add(nommer(palier, 'Logement bagué (2) avec graisseur à bille (3)'));
  }
  const moyeu = new THREE.Group();
  moyeu.position.y = 0.22;
  const axe = cyl(0.02, 0.2, M.plaque, 12);
  axe.rotation.x = Math.PI / 2;
  moyeu.add(nommer(axe, 'Axe (4), solidaire du moyeu par une vis à bout pointu (6)'));
  const corps = cyl(0.05, 0.1, M.acier, 16);
  corps.rotation.x = Math.PI / 2;
  moyeu.add(nommer(corps, 'Moyeu (5)'));
  const bras = boite(0.04, 0.22, 0.04, M.acier);
  bras.position.y = -0.12;
  moyeu.add(nommer(bras, 'Bras du moyeu — trous d’attelage : course 110 ou 150 mm pour 60°'));
  const levierMan = boite(0.035, 0.85, 0.03, k.mat('#c9473d', 0.3, 0.5));
  levierMan.position.y = 0.45;
  moyeu.add(nommer(levierMan, 'Levier de manœuvre (7) — goupillé dans le moyeu'));
  const broche = cyl(0.008, 0.14, M.jaune, 8);
  broche.rotation.x = Math.PI / 2;
  broche.position.set(0.03, 0.04, 0);
  moyeu.add(nommer(broche, 'Broche cadenassable : rend solidaires le levier du contrepoids et le moyeu (aiguille TNR)'));
  g.add(moyeu);
  // Levier du contrepoids (7) avec cinq encoches (8), lentille de contrepoids
  const levierC = new THREE.Group();
  levierC.position.y = 0.27;
  const barreC = boite(0.72, 0.04, 0.035, M.fonte);
  barreC.position.x = 0.36;
  levierC.add(nommer(barreC, 'Levier du contrepoids — cinq encoches (8) à 459, 513, 567, 621, 675 mm'));
  for (let i = 0; i < 5; i++) {
    const e = boite(0.012, 0.012, 0.04, M.acierFonce);
    e.position.set(0.459 + i * 0.054, 0.024, 0);
    levierC.add(nommer(e, `Encoche ${i + 1} du levier du contrepoids`));
  }
  const lentille = new THREE.Mesh(new THREE.SphereGeometry(0.11, 18, 10), M.fonte);
  lentille.scale.set(1, 1, 0.45);
  lentille.position.x = 0.567;
  levierC.add(nommer(lentille, 'Lentille de contrepoids 30 kg (18, 30 ou 50 kg) — vis et écrou carré, 3e encoche'));
  for (const dx of [0.49, 0.645]) {
    const b = cyl(0.008, 0.06, M.acierFonce, 6);
    b.rotation.x = Math.PI / 2;
    b.position.x = dx;
    levierC.add(nommer(b, 'Boulon de sécurité (12), au plus près de la lentille'));
  }
  g.add(levierC);
  const portebroche = boite(0.05, 0.05, 0.03, M.fonte);
  portebroche.position.set(-0.15, 0.08, 0.11);
  g.add(nommer(portebroche, 'Porte-broche (5) et chaînette (6) — la broche y est rangée pour manœuvrer'));
  // Chaîne et étrier (cadenassement ou enclenchement par serrure à agrafe)
  const chaine = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.004, 6, 12), M.acierFonce);
    m.position.set(0.22, 0.06 + i * 0.028, 0.1);
    m.rotation.y = i % 2 ? Math.PI / 2 : 0;
    chaine.add(m);
  }
  const agrafe = boite(0.06, 0.07, 0.04, M.jaune);
  agrafe.position.set(0.22, 0.24, 0.1);
  chaine.add(agrafe);
  g.add(nommer(chaine, 'Chaîne, étrier et serrure à agrafe — immobilisent le levier du contrepoids (enclenchement)'));
  ajouter(g, 'levier-l');
  return {
    g, broche, chaine,
    maj(x: number, cmd: number, tnr: boolean, enclenche: boolean) {
      g.position.copy(V(x, latBase, 0));
      // Le moyeu tourne de 60° ; le levier du contrepoids tombe du côté de la position donnée.
      const mu = (Math.PI / 6) * (1 - 2 * cmd);
      moyeu.rotation.z = mu;
      levierC.rotation.z = cmd < 0.5 ? -0.25 + mu * 0.3 : Math.PI + 0.25 + mu * 0.3;
      broche.visible = tnr;
      portebroche.visible = true;
      chaine.visible = enclenche;
    },
    attelage(): THREE.Vector3 {
      const mu = moyeu.rotation.z;
      return new THREE.Vector3(0.2 * Math.sin(mu), 0.22 - 0.2 * Math.cos(mu), 0).add(g.position);
    },
  };
}
