import { construireGare, type DefVoie } from './construire';
import type { SignalDef, TypeSignal } from '../engine/types';

// GARE-ÉCOLE « BAB SILLON » — FICTIVE
//
// Configuration inspirée de l'axe Casablanca–Kénitra tel que décrit dans la
// Consigne Casa/Kénitra (art. 2 à 4) et le Livret de Signalisation Vol. 1
// § 51.3 : trois voies principales BANALISÉES (V1, V2, V4) en B.A.L.
// S'y ajoutent, pour la formation, une voie d'évitement (V6) et un
// embranchement vers une voie unique en cantonnement téléphonique (S5A).
//
// Le plan, les numéros et les vitesses sont inventés. Ils ne décrivent aucune
// gare réelle et ne remplacent aucune consigne d'établissement.

const plainePleineVoie = (voie: string, cote: 'O' | 'E', idx: number) => ({
  nature: 'pleine_voie' as const,
  vitesse: 160,
  segment: `${cote}-${voie}`,
  label: `Canton ${voie} ${cote === 'O' ? 'côté Casa' : 'côté Kénitra'} ${idx}`,
});

function voiePrincipale(voie: string, rang: number, xs: number[], quai: string): DefVoie {
  return {
    voie,
    rang,
    xs,
    zone: (xa, xb) => {
      if (xb <= 800) return plainePleineVoie(voie, 'O', 2);
      if (xb <= 1500) return plainePleineVoie(voie, 'O', 1);
      if (xa >= 4400) return plainePleineVoie(voie, 'E', 2);
      if (xa >= 3200) return plainePleineVoie(voie, 'E', 1);
      if (xa === 1900 && xb === 2700)
        return { nature: 'quai', vitesse: 100, quai, label: `${voie} à quai` };
      return { nature: 'gare', vitesse: 100, label: `${voie} ${xa}–${xb}` };
    },
  };
}

const CARRE_ENTREE: TypeSignal[] = [
  'carre', 'semaphore', 'avertissement', 'feu_vert', 'rappel_30', 'rappel_60', 'ralentissement_30',
];
const CARRE_SORTIE: TypeSignal[] = [
  'carre', 'semaphore', 'avertissement', 'feu_vert', 'rappel_30', 'rappel_60',
];
const BAL: TypeSignal[] = ['semaphore', 'avertissement', 'feu_vert', 'ralentissement_30'];

type S = Omit<SignalDef, 'noeud'> & { a: [string, number] };

const carre = (id: string, voie: string, x: number, sens: 'G2D' | 'D2G', types: TypeSignal[], oeilleton = true): S => ({
  id, label: id.replace(/^C/, 'C '), a: [voie, x], sens, fonction: 'carre', types,
  plaque: 'Nf', ecranCirculaire: false, oeilleton,
});
const bal = (id: string, voie: string, x: number, sens: 'G2D' | 'D2G'): S => ({
  id, label: id.replace(/^S/, 'S '), a: [voie, x], sens, fonction: 'semaphore_bal', types: BAL,
  plaque: 'F', ecranCirculaire: false, oeilleton: false,
});

export const babSillon = construireGare({
  id: 'bab-sillon',
  nom: 'Bab Sillon',
  sousTitre: 'Gare-école fictive — trois voies banalisées en B.A.L., évitement, embranchement de voie unique',
  longueur: 6000,
  voies: [
    voiePrincipale('V1', 0, [0, 800, 1500, 1600, 1900, 2700, 2950, 3200, 4400, 6000], 'Q1'),
    voiePrincipale('V2', 1, [0, 800, 1500, 1620, 1750, 1900, 2700, 2800, 2970, 3200, 4400, 6000], 'Q2'),
    voiePrincipale('V4', 2, [0, 800, 1500, 1780, 1850, 1900, 2700, 2750, 2820, 3050, 3200, 4400, 6000], 'Q4'),
    {
      voie: 'V6', rang: 3, xs: [1950, 2650],
      zone: () => ({ nature: 'evitement', vitesse: 30, label: 'V6 — évitement' }),
    },
    {
      voie: 'VU', rang: 3, xs: [3150, 3200, 4400, 6000],
      zone: (xa) =>
        xa >= 3200
          ? { nature: 'pleine_voie', vitesse: 100, segment: 'VU', label: `Voie unique ${xa === 3200 ? 1 : 2}` }
          : { nature: 'gare', vitesse: 60, label: 'VU entrée de gare' },
    },
  ],
  diagonales: [
    { id: 'X1', de: ['V1', 1600], vers: ['V2', 1750], vitesse: 30 },
    { id: 'X2', de: ['V2', 1620], vers: ['V4', 1780], vitesse: 30 },
    { id: 'XG', de: ['V4', 1850], vers: ['V6', 1950], vitesse: 30 },
    { id: 'XE', de: ['V6', 2650], vers: ['V4', 2750], vitesse: 30 },
    { id: 'X4', de: ['V2', 2800], vers: ['V1', 2950], vitesse: 30 },
    { id: 'X5', de: ['V4', 2820], vers: ['V2', 2970], vitesse: 30 },
    { id: 'XU', de: ['V4', 3050], vers: ['VU', 3150], vitesse: 60 },
  ],
  aiguilles: [
    { id: '101', sur: ['V1', 1600], diagonale: 'X1', paire: '102' },
    { id: '102', sur: ['V2', 1750], diagonale: 'X1', paire: '101' },
    { id: '103', sur: ['V2', 1620], diagonale: 'X2', paire: '104' },
    { id: '104', sur: ['V4', 1780], diagonale: 'X2', paire: '103' },
    { id: '106', sur: ['V4', 1850], diagonale: 'XG' },
    { id: '207', sur: ['V4', 2750], diagonale: 'XE' },
    { id: '201', sur: ['V2', 2800], diagonale: 'X4', paire: '202' },
    { id: '202', sur: ['V1', 2950], diagonale: 'X4', paire: '201' },
    { id: '203', sur: ['V4', 2820], diagonale: 'X5', paire: '204' },
    { id: '204', sur: ['V2', 2970], diagonale: 'X5', paire: '203' },
    { id: '205', sur: ['V4', 3050], diagonale: 'XU' },
  ],
  signaux: [
    // Sens G2D — vers Kénitra
    bal('S1', 'V1', 800, 'G2D'), bal('S3', 'V2', 800, 'G2D'), bal('S5', 'V4', 800, 'G2D'),
    carre('C11', 'V1', 1500, 'G2D', CARRE_ENTREE),
    carre('C13', 'V2', 1500, 'G2D', CARRE_ENTREE),
    carre('C15', 'V4', 1500, 'G2D', CARRE_ENTREE),
    carre('C31', 'V1', 2700, 'G2D', CARRE_SORTIE),
    carre('C33', 'V2', 2700, 'G2D', CARRE_SORTIE),
    carre('C35', 'V4', 2700, 'G2D', CARRE_SORTIE),
    carre('C37', 'V6', 2650, 'G2D', CARRE_SORTIE),
    bal('S7', 'V1', 4400, 'G2D'), bal('S9', 'V2', 4400, 'G2D'), bal('S11', 'V4', 4400, 'G2D'),
    // Sens D2G — vers Casablanca
    bal('S8', 'V1', 4400, 'D2G'), bal('S10', 'V2', 4400, 'D2G'), bal('S12', 'V4', 4400, 'D2G'),
    {
      id: 'A28', label: 'A 28', a: ['VU', 4400], sens: 'D2G', fonction: 'avertissement',
      types: ['avertissement', 'feu_vert'], plaque: 'A', ecranCirculaire: true, oeilleton: false,
    },
    carre('C22', 'V1', 3200, 'D2G', CARRE_ENTREE),
    carre('C24', 'V2', 3200, 'D2G', CARRE_ENTREE),
    carre('C26', 'V4', 3200, 'D2G', CARRE_ENTREE),
    // Entrée depuis une section sans block automatique : pas d'œilleton.
    carre('C28', 'VU', 3200, 'D2G', CARRE_ENTREE, false),
    carre('C42', 'V1', 1900, 'D2G', CARRE_SORTIE),
    carre('C44', 'V2', 1900, 'D2G', CARRE_SORTIE),
    carre('C46', 'V4', 1900, 'D2G', CARRE_SORTIE),
    carre('C48', 'V6', 1950, 'D2G', CARRE_SORTIE),
    bal('S2', 'V1', 800, 'D2G'), bal('S4', 'V2', 800, 'D2G'), bal('S6', 'V4', 800, 'D2G'),
  ],
  limites: [
    { id: 'CASA-V1', nom: 'V1 vers Casablanca', a: ['V1', 0], destination: 'Casablanca' },
    { id: 'CASA-V2', nom: 'V2 vers Casablanca', a: ['V2', 0], destination: 'Casablanca' },
    { id: 'CASA-V4', nom: 'V4 vers Casablanca', a: ['V4', 0], destination: 'Casablanca' },
    { id: 'KEN-V1', nom: 'V1 vers Kénitra', a: ['V1', 6000], destination: 'Kénitra' },
    { id: 'KEN-V2', nom: 'V2 vers Kénitra', a: ['V2', 6000], destination: 'Kénitra' },
    { id: 'KEN-V4', nom: 'V4 vers Kénitra', a: ['V4', 6000], destination: 'Kénitra' },
    { id: 'GARE-B', nom: 'Voie unique vers Gare B', a: ['VU', 6000], destination: 'Gare B' },
  ],
  segments: [
    { id: 'O-V1', nom: 'V1 côté Casablanca', regime: 'BAL', voieUnique: false },
    { id: 'O-V2', nom: 'V2 côté Casablanca', regime: 'BAL', voieUnique: false },
    { id: 'O-V4', nom: 'V4 côté Casablanca', regime: 'BAL', voieUnique: false },
    { id: 'E-V1', nom: 'V1 côté Kénitra', regime: 'BAL', voieUnique: false },
    { id: 'E-V2', nom: 'V2 côté Kénitra', regime: 'BAL', voieUnique: false },
    { id: 'E-V4', nom: 'V4 côté Kénitra', regime: 'BAL', voieUnique: false },
    { id: 'VU', nom: 'Voie unique vers Gare B', regime: 'CT', voieUnique: true, gareVoisine: 'Gare B' },
  ],
  quais: [
    { id: 'Q1', nom: 'Quai voie 1', voie: 'V1', zoneX: 1900, xDebut: 2000, xFin: 2600 },
    { id: 'Q2', nom: 'Quai voie 2', voie: 'V2', zoneX: 1900, xDebut: 2000, xFin: 2600 },
    { id: 'Q4', nom: 'Quai voie 4', voie: 'V4', zoneX: 1900, xDebut: 2000, xFin: 2600 },
  ],
});
