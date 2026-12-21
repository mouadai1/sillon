import type { IndicationSignal, SignalDef, TypeSignal } from './types';

// Indications de signalisation — Règlement S1A (ONCF), Titre I.
// Les numéros d'article renvoient au S1A tel que repris dans le Livret de
// Signalisation Vol. 1 (LGV Kénitra Centre, C140).
//
// Principe fondamental (art. 101) : tout agent doit obéissance passive et
// immédiate aux signaux le concernant. Un signal éteint ou d'aspect douteux
// est TOUJOURS considéré comme fermé, ou comme le signal le plus impératif
// qu'il puisse présenter.

// --- 1. Signaux d'arrêt absolu ---------------------------------------------

export const CARRE: IndicationSignal = {
  feux: ['rouge', 'rouge'],
  nom: 'Carré fermé',
  vitesseImposee: 0,
  franchissable: false,
  conditionsFranchissement:
    "Arrêt avant le signal. Se faire reconnaître (S1B art. 101). Franchissement sur bulletin C-BA (BAL/BAPR à CdV) ou 363 C, 30 km/h au plus sur les appareils de voie protégés (art. 103.3)",
};

export const CARRE_VIOLET: IndicationSignal = {
  feux: ['violet'],
  nom: 'Carré violet fermé',
  vitesseImposee: 0,
  franchissable: false,
  conditionsFranchissement: 'Arrêt absolu — voies de service (art. 204)',
};

export const GUIDON_ARRET: IndicationSignal = {
  feux: ['rouge'],
  nom: "Guidon d'arrêt fermé",
  vitesseImposee: 0,
  franchissable: false,
  conditionsFranchissement:
    "Bande lumineuse rouge horizontale — même obligation d'arrêt que le carré (art. 205)",
};

// --- 2. Signaux d'arrêt avec franchissement possible -----------------------

export const SEMAPHORE: IndicationSignal = {
  feux: ['rouge'],
  nom: 'Sémaphore fermé',
  vitesseImposee: 0,
  franchissable: true,
  conditionsFranchissement:
    "BAL / BAPR à CdV : franchi de lui-même, sans se faire reconnaître, marche à vue jusqu'à la fin du canton (art. 201). BM / BAPR à compteurs d'essieux : se faire reconnaître dès l'arrêt, bulletin S ou MV (art. 202-203)",
};

export const FEU_ROUGE_CLIGNOTANT: IndicationSignal = {
  feux: ['rouge_clignotant'],
  nom: 'Feu rouge clignotant',
  vitesseImposee: 15,
  franchissable: true,
  conditionsFranchissement:
    "Franchissable sans arrêt, marche à vue à 15 km/h au plus au franchissement, puis marche à vue jusqu'à la fin du canton suivant (art. 210)",
};

export const DISQUE: IndicationSignal = {
  feux: ['rouge', 'jaune'],
  nom: 'Disque fermé',
  vitesseImposee: 30,
  franchissable: true,
  conditionsFranchissement:
    "Réduction de vitesse, arrêt avant le premier appareil de voie, marche à vue, puis arrêt en gare (art. 207)",
};

// --- 3. Signaux d'annonce d'arrêt ------------------------------------------

export const AVERTISSEMENT: IndicationSignal = {
  feux: ['jaune'],
  nom: 'Avertissement',
  vitesseImposee: 30,
  franchissable: true,
  conditionsFranchissement:
    "Réduire de manière à ne pas dépasser 30 km/h à 200 m du signal annoncé. Si le signal annoncé est ouvert, reprise possible à sa hauteur (art. 211)",
};

export const FEU_JAUNE_CLIGNOTANT: IndicationSignal = {
  feux: ['jaune_clignotant'],
  nom: 'Feu jaune clignotant',
  vitesseImposee: 30,
  franchissable: true,
  conditionsFranchissement:
    "Précède un avertissement implanté à distance réduite, pouvant n'être que 500 m (art. 213)",
};

export const FEU_VERT_CLIGNOTANT: IndicationSignal = {
  feux: ['vert_clignotant'],
  nom: 'Feu vert clignotant — préannonce',
  vitesseImposee: 160,
  franchissable: true,
  conditionsFranchissement:
    "Train de vitesse limite > 160 km/h : ramener la vitesse à 160 km/h au plus tard au franchissement du panneau suivant. Train limité à 160 km/h ou moins : être en mesure d'appliquer le signal d'annonce d'arrêt ou de ralentissement suivant (art. 214bis)",
};

export const SFPN: IndicationSignal = {
  feux: ['jaune_clignotant'],
  nom: 'S.F.P.N. fermé',
  vitesseImposee: 30,
  franchissable: true,
  conditionsFranchissement:
    "Feu jaune clignotant en forme de croix — protège un PN non gardé à SAFA. 30 km/h au plus à 200 m du PN (art. 214)",
};

// --- 4. Feux à l'ouverture --------------------------------------------------

export const VOIE_LIBRE: IndicationSignal = {
  feux: ['vert'],
  nom: 'Voie libre',
  vitesseImposee: null,
  franchissable: true,
  conditionsFranchissement: 'Marche normale autorisée — voies principales (art. 217)',
};

export const FEU_BLANC: IndicationSignal = {
  feux: ['blanc'],
  nom: 'Feu blanc',
  vitesseImposee: null,
  franchissable: true,
  conditionsFranchissement:
    "Marche en manœuvre sur voies de service ; marche à vue à 30 km/h au plus si le carré violet ouvre vers une voie principale (art. 218)",
};

export const FEU_BLANC_CLIGNOTANT: IndicationSignal = {
  feux: ['blanc'],
  nom: 'Feu blanc clignotant',
  vitesseImposee: 30,
  franchissable: true,
  conditionsFranchissement:
    'Manœuvre de faible étendue — départ en ligne interdit (art. 219)',
};

// --- 5. Limitations de vitesse (art. 302, 303) ------------------------------
// Ralentissement = à distance.  Rappel = groupé au carré, au droit de l'aiguille.

export const RALENTISSEMENT_30: IndicationSignal = {
  feux: ['double_jaune_horizontal'],
  nom: 'Ralentissement 30',
  vitesseImposee: 30,
  franchissable: true,
  conditionsFranchissement:
    "Deux feux jaunes horizontaux — annonce une aiguille prise en déviation à 30 km/h au plus (art. 302)",
};

export const RAPPEL_30: IndicationSignal = {
  feux: ['double_jaune_vertical'],
  nom: 'Rappel 30',
  vitesseImposee: 30,
  franchissable: true,
  conditionsFranchissement:
    'Deux feux jaunes verticaux, groupés avec le carré précédant l\u2019aiguille — 30 km/h au franchissement en déviation (art. 302)',
};

export const RALENTISSEMENT_60: IndicationSignal = {
  feux: ['double_jaune_horizontal_clignotant'],
  nom: 'Ralentissement 60',
  vitesseImposee: 60,
  franchissable: true,
  conditionsFranchissement:
    'Deux feux jaunes horizontaux clignotants — signalisation lumineuse exclusivement (art. 303)',
};

export const RAPPEL_60: IndicationSignal = {
  feux: ['double_jaune_vertical_clignotant'],
  nom: 'Rappel 60',
  vitesseImposee: 60,
  franchissable: true,
  conditionsFranchissement:
    'Deux feux jaunes verticaux clignotants — 60 km/h au franchissement en déviation (art. 303)',
};

// --- 6. Signal éteint (art. 101, 109, 112-115) ------------------------------

export const ETEINT_CIRCULAIRE_A: IndicationSignal = {
  ...AVERTISSEMENT,
  feux: ['eteint'],
  nom: 'Panneau circulaire éteint — avertissement fermé',
  conditionsFranchissement:
    'Panneau circulaire éteint, plaque A identifiable : traité comme avertissement fermé (art. 112)',
};

export const ETEINT_CIRCULAIRE_D: IndicationSignal = {
  ...DISQUE,
  feux: ['eteint'],
  nom: 'Panneau circulaire éteint — disque fermé',
  conditionsFranchissement:
    'Panneau circulaire éteint sans plaque A identifiable : traité comme disque fermé (art. 112)',
};

export const ANNULE: IndicationSignal = {
  feux: ['eteint'],
  nom: 'Signal annulé',
  vitesseImposee: null,
  franchissable: true,
  conditionsFranchissement:
    'Signal hors service annulé par deux planchettes blanches en X (art. 109)',
};

// ---------------------------------------------------------------------------

export type Plaque = 'Nf' | 'F' | 'PR' | 'BM' | 'D' | 'A' | 'SFPN' | 'GA';

export interface ContexteSignal {
  itineraireEtabli: boolean;
  cantonsLibres: boolean;
  glissementLibre: boolean;
  divergence: boolean;
  vitesseDivergence: number;
  indicationSuivante: IndicationSignal | null;
  divergenceSuivante: boolean;
  vitesseDivergenceSuivante: number;
  eteint: boolean;
  annule: boolean;
  // Règle de l'œilleton (art. 220-221) : sur un panneau à plaque Nf présentant
  // un feu rouge fixe, l'œilleton allumé signifie sémaphore, éteint ou absent
  // signifie carré fermé.
  oeilletonAllume: boolean;
}

const estArret = (i: IndicationSignal | null): boolean =>
  i !== null && i.vitesseImposee === 0;

function typePrincipal(signal: SignalDef): TypeSignal {
  const ordre: TypeSignal[] = ['carre', 'carre_violet', 'guidon_arret', 'semaphore', 'disque'];
  for (const t of ordre) if (signal.types.includes(t)) return t;
  return signal.types[0] ?? 'semaphore';
}

// Indication la plus impérative que le panneau peut présenter (art. 101).
export function indicationFermee(signal: SignalDef, oeilletonAllume = false): IndicationSignal {
  switch (typePrincipal(signal)) {
    case 'carre':
      // Règle de l'œilleton : plaque Nf, feu rouge fixe.
      return signal.plaque === 'Nf' && oeilletonAllume ? SEMAPHORE : CARRE;
    case 'carre_violet':
      return CARRE_VIOLET;
    case 'guidon_arret':
      return GUIDON_ARRET;
    case 'disque':
      return DISQUE;
    default:
      return SEMAPHORE;
  }
}

export function indicationEteinte(signal: SignalDef): IndicationSignal {
  if (signal.ecranCirculaire) {
    return signal.plaque === 'A' ? ETEINT_CIRCULAIRE_A : ETEINT_CIRCULAIRE_D;
  }
  // Panneau non circulaire éteint : œilleton éteint ⇒ carré fermé (art. 221).
  return indicationFermee(signal, false);
}

export function calculerIndication(
  signal: SignalDef,
  ctx: ContexteSignal,
): IndicationSignal {
  if (ctx.annule) return ANNULE;
  if (ctx.eteint) return indicationEteinte(signal);

  if (!ctx.itineraireEtabli || !ctx.cantonsLibres || !ctx.glissementLibre) {
    return indicationFermee(signal, ctx.oeilletonAllume);
  }

  // Rappel : groupé au carré, au droit de l'aiguille prise en déviation.
  if (ctx.divergence) {
    const rappel = ctx.vitesseDivergence <= 30 ? RAPPEL_30 : RAPPEL_60;
    if (estArret(ctx.indicationSuivante)) {
      return {
        ...rappel,
        feux: [...rappel.feux, 'jaune'],
        nom: `${rappel.nom} + avertissement`,
        conditionsFranchissement: `${rappel.conditionsFranchissement} ; et ne pas dépasser 30 km/h à 200 m du signal annoncé (art. 211)`,
      };
    }
    return rappel;
  }

  if (estArret(ctx.indicationSuivante)) return AVERTISSEMENT;

  // Ralentissement : annonce à distance d'une divergence au signal suivant.
  if (ctx.divergenceSuivante) {
    return ctx.vitesseDivergenceSuivante <= 30 ? RALENTISSEMENT_30 : RALENTISSEMENT_60;
  }

  return VOIE_LIBRE;
}

export function vitesseApplicable(
  indication: IndicationSignal,
  vitesseLigne: number,
): number {
  if (indication.vitesseImposee === null) return vitesseLigne;
  return Math.min(indication.vitesseImposee, vitesseLigne);
}

// Un avertissement impose 30 km/h à 200 m du signal annoncé (art. 211) : le
// moteur s'en sert pour déclencher le freinage au bon endroit, et non dès le
// franchissement du signal d'annonce.
export const DISTANCE_AVERTISSEMENT = 200;

export function imposeFreinage(indication: IndicationSignal): boolean {
  return indication.vitesseImposee !== null && indication.vitesseImposee <= 30;
}
