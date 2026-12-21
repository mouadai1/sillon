import type {
  AiguilleDef,
  GareDef,
  Itineraire,
  LimiteDef,
  NoeudDef,
  PositionAiguille,
  Sens,
  SignalDef,
  ZoneDef,
} from './types';

export type Suite =
  | {
      type: 'zone';
      zone: string;
      aiguille?: {
        id: string;
        enPointe: boolean;
        position: PositionAiguille; // position empruntée
        talonnage: boolean;         // prise en talon mal disposée
      };
    }
  | { type: 'limite'; limite: LimiteDef }
  | { type: 'heurtoir' };

// Vue « graphe » d'une gare : recherches, parcours, et tableau des itinéraires.
export class Reseau {
  readonly gare: GareDef;
  readonly noeud = new Map<string, NoeudDef>();
  readonly zone = new Map<string, ZoneDef>();
  readonly aiguille = new Map<string, AiguilleDef>();
  readonly signal = new Map<string, SignalDef>();
  readonly aiguilleAuNoeud = new Map<string, AiguilleDef>();
  readonly signauxAuNoeud = new Map<string, SignalDef[]>();
  readonly limiteAuNoeud = new Map<string, LimiteDef>();
  readonly zonesAuNoeud = new Map<string, string[]>();
  readonly itineraires: Itineraire[];
  readonly itineraire = new Map<string, Itineraire>();
  readonly approche = new Map<string, string[]>();

  constructor(gare: GareDef) {
    this.gare = gare;
    for (const n of gare.noeuds) this.noeud.set(n.id, n);
    for (const z of gare.zones) {
      this.zone.set(z.id, z);
      for (const n of [z.a, z.b]) {
        const l = this.zonesAuNoeud.get(n) ?? [];
        l.push(z.id);
        this.zonesAuNoeud.set(n, l);
      }
    }
    for (const a of gare.aiguilles) {
      this.aiguille.set(a.id, a);
      this.aiguilleAuNoeud.set(a.noeud, a);
    }
    for (const s of gare.signaux) {
      this.signal.set(s.id, s);
      const l = this.signauxAuNoeud.get(s.noeud) ?? [];
      l.push(s);
      this.signauxAuNoeud.set(s.noeud, l);
    }
    for (const l of gare.limites) this.limiteAuNoeud.set(l.noeud, l);

    this.itineraires = this.calculerItineraires();
    for (const it of this.itineraires) this.itineraire.set(it.id, it);
    for (const s of gare.signaux) this.approche.set(s.id, this.calculerApproche(s));
  }

  // --- géométrie ------------------------------------------------------------

  longueur(zoneId: string): number {
    const z = this.zone.get(zoneId)!;
    const a = this.noeud.get(z.a)!;
    const b = this.noeud.get(z.b)!;
    // Les diagonales sont un peu plus longues que leur projection.
    const dx = b.x - a.x;
    const dy = (b.rang - a.rang) * 4.5;
    return Math.round(Math.sqrt(dx * dx + dy * dy));
  }

  noeudSortie(zoneId: string, sens: Sens): string {
    const z = this.zone.get(zoneId)!;
    return sens === 'G2D' ? z.b : z.a;
  }

  noeudEntree(zoneId: string, sens: Sens): string {
    const z = this.zone.get(zoneId)!;
    return sens === 'G2D' ? z.a : z.b;
  }

  // Signal d'arrêt (carré ou sémaphore de block) placé au nœud, face au sens.
  signalArret(noeud: string, sens: Sens): SignalDef | undefined {
    return (this.signauxAuNoeud.get(noeud) ?? []).find(
      (s) => s.sens === sens && s.fonction !== 'avertissement',
    );
  }

  signauxFace(noeud: string, sens: Sens): SignalDef[] {
    return (this.signauxAuNoeud.get(noeud) ?? []).filter((s) => s.sens === sens);
  }

  // Zone à laquelle le signal donne accès.
  zoneAval(signal: SignalDef): string {
    const zones = this.zonesAuNoeud.get(signal.noeud) ?? [];
    const z = zones.find((id) => this.noeudEntree(id, signal.sens) === signal.noeud);
    if (!z) throw new Error(`Signal ${signal.id} : pas de zone aval`);
    return z;
  }

  zoneAmont(signal: SignalDef): string | undefined {
    const zones = this.zonesAuNoeud.get(signal.noeud) ?? [];
    return zones.find((id) => this.noeudSortie(id, signal.sens) === signal.noeud);
  }

  // Zone par laquelle un train entre depuis une limite.
  zoneDepuisLimite(limiteId: string): { zone: string; sens: Sens } {
    const l = this.gare.limites.find((x) => x.id === limiteId)!;
    const zones = this.zonesAuNoeud.get(l.noeud) ?? [];
    const z = this.zone.get(zones[0])!;
    return { zone: z.id, sens: z.a === l.noeud ? 'G2D' : 'D2G' };
  }

  // --- parcours -------------------------------------------------------------

  suivante(
    zoneId: string,
    sens: Sens,
    positions: Record<string, PositionAiguille>,
  ): Suite {
    const n = this.noeudSortie(zoneId, sens);
    const limite = this.limiteAuNoeud.get(n);
    if (limite) return { type: 'limite', limite };

    const aig = this.aiguilleAuNoeud.get(n);
    if (aig) {
      if (zoneId === aig.pointe) {
        const pos = positions[aig.id] ?? 'directe';
        return {
          type: 'zone',
          zone: pos === 'directe' ? aig.directe : aig.deviee,
          aiguille: { id: aig.id, enPointe: true, position: pos, talonnage: false },
        };
      }
      const requise: PositionAiguille = zoneId === aig.directe ? 'directe' : 'deviee';
      return {
        type: 'zone',
        zone: aig.pointe,
        aiguille: {
          id: aig.id,
          enPointe: false,
          position: requise,
          talonnage: (positions[aig.id] ?? 'directe') !== requise,
        },
      };
    }

    const suite = (this.zonesAuNoeud.get(n) ?? []).find(
      (id) => id !== zoneId && this.noeudEntree(id, sens) === n,
    );
    return suite ? { type: 'zone', zone: suite } : { type: 'heurtoir' };
  }

  // Zones pouvant mener à `zoneId` (toutes branches confondues).
  precedentes(zoneId: string, sens: Sens): string[] {
    const n = this.noeudEntree(zoneId, sens);
    const aig = this.aiguilleAuNoeud.get(n);
    if (aig) {
      if (zoneId === aig.pointe) return [aig.directe, aig.deviee];
      return [aig.pointe];
    }
    return (this.zonesAuNoeud.get(n) ?? []).filter(
      (id) => id !== zoneId && this.noeudSortie(id, sens) === n,
    );
  }

  // --- tableau des itinéraires ----------------------------------------------

  private calculerItineraires(): Itineraire[] {
    const resultat: Itineraire[] = [];
    const origines = this.gare.signaux
      .filter((s) => s.fonction === 'carre')
      .sort((a, b) => Number(a.id.slice(1)) - Number(b.id.slice(1)));

    for (const origine of origines) {
      const chemins: {
        zones: string[];
        aiguilles: { id: string; position: PositionAiguille }[];
        destination: string;
        destinationLabel: string;
      }[] = [];

      const explorer = (
        zoneId: string,
        zones: string[],
        aiguilles: { id: string; position: PositionAiguille }[],
        profondeur: number,
      ) => {
        if (profondeur > 20) return;
        const z = this.zone.get(zoneId)!;
        const zs = [...zones, zoneId];
        const n = this.noeudSortie(zoneId, origine.sens);

        // Un itinéraire s'arrête à l'entrée de la pleine voie.
        if (z.nature === 'pleine_voie') {
          const sig = this.signalArret(n, origine.sens);
          const lim = this.limiteAuNoeud.get(n);
          const seg = this.gare.segments.find((s) => s.id === z.segment);
          chemins.push({
            zones: zs,
            aiguilles,
            destination: sig?.id ?? lim?.id ?? `segment:${z.segment}`,
            destinationLabel: seg ? seg.nom : sig?.label ?? lim?.nom ?? '?',
          });
          return;
        }
        const sig = this.signalArret(n, origine.sens);
        if (sig) {
          chemins.push({ zones: zs, aiguilles, destination: sig.id, destinationLabel: sig.label });
          return;
        }
        const lim = this.limiteAuNoeud.get(n);
        if (lim) {
          chemins.push({ zones: zs, aiguilles, destination: lim.id, destinationLabel: lim.nom });
          return;
        }
        const aig = this.aiguilleAuNoeud.get(n);
        if (aig) {
          if (zoneId === aig.pointe) {
            explorer(aig.directe, zs, [...aiguilles, { id: aig.id, position: 'directe' }], profondeur + 1);
            explorer(aig.deviee, zs, [...aiguilles, { id: aig.id, position: 'deviee' }], profondeur + 1);
          } else {
            const pos: PositionAiguille = zoneId === aig.directe ? 'directe' : 'deviee';
            explorer(aig.pointe, zs, [...aiguilles, { id: aig.id, position: pos }], profondeur + 1);
          }
          return;
        }
        const s = this.suivante(zoneId, origine.sens, {});
        if (s.type === 'zone') explorer(s.zone, zs, aiguilles, profondeur + 1);
        else if (s.type === 'heurtoir')
          chemins.push({ zones: zs, aiguilles, destination: 'heurtoir', destinationLabel: 'heurtoir' });
      };

      explorer(this.zoneAval(origine), [], [], 0);

      chemins.forEach((c, i) => {
        const dest = this.signal.get(c.destination);
        const devies = c.aiguilles.filter((a) => a.position === 'deviee');
        const vitesse = devies.length
          ? Math.min(...devies.map((a) => this.aiguille.get(a.id)!.vitesseDeviee))
          : 160;
        // Protection de flanc : l'aiguille conjuguée d'une communication
        // franchie en position directe doit, elle aussi, être en directe.
        const ids = new Set(c.aiguilles.map((a) => a.id));
        const flanc = c.aiguilles
          .filter((a) => a.position === 'directe')
          .map((a) => this.aiguille.get(a.id)!.paire)
          .filter((p): p is string => !!p && !ids.has(p))
          .map((p) => ({ id: p, position: 'directe' as PositionAiguille }));
        const derniere = this.zone.get(c.zones[c.zones.length - 1])!;
        const quai = c.zones.map((id) => this.zone.get(id)!).find((z) => z.nature === 'quai' || z.nature === 'evitement');
        const via = quai ? ` par ${quai.voie}${quai.nature === 'quai' ? ' (quai)' : ' (évitement)'}` : '';
        resultat.push({
          id: `${origine.id}-${i + 1}`,
          numero: `${origine.id.slice(1)}.${i + 1}`,
          origine: origine.id,
          destination: c.destination,
          destinationLabel: c.destinationLabel + via,
          sens: origine.sens,
          zones: c.zones,
          aiguilles: c.aiguilles,
          flanc,
          glissement: dest && dest.fonction === 'carre' ? this.zoneAval(dest) : null,
          devie: devies.length > 0,
          vitesse,
          segmentSortie: derniere.nature === 'pleine_voie' ? derniere.segment ?? null : null,
          incompatibles: [],
        });
      });
    }

    // Incompatibilités (enclenchements d'itinéraires).
    for (const a of resultat) {
      for (const b of resultat) {
        if (a === b) continue;
        if (this.incompatibles(a, b)) a.incompatibles.push(b.id);
      }
    }
    return resultat;
  }

  private incompatibles(a: Itineraire, b: Itineraire): boolean {
    if (a.zones.some((z) => b.zones.includes(z))) return true;
    if (a.glissement && b.zones.includes(a.glissement) && b.origine !== a.destination) return true;
    if (b.glissement && a.zones.includes(b.glissement) && a.origine !== b.destination) return true;
    const posA = new Map([...a.aiguilles, ...a.flanc].map((x) => [x.id, x.position]));
    for (const x of [...b.aiguilles, ...b.flanc]) {
      const p = posA.get(x.id);
      if (p && p !== x.position) return true;
    }
    if (a.segmentSortie && a.segmentSortie === b.segmentSortie && a.sens !== b.sens) return true;
    return false;
  }

  // Zone d'approche : de la zone précédant le signal jusqu'en amont du signal
  // d'annonce le plus éloigné (S6A art. 319).
  private calculerApproche(signal: SignalDef): string[] {
    const amont = this.zoneAmont(signal);
    if (!amont) return [];
    const resultat = new Set<string>();
    let front: { zone: string; franchi: number }[] = [{ zone: amont, franchi: 0 }];
    let garde = 0;
    while (front.length && garde++ < 12) {
      const suivant: typeof front = [];
      for (const { zone, franchi } of front) {
        if (resultat.has(zone)) continue;
        resultat.add(zone);
        const entree = this.noeudEntree(zone, signal.sens);
        const annonce = this.signalArret(entree, signal.sens) ?? this.signauxFace(entree, signal.sens)[0];
        const f = franchi + (annonce ? 1 : 0);
        if (f >= 2) continue;
        for (const p of this.precedentes(zone, signal.sens)) suivant.push({ zone: p, franchi: f });
      }
      front = suivant;
    }
    return [...resultat];
  }
}
