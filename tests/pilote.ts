import type { Simulation } from '../src/engine/Simulation';
import { babSillon } from '../src/gares/bab-sillon';
export function pilote(sim: Simulation) {
  const v = sim.vue();
  const r = sim.reseau;
  const positions: Record<string, 'directe' | 'deviee'> = {};
  for (const [id, a] of Object.entries(v.aiguilles)) positions[id] = a.position;
  for (const t of v.trains) {
    if (!t.tete) continue;
    const h = sim.scenario.trains.find((x) => x.numero === t.numero)!;
    const destination = babSillon.limites.find((l) => l.id === h.destination)!.destination;
    let zone = t.tete.zone;
    for (let i = 0; i < 12; i++) {
      const n = r.noeudSortie(zone, t.sens);
      const s = r.signalArret(n, t.sens);
      if (s && s.fonction === 'carre') {
        if (v.formes.some((f) => f.origine === s.id)) break;
        const candidats = r.itineraires.filter((it) => it.origine === s.id).filter((it) => {
          if (!it.segmentSortie) return true;
          const seg = babSillon.segments.find((x) => x.id === it.segmentSortie)!;
          return seg.nom.includes(destination) || seg.gareVoisine === destination;
        });
        candidats.sort((a, b) => {
          const score = (it: typeof a) => {
            const quai = it.zones.map((z) => r.zone.get(z)!).find((z) => z.nature === 'quai' || z.nature === 'evitement');
            let sc = 0;
            if (h.voiePrevue && quai?.voie === h.voiePrevue) sc -= 10;
            if (h.arret && quai?.nature === 'evitement') sc += 50;
            if (it.devie) sc += 1;
            return sc;
          };
          return score(a) - score(b);
        });
        if (destination === 'Gare B' && candidats.some((c) => c.segmentSortie === 'VU') && !v.voieUnique.autorisationEnvoi && !v.voieUnique.demandeEnCours) {
          sim.demanderVoieLibre();
        }
        for (const c of candidats) if (sim.formerItineraire(c.id).ok) break;
        break;
      }
      const suite = r.suivante(zone, t.sens, positions);
      if (suite.type !== 'zone') break;
      zone = suite.zone;
    }
  }
  for (const m of v.messages) {
    if (m.traite) continue;
    if (m.reponses.some((x) => x.action === 'donner_voie_libre')) {
      if (!v.voieUnique.trainEnvoye && !v.formes.some((f) => f.origine === 'C35' && f.destinationLabel.includes('Voie unique'))) sim.repondre(m.id, 'donner_voie_libre');
    }
  }
  if (sim.redditionDue()) sim.rendreVoieLibre();
}

