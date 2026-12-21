// Modèle de données — simulateur de signalisation ONCF
// Remplace le modèle UK (4 aspects) du projet Adamfield (MIT) par un modèle
// de signalisation de type français/marocain, alimenté par la consigne rose.
//
// Correspondance avec la consigne rose (CR S6A n°1) :
//   - Annexe « plan de voies »        -> Voie, Canton, Noeud, AppareilDeVoie
//   - Annexe « tableau d'itinéraires » -> Itineraire (le coeur du fichier gare)
//   - Chapitre « enclenchements »      -> Enclenchement
//   - Chapitre « dérangements »        -> Derangement, ProcedureDerangement
//   - Chapitre « autorisations »       -> Autorisation

// ---------------------------------------------------------------------------
// 1. SIGNALISATION
// ---------------------------------------------------------------------------

export type TypeSignal =
  | 'carre'              // arrêt absolu, voies principales (art. 203)
  | 'carre_violet'       // arrêt absolu, voies de service (art. 204)
  | 'guidon_arret'       // arrêt absolu, bande rouge horizontale (art. 205)
  | 'semaphore'          // arrêt franchissable selon cantonnement (art. 208)
  | 'feu_rouge_clignotant' // franchissable sans arrêt, 15 km/h (art. 210)
  | 'disque'             // réduction puis arrêt (art. 207)
  | 'avertissement'      // annonce arrêt — 30 km/h à 200 m (art. 211)
  | 'feu_jaune_clignotant' // avertissement à distance réduite (art. 213)
  | 'feu_vert_clignotant'  // préannonce, 160 km/h (art. 214bis)
  | 'sfpn'               // PN non gardé à SAFA (art. 214)
  | 'feu_vert'           // voie libre (art. 217)
  | 'feu_blanc'          // manœuvre (art. 218)
  | 'feu_blanc_clignotant' // manœuvre de faible étendue (art. 219)
  | 'ralentissement_30'  // art. 302
  | 'rappel_30'          // art. 302
  | 'ralentissement_60'  // art. 303
  | 'rappel_60'          // art. 303
  | 'tiv_fixe'           // art. 307-309
  | 'tiv_temporaire'     // art. 313
  | 'tableau_p'          // préannonce d'un TIV à distance (art. 310)
  | 'sifflet';

export type Feu =
  | 'eteint'
  | 'rouge'
  | 'rouge_clignotant'
  | 'jaune'
  | 'jaune_clignotant'
  | 'vert'
  | 'vert_clignotant'
  | 'blanc'
  | 'violet'
  | 'double_jaune_horizontal'             // ralentissement 30 (art. 302)
  | 'double_jaune_vertical'               // rappel 30 (art. 302)
  | 'double_jaune_horizontal_clignotant'  // ralentissement 60 (art. 303)
  | 'double_jaune_vertical_clignotant';   // rappel 60 (art. 303)

export interface IndicationSignal {
  feux: Feu[];
  nom: string;                  // « carré fermé », « avertissement », ...
  vitesseImposee: number | null; // km/h, null = vitesse de la ligne
  franchissable: boolean;
  conditionsFranchissement?: string; // réf. article du règlement
}

// Plaque d'identification (art. 220-221) : indique le signal le plus
// impératif que le panneau peut présenter. Essentielle quand le conducteur
// voit un feu rouge fixe, ou un panneau éteint.
export type Plaque =
  | 'Nf'    // carré — fond noir
  | 'F'     // sémaphore BAL ou feu rouge clignotant — fond noir
  | 'PR'    // sémaphore BAPR — fond noir
  | 'BM'    // sémaphore block manuel — fond noir
  | 'D'     // disque — fond blanc
  | 'A'     // avertissement — fond blanc
  | 'SFPN'  // signal ferroviaire PN — fond blanc
  | 'GA';   // guidon d'arrêt

export interface SignalDef {
  id: string;
  label: string;                // ex. « C 112 », « S 23 »
  types: TypeSignal[];          // un mât peut porter plusieurs signaux
  plaque: Plaque;
  // Les panneaux à plaque D ou A ont un écran circulaire ; les autres non.
  // Cela permet de les distinguer même éteints (art. 112).
  ecranCirculaire: boolean;
  // Œilleton : présent sur les panneaux à plaque Nf pouvant aussi présenter
  // un sémaphore (art. 220-221).
  oeilleton: boolean;
  noeud: string;
  voie: string;
  sens: Sens;
  protege: string;              // canton ou zone protégée
  pk: number;                   // point kilométrique
  x: number;
  y: number;
  cote: 1 | -1;
}

// ---------------------------------------------------------------------------
// 2. VOIE ET APPAREILS DE VOIE
// ---------------------------------------------------------------------------

export type Sens = 'pair' | 'impair';
export type NatureVoie = 'principale' | 'service' | 'quai' | 'garage' | 'evitement';

export type TypeAppareilDeVoie =
  | 'aiguillage_simple'
  | 'aiguillage_double'
  | 'traversee_jonction_simple'   // TJS
  | 'traversee_jonction_double'   // TJD
  | 'traversee_oblique'
  | 'bretelle'
  | 'taquet_derailleur'
  | 'verrou';

export type PositionAiguille = 'directe' | 'deviee';

// Composants exposés par la vue 3D (cf. consigne rose + carnet de santé)
export interface ComposantsAppareil {
  demiAiguillages: 2;
  contreAiguilles: boolean;
  coeur: 'monobloc' | 'assemble' | 'mobile';
  contreRails: boolean;
  tringles: number;
  moteur: string | null;          // ex. « MCEM91 »
  verrouillage: 'VCC' | 'crochet' | 'aucun';
  controleDePosition: boolean;
}

export interface AppareilDeVoieDef {
  id: string;
  label: string;                  // ex. « Aig. 12 »
  type: TypeAppareilDeVoie;
  noeud: string;
  pk: number;
  tangente: string;               // ex. « 0,11 » (1/9)
  vitesseDeviee: number;          // km/h en voie déviée
  positionNormale: PositionAiguille | null; // cf. consigne rose
  talonnable: boolean;
  composants: ComposantsAppareil;
  x: number;
  y: number;
}

export interface CantonDef {
  id: string;
  voie: string;
  nature: NatureVoie;
  de: string;
  vers: string;
  longueur: number;               // mètres
  vitesseMax: number;
  detection: 'circuit_de_voie' | 'compteur_essieux' | 'aucune';
  quaiId?: string;
}

// ---------------------------------------------------------------------------
// 3. ITINÉRAIRES ET ENCLENCHEMENTS  (annexe 2 de la consigne rose)
// ---------------------------------------------------------------------------

export type TypeItineraire = 'train' | 'manoeuvre' | 'secours';

export interface Itineraire {
  id: string;
  numero: string;                 // numéro au tableau de la consigne rose
  type: TypeItineraire;
  signalOrigine: string;
  destination: string;
  designation: string;            // ex. « V2 vers voie 3 »
  cantons: string[];
  appareils: { appareilId: string; position: PositionAiguille }[];
  protectionFlanc: { appareilId: string; position: PositionAiguille }[];
  zoneSuivante: string | null;    // glissement / overlap
  longueurGlissement: number;     // mètres
  vitesseAdmise: number;
  incompatibles: string[];        // itinéraires en opposition
  levier?: string;                // PLI / poste mécanique
}

export type TypeEnclenchement =
  | 'itineraire'        // deux itinéraires incompatibles
  | 'transit_souple'
  | 'transit_rigide'
  | 'approche'          // enclenchement d'approche
  | 'aiguille'          // aiguille immobilisée par itinéraire
  | 'signal'
  | 'passage_a_niveau';

export interface Enclenchement {
  id: string;
  type: TypeEnclenchement;
  condition: string;              // libellé réglementaire
  elements: string[];
  liberationAutomatique: boolean;
  delaiLiberation: number | null; // secondes (déclenchement d'approche)
}

// ---------------------------------------------------------------------------
// 4. POSTE
// ---------------------------------------------------------------------------

export type TypePoste =
  | 'mecanique'
  | 'PLI'       // poste à leviers individuels (EMU)
  | 'PML'       // poste à manettes libres
  | 'PRS'       // poste tout relais à transit souple
  | 'PRG'       // poste tout relais géographique
  | 'PRCI'      // poste à relais à commande informatique
  | 'PAI';      // poste d'aiguillage informatique

export type RegimeCantonnement =
  | 'CT'            // cantonnement téléphonique (S5A)
  | 'BMVU'          // block manuel de voie unique par appareils (S5C)
  | 'BAL'           // block automatique lumineux (S5D)
  | 'BAPR_CDV'      // BAPR à circuits de voie (S5G)
  | 'BAPR_CE_DV'    // BAPR à compteurs d'essieux, double voie (S5E)
  | 'BAPR_CE_VU'    // BAPR à compteurs d'essieux, voie unique (S5F)
  | 'ETCS_N1'
  | 'ETCS_N2';

export interface PosteDef {
  id: string;
  nom: string;
  type: TypePoste;
  regime: RegimeCantonnement[];
  ipcs: boolean;                  // installations permanentes de contresens
  consigneRose: string;           // référence du document source
}

// ---------------------------------------------------------------------------
// 5. DÉRANGEMENTS  (le chapitre absent du simulateur UK)
// ---------------------------------------------------------------------------

export type TypeDerangement =
  | 'signal_eteint'
  | 'signal_bloque_ferme'
  | 'aiguille_non_collee'
  | 'aiguille_sans_controle'
  | 'defaut_liberation_canton'    // cf. art. 406
  | 'compteur_essieux_desarme'
  | 'circuit_de_voie_occupe_a_tort'
  | 'pn_defaillant'
  | 'rupture_alimentation'
  | 'perte_liaison_radio';

export interface ProcedureDerangement {
  id: string;
  derangement: TypeDerangement;
  articleConsigne: string;        // ex. « art. 406 »
  etapes: EtapeProcedure[];
  documentsRequis: string[];      // dépêche, bulletin, autorisation...
  interlocuteurs: string[];       // régulateur, agent-circulation, conducteur
}

export interface EtapeProcedure {
  ordre: number;
  action: string;
  obligatoire: boolean;
  verification: string | null;    // ce que le stagiaire doit constater
}

export interface Derangement {
  id: string;
  type: TypeDerangement;
  cible: string;                  // id du signal, appareil ou canton
  declencheA: number;             // secondes depuis le début du scénario
  resoluA: number | null;
}

// ---------------------------------------------------------------------------
// 6. SCÉNARIO ET ÉVALUATION
// ---------------------------------------------------------------------------

export interface Scenario {
  id: string;
  titre: string;
  gare: string;
  description: string;
  niveau: 'initiation' | 'intermediaire' | 'avance';
  heureDebut: number;
  trains: HoraireTrain[];
  derangements: Derangement[];
  travaux: Travaux[];
  objectifs: Objectif[];
}

export interface Travaux {
  id: string;
  cantons: string[];
  debut: number;
  fin: number;
  limitation: number | null;      // km/h, null = interdiction
  protection: 'ITC' | 'ITP' | 'TIV_temporaire';
}

export interface Objectif {
  id: string;
  libelle: string;
  reference: string;              // article du règlement ONCF
  evaluation: 'reglementaire' | 'ponctualite' | 'securite';
  critique: boolean;              // une faute critique = échec
}

export interface Faute {
  t: number;
  objectifId: string | null;
  libelle: string;
  reference: string;
  gravite: 'remarque' | 'faute' | 'faute_critique';
}

// ---------------------------------------------------------------------------
// 7. DÉFINITION COMPLÈTE D'UNE GARE
// ---------------------------------------------------------------------------

export interface GareDef {
  id: string;
  nom: string;
  pkDebut: number;
  pkFin: number;
  poste: PosteDef;
  voies: VoieDef[];
  quais: QuaiDef[];
  limites: LimiteDef[];           // gares encadrantes
  noeuds: NoeudDef[];
  cantons: CantonDef[];
  appareils: AppareilDeVoieDef[];
  signaux: SignalDef[];
  itineraires: Itineraire[];
  enclenchements: Enclenchement[];
  procedures: ProcedureDerangement[];
  largeur: number;
  hauteur: number;
}

export interface VoieDef {
  id: string;
  nom: string;                    // « V1 », « V2 », « voie 3 »
  nature: NatureVoie;
  sens: Sens | 'banalisee';
  y: number;
}

export interface QuaiDef {
  id: string;
  nom: string;
  voies: string[];
  longueur: number;
  x: number;
}

export interface LimiteDef {
  id: string;
  nom: string;
  pk: number;
  cote: 'pair' | 'impair';
}

export interface NoeudDef {
  id: string;
  pk: number;
  y: number;
  nature: 'limite' | 'quai' | 'appareil' | 'intermediaire';
  transitions: Transition[];
}

export interface Transition {
  cantonEntrant: string;
  appareilId?: string;
  position?: PositionAiguille;
  cantonSortant: string;
}

export interface HoraireTrain {
  numero: string;                 // numéro de circulation
  designation: string;
  nature: 'voyageurs' | 'fret' | 'TGV' | 'travaux' | 'haut_le_pied';
  voie: string;
  sens: Sens;
  origine: string;
  destination: string;
  limiteEntree: string;
  limiteSortie: string;
  heureEntree: number;
  arrets: ArretHoraire[];
  vitesseMax: number;
  longueur: number;
  masse: number;
}

export interface ArretHoraire {
  quaiId: string;
  arrivee: number;
  depart: number;
}

// ---------------------------------------------------------------------------
// 8. ÉTAT DE SIMULATION
// ---------------------------------------------------------------------------

export type EtatTrain =
  | 'prevu'
  | 'a_l_approche'
  | 'en_marche'
  | 'en_station'
  | 'arrete'
  | 'sorti';

export interface Train {
  uid: number;
  numero: string;
  designation: string;
  nature: HoraireTrain['nature'];
  voie: string;
  sens: Sens;
  origine: string;
  destination: string;
  limiteSortie: string;
  parcours: string[];
  longueurs: number[];
  longueurTotale: number;
  arrets: ArretCalcule[];
  prochainArret: number;
  position: number;
  vitesse: number;
  etat: EtatTrain;
  stationneJusqua: number | null;
  entre: boolean;
  sorti: boolean;
  longueur: number;
}

export interface ArretCalcule {
  quaiId: string;
  cantonId: string;
  arrivee: number;
  depart: number;
  positionArret: number;
}

export interface ItineraireEtabli {
  itineraireId: string;
  signalOrigine: string;
  trainUid: number | null;
  engage: boolean;
  approcheEnclenchee: boolean;
}

export interface EntreeJournal {
  t: number;
  nature: 'info' | 'ok' | 'alerte' | 'faute';
  message: string;
  reference?: string;
}

export interface VueTrain {
  uid: number;
  numero: string;
  designation: string;
  voie: string;
  sens: Sens;
  etat: EtatTrain;
  position: number;
  vitesse: number;
  cantonId: string | null;
  prochainArret: string | null;
  retard: number;
}

export interface VueSimulation {
  horloge: number;
  enMarche: boolean;
  acceleration: number;
  occupation: Record<string, number>;
  indications: Record<string, IndicationSignal>;
  positionsAppareils: Record<string, PositionAiguille>;
  appareilsImmobilises: Record<string, string>;
  itineraires: ItineraireEtabli[];
  derangementsActifs: Derangement[];
  trains: VueTrain[];
  journal: EntreeJournal[];
  fautes: Faute[];
  selection: { nature: 'signal' | 'appareil' | 'train' | null; id: string | null };
}

export interface RefusItineraire {
  ok: false;
  motif: string;
  reference?: string;
}

export type ResultatItineraire = { ok: true } | RefusItineraire;
