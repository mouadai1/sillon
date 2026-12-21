import {
  AVERTISSEMENT,
  RALENTISSEMENT_30,
  RALENTISSEMENT_60,
  VOIE_LIBRE,
  calculerIndication,
  imposeFreinage,
  indicationEteinte,
  indicationFermee,
  DISTANCE_AVERTISSEMENT,
  vitesseApplicable,
  type ContexteSignal,
} from './signalisation';
import type {
  ArretCalcule,
  Derangement,
  EntreeJournal,
  Faute,
  GareDef,
  IndicationSignal,
  Itineraire,
  ItineraireEtabli,
  PositionAiguille,
  ResultatItineraire,
  Scenario,
  SignalDef,
  Train,
  VueSimulation,
  VueTrain,
} from './types';

const DECELERATION = 0.6;   // m/s² — freinage de service
const ACCELERATION = 0.4;   // m/s²
const MARGE_RETARD = 60;    // s

const kmh = (v: number) => v / 3.6;

export class Simulation {
  private gare: GareDef;
  private scenario: Scenario;

  horloge: number;
  enMarche = false;
  acceleration = 1;

  private trains: Train[] = [];
  private itineraires: ItineraireEtabli[] = [];
  private positions: Record<string, PositionAiguille> = {};
  private occupation: Record<string, number> = {};
  private indications: Record<string, IndicationSignal> = {};
  private derangements: Derangement[] = [];
  private journal: EntreeJournal[] = [];
  private fautes: Faute[] = [];
  private selection: VueSimulation['selection'] = { nature: null, id: null };
  private prochainUid = 1;

  constructor(gare: GareDef, scenario: Scenario) {
    this.gare = gare;
    this.scenario = scenario;
    this.horloge = scenario.heureDebut;

    for (const a of gare.appareils) {
      this.positions[a.id] = a.positionNormale ?? 'directe';
    }
    for (const c of gare.cantons) this.occupation[c.id] = 0;
    for (const s of gare.signaux) this.indications[s.id] = indicationFermee(s, false);

    this.trains = scenario.trains.map((h) => this.creerTrain(h));
    this.recalculerIndications();
  }

  private creerTrain(h: Scenario['trains'][number]): Train {
    const pkDe = (cantonId: string): number => {
      const canton = this.gare.cantons.find((c) => c.id === cantonId);
      return this.gare.noeuds.find((n) => n.id === canton?.de)?.pk ?? 0;
    };
    const parcours = this.gare.cantons
      .filter((c) => c.voie === h.voie)
      .map((c) => c.id)
      .sort((a, b) => (h.sens === 'impair' ? pkDe(a) - pkDe(b) : pkDe(b) - pkDe(a)));
    const longueurs = parcours.map(
      (id) => this.gare.cantons.find((c) => c.id === id)?.longueur ?? 0,
    );
    const arrets: ArretCalcule[] = [];
    let cumul = 0;
    for (let i = 0; i < parcours.length; i++) {
      const canton = this.gare.cantons.find((c) => c.id === parcours[i]);
      const arret = h.arrets.find((a) => canton?.quaiId === a.quaiId);
      if (canton && arret) {
        arrets.push({
          quaiId: arret.quaiId,
          cantonId: canton.id,
          arrivee: arret.arrivee,
          depart: arret.depart,
          positionArret: cumul + canton.longueur * 0.8,
        });
      }
      cumul += longueurs[i];
    }
    return {
      uid: this.prochainUid++,
      numero: h.numero,
      designation: h.designation,
      nature: h.nature,
      voie: h.voie,
      sens: h.sens,
      origine: h.origine,
      destination: h.destination,
      limiteSortie: h.limiteSortie,
      parcours,
      longueurs,
      longueurTotale: longueurs.reduce((a, b) => a + b, 0),
      arrets,
      prochainArret: 0,
      position: 0,
      vitesse: 0,
      etat: 'prevu',
      stationneJusqua: null,
      entre: false,
      sorti: false,
      longueur: h.longueur,
    };
  }

  // -------------------------------------------------------------------------
  // Itinéraires et enclenchements
  // -------------------------------------------------------------------------

  private itineraireParId(id: string): Itineraire | undefined {
    return this.gare.itineraires.find((i) => i.id === id);
  }

  private labelSignal(id: string): string {
    return this.gare.signaux.find((s) => s.id === id)?.label ?? id;
  }

  appareilImmobilisePar(appareilId: string): string | null {
    for (const e of this.itineraires) {
      const it = this.itineraireParId(e.itineraireId);
      if (!it) continue;
      const engage =
        it.appareils.some((a) => a.appareilId === appareilId) ||
        it.protectionFlanc.some((a) => a.appareilId === appareilId);
      if (engage) return it.id;
    }
    return null;
  }

  etablirItineraire(itineraireId: string): ResultatItineraire {
    const it = this.itineraireParId(itineraireId);
    if (!it) return { ok: false, motif: 'Itinéraire inconnu' };

    if (this.itineraires.some((e) => e.itineraireId === it.id)) {
      return { ok: false, motif: 'Itinéraire déjà établi' };
    }

    // Partie de voie intéressée libre.
    const occupe = it.cantons.find((c) => (this.occupation[c] ?? 0) > 0);
    if (occupe) {
      return {
        ok: false,
        motif: `Partie de voie intéressée occupée (${occupe})`,
        reference: 'enclenchement de zone',
      };
    }

    // Glissement dégagé.
    if (it.zoneSuivante && (this.occupation[it.zoneSuivante] ?? 0) > 0) {
      return {
        ok: false,
        motif: `Glissement occupé (${it.zoneSuivante})`,
        reference: 'enclenchement de zone',
      };
    }

    // Itinéraires incompatibles.
    for (const e of this.itineraires) {
      if (it.incompatibles.includes(e.itineraireId)) {
        return {
          ok: false,
          motif: `Incompatible avec l'itinéraire établi au signal ${this.labelSignal(e.signalOrigine)}`,
          reference: "enclenchement d'itinéraire",
        };
      }
    }

    // Aiguilles immobilisées en position contraire.
    for (const a of [...it.appareils, ...it.protectionFlanc]) {
      const parItineraire = this.appareilImmobilisePar(a.appareilId);
      if (parItineraire && this.positions[a.appareilId] !== a.position) {
        const autre = this.itineraireParId(parItineraire);
        return {
          ok: false,
          motif: `Aiguille ${a.appareilId} immobilisée par l'itinéraire au signal ${this.labelSignal(autre?.signalOrigine ?? '')}`,
          reference: "enclenchement d'aiguille",
        };
      }
    }

    for (const a of [...it.appareils, ...it.protectionFlanc]) {
      this.positions[a.appareilId] = a.position;
    }

    this.itineraires.push({
      itineraireId: it.id,
      signalOrigine: it.signalOrigine,
      trainUid: null,
      engage: false,
      approcheEnclenchee: false,
    });

    this.noter('ok', `Itinéraire ${it.numero} établi — ${it.designation}`);
    this.recalculerIndications();
    return { ok: true };
  }

  annulerItineraire(itineraireId: string): ResultatItineraire {
    const idx = this.itineraires.findIndex((e) => e.itineraireId === itineraireId);
    if (idx < 0) return { ok: false, motif: 'Itinéraire non établi' };
    const etabli = this.itineraires[idx];
    const it = this.itineraireParId(itineraireId);

    // Enclenchement d'approche : un train annoncé interdit la destruction
    // immédiate de l'itinéraire.
    if (etabli.approcheEnclenchee) {
      return {
        ok: false,
        motif: "Enclenchement d'approche — train annoncé, destruction immédiate interdite",
        reference: "enclenchement d'approche",
      };
    }

    this.itineraires.splice(idx, 1);
    this.noter('info', `Itinéraire ${it?.numero ?? itineraireId} détruit`);
    this.recalculerIndications();
    return { ok: true };
  }

  manoeuvrerAppareil(appareilId: string, position: PositionAiguille): ResultatItineraire {
    const parItineraire = this.appareilImmobilisePar(appareilId);
    if (parItineraire) {
      const it = this.itineraireParId(parItineraire);
      return {
        ok: false,
        motif: `Aiguille immobilisée par l'itinéraire au signal ${this.labelSignal(it?.signalOrigine ?? '')}`,
        reference: "enclenchement d'aiguille",
      };
    }
    const canton = this.gare.noeuds
      .find((n) => n.transitions.some((t) => t.appareilId === appareilId))
      ?.transitions.find((t) => t.appareilId === appareilId)?.cantonEntrant;
    if (canton && (this.occupation[canton] ?? 0) > 0) {
      return { ok: false, motif: 'Zone occupée — manœuvre interdite' };
    }
    this.positions[appareilId] = position;
    this.noter('info', `Aiguille ${appareilId} manœuvrée en position ${position}`);
    this.recalculerIndications();
    return { ok: true };
  }

  // -------------------------------------------------------------------------
  // Indications
  // -------------------------------------------------------------------------

  private itineraireDepuis(signalId: string): Itineraire | undefined {
    const etabli = this.itineraires.find((e) => e.signalOrigine === signalId);
    return etabli ? this.itineraireParId(etabli.itineraireId) : undefined;
  }

  private signalSuivant(it: Itineraire): SignalDef | undefined {
    return this.gare.signaux.find((s) => s.id === it.destination);
  }

  private enDerangement(cibleId: string): boolean {
    return this.derangements.some(
      (d) => d.cible === cibleId && d.resoluA === null && d.declencheA <= this.horloge,
    );
  }

  // Un signal d'arrêt (carré, sémaphore, guidon, carré violet) commande un
  // itinéraire ou un canton. Un signal d'annonce (avertissement, disque, feu
  // jaune/vert clignotant) ne commande rien : son indication se déduit du
  // signal d'arrêt qu'il annonce. Les confondre revient à fermer un
  // avertissement faute d'itinéraire, ce qui n'a aucun sens réglementaire.
  private estSignalArret(signal: SignalDef): boolean {
    return signal.types.some((t) =>
      t === 'carre' || t === 'carre_violet' || t === 'guidon_arret' || t === 'semaphore',
    );
  }

  // Prochain signal d'arrêt rencontré sur la même voie, dans le sens de marche.
  private signalArretAnnonce(signal: SignalDef): SignalDef | undefined {
    const candidats = this.gare.signaux
      .filter(
        (s) =>
          s.voie === signal.voie &&
          s.sens === signal.sens &&
          this.estSignalArret(s) &&
          s.pk > signal.pk,
      )
      .sort((a, b) => a.pk - b.pk);
    return candidats[0];
  }

  private recalculerIndications(): void {
    // Deux passes : la première fixe les signaux d'arrêt, la seconde propage
    // l'annonce vers les signaux d'annonce et les cascades.
    for (let passe = 0; passe < 2; passe++) {
      for (const signal of this.gare.signaux) {
        if (!this.estSignalArret(signal)) {
          this.indications[signal.id] = this.indicationAnnonce(signal);
          continue;
        }

        const it = this.itineraireDepuis(signal.id);
        const suivant = it ? this.signalSuivant(it) : undefined;
        const itSuivant = suivant ? this.itineraireDepuis(suivant.id) : undefined;

        const ctx: ContexteSignal = {
          itineraireEtabli: it !== undefined,
          cantonsLibres: it ? it.cantons.every((c) => (this.occupation[c] ?? 0) === 0) : false,
          glissementLibre: it?.zoneSuivante
            ? (this.occupation[it.zoneSuivante] ?? 0) === 0
            : true,
          divergence: it ? it.appareils.some((a) => a.position === 'deviee') : false,
          vitesseDivergence: it?.vitesseAdmise ?? 0,
          indicationSuivante: suivant ? (this.indications[suivant.id] ?? null) : null,
          divergenceSuivante: itSuivant
            ? itSuivant.appareils.some((a) => a.position === 'deviee')
            : false,
          vitesseDivergenceSuivante: itSuivant?.vitesseAdmise ?? 0,
          eteint: this.enDerangement(signal.id),
          annule: false,
          oeilletonAllume:
            signal.oeilleton &&
            signal.plaque === 'Nf' &&
            it !== undefined &&
            it.appareils.every((a) => this.positions[a.appareilId] === a.position),
        };

        this.indications[signal.id] = calculerIndication(signal, ctx);
      }
    }
  }

  private indicationAnnonce(signal: SignalDef): IndicationSignal {
    if (this.enDerangement(signal.id)) return indicationEteinte(signal);

    const annonce = this.signalArretAnnonce(signal);
    if (!annonce) return VOIE_LIBRE;

    const indAnnonce = this.indications[annonce.id];
    if (indAnnonce && indAnnonce.vitesseImposee === 0) return AVERTISSEMENT;

    // Divergence au signal annoncé : ralentissement à distance (art. 302-303).
    const itAnnonce = this.itineraireDepuis(annonce.id);
    if (itAnnonce && itAnnonce.appareils.some((a) => a.position === 'deviee')) {
      return itAnnonce.vitesseAdmise <= 30 ? RALENTISSEMENT_30 : RALENTISSEMENT_60;
    }

    return VOIE_LIBRE;
  }

  // -------------------------------------------------------------------------
  // Boucle de simulation
  // -------------------------------------------------------------------------

  avancer(dt: number): void {
    if (!this.enMarche) return;
    this.horloge += dt;

    for (const d of this.scenario.derangements) {
      if (d.declencheA <= this.horloge && !this.derangements.some((x) => x.id === d.id)) {
        this.derangements.push({ ...d });
        this.noter('alerte', `Dérangement : ${d.type} sur ${d.cible}`);
      }
    }

    for (const train of this.trains) {
      if (train.sorti) continue;
      const horaire = this.scenario.trains.find((h) => h.numero === train.numero);
      if (!horaire) continue;

      if (!train.entre) {
        if (horaire.heureEntree > this.horloge) continue;
        train.entre = true;
        train.etat = 'a_l_approche';
        this.noter('info', `Train ${train.numero} annoncé à ${horaire.limiteEntree}`);
      }

      if (train.etat === 'en_station' && train.stationneJusqua !== null) {
        if (this.horloge < train.stationneJusqua) continue;
        train.stationneJusqua = null;
        train.etat = 'en_marche';
      }

      this.deplacer(train, dt, horaire.vitesseMax);
    }

    this.majOccupation();
    this.libererItineraires();
    this.recalculerIndications();
  }

  // Index du canton courant dans le parcours, et distance restante jusqu'à sa
  // sortie — c'est là que se trouve le signal qui commande l'entrée du canton
  // suivant.
  private reperer(train: Train): { index: number; distanceSortie: number } | null {
    let cumul = 0;
    for (let i = 0; i < train.parcours.length; i++) {
      cumul += train.longueurs[i];
      if (train.position < cumul) {
        return { index: i, distanceSortie: cumul - train.position };
      }
    }
    return null;
  }

  private deplacer(train: Train, dt: number, vitesseMax: number): void {
    const repere = this.reperer(train);
    if (!repere) return;
    const canton = this.gare.cantons.find((c) => c.id === train.parcours[repere.index]);
    const plafond = Math.min(vitesseMax, canton?.vitesseMax ?? vitesseMax);
    let cible = kmh(plafond);

    // Le signal qui commande l'ENTRÉE du canton suivant. Le signal protégeant
    // le canton courant est derrière le train : il ne le concerne plus.
    const cantonSuivant = train.parcours[repere.index + 1];
    if (cantonSuivant) {
      const signal = this.gare.signaux.find(
        (s) => s.protege === cantonSuivant && s.sens === train.sens,
      );
      const indication = signal ? this.indications[signal.id] : undefined;
      if (indication) {
        if (indication.vitesseImposee === 0) {
          // Freinage pour s'arrêter avant le signal.
          const vFreinage = Math.sqrt(
            Math.max(0, 2 * DECELERATION * Math.max(0, repere.distanceSortie - 20)),
          );
          cible = Math.min(cible, vFreinage);
        } else {
          // Avertissement : 30 km/h à 200 m du signal annoncé (art. 211).
          const vImposee = kmh(vitesseApplicable(indication, plafond));
          if (imposeFreinage(indication)) {
            const marge = Math.max(0, repere.distanceSortie - DISTANCE_AVERTISSEMENT);
            const vApproche = Math.sqrt(
              Math.max(0, vImposee * vImposee + 2 * DECELERATION * marge),
            );
            cible = Math.min(cible, vApproche);
          } else {
            cible = Math.min(cible, vImposee);
          }
        }
      }
    }

    const arret = train.arrets[train.prochainArret];
    if (arret && train.position < arret.positionArret) {
      const distance = arret.positionArret - train.position;
      cible = Math.min(cible, Math.sqrt(Math.max(0, 2 * DECELERATION * distance)));
    }

    if (train.vitesse < cible) {
      train.vitesse = Math.min(cible, train.vitesse + ACCELERATION * dt);
    } else {
      train.vitesse = Math.max(cible, train.vitesse - DECELERATION * dt);
    }

    train.position += train.vitesse * dt;
    if (train.position > 0 && train.etat === 'a_l_approche') train.etat = 'en_marche';

    if (arret && train.position >= arret.positionArret - 2) {
      train.position = arret.positionArret;
      train.vitesse = 0;
      train.etat = 'en_station';
      train.stationneJusqua = Math.max(arret.depart, this.horloge);
      train.prochainArret++;
      this.noter('info', `Train ${train.numero} en station — quai ${arret.quaiId}`);
    }

    if (train.position >= train.longueurTotale) {
      train.sorti = true;
      train.etat = 'sorti';
      this.noter('ok', `Train ${train.numero} sorti vers ${train.limiteSortie}`);
    }
  }

  private cantonDe(train: Train): string | null {
    let cumul = 0;
    for (let i = 0; i < train.parcours.length; i++) {
      cumul += train.longueurs[i];
      if (train.position < cumul) return train.parcours[i];
    }
    return null;
  }

  private majOccupation(): void {
    for (const id of Object.keys(this.occupation)) this.occupation[id] = 0;
    for (const train of this.trains) {
      if (!train.entre || train.sorti) continue;
      const canton = this.cantonDe(train);
      if (canton) this.occupation[canton] = train.uid;
    }
    for (const d of this.derangements) {
      if (d.resoluA !== null) continue;
      if (d.type === 'circuit_de_voie_occupe_a_tort' || d.type === 'defaut_liberation_canton') {
        if (this.occupation[d.cible] !== undefined) this.occupation[d.cible] = -1;
      }
    }
  }

  private libererItineraires(): void {
    for (let i = this.itineraires.length - 1; i >= 0; i--) {
      const etabli = this.itineraires[i];
      const it = this.itineraireParId(etabli.itineraireId);
      if (!it) continue;

      const occupe = it.cantons.some((c) => (this.occupation[c] ?? 0) > 0);
      if (occupe) {
        etabli.engage = true;
        etabli.approcheEnclenchee = true;
        continue;
      }
      if (etabli.engage) {
        this.itineraires.splice(i, 1);
        this.noter('info', `Itinéraire ${it.numero} libéré après passage`);
        continue;
      }

      // Enclenchement d'approche : train annoncé dans la zone d'approche.
      const zoneApproche = this.gare.cantons.find(
        (c) => c.vers === this.gare.signaux.find((s) => s.id === it.signalOrigine)?.noeud,
      );
      etabli.approcheEnclenchee = zoneApproche
        ? (this.occupation[zoneApproche.id] ?? 0) > 0
        : false;
    }
  }

  // -------------------------------------------------------------------------
  // Évaluation et journal
  // -------------------------------------------------------------------------

  private noter(nature: EntreeJournal['nature'], message: string, reference?: string): void {
    this.journal.push({ t: this.horloge, nature, message, reference });
    if (this.journal.length > 500) this.journal.shift();
  }

  enregistrerFaute(f: Omit<Faute, 't'>): void {
    this.fautes.push({ ...f, t: this.horloge });
    this.noter('faute', f.libelle, f.reference);
  }

  selectionner(nature: VueSimulation['selection']['nature'], id: string | null): void {
    this.selection = { nature, id };
  }

  // -------------------------------------------------------------------------

  vue(): VueSimulation {
    const trains: VueTrain[] = this.trains
      .filter((t) => t.entre && !t.sorti)
      .map((t) => {
        const arret = t.arrets[t.prochainArret];
        return {
          uid: t.uid,
          numero: t.numero,
          designation: t.designation,
          voie: t.voie,
          sens: t.sens,
          etat: t.etat,
          position: t.position,
          vitesse: t.vitesse * 3.6,
          cantonId: this.cantonDe(t),
          prochainArret: arret?.quaiId ?? null,
          retard: arret ? Math.max(0, this.horloge - arret.arrivee - MARGE_RETARD) : 0,
        };
      });

    const appareilsImmobilises: Record<string, string> = {};
    for (const a of this.gare.appareils) {
      const par = this.appareilImmobilisePar(a.id);
      if (par) appareilsImmobilises[a.id] = par;
    }

    return {
      horloge: this.horloge,
      enMarche: this.enMarche,
      acceleration: this.acceleration,
      occupation: { ...this.occupation },
      indications: { ...this.indications },
      positionsAppareils: { ...this.positions },
      appareilsImmobilises,
      itineraires: this.itineraires.map((e) => ({ ...e })),
      derangementsActifs: this.derangements.filter((d) => d.resoluA === null),
      trains,
      journal: [...this.journal],
      fautes: [...this.fautes],
      selection: { ...this.selection },
    };
  }
}
