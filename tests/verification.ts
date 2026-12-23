import { Simulation } from '../src/engine/Simulation';
import { babSillon } from '../src/gares/bab-sillon';
import { SCENARIOS } from '../src/scenarios';
import type { Scenario } from '../src/engine/types';

let ok = 0;
let ko = 0;
const verifier = (nom: string, cond: boolean, detail = '') => {
  if (cond) ok++;
  else ko++;
  console.log(`${cond ? 'PASS' : 'FAIL'} — ${nom}${!cond && detail ? `\n       ${detail}` : ''}`);
};
const scenario = (id: string): Scenario => SCENARIOS.find((s) => s.id === id)!;
const garde = { numero: '99999', nature: 'travaux' as const, designation: 'garde', entree: 'CASA-V1', heureEntree: 5000, destination: 'KEN-V1', passage: 6000, vmax: 60, longueur: 50 };
const nouveau = (s: Partial<Scenario>) =>
  new Simulation(babSillon, { ...scenario('lecon-1'), guide: undefined, evenements: [], duree: 6000, ...s, trains: [...(s.trains ?? []), garde] } as Scenario);
const avancer = (sim: Simulation, secondes: number, chaque?: (sim: Simulation) => void) => {
  sim.enMarche = true;
  for (let t = 0; t < secondes && !sim.vue().termine; t++) {
    sim.avancer(1);
    chaque?.(sim);
  }
};
const fautes = (sim: Simulation) => sim.vue().fautes;
const critiques = (sim: Simulation) => fautes(sim).filter((f) => f.gravite === 'critique');
const resume = (sim: Simulation) => fautes(sim).map((f) => `[${f.gravite}] ${f.libelle}`).join(' | ');

import { pilote } from './pilote';
import { dynamique, geometrie, tangente, TANGENTES, analyser, COURSE_MM, enclenchementDe, mecaInitiale, permis, regler, sequence, signalOuvrable, type Config, type Meca, type Phase } from '../src/ui/adv/catalogue';
// ===========================================================================
console.log('\n— Tableau des itinéraires —');
{
  const sim = nouveau({});
  verifier('32 itinéraires générés depuis la géométrie', sim.reseau.itineraires.length === 32, String(sim.reseau.itineraires.length));
  const it = sim.reseau.itineraire.get('C13-1')!;
  verifier('C13→C33 : aiguilles 103 et 102 directes, flanc 104/101', it.aiguilles.map((a) => a.id).join() === '103,102' && it.flanc.map((f) => f.id).sort().join() === '101,104');
  verifier('C11→C33 incompatible avec C13→C33', sim.reseau.itineraire.get('C11-2')!.incompatibles.includes('C13-1'));
  verifier('C11→C31 compatible avec C15→C35', !sim.reseau.itineraire.get('C11-1')!.incompatibles.includes('C15-1'));
}

console.log('\n— Marche normale (leçon 1) —');
{
  const sim = new Simulation(babSillon, scenario('lecon-1'));
  verifier('C13 fermé au repos — carré', sim.indication('C13').nom === 'Carré fermé');
  verifier('S3 à l’avertissement (C13 fermé)', sim.indication('S3').nom === 'Avertissement');
  verifier('formation C13→C33', sim.formerItineraire('C13-1').ok);
  verifier('C13 à l’avertissement (C33 fermé)', sim.indication('C13').nom === 'Avertissement', sim.indication('C13').nom);
  verifier('aiguille 103 enclenchée', sim.vue().aiguilles['103'].enclenchee);
  verifier('manœuvre de 103 refusée', !sim.manoeuvrerAiguille('103').ok);
  verifier('aiguille 104 enclenchée (flanc)', sim.vue().aiguilles['104'].enclenchee);
  verifier('formation C33→V2 Kénitra', sim.formerItineraire('C33-1').ok);
  verifier('C13 voie libre', sim.indication('C13').nom === 'Voie libre', sim.indication('C13').nom);
  let fermeApresPassage = false;
  let aQuai = false;
  avancer(sim, 900, (s) => {
    if (s.trainPasse('1301', 'V2@1500') && !s.trainSorti('1301') && s.indication('C13').vitesseImposee === 0) fermeApresPassage = true;
    if (s.vue().trains.some((t) => t.etat === 'en_station')) aQuai = true;
  });
  verifier('fermeture automatique de C13 au passage', fermeApresPassage);
  verifier('arrêt à quai', aQuai);
  verifier('train sorti vers Kénitra', sim.trainSorti('1301'));
  verifier('itinéraires libérés (transit souple)', sim.vue().formes.length === 0, JSON.stringify(sim.vue().formes));
  verifier('aucune faute', fautes(sim).length === 0, resume(sim));
}

console.log('\n— Signalisation déviée (leçon 2) —');
{
  const sim = new Simulation(babSillon, scenario('lecon-2'));
  sim.formerItineraire('C11-2');
  avancer(sim, 6);
  sim.enMarche = false;
  verifier('C11 : rappel 30 + avertissement', sim.indication('C11').nom === 'Rappel 30 + avertissement', sim.indication('C11').nom);
  verifier('S1 : ralentissement 30', sim.indication('S1').nom === 'Ralentissement 30', sim.indication('S1').nom);
  sim.formerItineraire('C33-2');
  avancer(sim, 6);
  sim.enMarche = false;
  verifier('C33 : rappel 30', sim.indication('C33').nom === 'Rappel 30', sim.indication('C33').nom);
  let vmaxDiag = 0;
  avancer(sim, 900, (s) => {
    const t = s.vue().trains[0];
    if (t && t.corps.some((c) => c.zone === 'X1' || c.zone === 'X4')) vmaxDiag = Math.max(vmaxDiag, t.vitesse);
  });
  verifier('vitesse sur les communications ≤ 30 km/h', vmaxDiag > 0 && vmaxDiag <= 30.5, vmaxDiag.toFixed(1));
  verifier('train sorti par V1 côté Kénitra', sim.trainSorti('1103') && fautes(sim).length === 0, resume(sim));
}

console.log('\n— Incompatibilités et sens contraires —');
{
  const sim = nouveau({ trains: [{ numero: '2304', nature: 'voyageurs', designation: 'x', entree: 'KEN-V2', heureEntree: 60, destination: 'CASA-V2', vmax: 140, longueur: 200 }] });
  sim.formerItineraire('C11-2');
  const r = sim.formerItineraire('C13-1');
  verifier('C13→C33 refusé, incompatible', !r.ok && r.message.includes('Incompatible'), r.message);
  avancer(sim, 5);
  sim.enMarche = false;
  const r2 = sim.formerItineraire('C33-1');
  verifier('sortie vers V2 Kénitra refusée : train annoncé en sens contraire', !r2.ok && r2.message.includes('Sens contraire'), r2.message);
}

console.log('\n— Enclenchement d’approche —');
{
  const sim = nouveau({ trains: [{ numero: '1301', nature: 'voyageurs', designation: 'x', entree: 'CASA-V2', heureEntree: 0, destination: 'KEN-V2', arret: { duree: 60, depart: 300 }, vmax: 140, longueur: 200 }] });
  sim.formerItineraire('C13-1');
  avancer(sim, 3);
  const r = sim.detruireItineraire('C13-1');
  verifier('destruction temporisée (train en zone d’approche)', r.ok && sim.vue().formes[0]?.destruction !== null, r.message);
  verifier('C13 refermé immédiatement', sim.indication('C13').vitesseImposee === 0);
}

console.log('\n— Fermeture devant un train (temps moral) —');
{
  const sim = nouveau({ trains: [{ numero: '1307', nature: 'voyageurs', designation: 'x', entree: 'CASA-V2', heureEntree: 0, destination: 'KEN-V2', passage: 200, vmax: 160, longueur: 250 }] });
  sim.formerItineraire('C13-1');
  sim.formerItineraire('C33-1');
  avancer(sim, 34);
  sim.detruireItineraire('C13-1');
  avancer(sim, 60);
  verifier('faute critique : signal fermé à distance insuffisante', critiques(sim).some((f) => f.reference.includes('206')), resume(sim));
}

console.log('\n— Raté d’ouverture : PPCA et bulletins —');
for (const [cas, actions, attendu] of [
  ['procédure correcte', ['ppca', 'cba'], 'aucune critique'],
  ['sans PPCA', ['cba'], 'critique'],
  ['mauvais bulletin (363 C en B.A.L.)', ['ppca', '363c'], 'faute'],
] as const) {
  const sim = new Simulation(babSillon, { ...scenario('lecon-3'), guide: undefined });
  sim.formerItineraire('C15-1');
  sim.formerItineraire('C35-1');
  let msg: string | null = null;
  avancer(sim, 600, (s) => {
    const m = s.vue().messages.find((x) => x.signal === 'C15' && !x.traite);
    if (m && !msg) {
      msg = m.id;
      if ((actions as readonly string[]).includes('ppca')) s.verifierPPCA('C15');
      const b = (actions as readonly string[]).includes('cba') ? 'bulletin_cba' : 'bulletin_363c';
      s.repondre(m.id, b);
      s.inscrireCarnet();
      s.aviser('signalisation');
    }
  });
  const c = critiques(sim).length;
  const f = fautes(sim).filter((x) => x.gravite === 'faute').length;
  const bon = attendu === 'aucune critique' ? c === 0 && f === 0 : attendu === 'critique' ? c > 0 : c === 0 && f > 0;
  verifier(`raté d’ouverture — ${cas}`, bon && sim.trainSorti('50105'), resume(sim));
}

console.log('\n— Aiguille sans contrôle (moteur) —');
{
  const sim = nouveau({
    trains: [{ numero: '1301', nature: 'voyageurs', designation: 'x', entree: 'CASA-V2', heureEntree: 120, destination: 'KEN-V2', arret: { duree: 60, depart: 400 }, vmax: 140, longueur: 200 }],
    evenements: [{ t: 10, type: 'aiguille_derangement', aiguille: '102', cause: 'moteur' }],
  });
  avancer(sim, 12);
  verifier('102 sans contrôle', !sim.vue().aiguilles['102'].controle);
  sim.formerItineraire('C13-1');
  verifier('C13 reste fermé (contrôle impératif d’aiguille)', sim.indication('C13').vitesseImposee === 0);
  sim.detruireItineraire('C13-1');
  sim.manoeuvreALaMain('102', 'directe');
  sim.inscrireCarnet();
  sim.aviser('signalisation');
  avancer(sim, 95);
  verifier('102 manœuvrée à la main : contrôle rétabli', sim.vue().aiguilles['102'].controle);
  sim.formerItineraire('C13-1');
  sim.formerItineraire('C33-1');
  verifier('C13 s’ouvre normalement', sim.indication('C13').vitesseImposee !== 0, sim.indication('C13').nom);
  avancer(sim, 900);
  verifier('train passé, aucune faute', sim.trainSorti('1301') && fautes(sim).length === 0, resume(sim));
  avancer(sim, 400);
  verifier('dérangement relevé par l’agent', sim.vue().derangements.every((d) => d.releve), JSON.stringify(sim.vue().derangements));
}

console.log('\n— Aiguille en dérangement (l’aiguille elle-même) —');
for (const [cas, boulon] of [['avec boulon de calage', true], ['sans boulon de calage', false]] as const) {
  const sim = nouveau({
    trains: [{ numero: '50105', nature: 'fret', designation: 'x', entree: 'CASA-V4', heureEntree: 200, destination: 'KEN-V4', passage: 900, vmax: 80, longueur: 500 }],
    evenements: [{ t: 5, type: 'aiguille_derangement', aiguille: '104', cause: 'aiguille' }],
  });
  avancer(sim, 10);
  sim.inscrireCarnet();
  sim.aviser('signalisation');
  sim.aviser('voie');
  sim.examinerAiguille('104');
  avancer(sim, 65);
  if (boulon) sim.poserBoulonCalage('104', 'directe');
  avancer(sim, 95);
  sim.formerItineraire('C15-1');
  sim.formerItineraire('C35-1');
  avancer(sim, 900, (s) => {
    const m = s.vue().messages.find((x) => x.signal === 'C15' && !x.traite);
    if (m) {
      s.verifierPPCA('C15');
      s.repondre(m.id, 'ordre_verbal_au_pas');
    }
  });
  if (boulon) verifier(`104 — ${cas} : passage au pas sans faute`, sim.trainSorti('50105') && critiques(sim).length === 0, resume(sim));
  else verifier(`104 — ${cas} : déraillement, faute critique`, critiques(sim).some((f) => f.libelle.includes('Déraillement') || f.libelle.includes('PPCA')), resume(sim));
}

console.log('\n— Talonnage —');
{
  const sim = nouveau({ trains: [{ numero: '2304', nature: 'voyageurs', designation: 'x', entree: 'KEN-V2', heureEntree: 0, destination: 'CASA-V2', passage: 400, vmax: 140, longueur: 200 }] });
  sim.manoeuvrerAiguille('201');
  avancer(sim, 8);
  sim.enMarche = false;
  sim.formerItineraire('C24-1');
  verifier('formation C24→C44 remet 201 en directe', sim.vue().aiguilles['201'].position === 'directe' || sim.vue().aiguilles['201'].mouvement);
  const sim2 = nouveau({ trains: [{ numero: '2304', nature: 'voyageurs', designation: 'x', entree: 'KEN-V2', heureEntree: 0, destination: 'CASA-V2', passage: 400, vmax: 140, longueur: 200 }] });
  sim2.manoeuvrerAiguille('204');
  avancer(sim2, 8);
  // L'agent remet un bulletin sans PPCA ; le train prend 204 en pointe vers X5.
  avancer(sim2, 300, (s) => {
    const m = s.vue().messages.find((x) => x.signal === 'C24' && !x.traite);
    if (m) s.repondre(m.id, 'bulletin_cba');
  });
  verifier('bulletin sans PPCA avec aiguille mal disposée : faute critique', critiques(sim2).length > 0, resume(sim2));
}

console.log('\n— Zone occupée à tort, annulateur de verrou —');
for (const [cas, verifie] of [['annulateur après confirmation', true], ['annulateur sans vérification', false]] as const) {
  const sim = nouveau({
    trains: [{ numero: '1301', nature: 'voyageurs', designation: 'x', entree: 'CASA-V2', heureEntree: 0, destination: 'KEN-V2', passage: 300, vmax: 140, longueur: 200 }],
    evenements: [{ t: 200, type: 'zone_occupee_a_tort', zone: 'V2:1500' }],
  });
  sim.formerItineraire('C13-1');
  sim.formerItineraire('C33-1');
  avancer(sim, 210);
  verifier(`(${cas}) zone signalée occupée`, sim.vue().occupation['V2:1500']);
  const r = sim.formerItineraire('C13-2');
  verifier(`(${cas}) 103 immobilisée : itinéraire vers V4 refusé`, !r.ok && r.message.includes('zone isolée'), r.message);
  sim.inscrireCarnet();
  sim.aviser('signalisation');
  sim.aviser('voie');
  if (verifie) {
    sim.confirmerTrainComplet('V2:1500');
    avancer(sim, 50);
  }
  sim.annulerVerrou('103');
  const r2 = sim.formerItineraire('C13-2');
  verifier(`(${cas}) itinéraire formé après annulation`, r2.ok, r2.message);
  if (verifie) verifier('aucune faute critique', critiques(sim).length === 0, resume(sim));
  else verifier('faute critique (art. 310-312)', critiques(sim).some((f) => f.reference.includes('310')), resume(sim));
}

console.log('\n— Voie unique (leçon 4 jouée par le pilote) —');
{
  const sim = new Simulation(babSillon, { ...scenario('lecon-4'), guide: undefined });
  avancer(sim, 2100, pilote);
  verifier('2201 expédié vers Gare B', sim.trainSorti('2201'));
  verifier('2202 reçu puis expédié', sim.trainSorti('2202'));
  verifier('aucune faute', fautes(sim).length === 0, resume(sim));
}
{
  const sim = nouveau({ trains: [{ numero: '2201', nature: 'voyageurs', designation: 'x', entree: 'CASA-V4', heureEntree: 0, destination: 'GARE-B', passage: 200, vmax: 140, longueur: 200 }] });
  sim.formerItineraire('C15-1');
  sim.formerItineraire('C35-2');
  verifier('C35 fermé sans voie libre de Gare B', sim.indication('C35').vitesseImposee === 0);
  sim.demanderVoieLibre();
  avancer(sim, 45);
  verifier('C35 ouvert après la voie libre', sim.indication('C35').vitesseImposee !== 0, sim.indication('C35').nom);
  verifier('C35 : rappel 60 (aiguille 205 déviée)', sim.indication('C35').nom === 'Rappel 60', sim.indication('C35').nom);
}

console.log('\n— Scénarios évalués joués par le pilote —');
for (const id of ['ex-pointe', 'ex-vu']) {
  const sc = scenario(id);
  const sim = new Simulation(babSillon, sc);
  avancer(sim, sc.duree + 10, (s) => {
    pilote(s);
    for (const m of s.vue().messages) {
      if (m.traite || !m.signal || s.scenario.evenements.length === 0) continue;
      s.verifierPPCA(m.signal);
      s.inscrireCarnet();
      s.aviser('signalisation');
      s.repondre(m.id, m.signal === 'C35' ? 'bulletin_363c' : 'bulletin_cba');
    }
  });
  const b = sim.bilan();
  const sortis = b.ponctualite.filter((p) => p.sorti && p.numero !== '99999').length;
  verifier(`${id} : ${sortis}/${sc.trains.length} trains acheminés, aucune faute critique`, sortis === sc.trains.length && !b.fautes.some((f) => f.gravite === 'critique'), resume(sim) + ' | ' + JSON.stringify(b.ponctualite));
}

console.log('\n— Appareil de voie : verrous et contrôleurs —');
{
  const joue = (c: Config, m: Meca, phases: Phase[], jusque = Infinity) => {
    // Applique les phases en entier (ou jusqu'à la fraction donnée de la dernière visitée).
    let i = 0;
    for (const ph of phases) {
      for (const [v, [, b]] of Object.entries(ph.effets) as [keyof Meca, [number, number]][]) (m as unknown as Record<string, number>)[v] = b;
      if (++i >= jusque) break;
    }
    return analyser(c, m);
  };
  const vcc: Config = { commande: 'moteur', verrou: 'vcc', controleur: 'vcc1980', talon: 'non' };
  const m = mecaInitiale(vcc);
  const a0 = analyser(vcc, m);
  verifier('Lame gauche appliquée = aiguille à droite, voie directe (livret § 32.1)', a0.position === 'à droite' && a0.appliquee === 'G' && a0.controle === true);
  const ph = sequence(vcc, m);
  verifier('VCC : manœuvre en trois temps', ph.length === 3 && ph[0].nom.startsWith('1er temps') && ph[2].nom.startsWith('3e temps'));
  const a1 = joue(vcc, m, ph, 1);
  verifier('VCC : après le 1er temps (C levés), plus de contrôle', a1.controle === false && a1.appliquee === 'G');
  const m2 = { ...m, s: 1, cG: 1, cD: 1, cmd: 0.8 };
  const a2 = analyser(vcc, m2);
  verifier('VCC : appliquée mais non verrouillée → aucun contrôle (§ 32.5)', a2.appliquee === 'D' && a2.controle === false
    && !a2.contacts.find((k) => k.nom === 'D — application')!.etabli && a2.vitessePointe.startsWith('Non verrouillée'));
  const a3 = joue(vcc, m, ph);
  verifier('VCC : fin du 3e temps → aiguille à gauche, verrouillée, contrôle obtenu', a3.position === 'à gauche' && a3.controle === true && a3.tenue.some((t) => t.includes('lame droite verrouillée')));

  const pv: Config = { commande: 'levier-l', verrou: 'aucun', controleur: 'paulve', talon: 'non' };
  const at = (ecartD: number) => analyser(pv, { ...mecaInitiale(pv), s: 1 - ecartD / COURSE_MM });
  verifier('Paulvé : contacts d’application établis à 5 mm, coupés à 7 mm', at(5).contacts.find((k) => k.nom.startsWith('ED') && k.nom.includes('1-2'))!.etabli
    && !at(7).contacts.find((k) => k.nom.startsWith('ED') && k.nom.includes('1-2'))!.etabli);
  verifier('Paulvé : contacts d’ouverture établis au-delà de 72–75 mm seulement', !at(70).contacts.find((k) => k.nom.startsWith('ED') && k.nom.includes('3-4'))!.etabli
    && at(76).contacts.find((k) => k.nom.startsWith('ED') && k.nom.includes('3-4'))!.etabli);
  verifier('Sans verrou : 40 km/h au plus en pointe', at(115).vitessePointe.includes('40 km/h'));

  const vt: Config = { commande: 'levier-i', verrou: 'tringle1960', controleur: 'c1949', talon: 'non' };
  const mv = mecaInitiale(vt);
  verifier('Verrou de tringle lancé → contrôleur 1949 établi', analyser(vt, mv).controle === true);
  verifier('Languette à 35 mm (moins de 40) → circuits ouverts', analyser(vt, { ...mv, lang: 0.5 }).controle === false);

  const r1 = regler(vcc, 'commande', 'saxby');
  verifier('Choisir le levier Saxby impose une aiguille TR sans verrou', r1.config.verrou === 'aucun' && r1.config.talon === 'TR' && permis(r1.config));
  const r2 = regler(vcc, 'controleur', 'c1949');
  verifier('Choisir le contrôleur 1949 impose le verrou de tringle', r2.config.verrou === 'tringle1960' && permis(r2.config));
  const r3 = regler(pv, 'verrou', 'vcc');
  verifier('VCC : commande par moteur ou levier à crans + transmission rigide seulement (§ 32.2)', ['moteur', 'levier-i'].includes(r3.config.commande) && r3.config.controleur === 'vcc1980');
  const ma = mecaInitiale({ commande: 'levier-i', verrou: 'attaque1950', controleur: 'paulve', talon: 'non' });
  const pha = sequence({ commande: 'levier-i', verrou: 'attaque1950', controleur: 'paulve', talon: 'non' }, ma);
  verifier('Attaque 1950 : décalage, translation, calage', pha.length === 3 && pha[0].effets.calD?.[1] === 0 && pha[2].effets.calG?.[1] === 1);
  verifier('Enclenchement : toc au poste mécanique, serrure S à pied d’œuvre, coupure électrique sur moteur',
    enclenchementDe({ ...vcc, commande: 'levier-i' }).type === 'toc' && enclenchementDe(pv).type === 'serrure' && enclenchementDe(vcc).type === 'electrique');
  verifier('Signal ouvrable seulement aiguille contrôlée, sans boulon',
    signalOuvrable(vcc, mecaInitiale(vcc), false) === null && signalOuvrable(vcc, { ...mecaInitiale(vcc), s: 0.5 }, false) !== null
    && signalOuvrable(vcc, { ...mecaInitiale(vcc), cG: 1 }, false) !== null && signalOuvrable(vcc, mecaInitiale(vcc), true) !== null);
  // Tangente et voie déviée
  const g11 = geometrie(0.11);
  verifier('tg 0,11 : α ≈ 6,28°, R théorique ≈ 239 m, cœur à ≈ 26 m de la pointe', Math.abs(g11.alphaDeg - 6.28) < 0.02 && Math.abs(g11.R - 239) < 2 && Math.abs(g11.L - 26.1) < 0.3);
  verifier('Plus la tangente est petite, plus le rayon est grand', TANGENTES.every((t, i) => i === 0 || geometrie(t.tg).R > geometrie(TANGENTES[i - 1].tg).R));
  verifier('À la vitesse limite, chaque tangente passe normalement (γ ≤ 0,7 m/s²)', TANGENTES.every((t) => dynamique(t, t.vDeviee).niveau === 'normal' && dynamique(t, t.vDeviee).gamma <= 0.71));
  const t11 = tangente('0.11');
  verifier('tg 0,11 : 60 km/h = efforts très élevés, 80 km/h = déraillement, 130 km/h = renversement',
    dynamique(t11, 60).niveau === 'risque' && dynamique(t11, 80).niveau === 'deraillement' && dynamique(t11, 130).niveau === 'renversement');
  verifier('tg 0,05 à 160 km/h : pas de déraillement dans le modèle, mais excès', ['inconfort', 'risque'].includes(dynamique(tangente('0.05'), 160).niveau));
}

console.log(`\n${ok} pass, ${ko} fail`);
process.exit(ko > 0 ? 1 : 0);
