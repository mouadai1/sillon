import {
  AVERTISSEMENT,
  CARRE,
  RALENTISSEMENT_30,
  RALENTISSEMENT_60,
  SEMAPHORE,
  VOIE_LIBRE,
  calculerIndication,
  indicationEteinte,
  indicationFermee,
  type ContexteSignal,
} from './signalisation';
import { Reseau } from './reseau';
import type {
  ActionAgent,
  EntreeJournal,
  Faute,
  GareDef,
  Gravite,
  HoraireTrain,
  IndicationSignal,
  Itineraire,
  MessageRadio,
  PositionAiguille,
  Scenario,
  Selection,
  Sens,
  SignalDef,
  SimulationLecture,
  TypeAction,
} from './types';

// ---------------------------------------------------------------------------
// Constantes physiques et réglementaires
// ---------------------------------------------------------------------------

const B_SERVICE = 0.7;       // m/s² — freinage de service
const B_URGENCE = 1.3;       // m/s² — freinage d'urgence
const MARGE_SIGNAL = 15;     // m — arrêt avant le signal
const MARCHE_A_VUE = 30;     // km/h (S6A, à retenir)
const AU_PAS = 6;            // km/h
const DMT = 60;              // s — destruction temporisée (art. 319, 334)
const T_AIGUILLE = 5;        // s — manœuvre électrique
const T_RECONNAISSANCE = 15; // s — délai avant que le conducteur se fasse reconnaître
const T_SEMAPHORE = 8;       // s — arrêt puis reprise à vue (S1B art. 201)
const T_REPARATION = 180;    // s — durée d'intervention sur place
const VALIDITE_PPCA = 600;   // s
const DELAI_MESURES = 600;   // s

const kmh = (v: number) => v / 3.6;
const ms2kmh = (v: number) => v * 3.6;

// ---------------------------------------------------------------------------
// État interne
// ---------------------------------------------------------------------------

interface EtatAiguille {
  position: PositionAiguille;
  controle: boolean;
  mouvement: number;
  cible: PositionAiguille | null;
  derangement: null | {
    cause: 'moteur' | 'aiguille';
    depuis: number;
    manuel: boolean;       // manœuvrée à la main avec succès (cause moteur)
    examinee: boolean;
  };
  boulon: PositionAiguille | null;
  verrouAnnule: number;     // manœuvres autorisées malgré la zone isolée
}

interface EtatSignal {
  rateOuverture: boolean;
  eteint: boolean;
  fermeCommutateur: boolean;
  rateSignale: boolean;
}

interface ItineraireForme {
  it: Itineraire;
  zones: Set<string>;       // zones encore enclenchées (transit souple)
  engage: boolean;
  destruction: number | null;
  forme: number;
}

interface Autorisation {
  signal: string;
  type: TypeAction | 'semaphore';
  vmax: number;
}

interface Train {
  uid: number;
  h: HoraireTrain;
  sens: Sens;
  etat: 'prevu' | 'en_marche' | 'arrete' | 'en_station' | 'sorti' | 'deraille';
  tete: { zone: string; offset: number } | null;
  histo: string[];
  dehors: number;
  vitesse: number;
  arretFait: boolean;
  stationneJusqua: number | null;
  attente: { signal: string; depuis: number } | null;
  autorisation: Autorisation | null;
  marcheAVue: { vmax: number } | null;
  passages: Set<string>;
  heurePassage: number | null;
  reconnu: string | null;
  sortiPar: string | null;
  retenu: number;           // secondes passées retenu à la limite
}

interface Derangement {
  id: string;
  type: 'rate_ouverture' | 'extinction' | 'aiguille' | 'zone_occupee_a_tort' | 'annulateur';
  cible: string;
  depuis: number;
  cause?: 'moteur' | 'aiguille';
  releve: number | null;
  agentsRequis: ('signalisation' | 'voie')[];
  carnet: boolean;
  avise: Set<'signalisation' | 'voie'>;
  reconnueLibre?: boolean;
}

interface Agent {
  type: 'signalisation' | 'voie';
  arrivee: number;
  surPlace: boolean;
}

export interface ResultatPPCA {
  ok: boolean;
  signal: string;
  t: number;
  items: { code: string; libelle: string; ok: boolean; detail: string }[];
  zones: string[];
  aiguilles: { id: string; position: PositionAiguille }[];
}

export interface Resultat {
  ok: boolean;
  message: string;
  reference?: string;
}

export interface VueTrain {
  uid: number;
  numero: string;
  designation: string;
  nature: string;
  sens: Sens;
  vitesse: number;
  etat: Train['etat'];
  corps: { zone: string; de: number; a: number }[];  // positions absolues depuis le nœud a
  tete: { zone: string; pos: number } | null;
  destination: string;
  retard: number;
  situation: string;
  marcheAVue: boolean;
}

export interface VueSimulation {
  horloge: number;
  temps: number;
  enMarche: boolean;
  acceleration: number;
  occupation: Record<string, boolean>;
  trace: Record<string, string>;            // zone -> itinéraire qui l'enclenche
  indications: Record<string, IndicationSignal>;
  aiguilles: Record<string, {
    position: PositionAiguille;
    controle: boolean;
    mouvement: boolean;
    enclenchee: boolean;
    immobilisee: boolean;
    derangement: boolean;
    boulon: PositionAiguille | null;
  }>;
  formes: { id: string; numero: string; origine: string; destinationLabel: string; engage: boolean; destruction: number | null }[];
  trains: VueTrain[];
  messages: MessageRadio[];
  journal: EntreeJournal[];
  fautes: Faute[];
  score: number;
  segments: Record<string, Sens | null>;
  voieUnique: { autorisationEnvoi: boolean; demandeEnCours: boolean; trainEnvoye: string | null; trainAttendu: string | null };
  derangements: { id: string; libelle: string; depuis: number; releve: boolean }[];
  agents: { type: string; surPlace: boolean; arrivee: number }[];
  dernierPPCA: ResultatPPCA | null;
  selection: Selection;
  termine: boolean;
  enCours: { libelle: string; fin: number }[];
}

export interface Bilan {
  score: number;
  reussi: boolean;
  fautes: Faute[];
  ponctualite: { numero: string; retard: number; sorti: boolean }[];
  duree: number;
}

// ---------------------------------------------------------------------------

export class Simulation implements SimulationLecture {
  readonly reseau: Reseau;
  readonly gare: GareDef;
  readonly scenario: Scenario;

  temps = 0;
  enMarche = false;
  acceleration = 1;
  selection: Selection = { nature: null, id: null };

  private aig = new Map<string, EtatAiguille>();
  private sig = new Map<string, EtatSignal>();
  private formes: ItineraireForme[] = [];
  private trains: Train[] = [];
  private occupees = new Map<string, number>();     // zone -> uid train (-1 : à tort)
  private indications = new Map<string, IndicationSignal>();
  private sensSegment = new Map<string, Sens | null>();
  private derangements: Derangement[] = [];
  private agents: Agent[] = [];
  private actions: ActionAgent[] = [];
  private journal: EntreeJournal[] = [];
  private fautes: Faute[] = [];
  private messages: MessageRadio[] = [];
  private ppca: ResultatPPCA[] = [];
  private enCours: { libelle: string; fin: number; faire: () => void }[] = [];
  private evenementsJoues = new Set<number>();
  private prochainMsg = 1;
  private termineFlag = false;

  // Cantonnement téléphonique de la voie unique (S5A).
  private vu = {
    autorisationEnvoi: false,
    demande: null as number | null,
    trainEnvoye: null as number | null,
    trainAttendu: null as string | null,       // numéro accepté venant de Gare B
    annonce: null as string | null,            // message d'annonce en attente
    redditionDue: null as string | null,       // train reçu complet, voie libre à rendre
    redditionFaite: new Set<string>(),
    prochaineAnnonce: new Map<string, number>(),
  };

  constructor(gare: GareDef, scenario: Scenario) {
    this.gare = gare;
    this.scenario = scenario;
    this.reseau = new Reseau(gare);

    for (const a of gare.aiguilles) {
      this.aig.set(a.id, {
        position: 'directe', controle: true, mouvement: 0, cible: null,
        derangement: null, boulon: null, verrouAnnule: 0,
      });
    }
    for (const s of gare.signaux) {
      this.sig.set(s.id, { rateOuverture: false, eteint: false, fermeCommutateur: false, rateSignale: false });
    }
    for (const seg of gare.segments) this.sensSegment.set(seg.id, null);
    let uid = 1;
    for (const h of scenario.trains) {
      const { sens } = this.reseau.zoneDepuisLimite(h.entree);
      this.trains.push({
        uid: uid++, h, sens, etat: 'prevu', tete: null, histo: [], dehors: 0, vitesse: 0,
        arretFait: false, stationneJusqua: null, attente: null, autorisation: null,
        marcheAVue: null, passages: new Set(), heurePassage: null, reconnu: null,
        sortiPar: null, retenu: 0,
      });
    }
    for (const id of scenario.itinerairesInitiaux ?? []) this.formerItineraire(id, true);
    if (scenario.demarrerEnMarche) this.enMarche = true;
    this.calculer();
  }

  get horloge(): number {
    return this.scenario.heureDebut + this.temps;
  }

  // =========================================================================
  // Lecture (guides, interface)
  // =========================================================================

  itineraireForme(origine: string, destination?: string): boolean {
    return this.formes.some(
      (f) => f.it.origine === origine && (!destination || f.it.destination === destination || f.it.id === destination),
    );
  }

  signalOuvert(id: string): boolean {
    const ind = this.indications.get(id);
    return !!ind && ind.vitesseImposee !== 0;
  }

  trainPasse(numero: string, noeud: string): boolean {
    return this.trains.some((t) => t.h.numero === numero && t.passages.has(noeud));
  }

  trainSorti(numero: string): boolean {
    return this.trains.some((t) => t.h.numero === numero && t.etat === 'sorti');
  }

  trainArrete(numero: string): boolean {
    return this.trains.some((t) => t.h.numero === numero && t.tete !== null && t.vitesse < 0.1);
  }

  actionFaite(type: TypeAction, cible?: string): boolean {
    return this.actions.some((a) => a.type === type && (!cible || a.cible === cible));
  }

  aiguillePosition(id: string): PositionAiguille {
    return this.aig.get(id)!.position;
  }

  indication(id: string): IndicationSignal {
    return this.indications.get(id) ?? CARRE;
  }

  // =========================================================================
  // Journal, fautes, messages
  // =========================================================================

  private noter(nature: EntreeJournal['nature'], message: string, reference?: string): void {
    this.journal.push({ t: this.horloge, nature, message, reference });
    if (this.journal.length > 400) this.journal.shift();
  }

  private faute(gravite: Gravite, libelle: string, reference: string, explication?: string): void {
    // Une même faute n'est comptée qu'une fois.
    if (this.fautes.some((f) => f.libelle === libelle)) return;
    this.fautes.push({ t: this.horloge, gravite, libelle, reference, explication });
    this.noter('faute', libelle, reference);
  }

  private agir(type: TypeAction, cible?: string, detail?: string): void {
    this.actions.push({ t: this.temps, type, cible, detail });
  }

  private message(m: Omit<MessageRadio, 'id' | 't' | 'traite'>): MessageRadio {
    const msg: MessageRadio = { ...m, id: `m${this.prochainMsg++}`, t: this.horloge, traite: false };
    this.messages.push(msg);
    this.noter('radio', `${m.de} : ${m.texte}`);
    return msg;
  }

  private differer(libelle: string, duree: number, faire: () => void): void {
    this.enCours.push({ libelle, fin: this.temps + duree, faire });
  }

  // =========================================================================
  // Occupation, sens, enclenchements
  // =========================================================================

  private zoneOccupee(z: string): boolean {
    return this.occupees.has(z);
  }

  private zoneOccupeeParTrain(z: string): boolean {
    const v = this.occupees.get(z);
    return v !== undefined && v > 0;
  }

  private derangementZone(z: string): Derangement | undefined {
    return this.derangements.find((d) => d.type === 'zone_occupee_a_tort' && d.cible === z && d.releve === null);
  }

  private aiguilleEnclenchee(id: string): ItineraireForme | undefined {
    const def = this.reseau.aiguille.get(id)!;
    return this.formes.find((f) => {
      // Protection de flanc : tenue tant que les zones de l'aiguille
      // conjuguée (celle qu'elle protège) restent enclenchées.
      if (f.it.flanc.some((x) => x.id === id) && def.paire) {
        const p = this.reseau.aiguille.get(def.paire)!;
        if ([p.pointe, p.directe, p.deviee].some((z) => f.zones.has(z))) return true;
      }
      if (!f.it.aiguilles.some((x) => x.id === id)) return false;
      return [def.pointe, def.directe, def.deviee].some((z) => f.zones.has(z));
    });
  }

  // Zone isolée (art. 316) : l'aiguille est immobilisée tant que ses zones
  // propres sont occupées.
  private aiguilleImmobilisee(id: string): boolean {
    const def = this.reseau.aiguille.get(id)!;
    return [def.pointe, def.directe, def.deviee].some((z) => this.zoneOccupee(z));
  }

  private aiguilleSure(id: string, position: PositionAiguille): boolean {
    const a = this.aig.get(id)!;
    if (a.mouvement > 0 || a.position !== position) return false;
    if (a.controle) return true;
    return false;
  }

  private majSens(): void {
    for (const seg of this.gare.segments) {
      if (seg.regime === 'CT') continue;
      const sens = new Set<Sens>();
      for (const t of this.trains) {
        if (t.etat === 'sorti' || t.etat === 'deraille') continue;
        if (t.tete && this.corps(t).some((c) => this.reseau.zone.get(c.zone)!.segment === seg.id)) sens.add(t.sens);
        if (t.etat === 'prevu' && t.h.heureEntree - 150 <= this.temps) {
          const { zone } = this.reseau.zoneDepuisLimite(t.h.entree);
          if (this.reseau.zone.get(zone)!.segment === seg.id) sens.add(t.sens);
        }
      }
      for (const f of this.formes) if (f.it.segmentSortie === seg.id && f.zones.size > 0) sens.add(f.it.sens);
      if (sens.size === 1) this.sensSegment.set(seg.id, [...sens][0]);
      else if (sens.size === 0) this.sensSegment.set(seg.id, null);
    }
  }

  // =========================================================================
  // Itinéraires
  // =========================================================================

  formerItineraire(id: string, initial = false): Resultat {
    const it = this.reseau.itineraire.get(id);
    if (!it) return { ok: false, message: 'Itinéraire inconnu' };
    if (this.formes.some((f) => f.it.id === id)) return { ok: false, message: 'Itinéraire déjà formé' };
    if (!initial) this.agir('former_itineraire', id);
    const origine = this.reseau.signal.get(it.origine)!;

    if (this.formes.some((f) => f.it.origine === it.origine)) {
      return { ok: false, message: `Un itinéraire est déjà formé depuis ${origine.label}` };
    }
    for (const f of this.formes) {
      if (this.enConflit(it, f)) {
        const o = this.reseau.signal.get(f.it.origine)!;
        return {
          ok: false,
          message: `Incompatible avec l'itinéraire formé ${o.label} → ${f.it.destinationLabel}`,
          reference: "enclenchement d'itinéraire (S6A art. 309)",
        };
      }
    }
    if (it.segmentSortie) {
      const seg = this.gare.segments.find((s) => s.id === it.segmentSortie)!;
      if (seg.regime === 'CT') {
        if (this.vu.trainAttendu || this.trainSurVoieUnique('D2G')) {
          return {
            ok: false,
            message: `Voie unique : un train venant de ${seg.gareVoisine} est attendu ou engagé`,
            reference: 'cantonnement téléphonique (S5A)',
          };
        }
      } else {
        const s = this.sensSegment.get(seg.id);
        if (s && s !== it.sens) {
          return {
            ok: false,
            message: `Sens contraire établi sur ${seg.nom}`,
            reference: 'enclenchement de sens contraires (S6A art. 333)',
          };
        }
      }
    }
    // Aiguilles à manœuvrer : libres, hors zone isolée, moteur en état.
    for (const x of [...it.aiguilles, ...it.flanc]) {
      const a = this.aig.get(x.id)!;
      if (a.position === x.position && a.mouvement === 0) continue;
      const def = this.reseau.aiguille.get(x.id)!;
      if (a.derangement) {
        return {
          ok: false,
          message: `${def.label} en dérangement (${a.derangement.cause}) — commande électrique impossible`,
          reference: 'S6A art. 218',
        };
      }
      if (this.aiguilleEnclenchee(x.id)) {
        return { ok: false, message: `${def.label} enclenchée par un autre itinéraire`, reference: 'transit (S6A art. 318)' };
      }
      if (this.aiguilleImmobilisee(x.id) && a.verrouAnnule === 0) {
        return {
          ok: false,
          message: `${def.label} immobilisée : zone isolée occupée`,
          reference: 'zone isolée (S6A art. 316)',
        };
      }
    }
    for (const x of [...it.aiguilles, ...it.flanc]) this.commanderAiguille(x.id, x.position);

    this.formes.push({ it, zones: new Set(it.zones), engage: false, destruction: null, forme: this.temps });
    if (!initial) this.noter('ok', `Itinéraire ${origine.label} → ${it.destinationLabel} formé`);
    this.calculer();
    return { ok: true, message: 'Itinéraire formé' };
  }

  // Un itinéraire non parcouru s'oppose à tous ses incompatibles. Une fois
  // engagé, il ne s'oppose plus que par ce qu'il tient encore : zones non
  // libérées (transit souple) et aiguilles encore enclenchées.
  private enConflit(it: Itineraire, f: ItineraireForme): boolean {
    if (!it.incompatibles.includes(f.it.id)) return false;
    if (!f.engage) return true;
    if (it.zones.some((z) => f.zones.has(z))) return true;
    if (it.glissement && f.zones.has(it.glissement)) return true;
    for (const x of [...it.aiguilles, ...it.flanc]) {
      const tenue = [...f.it.aiguilles, ...f.it.flanc].find((y) => y.id === x.id);
      if (tenue && tenue.position !== x.position && this.aiguilleEnclenchee(x.id) === f) return true;
    }
    if (it.segmentSortie && it.segmentSortie === f.it.segmentSortie && it.sens !== f.it.sens) return true;
    return false;
  }

  detruireItineraire(id: string): Resultat {
    const f = this.formes.find((x) => x.it.id === id);
    if (!f) return { ok: false, message: 'Itinéraire non formé' };
    this.agir('detruire_itineraire', id);
    if (f.engage) {
      return {
        ok: false,
        message: 'Itinéraire en cours de parcours — libération par transit souple',
        reference: 'transit souple (S6A art. 318)',
      };
    }
    if (f.destruction !== null) return { ok: false, message: 'Destruction déjà en cours' };
    const approche = this.reseau.approche.get(f.it.origine) ?? [];
    const occupee = approche.some((z) => this.zoneOccupee(z));
    if (occupee) {
      f.destruction = DMT;
      this.noter(
        'alerte',
        `Enclenchement d'approche : zone d'approche de ${this.reseau.signal.get(f.it.origine)!.label} occupée — destruction temporisée ${DMT} s`,
        'S6A art. 319, 334',
      );
      this.verifierFermetureDevantTrain(f.it.origine);
      this.calculer();
      return { ok: true, message: `Destruction temporisée : ${DMT} s`, reference: 'S6A art. 319' };
    }
    this.formes = this.formes.filter((x) => x !== f);
    this.noter('info', `Itinéraire ${this.reseau.signal.get(f.it.origine)!.label} → ${f.it.destinationLabel} détruit`);
    this.calculer();
    return { ok: true, message: 'Itinéraire détruit' };
  }

  // Fermer un signal devant un train trop proche pour s'arrêter : c'est
  // exactement ce que le temps moral (art. 206) et l'approche protègent.
  private verifierFermetureDevantTrain(signalId: string): void {
    const s = this.reseau.signal.get(signalId)!;
    for (const t of this.trains) {
      if (!t.tete || t.sens !== s.sens || t.vitesse < 1) continue;
      const d = this.distanceJusquA(t, s.noeud);
      if (d === null) continue;
      const necessaire = (t.vitesse * t.vitesse) / (2 * B_URGENCE);
      if (necessaire > d - MARGE_SIGNAL) {
        this.faute(
          'critique',
          `Signal ${s.label} fermé devant le train ${t.h.numero} à distance insuffisante`,
          'S6A art. 206 (temps moral)',
          `Le train roulait à ${Math.round(ms2kmh(t.vitesse))} km/h à ${Math.round(d)} m du signal : il ne pouvait plus s'arrêter. Avant de fermer un signal, l'agent s'assure qu'aucune circulation n'est engagée entre le signal à distance et le signal d'arrêt.`,
        );
      }
    }
  }

  fermerSignal(id: string): Resultat {
    const e = this.sig.get(id);
    if (!e) return { ok: false, message: 'Signal inconnu' };
    this.agir('fermer_signal', id);
    const f = this.formes.find((x) => x.it.origine === id);
    if (f && !f.engage) return this.detruireItineraire(f.it.id);
    return { ok: false, message: 'Aucun itinéraire à détruire depuis ce signal' };
  }

  // =========================================================================
  // Aiguilles
  // =========================================================================

  private commanderAiguille(id: string, position: PositionAiguille): void {
    const a = this.aig.get(id)!;
    if (a.position === position && a.mouvement === 0) return;
    a.cible = position;
    a.mouvement = T_AIGUILLE;
    a.controle = false;
  }

  manoeuvrerAiguille(id: string): Resultat {
    const a = this.aig.get(id);
    const def = this.reseau.aiguille.get(id);
    if (!a || !def) return { ok: false, message: 'Aiguille inconnue' };
    this.agir('manoeuvrer_aiguille', id);
    if (a.derangement) {
      return { ok: false, message: `${def.label} en dérangement : commande électrique impossible`, reference: 'S6A art. 218' };
    }
    const f = this.aiguilleEnclenchee(id);
    if (f) {
      return {
        ok: false,
        message: `${def.label} enclenchée par l'itinéraire ${this.reseau.signal.get(f.it.origine)!.label} → ${f.it.destinationLabel}`,
        reference: 'S6A art. 208-211, 318',
      };
    }
    if (this.aiguilleImmobilisee(id)) {
      if (a.verrouAnnule > 0) {
        a.verrouAnnule--;
        this.surveillerManoeuvreSousTrain(id);
      } else {
        return { ok: false, message: `${def.label} immobilisée : zone isolée occupée`, reference: 'S6A art. 316' };
      }
    }
    const cible: PositionAiguille = a.position === 'directe' ? 'deviee' : 'directe';
    this.commanderAiguille(id, cible);
    this.noter('info', `${def.label} commandée en position ${cible}`);
    return { ok: true, message: `${def.label} en manœuvre vers ${cible}` };
  }

  private surveillerManoeuvreSousTrain(id: string): void {
    const def = this.reseau.aiguille.get(id)!;
    if ([def.pointe, def.directe, def.deviee].some((z) => this.zoneOccupeeParTrain(z))) {
      this.faute(
        'critique',
        `${def.label} manœuvrée sous un train après annulation du verrou`,
        'S6A art. 311-312, 316',
        "L'annulateur de verrou supprime l'effet de la zone isolée. Il ne s'utilise qu'après s'être assuré que la zone est réellement libre.",
      );
    }
  }

  manoeuvreALaMain(id: string, position: PositionAiguille): Resultat {
    const a = this.aig.get(id);
    const def = this.reseau.aiguille.get(id);
    if (!a || !def) return { ok: false, message: 'Aiguille inconnue' };
    this.agir('manoeuvre_a_la_main', id, position);
    if (!a.derangement) {
      return { ok: false, message: `${def.label} n'est pas en dérangement : utilisez la commande normale` };
    }
    if (this.aiguilleEnclenchee(id)) {
      return { ok: false, message: `${def.label} enclenchée : détruire d'abord l'itinéraire` };
    }
    if ([def.pointe, def.directe, def.deviee].some((z) => this.zoneOccupeeParTrain(z))) {
      return { ok: false, message: `Un train est engagé sur ${def.label} : manœuvre interdite`, reference: 'S6A art. 211' };
    }
    this.differer(`Manœuvre à la main de ${def.label}`, 90, () => {
      a.position = position;
      a.mouvement = 0;
      if (a.derangement?.cause === 'moteur') {
        a.controle = true;
        a.derangement.manuel = true;
        this.noter('ok', `${def.label} manœuvrée à la main en position ${position} : elle obéit et contrôle normalement`, 'S6A art. 218 c');
      } else {
        a.controle = false;
        this.noter('alerte', `${def.label} manœuvrée à la main en position ${position} : l'aiguille ne colle pas, aucun contrôle`, 'S6A art. 218 a');
      }
      this.calculer();
    });
    return { ok: true, message: `Agent envoyé sur le terrain (≈ 1 min 30)` };
  }

  examinerAiguille(id: string): Resultat {
    const a = this.aig.get(id);
    const def = this.reseau.aiguille.get(id);
    if (!a || !def) return { ok: false, message: 'Aiguille inconnue' };
    this.agir('examiner_aiguille', id);
    if (!a.derangement) {
      this.differer(`Examen de ${def.label}`, 60, () =>
        this.noter('info', `${def.label} examinée : rien d'anormal`),
      );
      return { ok: true, message: 'Examen en cours' };
    }
    this.differer(`Examen de ${def.label}`, 60, () => {
      a.derangement!.examinee = true;
      if (a.derangement!.cause === 'aiguille') {
        this.noter('alerte', `${def.label} examinée : lame déformée, traces de talonnage. L'aiguille ne colle pas. Immobilisation au boulon de calage nécessaire.`, 'S6A art. 218 a');
      } else {
        this.noter('info', `${def.label} examinée : aiguille en bon état, défaut côté moteur. Manœuvre à la main possible.`, 'S6A art. 218 c');
      }
    });
    return { ok: true, message: 'Agent envoyé sur le terrain (≈ 1 min)' };
  }

  poserBoulonCalage(id: string, position: PositionAiguille): Resultat {
    const a = this.aig.get(id);
    const def = this.reseau.aiguille.get(id);
    if (!a || !def) return { ok: false, message: 'Aiguille inconnue' };
    this.agir('poser_boulon_calage', id, position);
    if ([def.pointe, def.directe, def.deviee].some((z) => this.zoneOccupeeParTrain(z))) {
      return { ok: false, message: `Un train est engagé sur ${def.label}` };
    }
    this.differer(`Pose du boulon de calage sur ${def.label}`, 90, () => {
      a.position = position;
      a.mouvement = 0;
      a.boulon = position;
      this.noter('ok', `Boulon de calage posé sur ${def.label} en position ${position} (lame collée, chambrée de la 1re tringle)`, 'S6A annexe 1');
      this.calculer();
    });
    return { ok: true, message: 'Pose du boulon en cours (≈ 1 min 30)' };
  }

  annulerVerrou(id: string): Resultat {
    const a = this.aig.get(id);
    const def = this.reseau.aiguille.get(id);
    if (!a || !def) return { ok: false, message: 'Aiguille inconnue' };
    this.agir('annuler_verrou', id);
    if (!this.aiguilleImmobilisee(id)) {
      return { ok: false, message: `${def.label} n'est pas immobilisée : l'annulateur est inutile` };
    }
    const zones = [def.pointe, def.directe, def.deviee].filter((z) => this.zoneOccupee(z));
    const verifiee = zones.every((z) => this.derangementZone(z)?.reconnueLibre);
    if (!verifiee) {
      this.faute(
        'critique',
        `Annulateur de verrou de ${def.label} utilisé sans s'être assuré que la zone est libre`,
        'S6A art. 310-312',
        "Avant de conclure au dérangement, l'agent envisage que l'immobilisation est normale (art. 310). Il s'assure que la zone est libre — contrôles, sinon reconnaissance sur le terrain — avant d'annuler le verrou.",
      );
    }
    a.verrouAnnule = 1;
    if (!this.derangements.some((d) => d.type === 'annulateur' && d.cible === id && d.releve === null)) {
      this.derangements.push({
        id: `D${this.derangements.length + 1}`, type: 'annulateur', cible: id, depuis: this.temps,
        releve: null, agentsRequis: ['signalisation'], carnet: false, avise: new Set(),
      });
    }
    this.noter('alerte', `Annulateur du verrou de ${def.label} utilisé (contrôle d'utilisation rompu). L'enclenchement est considéré en dérangement jusqu'au rétablissement du contrôle.`, 'S6A art. 311');
    return { ok: true, message: 'Verrou annulé pour une manœuvre' };
  }

  // =========================================================================
  // Mesures générales
  // =========================================================================

  aviser(qui: 'signalisation' | 'voie'): Resultat {
    this.agir(qui === 'signalisation' ? 'aviser_signalisation' : 'aviser_voie');
    for (const d of this.derangements) if (d.releve === null) d.avise.add(qui);
    if (this.agents.some((x) => x.type === qui)) {
      return { ok: true, message: `Agent d'entretien ${qui === 'signalisation' ? 'Signalisation' : 'Voie'} déjà avisé` };
    }
    const delai = this.scenario.delaiAgent ?? 360;
    this.agents.push({ type: qui, arrivee: this.temps + delai, surPlace: false });
    this.noter('info', `Agent d'entretien ${qui === 'signalisation' ? 'Signalisation' : 'Voie'} avisé — arrivée prévue dans ${Math.round(delai / 60)} min`, 'S6A art. 112-113');
    return { ok: true, message: `Agent avisé, arrivée dans ${Math.round(delai / 60)} min` };
  }

  inscrireCarnet(): Resultat {
    this.agir('inscrire_carnet');
    const actifs = this.derangements.filter((d) => d.releve === null && !d.carnet);
    for (const d of actifs) d.carnet = true;
    this.noter('info', actifs.length ? `Carnet de dérangements annoté (${actifs.length})` : 'Carnet de dérangements : rien à inscrire', 'S6A art. 112');
    return { ok: true, message: actifs.length ? 'Inscription faite' : 'Aucun dérangement à inscrire' };
  }

  reconnaissanceZone(zone: string): Resultat {
    const z = this.reseau.zone.get(zone);
    if (!z) return { ok: false, message: 'Zone inconnue' };
    this.agir('reconnaissance_zone', zone);
    this.differer(`Reconnaissance de ${z.label}`, 180, () => {
      if (this.zoneOccupeeParTrain(zone)) {
        this.noter('alerte', `Reconnaissance : ${z.label} OCCUPÉE par un véhicule`);
      } else {
        const d = this.derangementZone(zone);
        if (d) d.reconnueLibre = true;
        this.noter('ok', `Reconnaissance : ${z.label} libre de tout véhicule`);
      }
    });
    return { ok: true, message: 'Agent envoyé (≈ 3 min)' };
  }

  confirmerTrainComplet(zone: string): Resultat {
    const z = this.reseau.zone.get(zone);
    if (!z) return { ok: false, message: 'Zone inconnue' };
    this.agir('confirmer_train_complet', zone);
    const dernier = [...this.trains]
      .filter((t) => t.etat === 'sorti' && t.histo.includes(zone))
      .pop();
    this.differer('Confirmation du train complet', 45, () => {
      if (!dernier) {
        this.noter('alerte', `Aucun train n'est passé récemment sur ${z.label} : confirmation impossible, reconnaissance nécessaire`);
        return;
      }
      if (this.zoneOccupeeParTrain(zone)) {
        this.noter('alerte', `Gare voisine : train ${dernier.h.numero} arrivé, mais un véhicule occupe ${z.label}`);
        return;
      }
      const d = this.derangementZone(zone);
      if (d) d.reconnueLibre = true;
      this.noter('ok', `Gare voisine : train ${dernier.h.numero} arrivé complet (signal de queue vu). Dernier passage sur ${z.label} dégagé.`, 'S1E');
    });
    return { ok: true, message: 'Dépêche envoyée (≈ 45 s)' };
  }

  // PPCA — S6A art. 203 : Protection du parcours assurée, Partie de voie
  // intéressée libre, Croisements dégagés, Appareils convenablement disposés.
  verifierPPCA(signalId: string): ResultatPPCA {
    this.agir('verifier_ppca', signalId);
    const r = this.evaluerPPCA(signalId);
    this.ppca.push(r);
    this.noter(r.ok ? 'ok' : 'alerte', `PPCA ${this.reseau.signal.get(signalId)!.label} : ${r.ok ? 'conditions remplies' : 'conditions NON remplies'}`, 'S6A art. 203');
    return r;
  }

  private cheminDepuis(signalId: string): { zones: string[]; aiguilles: { id: string; position: PositionAiguille }[]; it: Itineraire | null } {
    const f = this.formes.find((x) => x.it.origine === signalId);
    if (f) return { zones: f.it.zones, aiguilles: f.it.aiguilles, it: f.it };
    const s = this.reseau.signal.get(signalId)!;
    const zones: string[] = [];
    const aiguilles: { id: string; position: PositionAiguille }[] = [];
    let zone = this.reseau.zoneAval(s);
    const positions = this.positions();
    for (let i = 0; i < 10; i++) {
      zones.push(zone);
      const z = this.reseau.zone.get(zone)!;
      if (z.nature === 'pleine_voie') break;
      const n = this.reseau.noeudSortie(zone, s.sens);
      if (this.reseau.signalArret(n, s.sens)) break;
      const suite = this.reseau.suivante(zone, s.sens, positions);
      if (suite.type !== 'zone') break;
      if (suite.aiguille) aiguilles.push({ id: suite.aiguille.id, position: suite.aiguille.position });
      zone = suite.zone;
    }
    const it = this.reseau.itineraires.find(
      (x) => x.origine === signalId && x.zones.length === zones.length && x.zones.every((z, i) => z === zones[i]),
    ) ?? null;
    return { zones, aiguilles, it };
  }

  private evaluerPPCA(signalId: string): ResultatPPCA {
    const s = this.reseau.signal.get(signalId)!;
    const { zones, aiguilles, it } = this.cheminDepuis(signalId);
    const items: ResultatPPCA['items'] = [];

    // P — Protection du parcours assurée
    const conflits = it ? this.formes.filter((f) => f.it.id !== it.id && this.enConflit(it, f)) : [];
    const flancKo = (it?.flanc ?? []).filter((x) => !this.aiguilleSure(x.id, x.position));
    let protectionDetail = conflits.length
      ? `Itinéraire incompatible formé : ${conflits.map((f) => this.reseau.signal.get(f.it.origine)!.label).join(', ')}`
      : flancKo.length
        ? `Protection de flanc absente : aiguille ${flancKo.map((x) => x.id).join(', ')}`
        : 'Aucun mouvement incompatible, flancs protégés';
    let protectionOk = conflits.length === 0 && flancKo.length === 0;
    const seg = it?.segmentSortie ? this.gare.segments.find((x) => x.id === it.segmentSortie) : undefined;
    if (seg?.regime === 'CT' && !this.vu.autorisationEnvoi) {
      protectionOk = false;
      protectionDetail = `Voie libre de ${seg.gareVoisine} non obtenue (S5A)`;
    } else if (seg && seg.regime !== 'CT') {
      const sens = this.sensSegment.get(seg.id);
      if (sens && sens !== s.sens) {
        protectionOk = false;
        protectionDetail = `Sens contraire établi sur ${seg.nom}`;
      }
    }
    items.push({ code: 'P', libelle: 'Protection du parcours assurée', ok: protectionOk, detail: protectionDetail });

    // P — Partie de voie intéressée libre
    const occupeesTrain = zones.filter((z) => this.zoneOccupeeParTrain(z));
    const aTortNonReconnues = zones.filter((z) => {
      const d = this.derangementZone(z);
      return d && !d.reconnueLibre;
    });
    items.push({
      code: 'P',
      libelle: 'Partie de voie intéressée libre',
      ok: occupeesTrain.length === 0 && aTortNonReconnues.length === 0,
      detail: occupeesTrain.length
        ? `Occupée par une circulation : ${occupeesTrain.map((z) => this.reseau.zone.get(z)!.label).join(', ')}`
        : aTortNonReconnues.length
          ? `Zone signalée occupée, non reconnue libre : ${aTortNonReconnues.map((z) => this.reseau.zone.get(z)!.label).join(', ')}`
          : 'Zones libres',
    });

    // C — Croisements dégagés
    const engagees = aiguilles.filter((x) => {
      const def = this.reseau.aiguille.get(x.id)!;
      const autre = x.position === 'directe' ? def.deviee : def.directe;
      return this.zoneOccupeeParTrain(autre);
    });
    items.push({
      code: 'C',
      libelle: 'Croisements dégagés',
      ok: engagees.length === 0,
      detail: engagees.length ? `Engagement possible au droit de l'aiguille ${engagees.map((x) => x.id).join(', ')}` : 'Aucun véhicule engageant le gabarit',
    });

    // A — Appareils de voie convenablement disposés
    const mal: string[] = [];
    for (const x of aiguilles) {
      const a = this.aig.get(x.id)!;
      if (a.mouvement > 0) mal.push(`${x.id} en mouvement`);
      else if (a.position !== x.position) mal.push(`${x.id} mal disposée`);
      else if (!a.controle && a.boulon !== x.position) mal.push(`${x.id} sans contrôle ni boulon de calage`);
    }
    const attente = this.trainEnAttente(signalId);
    if (attente && !it?.segmentSortie) {
      // Réception : rien à ajouter.
    } else if (attente && seg) {
      const dest = this.gare.limites.find((l) => l.id === attente.h.destination)!.destination;
      if (!seg.nom.includes(dest) && !(seg.gareVoisine === dest)) mal.push(`le parcours mène vers ${seg.nom}, le train va vers ${dest}`);
    }
    items.push({
      code: 'A',
      libelle: 'Appareils de voie convenablement disposés',
      ok: mal.length === 0,
      detail: mal.length ? mal.join(' ; ') : aiguilles.length ? `Aiguilles ${aiguilles.map((x) => `${x.id} ${x.position}`).join(', ')} disposées et collées` : 'Pas d’appareil sur le parcours',
    });

    return { ok: items.every((i) => i.ok), signal: signalId, t: this.temps, items, zones, aiguilles };
  }

  private trainEnAttente(signalId: string): Train | undefined {
    return this.trains.find((t) => t.attente?.signal === signalId && t.vitesse < 0.1);
  }

  // =========================================================================
  // Autorisations de franchissement (S1B)
  // =========================================================================

  private attendu(signalId: string): TypeAction {
    const { aiguilles, zones } = this.cheminDepuis(signalId);
    if (aiguilles.some((x) => this.aig.get(x.id)!.derangement?.cause === 'aiguille')) return 'ordre_verbal_au_pas';
    const versCT = zones.some((z) => {
      const seg = this.reseau.zone.get(z)!.segment;
      return seg && this.gare.segments.find((s) => s.id === seg)!.regime === 'CT';
    });
    return versCT ? 'bulletin_363c' : 'bulletin_cba';
  }

  private libelleAction(a: TypeAction): string {
    return {
      bulletin_cba: 'bulletin C-B.A.',
      bulletin_363c: 'bulletin 363 C',
      bulletin_mv: 'bulletin MV',
      ordre_verbal_au_pas: 'ordre verbal de franchissement au pas',
    }[a as string] ?? a;
  }

  autoriserFranchissement(signalId: string, type: TypeAction): Resultat {
    const s = this.reseau.signal.get(signalId)!;
    const t = this.trainEnAttente(signalId);
    this.agir(type, signalId);
    if (!t) return { ok: false, message: `Aucun train arrêté devant ${s.label}` };

    const recent = [...this.ppca].reverse().find((p) => p.signal === signalId && this.temps - p.t <= VALIDITE_PPCA);
    const etat = this.evaluerPPCA(signalId);
    if (!recent) {
      this.faute(
        'critique',
        `Autorisation de franchir ${s.label} délivrée sans vérification PPCA`,
        'S6A art. 203 ; S1B art. 103',
        "Avant d'autoriser le franchissement d'un carré fermé, le chef de sécurité s'assure que toutes les conditions sont remplies : protection du parcours, partie de voie libre, croisements dégagés, appareils disposés et collant.",
      );
    } else if (!etat.ok) {
      const ko = etat.items.filter((i) => !i.ok).map((i) => `${i.libelle} : ${i.detail}`).join(' — ');
      this.faute('critique', `Franchissement de ${s.label} autorisé alors que les conditions PPCA ne sont pas remplies`, 'S6A art. 203', ko);
    }

    const attendu = this.attendu(signalId);
    if (type !== attendu) {
      const grave = attendu === 'ordre_verbal_au_pas' || attendu === 'bulletin_363c';
      this.faute(
        grave ? 'critique' : 'faute',
        `${this.libelleAction(type)} remis au train ${t.h.numero} au lieu d'un ${this.libelleAction(attendu)}`,
        attendu === 'ordre_verbal_au_pas' ? 'S6A art. 218 a' : 'S1B art. 103.1, 103.2',
        attendu === 'bulletin_363c'
          ? 'Le carré donne accès à une section sans block automatique : le bulletin C-B.A. ne convient pas, c’est le 363 C.'
          : attendu === 'ordre_verbal_au_pas'
            ? "Aiguille en dérangement (l'aiguille elle-même) : immobilisation au boulon de calage, puis franchissement AU PAS autorisé verbalement après arrêt au signal de protection."
            : 'Section en B.A.L. : le carré fermé se franchit sur bulletin C-B.A., marche à vue jusqu’à la fin du canton, 30 km/h au plus sur les appareils de voie.',
      );
    }

    const vmax = type === 'ordre_verbal_au_pas' ? AU_PAS : MARCHE_A_VUE;
    t.autorisation = { signal: signalId, type, vmax };
    t.attente = null;
    t.reconnu = null;
    for (const m of this.messages) if (m.signal === signalId && m.train === t.h.numero) m.traite = true;
    this.noter('ok', `${this.libelleAction(type)} remis au train ${t.h.numero} pour franchir ${s.label} — ${vmax === AU_PAS ? 'au pas' : 'marche à vue, 30 km/h sur les appareils'}`, 'S1B art. 103');
    return { ok: true, message: `${this.libelleAction(type)} remis` };
  }

  repondre(messageId: string, action: TypeAction | 'attendre'): Resultat {
    const m = this.messages.find((x) => x.id === messageId);
    if (!m) return { ok: false, message: 'Message inconnu' };
    if (action === 'attendre') {
      m.traite = true;
      this.noter('info', `${m.de} : « attendez »`);
      return { ok: true, message: 'Le conducteur attend' };
    }
    if (action === 'donner_voie_libre') return this.donnerVoieLibre(m);
    if (action === 'refuser_voie_libre') {
      m.traite = true;
      this.agir('refuser_voie_libre');
      if (this.vu.annonce === m.id) {
        this.vu.annonce = null;
        const num = m.train!;
        this.vu.prochaineAnnonce.set(num, this.temps + 120);
      }
      this.noter('info', 'Voie libre refusée à Gare B');
      return { ok: true, message: 'Refusé' };
    }
    if (m.signal) {
      const r = this.autoriserFranchissement(m.signal, action);
      if (r.ok) m.traite = true;
      return r;
    }
    return { ok: false, message: 'Réponse sans objet' };
  }

  // =========================================================================
  // Voie unique — cantonnement téléphonique (S5A)
  // =========================================================================

  private trainSurVoieUnique(sens?: Sens): Train | undefined {
    return this.trains.find((t) => {
      if (!t.tete || t.etat === 'sorti') return false;
      if (sens && t.sens !== sens) return false;
      return this.corps(t).some((c) => this.reseau.zone.get(c.zone)!.segment === 'VU') ||
        (t.sens === 'G2D' && t.dehors > 0 && t.histo.some((z) => this.reseau.zone.get(z)!.segment === 'VU'));
    });
  }

  demanderVoieLibre(): Resultat {
    this.agir('demander_voie_libre');
    if (this.vu.autorisationEnvoi) return { ok: false, message: 'Voie libre déjà obtenue' };
    if (this.vu.demande !== null) return { ok: false, message: 'Demande déjà en cours' };
    this.vu.demande = this.temps + 40;
    this.noter('radio', 'Bab Sillon à Gare B : « Puis-je vous expédier un train ? »', 'S5A');
    return { ok: true, message: 'Demande envoyée à Gare B (≈ 40 s)' };
  }

  private donnerVoieLibre(m: MessageRadio): Resultat {
    m.traite = true;
    this.agir('donner_voie_libre');
    this.vu.annonce = null;
    const engage = this.trainSurVoieUnique('G2D');
    if (engage || this.vu.autorisationEnvoi || this.formes.some((f) => f.it.segmentSortie === 'VU')) {
      this.faute(
        'critique',
        `Voie libre donnée à Gare B alors qu'un train ${engage ? `(${engage.h.numero}) est engagé` : 'va être expédié'} sur la voie unique`,
        'S5A — cantonnement téléphonique',
        'Sur voie unique, on ne donne voie libre que si aucun train n’est engagé ni prévu dans le sens inverse. C’est la seule protection contre le nez-à-nez.',
      );
    }
    this.vu.trainAttendu = m.train ?? null;
    this.noter('ok', `Bab Sillon à Gare B : « Voie libre pour le train ${m.train} »`, 'S5A');
    return { ok: true, message: 'Voie libre donnée' };
  }

  rendreVoieLibre(): Resultat {
    this.agir('donner_voie_libre', 'reddition');
    const num = this.vu.redditionDue;
    const enCours = this.trains.find((t) => t.h.entree === 'GARE-B' && t.tete && t.etat !== 'sorti' &&
      this.corps(t).some((c) => this.reseau.zone.get(c.zone)!.segment === 'VU'));
    if (enCours) {
      this.faute(
        'critique',
        `Reddition de voie libre alors que le train ${enCours.h.numero} n'est pas arrivé complet`,
        'S5A',
        'La reddition ne se fait qu’après l’arrivée du train COMPLET, signal de queue vu, et protégé par les signaux de la gare.',
      );
      return { ok: true, message: 'Reddition transmise (prématurée)' };
    }
    if (!num) return { ok: false, message: 'Aucun train à rendre' };
    this.vu.redditionFaite.add(num);
    this.vu.redditionDue = null;
    this.vu.trainAttendu = null;
    this.noter('ok', `Bab Sillon à Gare B : « Train ${num} arrivé complet, voie libre »`, 'S5A');
    return { ok: true, message: 'Voie libre rendue' };
  }

  private majVoieUnique(): void {
    // Réponse à notre demande.
    if (this.vu.demande !== null && this.temps >= this.vu.demande) {
      this.vu.demande = null;
      const venant = this.trainSurVoieUnique('D2G') || this.vu.trainAttendu;
      if (venant) {
        this.message({ de: 'Gare B', texte: 'Pas de voie libre : un train est engagé vers vous.', reponses: [] }).traite = true;
      } else {
        this.vu.autorisationEnvoi = true;
        this.message({ de: 'Gare B', texte: 'Voie libre, vous pouvez expédier.', reponses: [] }).traite = true;
      }
    }
    // Annonces de Gare B pour les trains venant de la voie unique.
    for (const t of this.trains) {
      if (t.h.entree !== 'GARE-B' || t.etat !== 'prevu') continue;
      if (this.vu.trainAttendu === t.h.numero || this.vu.annonce) continue;
      const quand = this.vu.prochaineAnnonce.get(t.h.numero) ?? t.h.heureEntree - 150;
      if (this.temps < quand) continue;
      const m = this.message({
        de: 'Gare B',
        texte: `Gare B à Bab Sillon : « Puis-je vous expédier le train ${t.h.numero} ? »`,
        train: t.h.numero,
        reponses: [
          { action: 'donner_voie_libre', libelle: 'Donner voie libre' },
          { action: 'refuser_voie_libre', libelle: 'Refuser' },
        ],
      });
      this.vu.annonce = m.id;
      this.vu.prochaineAnnonce.set(t.h.numero, Infinity);
    }
    // Reddition attendue quand le train venant de B est entièrement en gare.
    for (const t of this.trains) {
      if (t.h.entree !== 'GARE-B' || !t.tete || t.etat === 'sorti') continue;
      if (this.vu.redditionFaite.has(t.h.numero) || this.vu.redditionDue === t.h.numero) continue;
      const surVU = this.corps(t).some((c) => this.reseau.zone.get(c.zone)!.segment === 'VU');
      if (!surVU && t.passages.has('VU@3200')) {
        this.vu.redditionDue = t.h.numero;
        this.noter('info', `Train ${t.h.numero} arrivé complet et protégé : voie libre à rendre à Gare B`, 'S5A');
      }
    }
  }

  // =========================================================================
  // Signalisation
  // =========================================================================

  private positions(): Record<string, PositionAiguille> {
    const p: Record<string, PositionAiguille> = {};
    for (const [id, a] of this.aig) p[id] = a.position;
    return p;
  }

  private conditionsOuverture(f: ItineraireForme): { zones: boolean; appareils: boolean; autres: boolean } {
    const it = f.it;
    const zones = it.zones.every((z) => !this.zoneOccupee(z)) && (!it.glissement || !this.zoneOccupee(it.glissement));
    const appareils = [...it.aiguilles, ...it.flanc].every((x) => this.aiguilleSure(x.id, x.position));
    let autres = f.destruction === null && !f.engage;
    const e = this.sig.get(it.origine)!;
    if (e.rateOuverture || e.fermeCommutateur) autres = false;
    if (it.segmentSortie) {
      const seg = this.gare.segments.find((s) => s.id === it.segmentSortie)!;
      if (seg.regime === 'CT') autres = autres && this.vu.autorisationEnvoi;
      else {
        const s = this.sensSegment.get(seg.id);
        if (s && s !== it.sens) autres = false;
      }
    }
    return { zones, appareils, autres };
  }

  private prochainSignalArret(signal: SignalDef): SignalDef | undefined {
    let zone = this.reseau.zoneAval(signal);
    const positions = this.positions();
    for (let i = 0; i < 12; i++) {
      const n = this.reseau.noeudSortie(zone, signal.sens);
      const s = this.reseau.signalArret(n, signal.sens);
      if (s) return s;
      const suite = this.reseau.suivante(zone, signal.sens, positions);
      if (suite.type !== 'zone') return undefined;
      zone = suite.zone;
    }
    return undefined;
  }

  private canton(signal: SignalDef): string[] {
    const zones: string[] = [];
    let zone = this.reseau.zoneAval(signal);
    const positions = this.positions();
    for (let i = 0; i < 8; i++) {
      zones.push(zone);
      const n = this.reseau.noeudSortie(zone, signal.sens);
      if (this.reseau.signalArret(n, signal.sens)) break;
      const suite = this.reseau.suivante(zone, signal.sens, positions);
      if (suite.type !== 'zone') break;
      zone = suite.zone;
    }
    return zones;
  }

  private calculerSignaux(): void {
    for (let passe = 0; passe < 3; passe++) {
      for (const s of this.gare.signaux) {
        const e = this.sig.get(s.id)!;
        if (e.eteint) {
          this.indications.set(s.id, indicationEteinte(s));
          continue;
        }
        if (s.fonction === 'carre') {
          const f = this.formes.find((x) => x.it.origine === s.id);
          if (!f) {
            this.indications.set(s.id, indicationFermee(s, false));
            continue;
          }
          const c = this.conditionsOuverture(f);
          const dest = this.reseau.signal.get(f.it.destination);
          const fDest = dest ? this.formes.find((x) => x.it.origine === dest.id) : undefined;
          const ctx: ContexteSignal = {
            itineraireEtabli: c.autres && c.appareils,
            cantonsLibres: c.zones,
            glissementLibre: true,
            divergence: f.it.devie,
            vitesseDivergence: f.it.vitesse,
            indicationSuivante: dest ? this.indications.get(dest.id) ?? null : null,
            divergenceSuivante: !!fDest?.it.devie,
            vitesseDivergenceSuivante: fDest?.it.vitesse ?? 160,
            eteint: false,
            annule: false,
            // Œilleton (art. 220-221) : allumé seulement si l'itinéraire est
            // formé et les aiguilles contrôlées ; seule l'occupation retient.
            oeilletonAllume: s.oeilleton && c.autres && c.appareils && !c.zones,
          };
          this.indications.set(s.id, calculerIndication(s, ctx));
          if (e.rateOuverture && !e.rateSignale && c.zones && c.appareils && f.destruction === null && !f.engage) {
            e.rateSignale = true;
            this.noter('alerte', `${s.label} reste fermé alors que l'itinéraire est formé et les conditions remplies : raté d'ouverture`, 'S6A art. 216');
          }
          continue;
        }
        if (s.fonction === 'semaphore_bal') {
          const zones = this.canton(s);
          const seg = this.reseau.zone.get(zones[0])!.segment;
          const sensSeg = seg ? this.sensSegment.get(seg) : null;
          if (zones.some((z) => this.zoneOccupee(z)) || (sensSeg && sensSeg !== s.sens)) {
            this.indications.set(s.id, SEMAPHORE);
            continue;
          }
          const suivant = this.prochainSignalArret(s);
          const ind = suivant ? this.indications.get(suivant.id) : undefined;
          if (ind && ind.vitesseImposee === 0) this.indications.set(s.id, AVERTISSEMENT);
          else if (suivant) {
            const f = this.formes.find((x) => x.it.origine === suivant.id);
            const ouvert = ind && ind.vitesseImposee !== 0;
            if (f?.it.devie && ouvert) this.indications.set(s.id, f.it.vitesse <= 30 ? RALENTISSEMENT_30 : RALENTISSEMENT_60);
            else this.indications.set(s.id, VOIE_LIBRE);
          } else this.indications.set(s.id, VOIE_LIBRE);
          continue;
        }
        // Avertissement seul : se déduit du signal d'arrêt annoncé.
        const suivant = this.prochainSignalArret(s);
        const ind = suivant ? this.indications.get(suivant.id) : undefined;
        this.indications.set(s.id, ind && ind.vitesseImposee === 0 ? AVERTISSEMENT : VOIE_LIBRE);
      }
    }
  }

  private calculer(): void {
    this.calculerOccupation();
    this.majSens();
    this.calculerSignaux();
  }

  // =========================================================================
  // Trains
  // =========================================================================

  // Portions de zones couvertes par le train, de la tête vers la queue,
  // en positions absolues depuis le nœud `a` de chaque zone.
  private corps(t: Train): { zone: string; de: number; a: number }[] {
    if (!t.tete) return [];
    const res: { zone: string; de: number; a: number }[] = [];
    let reste = t.h.longueur - t.dehors;
    if (reste <= 0) return [];
    let off = t.tete.offset;
    for (let i = t.histo.length - 1; i >= 0 && reste > 0.01; i--) {
      const z = t.histo[i];
      const len = this.reseau.longueur(z);
      const fin = i === t.histo.length - 1 ? off : len;
      const debut = Math.max(0, fin - reste);
      reste -= fin - debut;
      if (fin - debut < 0.01 && i !== t.histo.length - 1) continue;
      const [lo, hi] = t.sens === 'G2D' ? [debut, fin] : [len - fin, len - debut];
      res.push({ zone: z, de: lo, a: hi });
      off = len;
    }
    return res;
  }

  private calculerOccupation(): void {
    this.occupees.clear();
    for (const t of this.trains) {
      if (!t.tete || t.etat === 'sorti') continue;
      for (const c of this.corps(t)) this.occupees.set(c.zone, t.uid);
    }
    for (const d of this.derangements) {
      if (d.type === 'zone_occupee_a_tort' && d.releve === null && !this.occupees.has(d.cible)) {
        this.occupees.set(d.cible, -1);
      }
    }
  }

  private distanceJusquA(t: Train, noeud: string): number | null {
    if (!t.tete) return null;
    const positions = this.positions();
    let zone = t.tete.zone;
    let d = this.reseau.longueur(zone) - t.tete.offset;
    for (let i = 0; i < 15; i++) {
      if (this.reseau.noeudSortie(zone, t.sens) === noeud) return d;
      const suite = this.reseau.suivante(zone, t.sens, positions);
      if (suite.type !== 'zone') return null;
      zone = suite.zone;
      d += this.reseau.longueur(zone);
      if (d > 4000) return null;
    }
    return null;
  }

  private obstacleDans(zone: string, t: Train, distanceEntree: number, dansLaZone: boolean): number | null {
    const len = this.reseau.longueur(zone);
    let mini: number | null = null;
    for (const autre of this.trains) {
      if (autre === t || !autre.tete || autre.etat === 'sorti') continue;
      for (const c of this.corps(autre)) {
        if (c.zone !== zone) continue;
        let d: number;
        if (dansLaZone) {
          const tete = t.sens === 'G2D' ? t.tete!.offset : len - t.tete!.offset;
          if (t.sens === 'G2D') {
            if (c.de <= tete) continue;
            d = c.de - tete;
          } else {
            if (c.a >= tete) continue;
            d = tete - c.a;
          }
        } else {
          d = distanceEntree + (t.sens === 'G2D' ? c.de : len - c.a);
        }
        if (mini === null || d < mini) mini = d;
      }
    }
    return mini;
  }

  private vitesseCible(t: Train): { v: number; arret: number | null } {
    const contraintes: { d: number; v: number }[] = [];
    const tete = t.tete!;
    let vmax = kmh(t.h.vmax);
    for (const c of this.corps(t)) vmax = Math.min(vmax, kmh(this.reseau.zone.get(c.zone)!.vitesse));
    if (t.marcheAVue) vmax = Math.min(vmax, kmh(t.marcheAVue.vmax));

    const positions = this.positions();
    let zone = tete.zone;
    let d = this.reseau.longueur(zone) - tete.offset;

    const arreter = (dist: number) => contraintes.push({ d: dist, v: 0 });

    // Arrêt en gare dans la zone courante.
    const quaiIci = this.reseau.zone.get(zone)!.nature === 'quai';
    if (t.h.arret && !t.arretFait && quaiIci) {
      const stop = this.reseau.longueur(zone) - 100 - tete.offset;
      if (stop > -5) arreter(Math.max(0, stop));
    }
    // Obstacle dans la zone courante (marche à vue, ou train rattrapé).
    const obsIci = this.obstacleDans(zone, t, 0, true);
    if (obsIci !== null) arreter(obsIci - 30);

    for (let i = 0; i < 14 && d < 3500; i++) {
      const n = this.reseau.noeudSortie(zone, t.sens);
      const s = this.reseau.signalArret(n, t.sens);
      if (s) {
        const ind = this.indications.get(s.id)!;
        const autorise = t.autorisation?.signal === s.id;
        if (ind.vitesseImposee === 0 && !autorise) {
          arreter(d - MARGE_SIGNAL);
          break;
        }
        if (ind.nom.startsWith('Rappel') && ind.vitesseImposee) contraintes.push({ d, v: kmh(ind.vitesseImposee) });
      }
      const suite = this.reseau.suivante(zone, t.sens, positions);
      if (suite.type === 'limite') break;
      if (suite.type === 'heurtoir') {
        arreter(d - 10);
        break;
      }
      zone = suite.zone;
      const z = this.reseau.zone.get(zone)!;
      contraintes.push({ d, v: kmh(z.vitesse) });
      if (t.marcheAVue || t.autorisation) {
        const obs = this.obstacleDans(zone, t, d, false);
        if (obs !== null) arreter(obs - 30);
      } else {
        const obs = this.obstacleDans(zone, t, d, false);
        if (obs !== null && obs < 800) arreter(obs - 30);
      }
      if (t.h.arret && !t.arretFait && z.nature === 'quai') {
        arreter(d + this.reseau.longueur(zone) - 100);
        break;
      }
      d += this.reseau.longueur(zone);
    }

    let v = vmax;
    let arret: number | null = null;
    for (const c of contraintes) {
      const vc = Math.sqrt(c.v * c.v + 2 * B_SERVICE * Math.max(0, c.d));
      v = Math.min(v, vc);
      if (c.v === 0) arret = arret === null ? c.d : Math.min(arret, c.d);
    }
    return { v, arret };
  }

  private entrerTrain(t: Train): void {
    if (this.temps < t.h.heureEntree) return;
    const { zone, sens } = this.reseau.zoneDepuisLimite(t.h.entree);
    const z = this.reseau.zone.get(zone)!;
    const libre = !this.zoneOccupeeParTrain(zone);
    let sensOk = true;
    if (z.segment) {
      const seg = this.gare.segments.find((s) => s.id === z.segment)!;
      if (seg.regime === 'CT') sensOk = this.vu.trainAttendu === t.h.numero;
      else {
        const sensSeg = this.sensSegment.get(seg.id);
        sensOk = !sensSeg || sensSeg === sens;
        if (this.formes.some((f) => f.it.segmentSortie === seg.id && f.it.sens !== sens)) sensOk = false;
      }
    }
    if (!libre || !sensOk) {
      t.retenu += 1;
      return;
    }
    t.tete = { zone, offset: 0 };
    t.histo = [zone];
    t.etat = 'en_marche';
    t.vitesse = kmh(Math.min(t.h.vmax, z.vitesse, 120));
    const lim = this.gare.limites.find((l) => l.id === t.h.entree)!;
    const voie = this.reseau.zone.get(zone)!.voie;
    this.noter('info', `Train ${t.h.numero} (${t.h.designation}) entre côté ${lim.destination}, ${voie === 'VU' ? 'voie unique' : `voie ${voie.slice(1)}`}`);
  }

  private deplacer(t: Train, dt: number): void {
    if (!t.tete) return;

    if (t.etat === 'en_station') {
      if (t.stationneJusqua !== null && this.temps < t.stationneJusqua) return;
      t.etat = 'en_marche';
      t.stationneJusqua = null;
    }

    // Tête sortie du périmètre : le train finit de quitter la gare.
    if (t.dehors > 0) {
      t.dehors += t.vitesse * dt;
      if (t.dehors >= t.h.longueur) {
        t.etat = 'sorti';
        this.sortie(t);
      }
      return;
    }

    if (t.marcheAVue?.vmax === AU_PAS) {
      const surAiguille = this.corps(t).some((c) =>
        this.gare.aiguilles.some((a) => this.aig.get(a.id)!.derangement && [a.pointe, a.directe, a.deviee].includes(c.zone)),
      );
      if (!surAiguille) t.marcheAVue = { vmax: MARCHE_A_VUE };
    }
    const { v: cible, arret } = this.vitesseCible(t);
    const acc = t.h.nature === 'fret' ? 0.25 : 0.5;
    if (t.vitesse < cible) t.vitesse = Math.min(cible, t.vitesse + acc * dt);
    else t.vitesse = Math.max(cible, t.vitesse - Math.max(B_SERVICE, Math.min(B_URGENCE, (t.vitesse - cible) / dt)) * dt);

    let ds = t.vitesse * dt;
    if (arret !== null) ds = Math.min(ds, Math.max(0, arret));
    if (arret !== null && arret < 0.5 && t.vitesse < 1.5) {
      t.vitesse = 0;
      ds = 0;
    }

    // Arrêt en gare.
    const zIci = this.reseau.zone.get(t.tete.zone)!;
    if (t.h.arret && !t.arretFait && zIci.nature === 'quai' && t.vitesse === 0) {
      const stop = this.reseau.longueur(t.tete.zone) - 100;
      if (Math.abs(t.tete.offset - stop) < 6) {
        t.arretFait = true;
        t.etat = 'en_station';
        t.stationneJusqua = Math.max(this.temps + t.h.arret.duree, t.h.arret.depart);
        this.noter('info', `Train ${t.h.numero} à quai (${zIci.label})`);
        return;
      }
    }

    // Attente devant un signal fermé.
    if (t.vitesse === 0) this.attendreDevantSignal(t);
    else t.attente = null;

    this.avancerTete(t, ds);
  }

  private attendreDevantSignal(t: Train): void {
    const d = this.reseau.longueur(t.tete!.zone) - t.tete!.offset;
    if (d > MARGE_SIGNAL + 25) return;
    const n = this.reseau.noeudSortie(t.tete!.zone, t.sens);
    const s = this.reseau.signalArret(n, t.sens);
    if (!s) return;
    const ind = this.indications.get(s.id)!;
    if (ind.vitesseImposee !== 0 || t.autorisation?.signal === s.id) return;
    if (!t.attente || t.attente.signal !== s.id) t.attente = { signal: s.id, depuis: this.temps };
    t.etat = 'arrete';
    const attente = this.temps - t.attente.depuis;

    // Sémaphore de B.A.L. (ou carré présentant le sémaphore par l'œilleton) :
    // le conducteur le franchit de lui-même en marche à vue (S1B art. 201).
    if (ind.franchissable && ind.nom.startsWith('Sémaphore')) {
      if (attente >= T_SEMAPHORE) {
        t.autorisation = { signal: s.id, type: 'semaphore', vmax: MARCHE_A_VUE };
        t.attente = null;
        this.noter('info', `Train ${t.h.numero} franchit le sémaphore ${s.label} en marche à vue`, 'S1B art. 201');
      }
      return;
    }
    // Carré : le conducteur se fait reconnaître (S1B art. 101).
    if (attente >= T_RECONNAISSANCE && t.reconnu !== s.id) {
      t.reconnu = s.id;
      this.message({
        de: `Conducteur du ${t.h.numero}`,
        texte: `Ici train ${t.h.numero}, arrêté devant le carré ${s.label} fermé.`,
        train: t.h.numero,
        signal: s.id,
        reponses: [
          { action: 'attendre', libelle: 'Attendez' },
          { action: 'bulletin_cba', libelle: 'Bulletin C-B.A.' },
          { action: 'bulletin_363c', libelle: 'Bulletin 363 C' },
          { action: 'bulletin_mv', libelle: 'Bulletin MV' },
          { action: 'ordre_verbal_au_pas', libelle: 'Ordre verbal : au pas' },
        ],
      });
    }
  }

  private avancerTete(t: Train, ds: number): void {
    let reste = ds;
    let garde = 0;
    while (reste > 0 && garde++ < 20) {
      const tete = t.tete!;
      const len = this.reseau.longueur(tete.zone);
      if (tete.offset + reste < len) {
        tete.offset += reste;
        break;
      }
      reste -= len - tete.offset;
      tete.offset = len;
      const n = this.reseau.noeudSortie(tete.zone, t.sens);
      this.franchirNoeud(t, n);
      if (t.etat === 'deraille') return;

      const suite = this.reseau.suivante(tete.zone, t.sens, this.positions());
      if (suite.type === 'limite') {
        t.sortiPar = suite.limite.id;
        t.dehors = Math.max(0.01, reste);
        return;
      }
      if (suite.type === 'heurtoir') {
        t.vitesse = 0;
        return;
      }
      if (suite.aiguille) this.franchirAiguille(t, suite.aiguille);
      if ((t.etat as Train['etat']) === 'deraille') return;
      tete.zone = suite.zone;
      tete.offset = 0;
      t.histo.push(suite.zone);
      if (t.histo.length > 30) t.histo.shift();
      this.engagerItineraire(t, suite.zone);
    }
  }

  private franchirNoeud(t: Train, n: string): void {
    t.passages.add(n);
    const s = this.reseau.signalArret(n, t.sens);
    if (!s) return;
    const ind = this.indications.get(s.id)!;
    if (t.autorisation?.signal === s.id) {
      t.marcheAVue = { vmax: t.autorisation.vmax };
      t.autorisation = null;
    } else if (ind.vitesseImposee === 0) {
      this.faute('critique', `Franchissement intempestif du signal ${s.label} fermé par le train ${t.h.numero}`, 'S1B art. 103 ; S6A art. 206');
      t.marcheAVue = { vmax: MARCHE_A_VUE };
    } else {
      t.marcheAVue = null;
    }
    // Ponctualité : passage à la sortie de gare.
    const noeud = this.reseau.noeud.get(n)!;
    const sortieGare = t.sens === 'G2D' ? noeud.x >= 2650 && noeud.x <= 2700 : noeud.x >= 1900 && noeud.x <= 1950;
    if (sortieGare && s.fonction === 'carre' && t.heurePassage === null) {
      t.heurePassage = this.temps;
      if (t.h.arret && !t.arretFait) {
        this.faute('faute', `Train ${t.h.numero} reçu sur une voie sans quai : arrêt commercial non assuré`, 'plan de transport');
      }
    }
  }

  private franchirAiguille(t: Train, a: NonNullable<Extract<ReturnType<Reseau['suivante']>, { type: 'zone' }>['aiguille']>): void {
    const e = this.aig.get(a.id)!;
    const def = this.reseau.aiguille.get(a.id)!;
    if (e.mouvement > 0) {
      this.derailler(t, `${def.label} en mouvement au passage du train ${t.h.numero}`, 'S6A art. 211');
      return;
    }
    if (a.talonnage) {
      if (def.talonnable === 'TR' || def.talonnable === 'TNR') {
        this.noter('info', `${def.label} talonnée par le train ${t.h.numero} (${def.talonnable})`);
        if (def.talonnable === 'TR') e.position = a.position;
        return;
      }
      this.faute(
        'critique',
        `Talonnage de ${def.label} par le train ${t.h.numero}`,
        'S6A art. 218 a',
        'L’aiguille était disposée pour l’autre branche. Talonnée, elle est endommagée : arrêter les circulations, examen, boulon de calage, franchissement au pas.',
      );
      e.position = a.position;
      e.controle = false;
      e.derangement = { cause: 'aiguille', depuis: this.temps, manuel: false, examinee: false };
      this.derangements.push({
        id: `D${this.derangements.length + 1}`, type: 'aiguille', cible: a.id, depuis: this.temps,
        cause: 'aiguille', releve: null, agentsRequis: ['voie', 'signalisation'], carnet: false, avise: new Set(),
      });
      return;
    }
    if (a.enPointe && e.derangement?.cause === 'aiguille' && e.boulon !== a.position) {
      this.derailler(t, `Déraillement sur ${def.label} : aiguille non collée, non immobilisée au boulon de calage`, 'S6A art. 218 a');
      return;
    }
    if (a.enPointe && t.marcheAVue && t.marcheAVue.vmax > AU_PAS && e.derangement?.cause === 'aiguille') {
      this.faute('faute', `${def.label} calée franchie à ${Math.round(ms2kmh(t.vitesse))} km/h : le franchissement devait se faire au pas`, 'S6A art. 218 a');
    }
  }

  private derailler(t: Train, motif: string, reference: string): void {
    t.etat = 'deraille';
    t.vitesse = 0;
    this.faute('critique', motif, reference);
  }

  private engagerItineraire(t: Train, zone: string): void {
    for (const f of this.formes) {
      if (!f.engage && f.it.zones[0] === zone) {
        f.engage = true;
        // Fermeture automatique du signal origine au passage du train.
      }
    }
    // Voie unique : le train expédié devient le train engagé.
    if (t.sens === 'G2D' && this.reseau.zone.get(zone)!.segment === 'VU' && this.vu.trainEnvoye !== t.uid) {
      if (!this.vu.autorisationEnvoi) {
        this.faute('critique', `Train ${t.h.numero} expédié sur la voie unique sans voie libre de Gare B`, 'S5A');
      }
      this.vu.trainEnvoye = t.uid;
      this.vu.autorisationEnvoi = false;
    }
  }

  private sortie(t: Train): void {
    const lim = this.gare.limites.find((l) => l.id === t.sortiPar);
    const attendue = this.gare.limites.find((l) => l.id === t.h.destination)!;
    this.noter('ok', `Train ${t.h.numero} sorti vers ${lim?.destination ?? '?'}`);
    if (lim && lim.destination !== attendue.destination) {
      this.faute('faute', `Erreur de direction : train ${t.h.numero} expédié vers ${lim.destination} au lieu de ${attendue.destination}`, 'S6A art. 203 (appareils convenablement disposés)');
    }
    if (t.sortiPar === 'GARE-B') {
      const num = t.h.numero;
      this.differer(`Parcours du ${num} sur la voie unique`, 200, () => {
        this.vu.trainEnvoye = null;
        this.message({ de: 'Gare B', texte: `Train ${num} arrivé complet à ma gare. Voie libre derrière lui.`, reponses: [] }).traite = true;
      });
    }
  }

  private libererItineraires(dt: number): void {
    for (const f of [...this.formes]) {
      if (f.destruction !== null) {
        f.destruction -= dt;
        if (f.destruction <= 0) {
          this.formes = this.formes.filter((x) => x !== f);
          this.noter('info', `Itinéraire ${this.reseau.signal.get(f.it.origine)!.label} → ${f.it.destinationLabel} détruit (fin de temporisation)`);
        }
        continue;
      }
      if (!f.engage) continue;
      // Transit souple : chaque zone est libérée dès qu'elle est dégagée,
      // dans l'ordre du parcours.
      for (const z of f.it.zones) {
        if (!f.zones.has(z)) continue;
        if (this.zoneOccupee(z)) break;
        f.zones.delete(z);
      }
      if (f.zones.size === 0) this.formes = this.formes.filter((x) => x !== f);
    }
  }

  // =========================================================================
  // Évènements de scénario et maintenance
  // =========================================================================

  private jouerEvenements(): void {
    this.scenario.evenements.forEach((ev, i) => {
      if (this.evenementsJoues.has(i) || this.temps < ev.t) return;
      this.evenementsJoues.add(i);
      const nouveau = (type: Derangement['type'], cible: string, agents: Derangement['agentsRequis'], cause?: 'moteur' | 'aiguille') =>
        this.derangements.push({
          id: `D${this.derangements.length + 1}`, type, cible, depuis: this.temps, cause,
          releve: null, agentsRequis: agents, carnet: false, avise: new Set(),
        });
      switch (ev.type) {
        case 'rate_ouverture':
          this.sig.get(ev.signal)!.rateOuverture = true;
          nouveau('rate_ouverture', ev.signal, ['signalisation']);
          break;
        case 'extinction': {
          this.sig.get(ev.signal)!.eteint = true;
          nouveau('extinction', ev.signal, ['signalisation']);
          this.noter('alerte', `Contrôle de feu : ${this.reseau.signal.get(ev.signal)!.label} éteint`, 'S6A art. 217');
          break;
        }
        case 'aiguille_derangement': {
          const a = this.aig.get(ev.aiguille)!;
          a.controle = false;
          a.mouvement = 0;
          a.derangement = { cause: ev.cause, depuis: this.temps, manuel: false, examinee: false };
          nouveau('aiguille', ev.aiguille, ev.cause === 'aiguille' ? ['voie', 'signalisation'] : ['signalisation'], ev.cause);
          this.noter('alerte', `Aig. ${ev.aiguille} : perte de contrôle`, 'S6A art. 218');
          break;
        }
        case 'zone_occupee_a_tort':
          nouveau('zone_occupee_a_tort', ev.zone, ['signalisation']);
          this.noter('alerte', `${this.reseau.zone.get(ev.zone)!.label} signalée occupée — aucune circulation attendue`, 'S6A art. 301');
          break;
        case 'message':
          this.message({ de: ev.de, texte: ev.texte, reponses: [] }).traite = true;
          break;
      }
    });
  }

  private majMaintenance(): void {
    for (const ag of this.agents) {
      if (!ag.surPlace && this.temps >= ag.arrivee) {
        ag.surPlace = true;
        this.message({
          de: `Agent ${ag.type === 'signalisation' ? 'Signalisation' : 'Voie'}`,
          texte: 'Sur place, je prends en charge le dérangement.',
          reponses: [],
        }).traite = true;
        for (const d of this.derangements) {
          if (d.releve !== null) continue;
          const presents = new Set(this.agents.filter((x) => x.surPlace).map((x) => x.type));
          if (d.agentsRequis.every((r) => presents.has(r))) {
            this.differer(`Relève du dérangement ${this.libelleDerangement(d)}`, T_REPARATION, () => this.relever(d));
          }
        }
      }
    }
  }

  private relever(d: Derangement): void {
    if (d.releve !== null) return;
    d.releve = this.temps;
    switch (d.type) {
      case 'rate_ouverture':
        this.sig.get(d.cible)!.rateOuverture = false;
        break;
      case 'extinction':
        this.sig.get(d.cible)!.eteint = false;
        break;
      case 'aiguille': {
        const a = this.aig.get(d.cible)!;
        a.derangement = null;
        a.boulon = null;
        a.controle = true;
        break;
      }
      case 'annulateur':
        this.aig.get(d.cible)!.verrouAnnule = 0;
        break;
    }
    this.message({ de: 'Agent d\u2019entretien', texte: `Dérangement relevé : ${this.libelleDerangement(d)}. Installation rendue à l’exploitation.`, reponses: [] }).traite = true;
    this.calculer();
  }

  private libelleDerangement(d: Derangement): string {
    switch (d.type) {
      case 'rate_ouverture': return `raté d'ouverture ${this.reseau.signal.get(d.cible)!.label}`;
      case 'extinction': return `extinction ${this.reseau.signal.get(d.cible)!.label}`;
      case 'aiguille': return `aiguille ${d.cible} (${d.cause === 'moteur' ? 'commande électrique' : "l'aiguille elle-même"})`;
      case 'zone_occupee_a_tort': return `occupation intempestive ${this.reseau.zone.get(d.cible)!.label}`;
      case 'annulateur': return `annulateur de verrou utilisé sur l'aiguille ${d.cible}`;
    }
  }

  // =========================================================================
  // Boucle
  // =========================================================================

  avancer(dt: number): void {
    if (!this.enMarche || this.termineFlag) return;
    let reste = dt;
    while (reste > 1e-6) {
      const pas = Math.min(reste, 0.5);
      this.pas(pas);
      reste -= pas;
    }
  }

  private pas(dt: number): void {
    this.temps += dt;
    this.jouerEvenements();

    for (const [, a] of this.aig) {
      if (a.mouvement > 0) {
        a.mouvement -= dt;
        if (a.mouvement <= 0) {
          a.mouvement = 0;
          a.position = a.cible ?? a.position;
          a.cible = null;
          a.controle = !a.derangement;
        }
      }
    }

    for (const e of [...this.enCours]) {
      if (this.temps >= e.fin) {
        this.enCours = this.enCours.filter((x) => x !== e);
        e.faire();
      }
    }

    this.calculer();
    for (const t of this.trains) {
      if (t.etat === 'prevu') {
        this.entrerTrain(t);
        continue;
      }
      if (t.etat === 'sorti' || t.etat === 'deraille') continue;
      this.deplacer(t, dt);
    }
    this.calculer();
    this.libererItineraires(dt);
    this.detecterNezANez();
    this.majVoieUnique();
    this.majMaintenance();
    this.calculer();

    const fini = this.trains.every((t) => t.etat === 'sorti' || t.etat === 'deraille');
    if (fini || this.temps >= this.scenario.duree) {
      this.termineFlag = true;
      this.enMarche = false;
      this.noter('info', 'Fin de l’exercice');
    }
  }

  private detecterNezANez(): void {
    for (const a of this.trains) {
      if (!a.tete || a.etat === 'sorti' || a.etat === 'deraille') continue;
      for (const b of this.trains) {
        if (b === a || b.uid < a.uid || !b.tete || b.etat === 'sorti' || b.etat === 'deraille' || b.sens === a.sens) continue;
        const za = new Set(this.corps(a).map((c) => c.zone));
        const memeVoie = this.corps(b).some((c) => za.has(c.zone));
        if (!memeVoie) continue;
        const sens = a.sens === 'G2D' ? a : b;
        const d = this.obstacleDans(sens.tete!.zone, sens, 0, true);
        if (d !== null && d < 400 && (a.vitesse > 0 || b.vitesse > 0)) {
          a.vitesse = 0;
          b.vitesse = 0;
          a.etat = 'deraille';
          b.etat = 'deraille';
          this.faute('critique', `Nez-à-nez : trains ${a.h.numero} et ${b.h.numero} face à face sur la même voie — arrêt d'urgence`, 'S6A art. 333 ; S5A');
        }
      }
    }
  }

  // =========================================================================
  // Bilan
  // =========================================================================

  private evaluerMesures(): void {
    for (const d of this.derangements) {
      const lib = this.libelleDerangement(d);
      const apres = (type: TypeAction) => this.actions.find((a) => a.type === type && a.t >= d.depuis - 1);
      const carnet = apres('inscrire_carnet');
      if (!carnet) this.faute('remarque', `Carnet de dérangements non annoté (${lib})`, 'S6A art. 112');
      const s = apres('aviser_signalisation');
      if (!s) this.faute('faute', `Agent d'entretien Signalisation non avisé (${lib})`, 'S6A art. 113');
      else if (s.t - d.depuis > DELAI_MESURES) this.faute('remarque', `Agent Signalisation avisé tardivement (${lib})`, 'S6A art. 112');
      const voieAttendue = d.type === 'zone_occupee_a_tort' || (d.type === 'aiguille' && d.cause === 'aiguille');
      if (voieAttendue && !apres('aviser_voie')) {
        this.faute(
          'faute',
          `Agent d'entretien Voie non avisé (${lib})`,
          'S6A art. 113',
          d.type === 'zone_occupee_a_tort'
            ? 'Une occupation sans train peut révéler un rail cassé : en cas de doute, on avise les deux agents d’entretien.'
            : 'Le dérangement concerne l’aiguille elle-même : l’agent Voie est concerné, l’agent Signalisation aussi (installation électrique).',
        );
      }
    }
    if (this.vu.redditionDue) this.faute('faute', `Voie libre non rendue à Gare B après l'arrivée du train ${this.vu.redditionDue}`, 'S5A');
  }

  bilan(): Bilan {
    this.evaluerMesures();
    const ponctualite = this.trains.map((t) => {
      const prevu = t.h.arret?.depart ?? t.h.passage ?? null;
      const passe = t.heurePassage;
      const retard = prevu !== null && passe !== null ? Math.max(0, passe - prevu) : passe === null && t.etat !== 'prevu' ? this.temps - (prevu ?? this.temps) : 0;
      return { numero: t.h.numero, retard: Math.max(0, Math.round(retard)), sorti: t.etat === 'sorti' };
    });
    return {
      score: this.score(ponctualite),
      reussi: !this.fautes.some((f) => f.gravite === 'critique') && this.score(ponctualite) >= 70,
      fautes: [...this.fautes],
      ponctualite,
      duree: this.temps,
    };
  }

  private score(ponctualite?: { retard: number }[]): number {
    let s = 100;
    for (const f of this.fautes) s -= f.gravite === 'remarque' ? 3 : f.gravite === 'faute' ? 10 : 30;
    for (const p of ponctualite ?? []) {
      const minutes = Math.floor(Math.max(0, p.retard - 180) / 60);
      s -= Math.min(10, minutes);
    }
    return Math.max(0, s);
  }

  // =========================================================================
  // Vue pour l'interface
  // =========================================================================

  vue(): VueSimulation {
    const occupation: Record<string, boolean> = {};
    for (const z of this.gare.zones) occupation[z.id] = this.zoneOccupee(z.id);
    const trace: Record<string, string> = {};
    for (const f of this.formes) for (const z of f.zones) trace[z] = f.it.id;
    const indications: Record<string, IndicationSignal> = {};
    for (const [k, v] of this.indications) indications[k] = v;
    const aiguilles: VueSimulation['aiguilles'] = {};
    for (const [id, a] of this.aig) {
      aiguilles[id] = {
        position: a.position,
        controle: a.controle,
        mouvement: a.mouvement > 0,
        enclenchee: !!this.aiguilleEnclenchee(id),
        immobilisee: this.aiguilleImmobilisee(id),
        derangement: !!a.derangement,
        boulon: a.boulon,
      };
    }
    const segments: Record<string, Sens | null> = {};
    for (const [k, v] of this.sensSegment) segments[k] = v;

    const trains: VueTrain[] = this.trains
      .filter((t) => t.tete && t.etat !== 'sorti')
      .map((t) => {
        const prevu = t.h.arret?.depart ?? t.h.passage ?? null;
        const retard = prevu !== null && t.heurePassage === null ? Math.max(0, this.temps - prevu) : 0;
        let situation = 'en marche';
        if (t.etat === 'en_station') situation = 'à quai';
        else if (t.etat === 'deraille') situation = 'IMMOBILISÉ';
        else if (t.attente) situation = `arrêté devant ${this.reseau.signal.get(t.attente.signal)!.label}`;
        else if (t.marcheAVue) situation = t.marcheAVue.vmax === AU_PAS ? 'au pas' : 'marche à vue';
        const tete = t.tete!;
        const len = this.reseau.longueur(tete.zone);
        return {
          uid: t.uid,
          numero: t.h.numero,
          designation: t.h.designation,
          nature: t.h.nature,
          sens: t.sens,
          vitesse: ms2kmh(t.vitesse),
          etat: t.etat,
          corps: this.corps(t),
          tete: { zone: tete.zone, pos: t.sens === 'G2D' ? tete.offset : len - tete.offset },
          destination: this.gare.limites.find((l) => l.id === t.h.destination)!.destination,
          retard,
          situation,
          marcheAVue: !!t.marcheAVue,
        };
      });

    return {
      horloge: this.horloge,
      temps: this.temps,
      enMarche: this.enMarche,
      acceleration: this.acceleration,
      occupation,
      trace,
      indications,
      aiguilles,
      formes: this.formes.map((f) => ({
        id: f.it.id,
        numero: f.it.numero,
        origine: f.it.origine,
        destinationLabel: f.it.destinationLabel,
        engage: f.engage,
        destruction: f.destruction,
      })),
      trains,
      messages: [...this.messages],
      journal: [...this.journal],
      fautes: [...this.fautes],
      score: this.score(),
      segments,
      voieUnique: {
        autorisationEnvoi: this.vu.autorisationEnvoi,
        demandeEnCours: this.vu.demande !== null,
        trainEnvoye: this.trains.find((t) => t.uid === this.vu.trainEnvoye)?.h.numero ?? null,
        trainAttendu: this.vu.trainAttendu,
      },
      derangements: this.derangements.map((d) => ({
        id: d.id,
        libelle: this.libelleDerangement(d),
        depuis: this.scenario.heureDebut + d.depuis,
        releve: d.releve !== null,
      })),
      agents: this.agents.map((a) => ({ type: a.type, surPlace: a.surPlace, arrivee: this.scenario.heureDebut + a.arrivee })),
      dernierPPCA: this.ppca[this.ppca.length - 1] ?? null,
      selection: this.selection,
      termine: this.termineFlag,
      enCours: this.enCours.map((e) => ({ libelle: e.libelle, fin: this.scenario.heureDebut + e.fin })),
    };
  }

  redditionDue(): string | null {
    return this.vu.redditionDue;
  }
}
