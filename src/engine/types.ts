// Modèle de données — Sillon
//
// La gare est décrite comme un GRAPHE : des nœuds (joints, pointes
// d'aiguille, signaux, limites) reliés par des zones (circuits de voie).
// Le moteur suit le graphe selon la position réelle des aiguilles : un train
// va là où les aiguilles le dirigent, pas là où l'horaire voudrait qu'il aille.
//
// La structure suit les chapitres de la consigne d'utilisation des
// installations de sécurité (« consigne rose », S6A art. 107) :
//   plan de voies          -> NoeudDef, ZoneDef, AiguilleDef
//   signalisation          -> SignalDef
//   tableau d'itinéraires  -> Itineraire (calculé depuis la géométrie)
//   enclenchements         -> appliqués par le moteur, cités dans les refus
//   dérangements           -> Evenement + mesures évaluées

// ---------------------------------------------------------------------------
// Signalisation (Règlement S1A)
// ---------------------------------------------------------------------------

export type Feu =
  | 'eteint'
  | 'rouge'
  | 'rouge_clignotant'
  | 'jaune'
  | 'jaune_clignotant'
  | 'vert'
  | 'vert_clignotant'
  | 'blanc'
  | 'blanc_clignotant'
  | 'violet'
  | 'double_jaune_horizontal'
  | 'double_jaune_vertical'
  | 'double_jaune_horizontal_clignotant'
  | 'double_jaune_vertical_clignotant';

export interface IndicationSignal {
  feux: Feu[];
  nom: string;
  vitesseImposee: number | null; // km/h ; 0 = arrêt ; null = vitesse de la ligne
  franchissable: boolean;
  conditionsFranchissement?: string;
}

export type TypeSignal =
  | 'carre'
  | 'carre_violet'
  | 'guidon_arret'
  | 'semaphore'
  | 'feu_rouge_clignotant'
  | 'disque'
  | 'avertissement'
  | 'feu_jaune_clignotant'
  | 'feu_vert_clignotant'
  | 'sfpn'
  | 'feu_vert'
  | 'feu_blanc'
  | 'feu_blanc_clignotant'
  | 'ralentissement_30'
  | 'rappel_30'
  | 'ralentissement_60'
  | 'rappel_60';

// Plaque d'identification (art. 220-221).
export type Plaque = 'Nf' | 'F' | 'PR' | 'BM' | 'D' | 'A' | 'SFPN' | 'GA';

// Sens de marche. G2D : vers Kénitra (x croissant). D2G : vers Casablanca.
export type Sens = 'G2D' | 'D2G';

export type RegimeCantonnement = 'BAL' | 'CT' | 'BAPR_CDV' | 'BAPR_CE' | 'BM';

// Fonction d'exploitation du signal dans le moteur.
//   carre          : signal de protection commandé par l'agent (itinéraires)
//   semaphore_bal  : signal de block automatique, commandé par les zones
//   avertissement  : signal d'annonce seul (écran circulaire)
export type FonctionSignal = 'carre' | 'semaphore_bal' | 'avertissement';

// ---------------------------------------------------------------------------
// Plan de voies
// ---------------------------------------------------------------------------

export interface NoeudDef {
  id: string;
  x: number;      // mètres depuis la limite côté Casablanca
  rang: number;   // ligne d'affichage au TCO (0 = voie du haut)
}

export type NatureZone = 'pleine_voie' | 'gare' | 'quai' | 'diagonale' | 'evitement';

export interface ZoneDef {
  id: string;
  label: string;
  a: string;          // nœud côté x faible
  b: string;          // nœud côté x fort
  voie: string;       // V1, V2, V4, V6, VU, ou « X1 » pour une diagonale
  nature: NatureZone;
  vitesse: number;    // km/h
  quai?: string;
  segment?: string;   // segment de pleine voie auquel la zone appartient
}

export type Talonnabilite = 'non' | 'TNR' | 'TR';

export interface AiguilleDef {
  id: string;
  label: string;
  noeud: string;
  pointe: string;     // zone côté pointe
  directe: string;    // zone de la branche directe
  deviee: string;     // zone de la branche déviée
  vitesseDeviee: number;
  talonnable: Talonnabilite;
  paire?: string;     // aiguille conjuguée d'une communication
}

export interface SignalDef {
  id: string;
  label: string;
  noeud: string;
  sens: Sens;
  fonction: FonctionSignal;
  types: TypeSignal[];
  plaque: Plaque;
  ecranCirculaire: boolean;
  oeilleton: boolean;
}

export interface LimiteDef {
  id: string;
  nom: string;
  noeud: string;
  destination: string; // « Casablanca », « Kénitra », « Gare B »
}

export interface SegmentDef {
  id: string;
  nom: string;
  regime: RegimeCantonnement;
  voieUnique: boolean;
  gareVoisine?: string;
}

export interface QuaiDef {
  id: string;
  nom: string;
  zone: string;
  xDebut: number;
  xFin: number;
}

export interface GareDef {
  id: string;
  nom: string;
  sousTitre: string;
  fictive: true;
  noeuds: NoeudDef[];
  zones: ZoneDef[];
  aiguilles: AiguilleDef[];
  signaux: SignalDef[];
  limites: LimiteDef[];
  segments: SegmentDef[];
  quais: QuaiDef[];
  heurtoirs: string[];
  longueur: number;
}

// ---------------------------------------------------------------------------
// Tableau des itinéraires (calculé)
// ---------------------------------------------------------------------------

export type PositionAiguille = 'directe' | 'deviee';

export interface Itineraire {
  id: string;
  numero: string;
  origine: string;              // signal
  destination: string;          // signal, limite ou « heurtoir »
  destinationLabel: string;
  sens: Sens;
  zones: string[];
  aiguilles: { id: string; position: PositionAiguille }[];
  flanc: { id: string; position: PositionAiguille }[];
  glissement: string | null;
  devie: boolean;
  vitesse: number;
  segmentSortie: string | null;
  incompatibles: string[];
}

// ---------------------------------------------------------------------------
// Scénario
// ---------------------------------------------------------------------------

export type NatureTrain = 'voyageurs' | 'fret' | 'TGV' | 'travaux';

export interface HoraireTrain {
  numero: string;
  nature: NatureTrain;
  designation: string;
  entree: string;               // limite d'entrée
  heureEntree: number;          // secondes depuis le début du scénario
  destination: string;          // limite de sortie attendue
  arret?: { duree: number; depart: number }; // départ : secondes depuis le début
  passage?: number;             // heure de passage prévue (train sans arrêt)
  vmax: number;
  longueur: number;
  voiePrevue?: string;          // voie de réception prévue (indicative)
}

export type Evenement =
  | { t: number; type: 'rate_ouverture'; signal: string }
  | { t: number; type: 'extinction'; signal: string }
  | { t: number; type: 'aiguille_derangement'; aiguille: string; cause: 'moteur' | 'aiguille' }
  | { t: number; type: 'zone_occupee_a_tort'; zone: string }
  | { t: number; type: 'message'; de: string; texte: string };

export interface EtapeGuide {
  titre: string;
  texte: string;
  // Si absent : l'étape se valide avec le bouton « Suivant ».
  condition?: (s: SimulationLecture) => boolean;
  surbrillance?: string[];
}

export type Niveau = 'lecon' | 'initiation' | 'intermediaire' | 'avance';

export interface Scenario {
  id: string;
  titre: string;
  resume: string;
  niveau: Niveau;
  articles: string[];
  heureDebut: number;           // heure d'horloge au début (secondes)
  duree: number;                // durée max (secondes de simulation)
  trains: HoraireTrain[];
  evenements: Evenement[];
  objectifs: string[];
  guide?: EtapeGuide[];
  itinerairesInitiaux?: string[];
  demarrerEnMarche?: boolean;
  delaiAgent?: number;          // délai d'arrivée d'un agent d'entretien
}

// Lecture seule de la simulation, utilisée par les guides.
export interface SimulationLecture {
  horloge: number;
  enMarche: boolean;
  itineraireForme(origine: string, destination?: string): boolean;
  signalOuvert(id: string): boolean;
  trainPasse(numero: string, noeud: string): boolean;
  trainSorti(numero: string): boolean;
  trainArrete(numero: string): boolean;
  selection: Selection;
  actionFaite(type: TypeAction, cible?: string): boolean;
  aiguillePosition(id: string): PositionAiguille;
}

// ---------------------------------------------------------------------------
// Actions de l'agent (mesures)
// ---------------------------------------------------------------------------

export type TypeAction =
  | 'former_itineraire'
  | 'detruire_itineraire'
  | 'fermer_signal'
  | 'manoeuvrer_aiguille'
  | 'manoeuvre_a_la_main'
  | 'poser_boulon_calage'
  | 'examiner_aiguille'
  | 'annuler_verrou'
  | 'verifier_ppca'
  | 'reconnaissance_zone'
  | 'confirmer_train_complet'
  | 'aviser_signalisation'
  | 'aviser_voie'
  | 'inscrire_carnet'
  | 'bulletin_cba'
  | 'bulletin_363c'
  | 'bulletin_mv'
  | 'ordre_verbal_au_pas'
  | 'demander_voie_libre'
  | 'donner_voie_libre'
  | 'refuser_voie_libre';

export interface ActionAgent {
  t: number;
  type: TypeAction;
  cible?: string;
  detail?: string;
}

export type Selection =
  | { nature: 'signal'; id: string }
  | { nature: 'aiguille'; id: string }
  | { nature: 'zone'; id: string }
  | { nature: 'train'; id: string }
  | { nature: null; id: null };

// ---------------------------------------------------------------------------
// Évaluation
// ---------------------------------------------------------------------------

export type Gravite = 'remarque' | 'faute' | 'critique';

export interface Faute {
  t: number;
  gravite: Gravite;
  libelle: string;
  reference: string;
  explication?: string;
}

export interface EntreeJournal {
  t: number;
  nature: 'info' | 'ok' | 'alerte' | 'faute' | 'radio';
  message: string;
  reference?: string;
}

// Message radio ou téléphone, avec réponses possibles.
export interface MessageRadio {
  id: string;
  t: number;
  de: string;
  texte: string;
  train?: string;
  signal?: string;
  reponses: { action: TypeAction | 'attendre'; libelle: string }[];
  traite: boolean;
}
