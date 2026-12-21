import type {
  AiguilleDef,
  GareDef,
  LimiteDef,
  NatureZone,
  NoeudDef,
  QuaiDef,
  SegmentDef,
  SignalDef,
  Talonnabilite,
  ZoneDef,
} from '../engine/types';

// Petit constructeur : on déclare les voies (abscisses des nœuds), les
// diagonales et les aiguilles ; les zones et les côtés pointe/talon des
// aiguilles s'en déduisent. Moins de saisie, donc moins d'erreurs de saisie.

export interface DefVoie {
  voie: string;
  rang: number;
  xs: number[];
  zone: (xa: number, xb: number) => {
    nature: NatureZone;
    vitesse: number;
    segment?: string;
    quai?: string;
    label?: string;
  };
}

export interface DefDiagonale {
  id: string;
  de: [string, number];
  vers: [string, number];
  vitesse: number;
}

export interface DefAiguille {
  id: string;
  sur: [string, number];
  diagonale: string;
  talonnable?: Talonnabilite;
  paire?: string;
}

export const idNoeud = (voie: string, x: number) => `${voie}@${x}`;
export const idZone = (voie: string, xa: number) => `${voie}:${xa}`;

export function construireGare(def: {
  id: string;
  nom: string;
  sousTitre: string;
  longueur: number;
  voies: DefVoie[];
  diagonales: DefDiagonale[];
  aiguilles: DefAiguille[];
  signaux: (Omit<SignalDef, 'noeud'> & { a: [string, number] })[];
  limites: (Omit<LimiteDef, 'noeud'> & { a: [string, number] })[];
  segments: SegmentDef[];
  quais: (Omit<QuaiDef, 'zone'> & { voie: string; zoneX: number })[];
}): GareDef {
  const noeuds: NoeudDef[] = [];
  const zones: ZoneDef[] = [];
  const rangVoie = new Map<string, number>();

  for (const v of def.voies) {
    rangVoie.set(v.voie, v.rang);
    for (const x of v.xs) noeuds.push({ id: idNoeud(v.voie, x), x, rang: v.rang });
    for (let i = 0; i < v.xs.length - 1; i++) {
      const xa = v.xs[i];
      const xb = v.xs[i + 1];
      const z = v.zone(xa, xb);
      zones.push({
        id: idZone(v.voie, xa),
        label: z.label ?? `${v.voie} ${xa}–${xb}`,
        a: idNoeud(v.voie, xa),
        b: idNoeud(v.voie, xb),
        voie: v.voie,
        nature: z.nature,
        vitesse: z.vitesse,
        segment: z.segment,
        quai: z.quai,
      });
    }
  }

  for (const d of def.diagonales) {
    const [va, xa] = d.de;
    const [vb, xb] = d.vers;
    if (xa >= xb) throw new Error(`Diagonale ${d.id} : de doit précéder vers en x`);
    zones.push({
      id: d.id,
      label: `Communication ${d.id}`,
      a: idNoeud(va, xa),
      b: idNoeud(vb, xb),
      voie: d.id,
      nature: 'diagonale',
      vitesse: d.vitesse,
    });
  }

  const aiguilles: AiguilleDef[] = def.aiguilles.map((a) => {
    const [voie, x] = a.sur;
    const noeud = idNoeud(voie, x);
    const diag = zones.find((z) => z.id === a.diagonale);
    if (!diag) throw new Error(`Aiguille ${a.id} : diagonale inconnue`);
    const ouest = zones.find((z) => z.voie === voie && z.b === noeud);
    const est = zones.find((z) => z.voie === voie && z.a === noeud);
    if (!ouest || !est) throw new Error(`Aiguille ${a.id} : voie incomplète au nœud ${noeud}`);
    const autreBout = diag.a === noeud ? diag.b : diag.a;
    const xAutre = noeuds.find((n) => n.id === autreBout)!.x;
    // La diagonale part vers l'est : les branches sont à l'est, la pointe à l'ouest.
    const versEst = xAutre > x;
    return {
      id: a.id,
      label: `Aig. ${a.id}`,
      noeud,
      pointe: versEst ? ouest.id : est.id,
      directe: versEst ? est.id : ouest.id,
      deviee: diag.id,
      vitesseDeviee: diag.vitesse,
      talonnable: a.talonnable ?? 'non',
      paire: a.paire,
    };
  });

  const signaux: SignalDef[] = def.signaux.map(({ a, ...s }) => ({
    ...s,
    noeud: idNoeud(a[0], a[1]),
  }));
  const limites: LimiteDef[] = def.limites.map(({ a, ...l }) => ({
    ...l,
    noeud: idNoeud(a[0], a[1]),
  }));
  const quais: QuaiDef[] = def.quais.map(({ voie, zoneX, ...q }) => ({
    ...q,
    zone: idZone(voie, zoneX),
  }));

  // Contrôles de cohérence : tout nœud référencé doit exister.
  const ids = new Set(noeuds.map((n) => n.id));
  for (const s of signaux) if (!ids.has(s.noeud)) throw new Error(`Signal ${s.id} hors plan`);
  for (const l of limites) if (!ids.has(l.noeud)) throw new Error(`Limite ${l.id} hors plan`);

  return {
    id: def.id,
    nom: def.nom,
    sousTitre: def.sousTitre,
    fictive: true,
    noeuds,
    zones,
    aiguilles,
    signaux,
    limites,
    segments: def.segments,
    quais,
    heurtoirs: [],
    longueur: def.longueur,
  };
}
