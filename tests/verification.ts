import { Simulation } from '../src/engine/Simulation.ts';
import { gareModele, scenarioModele } from '../src/gares/gare-modele-casa-kenitra.ts';

const sim = new Simulation(gareModele, scenarioModele);
let ok = 0, ko = 0;
const t = (nom: string, cond: boolean) => { cond ? ok++ : ko++; console.log((cond ? 'PASS' : 'FAIL') + ' — ' + nom); };

// 1. Au repos, tous les signaux sont fermés.
let v = sim.vue();
t('C101 fermé au repos', v.indications['C101'].vitesseImposee === 0);
t('C101 présente le carré (œilleton éteint)', v.indications['C101'].nom === 'Carré fermé');

// 2. Établir IT-1 ouvre C101.
t('IT-1 établi', sim.etablirItineraire('IT-1').ok === true);
v = sim.vue();
t('C101 ouvert après itinéraire', v.indications['C101'].vitesseImposee !== 0);

// 3. Incompatibilité.
const r2 = sim.etablirItineraire('IT-2');
t('IT-2 refusé (incompatible)', r2.ok === false);
if (!r2.ok) console.log('      motif : ' + r2.motif);

// 4. Aiguille immobilisée.
const r3 = sim.manoeuvrerAppareil('AIG-101', 'deviee');
t('AIG-101 immobilisée par IT-1', r3.ok === false);
if (!r3.ok) console.log('      motif : ' + r3.motif);

// 5. IT-4 compatible avec IT-1.
t('IT-4 accepté (compatible)', sim.etablirItineraire('IT-4').ok === true);

// 6. Rappel 30 en déviation : détruire IT-1, établir IT-3 (déviée, 30 km/h).
sim.annulerItineraire('IT-1');
t('IT-3 établi (voie déviée)', sim.etablirItineraire('IT-3').ok === true);
v = sim.vue();
t('C101 présente un rappel 30', v.indications['C101'].nom.startsWith('Rappel 30'));
t('Rappel 30 impose 30 km/h', v.indications['C101'].vitesseImposee === 30);

// 7. Les trains circulent et sortent (itinéraires directs établis).
sim.annulerItineraire('IT-3');
sim.enMarche = true;
// Un agent présent rétablit les itinéraires au fur et à mesure.
for (let i = 0; i < 20000; i++) {
  for (const it of gareModele.itineraires) sim.etablirItineraire(it.id);
  sim.avancer(1);
}
v = sim.vue();
t('horloge avancée', v.horloge > scenarioModele.heureDebut);
const sorties = v.journal.filter((e) => e.message.includes('sorti')).length;
console.log('      trains sortis : ' + sorties + ' / ' + scenarioModele.trains.length);
t('au moins un train a circulé et est sorti', sorties >= 1);

console.log('\n' + ok + ' pass, ' + ko + ' fail');
process.exit(ko > 0 ? 1 : 0);
