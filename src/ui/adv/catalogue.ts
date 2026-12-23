// Appareil de voie : configurations, compatibilités, séquences de manœuvre et
// lecture des contrôles. Aucune dépendance à three.js : testable sans écran.
// Sources : Livret Signalisation Vol. 1 (§ 32.1 à 32.5, § 33.1 à 33.3, § 17)
// et S6A art. 210, 218.

export type Commande = 'moteur' | 'levier-l' | 'levier-i' | 'funiculaire' | 'saxby';
export type Verrou = 'vcc' | 'tringle1960' | 'attaque1950' | 'aucun';
export type Controleur = 'vcc1980' | 'paulve' | 'c1949' | 'aucun';
export type Talon = 'non' | 'TNR' | 'TR';

export interface Config {
  commande: Commande;
  verrou: Verrou;
  controleur: Controleur;
  talon: Talon;
}

export interface Choix<T extends string> {
  id: T;
  nom: string;
  court: string;
  texte: string;
  ref?: string;
}

export const COMMANDES: Choix<Commande>[] = [
  {
    id: 'moteur', nom: 'Moteur électrique (mécanisme type MJ81)', court: 'Moteur',
    texte: 'Mécanisme électrique alimenté en 400 V triphasé. Environ 5 s de manœuvre électrique par aiguille, 900 VA par moteur MJ81. Sur alimentation normale, les moteurs d’un itinéraire partent décalés de 0,3 s ; sur onduleur, en cascade. Une temporisation de 6 s au retour du normal garantit une seule bascule d’alimentation par manœuvre. En dérangement : manœuvre à la main avec le dispositif du mécanisme (S6A art. 218 c).',
    ref: 'Livret § 17, 17.2 · S6A art. 218',
  },
  {
    id: 'levier-l', nom: 'Appareil « L » à contrepoids (pied d’œuvre)', court: 'Levier L',
    texte: 'Levier à contrepoids posé à côté de l’aiguillage. L’agent manœuvre sur place et s’assure par observation directe que l’aiguille a obéi et qu’elle colle (S6A art. 210).',
    ref: 'Livret § 33.3 · S6A art. 210',
  },
  {
    id: 'levier-i', nom: 'Levier I à crans + transmission rigide', court: 'Levier I + rigide',
    texte: 'Levier à crans au poste. Transmission rigide : tubes guidés sur galets, robuste, réglage stable, jusqu’à 300 m en général. Un renvoi d’équerre transforme le mouvement longitudinal des tubes en mouvement transversal sur la tringle de manœuvre. Enclenchable par toc, serrure S ou verrou électrique.',
    ref: 'Livret § 33.3',
  },
  {
    id: 'funiculaire', nom: 'Transmission funiculaire', court: 'Funiculaire',
    texte: 'Deux fils d’acier en alignement, des câbles dans les déviations, renvoyés par poulies et balanciers. Un fil tire dans un sens, l’autre dans l’autre sens.',
    ref: 'Livret § 33.3',
  },
  {
    id: 'saxby', nom: 'Levier TR à ressort (Saxby)', court: 'Levier TR Saxby',
    texte: 'Voies de service. Manœuvre rapide ; effort de rappel nul à mi-course puis presque constant. Course 115 mm ; 220 daN pour un aiguillage, 400 daN pour une TJD. Il sert aux aiguilles talonnables renversables (TR) : au talonnage, le levier bascule avec l’aiguille.',
    ref: 'Livret § 33.3',
  },
];

export const VERROUS: Choix<Verrou>[] = [
  {
    id: 'vcc', nom: 'Verrou carter-coussinet (VCC)', court: 'VCC',
    texte: 'Un VCC par aiguille, à la place du coussinet de pointe. Il verrouille l’aiguille appliquée contre sa contre-aiguille (tête du C sur la pièce de verrouillage) et cale l’aiguille ouverte (tête du C dans la chambre de calage). Manœuvre en trois temps par la tringle d’accouplement.',
    ref: 'Livret § 32.2',
  },
  {
    id: 'tringle1960', nom: 'Verrou de tringle 1960', court: 'Verrou de tringle',
    texte: 'Une tringle spéciale remplace la première tringle d’écartement. La languette du verrou entre dans l’encoche de la tringle : l’aiguillage est immobilisé. L’aiguille ne se manœuvre que si le verrou est « retiré ». Verrou indépendant, manœuvré à part.',
    ref: 'Livret § 32.3',
  },
  {
    id: 'attaque1950', nom: 'Appareil d’attaque et de calage 1950', court: 'Attaque 1950',
    texte: 'Entre la transmission et l’aiguillage. Trois temps : 1) décalage de l’aiguille ouverte ; 2) translation ; 3) calage dans l’autre position.',
    ref: 'Livret § 33.3',
  },
  {
    id: 'aucun', nom: 'Sans verrou', court: 'Sans verrou',
    texte: 'L’aiguille est tenue par sa commande seule. Un verrou est nécessaire pour une aiguille prise en pointe par des circulations à plus de 40 km/h : on craint qu’un déplacement des lames (vibrations…) ne fasse dérailler.',
    ref: 'Livret § 32.1',
  },
];

export const CONTROLEURS: Choix<Controleur>[] = [
  {
    id: 'vcc1980', nom: 'Contrôleur de VCC (1980)', court: 'Contrôleur VCC 80',
    texte: 'Fixé sur le bâti du VCC. Le piston (125 mm) traverse le boulon creux et touche l’aiguille ; la came porte un doigt qui se loge dans l’encoche du C. Contact d’application établi seulement quand la tête du C recouvre environ la moitié de la pièce de verrouillage. Appliquée mais non verrouillée : aucun contrôle.',
    ref: 'Livret § 32.5',
  },
  {
    id: 'paulve', nom: 'Contrôleur conduit Paulvé (1973)', court: 'Paulvé 1973',
    texte: '« Conduit » : c’est l’aiguille qui, par sa ferrure et la bielle, fait tourner l’axe de came. Un contrôleur par aiguille (G et D). Contacts d’application 1-2 et 5-6 : se ferment entre 5 et 6 mm d’ouverture en pointe. Contacts d’ouverture 3-4 et 7-8 : entre 72 et 75 mm. Exemple de dénomination : ED 50 P = pose Extérieure, à Droite, rail 50 kg, en Pointe.',
    ref: 'Livret § 32.4',
  },
  {
    id: 'c1949', nom: 'Contrôleur 1949 (verrou de tringle)', court: 'Contrôleur 1949',
    texte: 'Il dit à distance que le verrou est « lancé ». Une fourche entraîne directement son arbre. Ses deux circuits s’établissent quand la languette dépasse la tringle spéciale de 40 à 50 mm ; ils entrent dans le circuit de contrôle de l’aiguille.',
    ref: 'Livret § 32.3',
  },
  {
    id: 'aucun', nom: 'Sans contrôleur', court: 'Sans contrôle',
    texte: 'Pas de contrôle à distance. À pied d’œuvre : observation directe. À distance sans contrôle : l’aiguilleur considère que l’appareil a obéi s’il n’a constaté ni résistance ni facilité anormales (S6A art. 210).',
    ref: 'S6A art. 210',
  },
];

export const TALONS: Choix<Talon>[] = [
  { id: 'non', nom: 'Non talonnable', court: 'Non talonnable', texte: 'La continuité doit être préétablie quand on l’aborde en talon. Talonnée, elle est endommagée : dérangement.', ref: 'Livret § 33.3 · S6A art. 218 a' },
  { id: 'TNR', nom: 'Talonnable non renversable (TNR)', court: 'TNR', texte: 'Le levier est immobilisé ; un ressort sur la tringlerie (tringle élastique tubulaire) laisse l’aiguille basculer sous le train, puis elle reprend sa position.', ref: 'Livret § 32.1' },
  { id: 'TR', nom: 'Talonnable renversable (TR)', court: 'TR', texte: 'Le levier et l’aiguille basculent pendant le talonnage et restent dans cette position (levier à ressort Saxby).', ref: 'Livret § 32.1, 33.3' },
];

// --- Compatibilités ---------------------------------------------------------

const COMMANDES_PAR_VERROU: Record<Verrou, Commande[]> = {
  // « La manœuvre se fait par levier à crans et transmission rigide, ou par moteur. » (§ 32.2)
  vcc: ['moteur', 'levier-i'],
  tringle1960: ['levier-l', 'levier-i', 'funiculaire', 'moteur'],
  attaque1950: ['levier-i', 'funiculaire'],
  aucun: ['moteur', 'levier-l', 'levier-i', 'funiculaire', 'saxby'],
};
const CONTROLEURS_PAR_VERROU: Record<Verrou, Controleur[]> = {
  vcc: ['vcc1980'],
  tringle1960: ['c1949'],
  attaque1950: ['paulve', 'aucun'],
  aucun: ['paulve', 'aucun'],
};

export const permis = (c: Config): boolean => {
  if (!COMMANDES_PAR_VERROU[c.verrou].includes(c.commande)) return false;
  if (!CONTROLEURS_PAR_VERROU[c.verrou].includes(c.controleur)) return false;
  if (c.talon !== 'non' && c.verrou !== 'aucun') return false;
  if (c.talon === 'TR' && c.commande !== 'saxby') return false;
  if (c.commande === 'saxby' && c.talon !== 'TR') return false;
  if (c.talon === 'TNR' && !['levier-l', 'levier-i', 'funiculaire'].includes(c.commande)) return false;
  return true;
};

const TOUTES: Config[] = (() => {
  const r: Config[] = [];
  for (const verrou of VERROUS) for (const commande of COMMANDES) for (const controleur of CONTROLEURS) for (const talon of TALONS) {
    const c = { verrou: verrou.id, commande: commande.id, controleur: controleur.id, talon: talon.id };
    if (permis(c)) r.push(c);
  }
  return r;
})();

/** Applique un choix et ajuste le moins possible le reste pour rester réaliste. */
export function regler<K extends keyof Config>(actuelle: Config, cle: K, valeur: Config[K]): { config: Config; ajuste: (keyof Config)[] } {
  const cles: (keyof Config)[] = ['verrou', 'commande', 'controleur', 'talon'];
  let meilleure: Config | null = null;
  let cout = Infinity;
  for (const c of TOUTES) {
    if (c[cle] !== valeur) continue;
    // Pondération : on préfère garder le verrou, puis la commande, puis le reste.
    const d = cles.reduce((n, k, i) => n + (c[k] !== actuelle[k] ? 4 - i : 0), 0);
    if (d < cout) { cout = d; meilleure = c; }
  }
  const config = meilleure ?? actuelle;
  return { config, ajuste: cles.filter((k) => k !== cle && config[k] !== actuelle[k]) };
}

// --- Enclenchement de l’aiguille par le signal ------------------------------

export interface Enclenchement { type: 'toc' | 'serrure' | 'electrique'; nom: string; texte: string; refus: string; ref: string }
/** Comment l’aiguille est immobilisée quand le signal qui la protège est ouvert (itinéraire établi). */
export function enclenchementDe(c: Config): Enclenchement {
  if (c.commande === 'levier-i' || c.commande === 'funiculaire') {
    return {
      type: 'toc', nom: 'Toc (enclenchement mécanique)',
      texte: 'Le levier de signal porte un toc (ferrure en équerre) qui agit sur le levier d’aiguille voisin, à 160 mm. Signal ouvert : le toc immobilise le levier d’aiguille dans sa position. On referme d’abord le signal, le toc se dégage. Le toc n’immobilise que dans une position : enclenchement économique.',
      refus: 'Levier d’aiguille enclenché par le TOC : le signal qui protège l’aiguille est ouvert. Refermez d’abord le signal.',
      ref: 'Levier I à crans (doc.) · livret § 33.3',
    };
  }
  if (c.commande === 'moteur') {
    return {
      type: 'electrique', nom: 'Enclenchement électrique',
      texte: 'Itinéraire établi : les relais d’enclenchement coupent la commande du moteur. L’ordre de manœuvre n’arrive pas au mécanisme tant que l’itinéraire n’est pas détruit (et, train engagé, tant que la zone n’est pas libérée).',
      refus: 'Commande coupée par l’enclenchement électrique : l’itinéraire qui emprunte l’aiguille est établi. Refermez d’abord le signal.',
      ref: 'Livret § 31 (circuits de commande et de contrôle)',
    };
  }
  if (c.commande === 'levier-l') {
    return {
      type: 'serrure', nom: 'Serrure à agrafe (chaîne et étrier)',
      texte: 'Le levier du contrepoids est immobilisé par une chaîne assujettie par un étrier à la traverse ; la chaîne est tenue par une serrure à agrafe dont la clé est prisonnière au poste tant que le signal est ouvert.',
      refus: 'Appareil « L » immobilisé par la chaîne et la SERRURE À AGRAFE : la clé est au poste tant que le signal est ouvert. Refermez d’abord le signal.',
      ref: 'Saxby et contrepoids (doc.) — immobilisation du levier du contrepoids',
    };
  }
  return {
    type: 'serrure', nom: 'Serrure S à pêne saillant (plongeur)',
    texte: 'Un plongeur attelé au levier coulisse dans un support ; quand son encoche est engagée, le pêne de la serrure S le retient : tout effort de manœuvre interdite est supporté par le plongeur, pas par le pêne. La clé reste prisonnière au poste tant que le signal est ouvert.',
    refus: 'Levier condamné par la SERRURE S (plongeur) : la clé est prisonnière au poste tant que le signal est ouvert. Refermez d’abord le signal.',
    ref: 'Saxby et contrepoids (doc.) — enclenchement par serrure S',
  };
}

/** Peut-on ouvrir le signal qui protège l’aiguille ? */
export function signalOuvrable(c: Config, m: Meca, boulon: boolean): string | null {
  const a = analyser(c, m);
  if (!a.appliquee) return 'Aiguille entrebâillée : le signal reste fermé.';
  if (m.avarie) return 'Aiguille en dérangement : le signal reste fermé.';
  if (a.controle === false) return 'Pas de contrôle de position : le signal reste fermé.';
  if (boulon) return 'Boulon de calage posé : franchissement réglé par ordre, pas par l’ouverture du signal.';
  return null;
}

export const CONFIG_DEFAUT: Config = { commande: 'moteur', verrou: 'vcc', controleur: 'vcc1980', talon: 'non' };

// --- État mécanique et séquences -------------------------------------------

/** Course à la première tringle d’écartement (VCC I 58 : 115 ou 140 mm). */
export const COURSE_MM = 115;

export interface Meca {
  s: number;        // 0 : lame gauche appliquée (voie directe) ; 1 : lame droite appliquée (voie déviée)
  cG: number;       // C du VCC gauche : 0 tête basse (dans une chambre), 1 levée (couloir)
  cD: number;
  lang: number;     // languette du verrou de tringle : 0 retirée, 1 lancée (70 mm)
  calG: number;     // cale de l’attaque 1950 sur la lame gauche : 0 dégagée, 1 engagée
  calD: number;
  cmd: number;      // position de l’organe de commande : 0 directe, 1 déviée
  avarie: boolean;  // talonnage d’une aiguille non talonnable
}

export const mecaInitiale = (c: Config): Meca => ({
  s: 0, cG: 0, cD: 0, lang: c.verrou === 'tringle1960' ? 1 : 0,
  calG: 0, calD: c.verrou === 'attaque1950' ? 1 : 0, cmd: 0, avarie: false,
});

export type Var = 'cG' | 'cD' | 'lang' | 'calG' | 'calD' | 's' | 'cmd';
export interface Phase {
  nom: string;
  detail: string;
  duree: number;
  effets: Partial<Record<Var, [number, number]>>;
}

const DUREE_COMMANDE: Record<Commande, number> = { moteur: 5, 'levier-l': 3, 'levier-i': 3.6, funiculaire: 3.6, saxby: 1.6 };

/** Phases d’une manœuvre complète de l’aiguille, selon la configuration. */
export function sequence(c: Config, m: Meca, aLaMain = false): Phase[] {
  const s0 = m.s > 0.5 ? 1 : 0;
  const s1 = 1 - s0;
  const T = aLaMain ? 12 : DUREE_COMMANDE[c.commande];
  const cmd = (a: number, b: number): [number, number] => [s0 + (s1 - s0) * a, s0 + (s1 - s0) * b];
  const quiApplique = s1 ? 'la lame droite' : 'la lame gauche';
  if (c.verrou === 'vcc') {
    return [
      { nom: '1er temps — déverrouillage, décalage', duree: T * 0.25, effets: { cG: [0, 1], cD: [0, 1], cmd: cmd(0, 0.2) },
        detail: 'La tringle de manœuvre tire la tringle d’accouplement : les deux C tournent ensemble. La tête du C appliqué quitte la pièce de verrouillage, celle du C ouvert sort de la chambre de calage. Les têtes se présentent devant le couloir. Contrôle perdu.' },
      { nom: '2e temps — translation', duree: T * 0.5, effets: { s: [s0, s1], cmd: cmd(0.2, 0.8) },
        detail: 'Les tringles d’écartement déplacent les deux aiguilles ensemble. Le galet du C de l’aiguille qui était ouverte roule dans le couloir ; la main glisse sur la patte de glissement à fourrure synthétique.' },
      { nom: '3e temps — verrouillage, calage', duree: T * 0.25, effets: { cG: [1, 0], cD: [1, 0], cmd: cmd(0.8, 1) },
        detail: `Nouvelle rotation : ${quiApplique}, arrivée à l’application, est verrouillée (tête du C derrière la pièce de verrouillage) ; l’autre est calée. Le contact d’application s’établit quand la tête recouvre environ la moitié de la pièce.` },
    ];
  }
  if (c.verrou === 'attaque1950') {
    const ouvAvant: Var = s0 ? 'calG' : 'calD';
    const ouvApres: Var = s1 ? 'calG' : 'calD';
    return [
      { nom: '1er temps — décalage', duree: T * 0.25, effets: { [ouvAvant]: [1, 0], cmd: cmd(0, 0.25) },
        detail: 'Le galet de la commande de calage se déplace le long de la première partie circulaire de la fourche du balancier et pénètre dans l’échancrure : l’aiguillage est décalé.' },
      { nom: '2e temps — translation', duree: T * 0.5, effets: { s: [s0, s1], cmd: cmd(0.25, 0.75) },
        detail: 'Le galet, au contact du flanc de l’échancrure, fait pivoter le balancier : son bras réglable pousse la tringle de manœuvre, qui déplace les aiguilles.' },
      { nom: '3e temps — calage', duree: T * 0.25, effets: { [ouvApres]: [0, 1], cmd: cmd(0.75, 1) },
        detail: 'La rotation de la commande se poursuit : le galet s’engage sur la deuxième partie circulaire de la fourche. L’aiguillage est calé dans l’autre position.' },
    ];
  }
  return [
    { nom: 'Translation', duree: T, effets: { s: [s0, s1], cmd: cmd(0, 1) },
      detail: c.verrou === 'tringle1960'
        ? 'Verrou retiré : la tringle spéciale est libre, la commande déplace les deux lames.'
        : 'La commande déplace les deux lames par la tringle de manœuvre et la première tringle d’écartement. Aucune pièce ne les verrouille : seule la commande les tient.' },
  ];
}

export const sequenceVerrou = (m: Meca): Phase[] => [
  m.lang > 0.5
    ? { nom: 'Retirer le verrou', duree: 1.6, effets: { lang: [1, 0] }, detail: 'La languette sort de l’encoche de la tringle spéciale. Les contacts du contrôleur 1949 s’ouvrent : plus de contrôle.' }
    : { nom: 'Lancer le verrou', duree: 1.6, effets: { lang: [0, 1] }, detail: 'La languette entre dans l’encoche de la tringle spéciale. Les circuits s’établissent quand elle dépasse la tringle de 40 à 50 mm.' },
];

// --- Lecture de l’état ------------------------------------------------------

export interface Contact { nom: string; etabli: boolean; aide: string }
export interface Analyse {
  /** Position au sens du livret : à gauche = donne la direction de gauche, regardée par la pointe. */
  position: 'à gauche' | 'à droite' | 'entrebâillée';
  direction: string;
  appliquee: 'G' | 'D' | null;
  ecartG: number;   // mm à la première tringle
  ecartD: number;
  tenue: string[];
  contacts: Contact[];
  controle: boolean | null;   // null : pas de contrôle à distance
  vitessePointe: string;
}

export function analyser(c: Config, m: Meca): Analyse {
  const ecartG = Math.round(m.s * COURSE_MM);
  const ecartD = Math.round((1 - m.s) * COURSE_MM);
  const appliquee: 'G' | 'D' | null = ecartG <= 1 ? 'G' : ecartD <= 1 ? 'D' : null;
  const position = appliquee === 'D' ? 'à gauche' : appliquee === 'G' ? 'à droite' : 'entrebâillée';
  const direction = appliquee === 'D'
    ? 'Voie déviée, à gauche : lame droite (courbe) appliquée contre la contre-aiguille droite'
    : appliquee === 'G'
      ? 'Voie directe : lame gauche (droite) appliquée contre la contre-aiguille gauche'
      : 'Aucune — les deux lames sont décollées : un essieu ne doit pas s’y engager';
  const ouverte = appliquee === 'G' ? 'D' : appliquee === 'D' ? 'G' : null;
  const tenue: string[] = [];
  const contacts: Contact[] = [];
  let controle: boolean | null = null;
  const cote = (x: 'G' | 'D') => (x === 'G' ? 'gauche' : 'droite');

  let verrouille = false;
  if (c.verrou === 'vcc') {
    const cAppl = appliquee === 'G' ? m.cG : m.cD;
    const cOuv = appliquee === 'G' ? m.cD : m.cG;
    verrouille = !!appliquee && cAppl < 0.5 && !m.avarie;
    if (appliquee && cAppl < 0.5) tenue.push(`VCC ${cote(appliquee)} : tête du C derrière la pièce de verrouillage — lame ${cote(appliquee)} verrouillée`);
    else if (appliquee) tenue.push(`VCC ${cote(appliquee)} : C levé — lame appliquée mais NON verrouillée`);
    if (ouverte && cOuv < 0.5 && Math.max(ecartG, ecartD) >= COURSE_MM - 1) tenue.push(`VCC ${cote(ouverte)} : tête du C dans la chambre de calage — lame ${cote(ouverte)} calée ouverte`);
    for (const x of ['G', 'D'] as const) {
      const ecart = x === 'G' ? ecartG : ecartD;
      const cx = x === 'G' ? m.cG : m.cD;
      contacts.push({ nom: `${x} — application`, etabli: ecart <= 1 && cx < 0.5 && !m.avarie, aide: 'appliquée (piston) ET verrouillée (C sur la moitié de la pièce)' });
      contacts.push({ nom: `${x} — ouverture`, etabli: ecart > 10 && !m.avarie, aide: 'aiguille décollée' });
    }
  } else if (c.verrou === 'tringle1960') {
    verrouille = m.lang >= 0.64 && !m.avarie;
    tenue.push(m.lang >= 0.64
      ? 'Verrou de tringle lancé : la languette traverse l’encoche de la tringle spéciale — les deux lames sont immobilisées'
      : m.lang > 0.02 ? 'Languette en mouvement' : 'Verrou retiré : les lames ne sont tenues que par la commande');
  } else if (c.verrou === 'attaque1950') {
    const cal = ouverte === 'G' ? m.calG : ouverte === 'D' ? m.calD : 0;
    if (appliquee && cal >= 0.5) tenue.push('Appareil d’attaque calé : le galet de la commande porte sur une partie circulaire de la fourche ; le balancier, donc la tringle de manœuvre, ne peut pas tourner');
    else if (appliquee) tenue.push('Appareil d’attaque décalé : le galet est dans l’échancrure');
  } else {
    tenue.push(c.talon === 'TNR'
      ? 'Commande seule, par la tringle élastique tubulaire (TNR) — pas de verrou'
      : c.talon === 'TR' ? 'Levier à ressort Saxby seul — pas de verrou' : 'Commande seule — pas de verrou');
  }

  if (c.controleur === 'vcc1980') {
    controle = !!appliquee && !m.avarie
      && contacts.some((k) => k.nom === `${appliquee} — application` && k.etabli)
      && contacts.some((k) => k.nom === `${ouverte} — ouverture` && k.etabli);
  } else if (c.controleur === 'paulve') {
    for (const x of ['G', 'D'] as const) {
      const ecart = x === 'G' ? ecartG : ecartD;
      contacts.push({ nom: `${x === 'G' ? 'EG' : 'ED'} 50 P — 1-2 / 5-6`, etabli: ecart <= 5.5 && !m.avarie, aide: 'application : moins de 5 à 6 mm' });
      contacts.push({ nom: `${x === 'G' ? 'EG' : 'ED'} 50 P — 3-4 / 7-8`, etabli: ecart >= 73.5 && !m.avarie, aide: 'ouverture : plus de 72 à 75 mm' });
    }
    const app = (x: 'G' | 'D') => contacts.find((k) => k.nom.startsWith(x === 'G' ? 'EG' : 'ED') && k.nom.includes('1-2'))!.etabli;
    const ouv = (x: 'G' | 'D') => contacts.find((k) => k.nom.startsWith(x === 'G' ? 'EG' : 'ED') && k.nom.includes('3-4'))!.etabli;
    controle = !!appliquee && !!ouverte && app(appliquee) && ouv(ouverte);
  } else if (c.controleur === 'c1949') {
    const depasse = Math.round(m.lang * 70);
    const etabli = depasse >= 45 && !m.avarie;
    contacts.push({ nom: 'Circuit 1 — verrou lancé', etabli, aide: `languette : ${depasse} mm au-delà de la tringle` });
    contacts.push({ nom: 'Circuit 2 — verrou lancé', etabli, aide: 'établi entre 40 et 50 mm' });
    controle = etabli && !!appliquee;
  }

  const vitessePointe = verrouille
    ? 'Verrouillée : peut être prise en pointe à plus de 40 km/h'
    : c.verrou === 'vcc' || c.verrou === 'tringle1960'
      ? 'Non verrouillée : ne pas la prendre en pointe à plus de 40 km/h'
      : 'Sans verrou : en pointe, 40 km/h au plus';
  return { position, direction, appliquee, ecartG, ecartD, tenue, contacts, controle, vitessePointe };
}

// --- Fiches des composants --------------------------------------------------

export type Famille = 'Voie' | 'Tringlerie' | 'Verrouillage' | 'Commande' | 'Contrôle' | 'Croisement';
export interface Fiche { nom: string; famille: Famille; texte: string; ref?: string }

export const FICHES = {
  'contre-aiguille': { famille: 'Voie', nom: 'Contre-aiguilles', texte: 'Rails fixes. Leur partie usinée sert d’appui à l’aiguille appliquée et assure le défilement des lames. Une aiguille au collage, l’autre est ouverte. Les bâtis des VCC s’y fixent par le boulon creux, sans autre perçage du rail.', ref: 'Rappel des appareils de voie · VCC' },
  aiguille: { famille: 'Voie', nom: 'Aiguilles (lames)', texte: 'Parties mobiles qui raccordent la file de roulement en s’appliquant sur la contre-aiguille. Aiguille gauche = lame droite (voie directe), aiguille droite = lame courbe (voie déviée). Position : à gauche si, regardée par la pointe, elle donne la direction de gauche. Ouverture à la manœuvre : mesurée à la 1re tringle. Ornière : plus petite distance entre aiguille ouverte et contre-aiguille. L’aiguillage doit être immobilisé à demeure : il ne doit pas amorcer de translation au passage des essieux.', ref: 'Rappel des appareils de voie · livret § 32.1' },
  coussinets: { famille: 'Voie', nom: 'Coussinets de glissement', texte: 'En acier moulé, ils supportent aiguilles et contre-aiguilles. La contre-aiguille y est serrée par un crapaud ; côté intérieur, la plaque de glissement porte le patin de la lame, qui glisse dessus pendant la manœuvre. La lame ne repose jamais sur la traverse. Voir la vue « Coupe ».', ref: 'Rappel des appareils de voie' },
  butees: { famille: 'Voie', nom: 'Butées et crapauds de butée', texte: 'Pièces fixées sur les contre-aiguilles : la lame en position de collage vient s’y appuyer. Rôle : éviter le fléchissement de la lame appliquée au passage des trains et maintenir ainsi l’écartement. Le crapaud de butée tient l’ensemble sur la traverse.', ref: 'Rappel des appareils de voie (terminologie)' },
  entretoises: { famille: 'Voie', nom: 'Entretoises de talon', texte: 'En talon, aiguilles et contre-aiguilles sont solidarisées par des entretoises en acier moulé : entretoise de talon de l’aiguille droite, entretoise de talon de l’aiguille courbe, avec leurs plaques d’entretoise. C’est le « talon encastré » des aiguilles flexibles.', ref: 'Rappel des appareils de voie (terminologie)' },
  talon: { famille: 'Voie', nom: 'Talon', texte: 'Extrémité de l’appareil opposée à la pointe. Les aiguilles sont soit articulées (elles pivotent sur leurs pattes d’articulation), soit flexibles à talon encastré (elles fléchissent, leur talon est tenu par des entretoises) : ces dernières sont les plus utilisées. Choisissez le type dans Équipement.', ref: 'Rappel des appareils de voie' },
  tringle1: { famille: 'Tringlerie', nom: '1re tringle d’écartement « à oreille »', texte: 'Assemble les deux lames : acier forgé dans un rond de 35 mm, une chape à chaque bout, boulonnée sur les pattes d’écartement des lames, manchon de réglage. La première tringle est munie d’une oreille dans laquelle vient se fixer la tringle de manœuvre. Course au droit de la 1re tringle : 115 ou 140 mm. Le boulon de calage se pose dans sa chambrée.', ref: 'Rappel des appareils de voie · VCC · S6A annexe 1' },
  tringle2: { famille: 'Tringlerie', nom: 'Tringles d’écartement suivantes', texte: 'Même construction (rond de 35 mm, chapes, pattes d’écartement) ; elles gardent l’écartement des deux lames pendant la translation. Les longues aiguilles en ont plusieurs.', ref: 'Rappel des appareils de voie' },
  accouplement: { famille: 'Tringlerie', nom: 'Tringle d’accouplement (VCC)', texte: 'Elle tient les deux C ; la tringle de manœuvre y est attelée. Sa longueur se règle selon la température (réservé à l’équipe SM) : à +20 °C, X ≈ 11 pour des aiguilles de 15–16 m, 8 pour 12 m, 6 pour 9 m. Les deux verrous fonctionnent ainsi de −10 à +60 °C.', ref: 'Livret § 32.2' },
  manoeuvre: { famille: 'Tringlerie', nom: 'Tringle de manœuvre', texte: 'Relie la commande (moteur, levier, renvoi) à l’appareil : à la tringle d’accouplement sur un VCC, sinon à la première tringle d’écartement. Touchez-la pour manœuvrer.', ref: 'Livret § 32.2' },
  elastique: { famille: 'Tringlerie', nom: 'Tringle élastique tubulaire', texte: 'Sur une aiguille TNR : un ressort dans un tube, intercalé dans la tringlerie. Au talonnage, le levier reste immobilisé, le ressort se comprime et laisse basculer l’aiguille sous le train ; puis il la ramène dans sa position.', ref: 'Livret § 32.1' },
  speciale: { famille: 'Tringlerie', nom: 'Tringle spéciale (verrou 1960)', texte: 'Elle remplace la première tringle d’écartement. Une encoche par position : la languette du verrou n’y entre que si l’aiguille est exactement en fin de course.', ref: 'Livret § 32.3' },
  vcc: { famille: 'Verrouillage', nom: 'VCC I 58 — bâti et capot', texte: 'Bâti complet : bâti (1) en acier moulé avec table (1a) d’appui de l’aiguille appliquée et trous (1b) pour quatre tire-fonds ; tôle d’assise (2) et vis (3) ; boulon creux spécial (4), rondelle ressort (5), écrou Frenvis (6) ; pièce de verrouillage (7) en bronze, vis (8)(9) ; vis en bronze du contrôleur (10)(11)(12) ; demi-colliers (14) ; capot (15) en fonte malléable, targette plombable (16), volet (17). Le dessous creux forme un couloir entre la chambre de verrouillage (extérieur) et la chambre de calage (intérieur). Marque I 58 D ou I 58 G.', ref: 'VCC (doc. de formation) · livret § 32.2' },
  'piece-verrou': { famille: 'Verrouillage', nom: 'Pièce de verrouillage (bronze)', texte: 'Dans la chambre de verrouillage. La tête du C s’accroche derrière : la lame appliquée ne peut plus s’écarter. Jeu entre pièce et C : 0,5 mm au plus. Il est interdit de la retoucher. C’est une pièce d’usure.', ref: 'Livret § 32.2' },
  'c-main': { famille: 'Verrouillage', nom: 'Ensemble « C de verrouillage – main de manœuvre »', texte: 'C de verrouillage (18) en acier moulé avec bras de manœuvre (articulation élastique au bout) ; tête du C (20) en saillie, galet (21), axe d’articulation, encoche du doigt du contrôleur ; crosse terminée par un talon au contact de l’aiguille. Main de manœuvre (19) à deux pattes de fixation, axe (22) emmanché dur, bague (23), goupille (24), graisseur (25). Le C tourne et se translate dans un plan PARALLÈLE au déplacement des aiguilles. Jeu pièce de verrouillage / C : 0,5 mm au plus ; PRA 1137 ± 10 mm ; course R : 49 mm × 2 + 6 à 11.', ref: 'VCC (doc. de formation)' },
  'patte-glissement': { famille: 'Verrouillage', nom: 'Patte de glissement à fourrure synthétique', texte: 'Elle porte l’aiguille par la main pendant toute sa course. La fourrure est une pièce d’usure, comme le patin de tête de C et le patin de soutien.', ref: 'Livret § 32.2' },
  verrou1960: { famille: 'Verrouillage', nom: 'Verrou de tringle indépendant 1960', texte: 'Socle (1) avec éléments de fixation (1a) et pièce de liaison (1b) ; plateau de verrouillage (2) dont le secteur (2a) entre dans l’encoche de la tringle (2b, 2c, 2d : partie inférieure et fixations) ; guide de la tringle d’écartement (3). Il permet le franchissement en pointe au-delà de 40 km/h. Manœuvre indépendante de l’aiguillage, par TR ou TF. Pas sur les branchements entrecroisés, 3 voies, TJS 1941 et 1961 semi-indépendantes. Touchez-le (ou son levier) pour le lancer ou le retirer.', ref: 'Verrou de tringle 1960 (doc. de formation) · livret § 32.3' },
  attaque: { famille: 'Verrouillage', nom: 'Appareil d’attaque et de calage 1950', texte: 'Manœuvre à distance un aiguillage, assure une course constante et l’application des aiguilles, et les immobilise (calage) dans chaque position. Commande de calage (1, reliée à la TR) avec son galet ; balancier de calage (2) dont la fourche a deux parties circulaires et une échancrure, et dont le bras réglable tient la tringle de manœuvre ; support (3), deux consoles (4), capot (5), couvercle (6), deux butées réglables. Entraxe commande-balancier : 442 mm. Pour aiguillages de course 110 à 140 mm.', ref: 'Appareil d’attaque et de calage 1950 (doc. de formation)' },
  'ctrl-vcc': { famille: 'Contrôle', nom: 'Contrôleur de VCC (1980)', texte: 'Étape 1 — l’aiguille se ferme : contacts d’ouverture établis, application ouverts. Étape 2 — appliquée, pas verrouillée : tout ouvert ; l’aiguille pousse le piston, qui pousse la came. Étape 3 — appliquée et verrouillée : le C pivote derrière la pièce et fait tourner doigt et came : contacts d’application établis.', ref: 'Livret § 32.5' },
  paulve: { famille: 'Contrôle', nom: 'Contrôleur conduit Paulvé (1973)', texte: 'L’aiguille, par sa ferrure de pointe et la bielle, fait tourner l’axe de came. Application (1-2, 5-6) entre 5 et 6 mm ; ouverture (3-4, 7-8) entre 72 et 75 mm. Coupure bipolaire, environ 7 kg, cadenassable. Interdit de cambrer les équerres de contacts sur place.', ref: 'Livret § 32.4' },
  c1949: { famille: 'Contrôle', nom: 'Contrôleur 1949', texte: 'Entraîné par une fourche sur son arbre. Engagement du téton dans la fourche : 4 mm au moins ; dépassement : 3 mm au moins. Deux circuits établis quand la languette dépasse la tringle spéciale de 40 à 50 mm.', ref: 'Livret § 32.3' },
  moteur: { famille: 'Commande', nom: 'Mécanisme électrique (moteur d’aiguille)', texte: 'Dans le carter : le moteur, un réducteur à engrenages, un plateau-manivelle qui pousse la barre de manœuvre, et un bloc de contacts à cames. Écorché pour voir l’intérieur. Touchez-le pour manœuvrer.', ref: 'Livret § 17 · S6A art. 218 c' },
  'levier-l': { famille: 'Commande', nom: 'Appareil « L » à contrepoids', texte: 'Pour aiguillages talonnables (branchements, TJS). Support (1), logements bagués (2) et graisseurs (3), axe (4), moyeu (5) dont le bras donne 110 ou 150 mm de course pour 60° ; levier du contrepoids à cinq encoches (459 à 675 mm de l’axe), lentille de 18, 30 ou 50 kg, boulons de sécurité ; levier de manœuvre goupillé dans le moyeu. La broche (cadenassable) rend le levier du contrepoids solidaire du moyeu : l’aiguillage est alors talonnable non renversable. Rappel maximal quand l’aiguille normalement fermée touche sa contre-aiguille.', ref: 'Saxby et contrepoids (doc. de formation)' },
  'levier-i': { famille: 'Commande', nom: 'Levier « I » à crans', texte: 'Course 200 mm, effort à la poignée multiplié par cinq environ, rotation de 60°. Support (1) et deux flasques à crans (2) ; levier (3) ; contre-poignée (4) qui dégage le verrou (5) par la tige (6) ; ressort (9) qui rappelle le verrou dans les crans ; plaquettes (10) ; axe (7), vis à bout pointu (8), graisseurs (11) ; butées (1a)(1b). Enclenchable par serrure S à pêne saillant, par toc, électriquement par verrou commutateur ; cadenassable (cale-levier 1949). Touchez-le pour manœuvrer.', ref: 'Levier I à crans (doc. de formation)' },
  renvoi: { famille: 'Commande', nom: 'Transmission rigide et renvoi d’équerre', texte: 'Les tubes glissent sur des galets guidés ; le renvoi d’équerre tourne et pousse la tringle de manœuvre. Sur voie électrifiée, l’isolement est assuré par des articulations élastiques ou des fourrures isolantes.', ref: 'Livret § 33.3' },
  funiculaire: { famille: 'Commande', nom: 'Fils et poulie de renvoi', texte: 'Deux fils d’acier : l’un tire, l’autre revient. La poulie de renvoi tourne et entraîne la tringle de manœuvre par sa manivelle.', ref: 'Livret § 33.3' },
  saxby: { famille: 'Commande', nom: 'Levier talonnable et renversable à ressorts « Saxby »', texte: 'Bâti (1) : deux flasques assemblés par deux entretoises, axes (2)(3) ; levier de manœuvre (4) ; dispositif de rappel : chape (8), arbre (9) qui coulisse dans l’axe (3), ressorts (10)(11), pièces (12)(13), rondelles (14), cales (15) ; amortisseur de fin de course : anneau Mégiflex (16), plaques (17)(18), ressort (19), écrou (20) ; lisse de protection (21) peinte en blanc avec le numéro de l’aiguille. Rappel nul à mi-course ; 220 daN (aiguillage), 400 daN (TJD), 110 daN (talon articulé). Pas de butée : la course s’arrête à l’application des aiguilles. Au talonnage, il confirme le renversement.', ref: 'Saxby et contrepoids (doc. de formation)' },
  intermediaires: { famille: 'Croisement', nom: 'Rails intermédiaires', texte: 'Ils relient le talon des aiguilles au croisement : un rail droit pour la voie directe, un rail courbe pour la voie déviée.', ref: 'Livret § 33.1' },
  coeur: { famille: 'Croisement', nom: 'Cœur de croisement', texte: 'Là où la file intérieure de la voie déviée franchit la file qu’elle rencontre. Construit en rails assemblés ou en acier au manganèse (cœur monobloc moulé). Chaque file comporte une interruption inévitable, la lacune, pour laisser passer le boudin de l’autre file. Au-delà de 200 km/h : cœur à pointe mobile (continuité du guidage, pas de choc). Croisement = 1 cœur, 2 rails extérieurs, 2 contre-rails.', ref: 'Rappel des appareils de voie · livret § 33.1' },
  tangente: { famille: 'Croisement', nom: 'Tangente du branchement', texte: 'Un branchement se désigne par la tangente de son angle de croisement (tg 0,085 = 1/11,8 ; tg 0,05 = 1/20…). Plus la tangente est petite, plus le rayon de la voie déviée est grand, plus l’appareil est long, et plus on peut le franchir vite en voie déviée. La voie directe n’est pas limitée par la tangente : on y roule à la vitesse de la ligne (aiguille verrouillée si elle est prise en pointe à plus de 40 km/h). Dans la voie déviée il n’y a pas de dévers : toute l’accélération centrifuge V²/R est « non compensée ».', ref: 'Livret § 33.1 · Rappel des appareils de voie' },
  'coeur-traversee': { famille: 'Croisement', nom: 'Cœur de traversée', texte: 'Dans une traversée, les deux files d’une voie franchissent en même temps les deux files de l’autre : quatre croisements. Aux deux angles aigus, deux cœurs de croisement ordinaires ; aux deux angles obtus, deux cœurs de traversée, construits en rails assemblés ou en acier moulé. Pour des raisons d’isolement, il n’existe pas d’entretoise de liaison entre les deux cœurs : ce sont des crapauds de butée qui empêchent leur déplacement transversal. Ils ont aussi une lacune, fonction de l’angle et de l’ornière ; le guidage des roues y est plus difficile à assurer, d’où les contre-rails coudés de part et d’autre de la pointe.', ref: 'Rappel des appareils de voie (la traversée)' },
  traversee: { famille: 'Croisement', nom: 'Traversée oblique, TJS, TJD', texte: 'La traversée permet le passage des circulations suivant des itinéraires qui se coupent. Traversée oblique : les deux voies se croisent sans communication. Traversée-jonction simple (TJS) : une jonction courbe relie les deux voies d’un seul côté, avec ses aiguilles. Traversée-jonction double (TJD) : deux jonctions, quatre itinéraires ; chaque demi-TJD (un côté) se manœuvre en une fois. Verrouillage : un VCC sur chacune des aiguilles d’une TJS, mais un verrou J (bâti et C-main réduits) sur l’aiguille intérieure, entre deux rails rapprochés ; sur une TJD, un VCC sur chacune des aiguilles EXTÉRIEURES seulement, les intérieures étant reliées aux extérieures. Aiguilles de TJ : 9 m au plus. Pièces de bois 3G (3600 mm) sous les verrous.', ref: 'Rappel des appareils de voie · Verrou carter-coussinet' },
  pattes: { famille: 'Croisement', nom: 'Pattes de lièvre', texte: 'Rails extérieurs du cœur : chacun s’écarte après la gorge et longe la branche opposée de la pointe de cœur ; il porte la roue au droit de la lacune.', ref: 'Rappel des appareils de voie' },
  'contre-rails': { famille: 'Croisement', nom: 'Contre-rails', texte: 'Face au cœur, sur les rails extérieurs. Usinés pour qu’au droit de la pointe leur face active soit parallèle au bord de roulement, puis s’écarte progressivement pour faciliter l’entrée des bandages dans l’ornière ; surélevés pour mieux guider l’essieu. Ils empêchent le boudin de heurter la pointe de cœur à la sortie de la lacune. Portés par des supports (50 SM, 50 SL) et reliés au rail par des entretoises de liaison.', ref: 'Rappel des appareils de voie (le croisement)' },
  traverses: { famille: 'Voie', nom: 'Traverses, selles, tire-fonds', texte: 'Sur voie courante, le rail repose sur une selle (normale, réduite ou platine) fixée par tire-fonds. Sous les VCC : pièce de bois 3A (2600 × 350 × 150, branchement) ou 3G (3600, TJ), feuillure côté pointe ; ballast réglé 60 mm sous son dessus.', ref: 'Rappel des appareils de voie · VCC' },
  signal: { famille: 'Verrouillage', nom: 'Signal de protection (carré)', texte: 'Il protège l’aiguille pour les trains qui l’abordent en pointe. Fermé : deux feux rouges (carré). Ouvert : feu vert pour la voie directe, rappel de ralentissement 30 (deux feux jaunes horizontaux) pour la voie déviée. Il ne s’ouvre que si l’aiguille est contrôlée dans la bonne position ; une fois ouvert, il l’enclenche. Touchez-le pour l’ouvrir ou le fermer.', ref: 'S1A · livret § 33.3' },
  toc: { famille: 'Verrouillage', nom: 'Toc', texte: 'Ferrure en forme d’équerre fixée sur un levier, à la place d’une des butées supérieures du ressort de rappel de la contre-poignée (entraxe des leviers 160 mm). Il immobilise un levier voisin dans UNE position : enclenchement économique. Ici, levier de signal renversé (signal ouvert), le levier d’aiguille ne peut plus être renversé.', ref: 'Levier I à crans (doc. de formation)' },
  serrure: { famille: 'Verrouillage', nom: 'Serrure S', texte: 'Levier I : balancier, coulisseau et support de serrures à droite du levier ; la clé ne se libère que levier enclenché. Saxby : plongeur attelé au levier, coulissant dans un support, tenu par le pêne. Appareil L : serrure à agrafe sur la chaîne qui immobilise le levier du contrepoids. La clé prisonnière au poste interdit la manœuvre.', ref: 'Levier I à crans · Saxby et contrepoids (doc. de formation)' },
  boulon: { famille: 'Verrouillage', nom: 'Boulon de calage', texte: 'Immobilisation provisoire d’une aiguille en dérangement, en attendant l’agent d’entretien. En principe sur la LAME COLLÉE, au plus près de la pointe, dans la chambrée de la première tringle d’écartement, appuyé contre une pièce fixe qui s’oppose à son déplacement vers la pointe.', ref: 'S6A annexe 1' },
  essieu: { famille: 'Voie', nom: 'Essieu et boudins', texte: 'Le boudin (en rouge) est côté intérieur de chaque roue. En pointe, la lame appliquée guide le boudin d’une roue ; celui de l’autre roue passe dans l’ornière, entre la lame ouverte et sa contre-aiguille.' },
} satisfies Record<string, Fiche>;

export type Composant = keyof typeof FICHES;
export const FAMILLES: Famille[] = ['Voie', 'Tringlerie', 'Verrouillage', 'Commande', 'Contrôle', 'Croisement'];

/** Les organes qu’on touche pour agir. */
export const ACTION: Partial<Record<Composant, 'manoeuvrer' | 'verrou' | 'signal'>> = {
  moteur: 'manoeuvrer', 'levier-l': 'manoeuvrer', 'levier-i': 'manoeuvrer', renvoi: 'manoeuvrer',
  funiculaire: 'manoeuvrer', saxby: 'manoeuvrer', attaque: 'manoeuvrer', manoeuvre: 'manoeuvrer',
  verrou1960: 'verrou', c1949: 'verrou', speciale: 'verrou', signal: 'signal',
};

/** Ce qui est visible pour une configuration donnée. */
export function presents(c: Config): Set<Composant> {
  const p = new Set<Composant>(['contre-aiguille', 'aiguille', 'coussinets', 'butees', 'entretoises', 'talon', 'tringle2',
    'manoeuvre', 'intermediaires', 'coeur', 'pattes', 'contre-rails', 'traverses', 'boulon', 'essieu', 'signal']);
  const e = enclenchementDe(c).type;
  if (e === 'toc') p.add('toc');
  if (e === 'serrure') p.add('serrure');
  p.add(c.verrou === 'tringle1960' ? 'speciale' : 'tringle1');
  if (c.verrou === 'vcc') ['vcc', 'piece-verrou', 'c-main', 'patte-glissement', 'accouplement'].forEach((k) => p.add(k as Composant));
  if (c.verrou === 'tringle1960') p.add('verrou1960');
  if (c.verrou === 'attaque1950') p.add('attaque');
  if (c.talon === 'TNR') p.add('elastique');
  if (c.controleur === 'vcc1980') p.add('ctrl-vcc');
  if (c.controleur === 'paulve') p.add('paulve');
  if (c.controleur === 'c1949') p.add('c1949');
  if (c.commande === 'levier-i') { p.add('levier-i'); p.add('renvoi'); }
  else p.add(c.commande);
  return p;
}

// --- Tangente du branchement et franchissement en voie déviée ---------------

export interface Tangente {
  id: string;
  tg: number;
  nom: string;
  /** Vitesse indicative en voie déviée (km/h). */
  vDeviee: number;
  note: string;
}

/** Branchements à déviation courants. Vitesses indicatives : la vitesse applicable est celle des documents de la ligne. */
export const TANGENTES: Tangente[] = [
  { id: '0.13', tg: 0.13, nom: 'tg 0,13', vDeviee: 30, note: 'Petit branchement de gare et de faisceau (1/7,7).' },
  { id: '0.11', tg: 0.11, nom: 'tg 0,11', vDeviee: 40, note: 'Le plus courant en gare (1/9) ; versions courte (C) et longue (L).' },
  { id: '0.085', tg: 0.085, nom: 'tg 0,085', vDeviee: 60, note: 'Branchement de communication (1/11,8), souvent à double attaque ; parfois 70 km/h.' },
  { id: '0.05', tg: 0.05, nom: 'tg 0,05', vDeviee: 100, note: 'Grand branchement (1/20) de bifurcation ; 90 ou 100 km/h selon le modèle.' },
  { id: '0.034', tg: 0.034, nom: 'tg 0,034', vDeviee: 130, note: 'Bifurcation rapide (1/29).' },
  { id: '0.0218', tg: 0.0218, nom: 'tg 0,0218', vDeviee: 170, note: 'LGV (1/46) : cœur à pointe mobile, verrouillé comme un carter-coussinet (non modélisé ici).' },
  { id: '0.0154', tg: 0.0154, nom: 'tg 0,0154', vDeviee: 230, note: 'LGV (1/65) : cœur à pointe mobile (non modélisé ici).' },
];
export const TANGENTE_DEFAUT = '0.11';
export const tangente = (id: string) => TANGENTES.find((t) => t.id === id) ?? TANGENTES[1];

export const G_VOIE = 1.435;
/** Géométrie théorique : courbe circulaire tangente à la voie directe à la pointe, qui coupe la file opposée sous l’angle α. */
export function geometrie(tg: number) {
  const alpha = Math.atan(tg);
  const R = G_VOIE / (1 - Math.cos(alpha));
  const L = Math.sqrt(2 * R * G_VOIE - G_VOIE * G_VOIE);   // de la pointe d’aiguille à la pointe de cœur
  return { alphaDeg: (alpha * 180) / Math.PI, R, L, unSur: 1 / tg };
}

// Constantes du modèle : centre de gravité à 1,8 m au-dessus du rail, 1,5 m entre cercles de roulement.
const H_CG = 1.8;
const S_ROUL = 1.5;
const GRAV = 9.81;
/** Seuils pédagogiques d’accélération non compensée (m/s²). */
export const SEUILS = { normal: 0.7, risque: 1.0, deraillement: 2.0 };

export type NiveauDeviee = 'normal' | 'inconfort' | 'risque' | 'deraillement' | 'renversement';

export interface Dynamique {
  /** Accélération non compensée γ = V²/R (pas de dévers dans l’appareil), m/s². */
  gamma: number;
  /** Insuffisance de dévers équivalente (mm) : 11,8 V²/R. */
  insuffisance: number;
  /** Report de charge sur la file extérieure, en part de la charge statique. */
  report: number;
  /** Vitesse de renversement théorique (km/h). */
  vRenversement: number;
  /** Vitesse à partir de laquelle le modèle fait dérailler (km/h). */
  vDeraillement: number;
  niveau: NiveauDeviee;
  texte: string;
}

export function dynamique(t: Tangente, kmh: number): Dynamique {
  const { R } = geometrie(t.tg);
  const v = kmh / 3.6;
  const gamma = (v * v) / R;
  const insuffisance = (11.8 * kmh * kmh) / R;
  const report = (2 * H_CG * gamma) / (GRAV * S_ROUL);
  const vRenversement = Math.sqrt((GRAV * S_ROUL * R) / (2 * H_CG)) * 3.6;
  const vDeraillement = Math.sqrt(SEUILS.deraillement * R) * 3.6;
  let niveau: NiveauDeviee;
  if (report >= 1) niveau = 'renversement';
  else if (gamma >= SEUILS.deraillement) niveau = 'deraillement';
  else if (kmh <= t.vDeviee) niveau = 'normal';
  else if (gamma <= SEUILS.risque) niveau = 'inconfort';
  else niveau = 'risque';
  const texte: Record<NiveauDeviee, string> = {
    normal: `Vitesse admise : la voie déviée n’a pas de dévers, la force centrifuge reste faible (γ ≈ ${gamma.toFixed(2)} m/s²). Passage normal.`,
    inconfort: `Excès de vitesse (limite ${t.vDeviee} km/h). Pas de danger immédiat, mais choc latéral (coup de lacet) à l’attaque de l’aiguille, voyageurs déportés, usure de la lame courbe et du contre-rail.`,
    risque: `Excès de vitesse important. Efforts latéraux très élevés sur la file extérieure (lame courbe, rail courbe) : déversement et écartement forcés possibles, le boudin peut monter sur le rail si la voie ou le matériel est usé. L’appareil doit être examiné.`,
    deraillement: `Déraillement : la force centrifuge plaque le boudin de la roue extérieure contre la lame courbe ; l’effort latéral dépasse ce que la charge verticale peut retenir, le boudin escalade le rail et l’essieu tombe vers l’extérieur de la courbe.`,
    renversement: `Renversement : la roue intérieure se décharge complètement (report de charge ≥ 100 %) ; le véhicule bascule vers l’extérieur de la courbe.`,
  };
  return { gamma, insuffisance, report, vRenversement, vDeraillement, niveau, texte: texte[niveau] };
}
