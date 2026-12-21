import type { GareDef, Scenario } from '../engine/types';

// GARE MODÈLE — axe Casablanca–Kénitra
//
// Configuration réelle de l'axe (Consigne Casa/Kénitra, art. 2 à 4, reprise au
// Livret de Signalisation Vol. 1 § 51.3) : trois voies principales BANALISÉES
// — voie 1, voie 2, voie 4 — en cantonnement B.A.L.
//
// Voie banalisée : régime d'exploitation d'une ligne à une ou plusieurs voies
// parcourues par les trains des deux sens. Des installations de sécurité
// s'opposent à l'expédition de deux trains de sens contraire à la rencontre
// l'un de l'autre. Sur une ligne à plusieurs voies banalisées, les trains d'un
// même sens peuvent circuler indifféremment sur l'une quelconque des voies.
//
// ⚠️ GARE MODÈLE. Le plan de voies, les numéros de signaux, les tangentes
// d'appareils et le tableau d'itinéraires ci-dessous sont PLAUSIBLES mais NON
// RELEVÉS sur le terrain. Ils servent à valider le moteur. Ils doivent être
// remplacés par les annexes de la consigne d'utilisation des installations de
// sécurité du poste réel avant tout usage en formation.

const V = { v1: 0, v2: 1, v4: 2 } as const;
const Y = (v: number) => 80 + v * 70;

export const gareModele: GareDef = {
  id: 'gare-modele-ck',
  nom: 'Gare modèle — axe Casablanca–Kénitra',
  pkDebut: 139.0,
  pkFin: 142.0,
  poste: {
    id: 'poste-modele',
    nom: 'Poste modèle',
    type: 'PAI',
    regime: ['BAL'],
    ipcs: false,
    consigneRose: 'Gare modèle — aucune consigne réelle',
  },
  voies: [
    { id: 'V1', nom: 'Voie 1', nature: 'principale', sens: 'banalisee', y: Y(V.v1) },
    { id: 'V2', nom: 'Voie 2', nature: 'principale', sens: 'banalisee', y: Y(V.v2) },
    { id: 'V4', nom: 'Voie 4', nature: 'principale', sens: 'banalisee', y: Y(V.v4) },
  ],
  quais: [
    { id: 'Q1', nom: 'Quai 1', voies: ['V1'], longueur: 300, x: 480 },
    { id: 'Q2', nom: 'Quai 2', voies: ['V2'], longueur: 300, x: 480 },
    { id: 'Q4', nom: 'Quai 4', voies: ['V4'], longueur: 300, x: 480 },
  ],
  limites: [
    { id: 'CASA', nom: 'vers Casablanca', pk: 139.0, cote: 'pair' },
    { id: 'KEN', nom: 'vers Kénitra', pk: 142.0, cote: 'impair' },
  ],
  noeuds: [
    { id: 'N-O', pk: 139.0, y: Y(V.v2), nature: 'limite', transitions: [] },
    { id: 'N-A', pk: 140.0, y: Y(V.v1), nature: 'appareil', transitions: [
      { cantonEntrant: 'Z1-O', appareilId: 'AIG-101', position: 'directe', cantonSortant: 'Z1-Q' },
      { cantonEntrant: 'Z1-O', appareilId: 'AIG-101', position: 'deviee', cantonSortant: 'Z2-Q' },
    ] },
    { id: 'N-B', pk: 140.0, y: Y(V.v4), nature: 'appareil', transitions: [
      { cantonEntrant: 'Z4-O', appareilId: 'AIG-103', position: 'directe', cantonSortant: 'Z4-Q' },
      { cantonEntrant: 'Z4-O', appareilId: 'AIG-103', position: 'deviee', cantonSortant: 'Z2-Q' },
    ] },
    { id: 'N-Q', pk: 140.6, y: Y(V.v2), nature: 'quai', transitions: [] },
    { id: 'N-C', pk: 141.2, y: Y(V.v1), nature: 'appareil', transitions: [
      { cantonEntrant: 'Z1-Q', appareilId: 'AIG-102', position: 'directe', cantonSortant: 'Z1-E' },
      { cantonEntrant: 'Z2-Q', appareilId: 'AIG-102', position: 'deviee', cantonSortant: 'Z1-E' },
    ] },
    { id: 'N-D', pk: 141.2, y: Y(V.v4), nature: 'appareil', transitions: [
      { cantonEntrant: 'Z4-Q', appareilId: 'AIG-104', position: 'directe', cantonSortant: 'Z4-E' },
      { cantonEntrant: 'Z2-Q', appareilId: 'AIG-104', position: 'deviee', cantonSortant: 'Z4-E' },
    ] },
    { id: 'N-E', pk: 142.0, y: Y(V.v2), nature: 'limite', transitions: [] },
  ],
  cantons: [
    { id: 'Z1-O', voie: 'V1', nature: 'principale', de: 'N-O', vers: 'N-A', longueur: 1000, vitesseMax: 160, detection: 'circuit_de_voie' },
    { id: 'Z2-O', voie: 'V2', nature: 'principale', de: 'N-O', vers: 'N-Q', longueur: 1600, vitesseMax: 160, detection: 'circuit_de_voie' },
    { id: 'Z4-O', voie: 'V4', nature: 'principale', de: 'N-O', vers: 'N-B', longueur: 1000, vitesseMax: 160, detection: 'circuit_de_voie' },
    { id: 'Z1-Q', voie: 'V1', nature: 'quai', de: 'N-A', vers: 'N-C', longueur: 1200, vitesseMax: 60, detection: 'circuit_de_voie', quaiId: 'Q1' },
    { id: 'Z2-Q', voie: 'V2', nature: 'quai', de: 'N-A', vers: 'N-C', longueur: 1200, vitesseMax: 60, detection: 'circuit_de_voie', quaiId: 'Q2' },
    { id: 'Z4-Q', voie: 'V4', nature: 'quai', de: 'N-B', vers: 'N-D', longueur: 1200, vitesseMax: 60, detection: 'circuit_de_voie', quaiId: 'Q4' },
    { id: 'Z1-E', voie: 'V1', nature: 'principale', de: 'N-C', vers: 'N-E', longueur: 800, vitesseMax: 160, detection: 'circuit_de_voie' },
    { id: 'Z2-E', voie: 'V2', nature: 'principale', de: 'N-Q', vers: 'N-E', longueur: 800, vitesseMax: 160, detection: 'circuit_de_voie' },
    { id: 'Z4-E', voie: 'V4', nature: 'principale', de: 'N-D', vers: 'N-E', longueur: 800, vitesseMax: 160, detection: 'circuit_de_voie' },
  ],
  appareils: [
    {
      id: 'AIG-101', label: 'Aig. 101', type: 'aiguillage_simple', noeud: 'N-A',
      pk: 140.0, tangente: '0,11', vitesseDeviee: 30, positionNormale: 'directe',
      talonnable: false, x: 300, y: Y(V.v1),
      composants: { demiAiguillages: 2, contreAiguilles: true, coeur: 'monobloc', contreRails: true, tringles: 2, moteur: 'MCEM91', verrouillage: 'VCC', controleDePosition: true },
    },
    {
      id: 'AIG-102', label: 'Aig. 102', type: 'aiguillage_simple', noeud: 'N-C',
      pk: 141.2, tangente: '0,11', vitesseDeviee: 30, positionNormale: 'directe',
      talonnable: true, x: 700, y: Y(V.v1),
      composants: { demiAiguillages: 2, contreAiguilles: true, coeur: 'monobloc', contreRails: true, tringles: 2, moteur: 'MCEM91', verrouillage: 'VCC', controleDePosition: true },
    },
    {
      id: 'AIG-103', label: 'Aig. 103', type: 'aiguillage_simple', noeud: 'N-B',
      pk: 140.0, tangente: '0,11', vitesseDeviee: 30, positionNormale: 'directe',
      talonnable: false, x: 300, y: Y(V.v4),
      composants: { demiAiguillages: 2, contreAiguilles: true, coeur: 'monobloc', contreRails: true, tringles: 2, moteur: 'MCEM91', verrouillage: 'VCC', controleDePosition: true },
    },
    {
      id: 'AIG-104', label: 'Aig. 104', type: 'aiguillage_simple', noeud: 'N-D',
      pk: 141.2, tangente: '0,11', vitesseDeviee: 30, positionNormale: 'directe',
      talonnable: true, x: 700, y: Y(V.v4),
      composants: { demiAiguillages: 2, contreAiguilles: true, coeur: 'monobloc', contreRails: true, tringles: 2, moteur: 'MCEM91', verrouillage: 'VCC', controleDePosition: true },
    },
  ],
  signaux: [
    // Carrés d'entrée — plaque Nf, œilleton (peuvent présenter le sémaphore).
    { id: 'C101', label: 'C 101', types: ['carre', 'semaphore'], plaque: 'Nf', ecranCirculaire: false, oeilleton: true, noeud: 'N-A', voie: 'V1', sens: 'impair', protege: 'Z1-Q', pk: 139.95, x: 285, y: Y(V.v1), cote: -1 },
    { id: 'C103', label: 'C 103', types: ['carre', 'semaphore'], plaque: 'Nf', ecranCirculaire: false, oeilleton: true, noeud: 'N-B', voie: 'V4', sens: 'impair', protege: 'Z4-Q', pk: 139.95, x: 285, y: Y(V.v4), cote: -1 },
    { id: 'C102', label: 'C 102', types: ['carre', 'semaphore'], plaque: 'Nf', ecranCirculaire: false, oeilleton: true, noeud: 'N-C', voie: 'V1', sens: 'impair', protege: 'Z1-E', pk: 141.15, x: 685, y: Y(V.v1), cote: -1 },
    { id: 'C104', label: 'C 104', types: ['carre', 'semaphore'], plaque: 'Nf', ecranCirculaire: false, oeilleton: true, noeud: 'N-D', voie: 'V4', sens: 'impair', protege: 'Z4-E', pk: 141.15, x: 685, y: Y(V.v4), cote: -1 },
    // Sémaphores BAL de pleine voie — plaque F.
    { id: 'S201', label: 'S 201', types: ['semaphore'], plaque: 'F', ecranCirculaire: false, oeilleton: false, noeud: 'N-O', voie: 'V2', sens: 'impair', protege: 'Z2-Q', pk: 139.05, x: 90, y: Y(V.v2), cote: -1 },
    { id: 'S202', label: 'S 202', types: ['semaphore'], plaque: 'F', ecranCirculaire: false, oeilleton: false, noeud: 'N-Q', voie: 'V2', sens: 'impair', protege: 'Z2-E', pk: 140.65, x: 500, y: Y(V.v2), cote: -1 },
    // Avertissements — écran circulaire, plaque A.
    { id: 'A101', label: 'A 101', types: ['avertissement'], plaque: 'A', ecranCirculaire: true, oeilleton: false, noeud: 'N-O', voie: 'V1', sens: 'impair', protege: 'Z1-O', pk: 139.05, x: 90, y: Y(V.v1), cote: -1 },
    { id: 'A103', label: 'A 103', types: ['avertissement'], plaque: 'A', ecranCirculaire: true, oeilleton: false, noeud: 'N-O', voie: 'V4', sens: 'impair', protege: 'Z4-O', pk: 139.05, x: 90, y: Y(V.v4), cote: -1 },
  ],
  itineraires: [
    { id: 'IT-1', numero: '1', type: 'train', signalOrigine: 'C101', destination: 'C102', designation: 'V1 → quai 1 → V1', cantons: ['Z1-Q'], appareils: [{ appareilId: 'AIG-101', position: 'directe' }, { appareilId: 'AIG-102', position: 'directe' }], protectionFlanc: [], zoneSuivante: 'Z1-E', longueurGlissement: 200, vitesseAdmise: 60, incompatibles: ['IT-2', 'IT-3'] },
    { id: 'IT-2', numero: '2', type: 'train', signalOrigine: 'C101', destination: 'C104', designation: 'V1 → quai 2 → V4', cantons: ['Z2-Q'], appareils: [{ appareilId: 'AIG-101', position: 'deviee' }, { appareilId: 'AIG-104', position: 'deviee' }], protectionFlanc: [{ appareilId: 'AIG-103', position: 'directe' }], zoneSuivante: 'Z4-E', longueurGlissement: 200, vitesseAdmise: 30, incompatibles: ['IT-1', 'IT-3', 'IT-4'] },
    { id: 'IT-3', numero: '3', type: 'train', signalOrigine: 'C101', destination: 'C102', designation: 'V1 → quai 2 → V1', cantons: ['Z2-Q'], appareils: [{ appareilId: 'AIG-101', position: 'deviee' }, { appareilId: 'AIG-102', position: 'deviee' }], protectionFlanc: [], zoneSuivante: 'Z1-E', longueurGlissement: 200, vitesseAdmise: 30, incompatibles: ['IT-1', 'IT-2'] },
    { id: 'IT-4', numero: '4', type: 'train', signalOrigine: 'C103', destination: 'C104', designation: 'V4 → quai 4 → V4', cantons: ['Z4-Q'], appareils: [{ appareilId: 'AIG-103', position: 'directe' }, { appareilId: 'AIG-104', position: 'directe' }], protectionFlanc: [], zoneSuivante: 'Z4-E', longueurGlissement: 200, vitesseAdmise: 60, incompatibles: ['IT-2'] },
    // Itinéraires de sortie — sans eux les trains restent au carré de sortie.
    { id: 'IT-5', numero: '5', type: 'train', signalOrigine: 'C102', destination: 'KEN', designation: 'quai 1 → V1 vers Kénitra', cantons: ['Z1-E'], appareils: [], protectionFlanc: [], zoneSuivante: null, longueurGlissement: 0, vitesseAdmise: 160, incompatibles: [] },
    { id: 'IT-6', numero: '6', type: 'train', signalOrigine: 'C104', destination: 'KEN', designation: 'quai 4 → V4 vers Kénitra', cantons: ['Z4-E'], appareils: [], protectionFlanc: [], zoneSuivante: null, longueurGlissement: 0, vitesseAdmise: 160, incompatibles: [] },
    { id: 'IT-7', numero: '7', type: 'train', signalOrigine: 'S201', destination: 'S202', designation: 'V2 → traversée directe', cantons: ['Z2-O'], appareils: [], protectionFlanc: [], zoneSuivante: 'Z2-Q', longueurGlissement: 200, vitesseAdmise: 160, incompatibles: [] },
    { id: 'IT-8', numero: '8', type: 'train', signalOrigine: 'S202', destination: 'KEN', designation: 'V2 → sortie vers Kénitra', cantons: ['Z2-E'], appareils: [], protectionFlanc: [], zoneSuivante: null, longueurGlissement: 0, vitesseAdmise: 160, incompatibles: [] },
  ],
  enclenchements: [
    { id: 'ENC-1', type: 'itineraire', condition: 'Itinéraires sécants incompatibles — un seul établi à la fois', elements: ['IT-1', 'IT-2', 'IT-3'], liberationAutomatique: true, delaiLiberation: null },
    { id: 'ENC-2', type: 'aiguille', condition: "Aiguille immobilisée tant que l'itinéraire est établi (S6A art. 208-211)", elements: ['AIG-101', 'AIG-102', 'AIG-103', 'AIG-104'], liberationAutomatique: true, delaiLiberation: null },
    { id: 'ENC-3', type: 'approche', condition: "Enclenchement d'approche — destruction immédiate interdite train annoncé", elements: ['C101', 'C103'], liberationAutomatique: false, delaiLiberation: 120 },
  ],
  procedures: [
    {
      id: 'PR-SIGNAL-ETEINT',
      derangement: 'signal_eteint',
      articleConsigne: 'S1A art. 101, 112 ; S6A art. 112-114',
      etapes: [
        { ordre: 1, action: "Considérer le signal comme fermé, ou comme le signal le plus impératif possible (art. 101)", obligatoire: true, verification: 'Indication retenue' },
        { ordre: 2, action: "Lire la plaque d'identification pour déterminer le signal le plus impératif (art. 220-221)", obligatoire: true, verification: 'Plaque relevée' },
        { ordre: 3, action: 'Signaler par radio au Régulateur ou à la gare (art. 114)', obligatoire: true, verification: 'Accusé de réception' },
        { ordre: 4, action: 'Consigner au bulletin de traction', obligatoire: true, verification: 'Mention portée' },
      ],
      documentsRequis: ['bulletin de traction'],
      interlocuteurs: ['Régulateur', 'Chef de sécurité'],
    },
    {
      id: 'PR-CARRE-FERME',
      derangement: 'signal_bloque_ferme',
      articleConsigne: 'S1B chap. 1, art. 101, 103.1, 103.3',
      etapes: [
        { ordre: 1, action: 'Arrêt avant le signal', obligatoire: true, verification: 'Train à l\u2019arrêt' },
        { ordre: 2, action: "Se faire reconnaître : téléphone du signal, radio, ou au poste (art. 101)", obligatoire: true, verification: 'Liaison établie' },
        { ordre: 3, action: "Vérifier que toutes les conditions sont remplies : aiguilles disposées et collant (S6A et Consigne rose)", obligatoire: true, verification: 'Collage constaté' },
        { ordre: 4, action: 'Délivrer le bulletin C-BA (section en BAL ou BAPR à CdV) ou 363 C (autres sections)', obligatoire: true, verification: 'Bulletin numéroté et remis' },
        { ordre: 5, action: "Marche à vue jusqu'à la fin du canton ; 30 km/h au plus sur les appareils de voie protégés (art. 103.3)", obligatoire: true, verification: 'Vitesse respectée' },
      ],
      documentsRequis: ['bulletin C-BA', 'bulletin 363 C'],
      interlocuteurs: ['Chef de sécurité', 'Conducteur'],
    },
  ],
  largeur: 980,
  hauteur: 300,
};

export const scenarioModele: Scenario = {
  id: 'sc-modele-1',
  titre: 'Marche normale — trois voies banalisées',
  gare: gareModele.id,
  description:
    "Quatre circulations dans les deux sens sur voies banalisées. Établir les itinéraires, respecter les incompatibilités et les enclenchements d'aiguille.",
  niveau: 'initiation',
  heureDebut: 6 * 3600,
  trains: [
    { numero: '201', designation: 'Train de voyageurs Casa → Kénitra', nature: 'voyageurs', voie: 'V1', sens: 'impair', origine: 'Casablanca', destination: 'Kénitra', limiteEntree: 'CASA', limiteSortie: 'KEN', heureEntree: 6 * 3600 + 120, arrets: [{ quaiId: 'Q1', arrivee: 6 * 3600 + 300, depart: 6 * 3600 + 390 }], vitesseMax: 160, longueur: 220, masse: 450 },
    { numero: '304', designation: 'Train de voyageurs Kénitra → Casa', nature: 'voyageurs', voie: 'V4', sens: 'impair', origine: 'Kénitra', destination: 'Casablanca', limiteEntree: 'KEN', limiteSortie: 'CASA', heureEntree: 6 * 3600 + 300, arrets: [{ quaiId: 'Q4', arrivee: 6 * 3600 + 480, depart: 6 * 3600 + 570 }], vitesseMax: 160, longueur: 220, masse: 450 },
    { numero: '1502', designation: 'Train de marchandises', nature: 'fret', voie: 'V2', sens: 'impair', origine: 'Casablanca', destination: 'Kénitra', limiteEntree: 'CASA', limiteSortie: 'KEN', heureEntree: 6 * 3600 + 600, arrets: [], vitesseMax: 100, longueur: 480, masse: 1600 },
    { numero: '205', designation: 'Train de voyageurs Casa → Kénitra', nature: 'voyageurs', voie: 'V1', sens: 'impair', origine: 'Casablanca', destination: 'Kénitra', limiteEntree: 'CASA', limiteSortie: 'KEN', heureEntree: 6 * 3600 + 900, arrets: [{ quaiId: 'Q1', arrivee: 6 * 3600 + 1080, depart: 6 * 3600 + 1170 }], vitesseMax: 160, longueur: 220, masse: 450 },
  ],
  derangements: [],
  travaux: [],
  objectifs: [
    { id: 'OB-1', libelle: "Ne jamais établir deux itinéraires incompatibles", reference: 'S6A art. 212-213', evaluation: 'securite', critique: true },
    { id: 'OB-2', libelle: "Ne pas manœuvrer une aiguille immobilisée par un itinéraire", reference: 'S6A art. 208-211', evaluation: 'reglementaire', critique: true },
    { id: 'OB-3', libelle: 'Acheminer les quatre circulations sans retard supérieur à 5 min', reference: 'plan de transport', evaluation: 'ponctualite', critique: false },
  ],
};
