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
    id: 'levier-l', nom: 'Levier L à pied d’œuvre', court: 'Levier L',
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
      texte: 'Au poste mécanique, le levier de signal et le levier d’aiguille sont liés par des tocs. Signal ouvert : le toc s’engage dans l’encoche du levier d’aiguille, qui ne peut plus être renversé. On referme d’abord le signal, le toc se dégage.',
      refus: 'Levier d’aiguille enclenché par le TOC : le signal qui protège l’aiguille est ouvert. Refermez d’abord le signal.',
      ref: 'Livret § 33.3 (levier I enclenchable par toc)',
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
  return {
    type: 'serrure', nom: 'Serrure S',
    texte: 'Levier à pied d’œuvre condamné par une serrure S à pêne saillant : sa clé est prisonnière au poste tant que le signal est ouvert. Pour manœuvrer, le poste referme le signal, libère la clé, et l’agent ouvre la serrure.',
    refus: 'Levier condamné par la SERRURE S : la clé est prisonnière au poste tant que le signal est ouvert. Refermez d’abord le signal.',
    ref: 'Livret § 33.3 (levier I, levier Saxby : enclenchables par serrure S)',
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
      { nom: '1) Décalage de l’aiguille ouverte', duree: T * 0.25, effets: { [ouvAvant]: [1, 0], cmd: cmd(0, 0.25) },
        detail: 'Le plateau de l’appareil d’attaque tourne ; son galet reste dans la partie circulaire de la rainure : les lames ne bougent pas encore, la cale de l’aiguille ouverte se dégage.' },
      { nom: '2) Translation', duree: T * 0.5, effets: { s: [s0, s1], cmd: cmd(0.25, 0.75) },
        detail: 'Le galet entre dans la partie inclinée de la rainure : la tringle de manœuvre pousse la première tringle d’écartement et les deux lames.' },
      { nom: '3) Calage dans l’autre position', duree: T * 0.25, effets: { [ouvApres]: [0, 1], cmd: cmd(0.75, 1) },
        detail: 'Fin de rotation du plateau : la cale tombe derrière l’aiguille désormais ouverte.' },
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
    if (appliquee) tenue.push('Appareil d’attaque en fin de course : la tringle de manœuvre tient la lame appliquée');
    const cal = ouverte === 'G' ? m.calG : ouverte === 'D' ? m.calD : 0;
    if (ouverte && cal >= 0.5) tenue.push(`Cale engagée derrière la lame ${cote(ouverte)} : elle est calée ouverte`);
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
  'contre-aiguille': { famille: 'Voie', nom: 'Contre-aiguilles', texte: 'Rails fixes contre lesquels les aiguilles viennent s’appliquer. Leur champignon est usiné pour recevoir la pointe de la lame appliquée. Les bâtis des VCC s’y fixent, à la place du coussinet de pointe, sans percer le rail.', ref: 'Livret § 32.2, 33.1' },
  aiguille: { famille: 'Voie', nom: 'Aiguilles (lames)', texte: 'Parties mobiles, flexibles, effilées à la pointe. La lame appliquée guide le boudin des roues ; la lame ouverte laisse passer le boudin de l’autre roue. Position : à gauche si, regardée par la pointe, elle donne la direction de gauche (lame droite appliquée) ; à droite dans le cas inverse (lame gauche appliquée). Ouverture : distance aiguille/contre-aiguille à la 1re tringle, l’autre appliquée. Ornière : plus petite distance entre aiguille ouverte et contre-aiguille.', ref: 'Livret § 32.1, 33.1' },
  coussinets: { famille: 'Voie', nom: 'Coussinets de glissement', texte: 'Sur chaque traverse de la zone des aiguilles. Ils portent la contre-aiguille (serrée par un crapaud côté extérieur) et, côté intérieur, une plaque de glissement sur laquelle le patin de la lame glisse pendant la manœuvre. La lame ne repose donc jamais sur la traverse : elle glisse sur ces plaques, graissées ou autolubrifiantes. Voir la vue « Coupe ».', ref: 'Livret § 33.1' },
  butees: { famille: 'Voie', nom: 'Butées', texte: 'Fixées sur l’âme de la contre-aiguille. Quand la lame est appliquée, son âme vient s’y appuyer : l’effort transversal de la roue passe de la lame à la contre-aiguille, la lame ne se couche pas et ne se déforme pas.', ref: 'Livret § 33.1' },
  entretoises: { famille: 'Voie', nom: 'Entretoises', texte: 'Pièces qui maintiennent l’écartement entre la contre-aiguille et la lame vers le talon, là où les deux rails ne se touchent plus.', ref: 'Livret § 33.1' },
  talon: { famille: 'Voie', nom: 'Talon et pattes d’articulation', texte: 'Le talon est l’extrémité fixe de la lame, du côté du croisement. Les pattes d’articulation (éclisses) la relient au rail intermédiaire : la lame fléchit sur sa longueur sans quitter sa place. Prendre en talon : emprunter l’aiguille de ce côté.', ref: 'Livret § 32.1, 33.1' },
  tringle1: { famille: 'Tringlerie', nom: '1re tringle d’écartement', texte: 'Relie les deux lames près de la pointe : quand l’une est appliquée, l’autre est ouverte. La course se mesure à son droit (115 ou 140 mm sur VCC I 58). C’est dans sa chambrée que se pose le boulon de calage.', ref: 'Livret § 32.2 · S6A annexe 1' },
  tringle2: { famille: 'Tringlerie', nom: '2e tringle d’écartement', texte: 'Plus loin vers le talon, elle garde l’écartement des deux lames pendant la translation. Les longues aiguilles en ont davantage.', ref: 'Livret § 33.1' },
  accouplement: { famille: 'Tringlerie', nom: 'Tringle d’accouplement (VCC)', texte: 'Elle tient les deux C ; la tringle de manœuvre y est attelée. Sa longueur se règle selon la température (réservé à l’équipe SM) : à +20 °C, X ≈ 11 pour des aiguilles de 15–16 m, 8 pour 12 m, 6 pour 9 m. Les deux verrous fonctionnent ainsi de −10 à +60 °C.', ref: 'Livret § 32.2' },
  manoeuvre: { famille: 'Tringlerie', nom: 'Tringle de manœuvre', texte: 'Relie la commande (moteur, levier, renvoi) à l’appareil : à la tringle d’accouplement sur un VCC, sinon à la première tringle d’écartement. Touchez-la pour manœuvrer.', ref: 'Livret § 32.2' },
  elastique: { famille: 'Tringlerie', nom: 'Tringle élastique tubulaire', texte: 'Sur une aiguille TNR : un ressort dans un tube, intercalé dans la tringlerie. Au talonnage, le levier reste immobilisé, le ressort se comprime et laisse basculer l’aiguille sous le train ; puis il la ramène dans sa position.', ref: 'Livret § 32.1' },
  speciale: { famille: 'Tringlerie', nom: 'Tringle spéciale (verrou 1960)', texte: 'Elle remplace la première tringle d’écartement. Une encoche par position : la languette du verrou n’y entre que si l’aiguille est exactement en fin de course.', ref: 'Livret § 32.3' },
  vcc: { famille: 'Verrouillage', nom: 'VCC — bâti et capot', texte: 'Bâti en acier moulé, appui de la contre-aiguille (fixé par un crapaud sur sa semelle), sur une tôle d’assise ; capot à deux attaches à ressort ; boulon creux qui fixe le bâti à la contre-aiguille et que traverse le piston du contrôleur. À l’intérieur : chambre de verrouillage (côté extérieur), chambre de calage (côté intérieur), reliées par un couloir. Pièce de bois 3A sous l’ensemble (2600 mm), ballast 60 mm sous son dessus.', ref: 'Livret § 32.2' },
  'piece-verrou': { famille: 'Verrouillage', nom: 'Pièce de verrouillage (bronze)', texte: 'Dans la chambre de verrouillage. La tête du C s’accroche derrière : la lame appliquée ne peut plus s’écarter. Jeu entre pièce et C : 0,5 mm au plus. Il est interdit de la retoucher. C’est une pièce d’usure.', ref: 'Livret § 32.2' },
  'c-main': { famille: 'Verrouillage', nom: 'Ensemble C-main', texte: 'Partie mobile, solidaire de l’aiguille. La main est boulonnée élastiquement sur l’aiguille (2 boulons tête marteau, trous oblongs : ±55 mm de permissivité pour le cheminement et la dilatation). Le C tourne autour d’un axe sur la main ; son bras de commande le lie à la tringlerie. Deux positions sûres : tête dans la chambre de calage (ouverte calée) ou sur la pièce de verrouillage (appliquée verrouillée). Course R : 49 mm pour recouvrir la pièce.', ref: 'Livret § 32.2' },
  'patte-glissement': { famille: 'Verrouillage', nom: 'Patte de glissement à fourrure synthétique', texte: 'Elle porte l’aiguille par la main pendant toute sa course. La fourrure est une pièce d’usure, comme le patin de tête de C et le patin de soutien.', ref: 'Livret § 32.2' },
  verrou1960: { famille: 'Verrouillage', nom: 'Verrou de tringle 1960', texte: 'Carter fixé dans la voie ; sa languette glisse dans l’encoche de la tringle spéciale. Lancé : aiguillage immobilisé. Retiré : l’aiguille peut être manœuvrée. Touchez-le (ou son levier) pour le lancer ou le retirer.', ref: 'Livret § 32.3' },
  attaque: { famille: 'Verrouillage', nom: 'Appareil d’attaque et de calage 1950', texte: 'Un plateau tourne d’un demi-tour ; un galet suit sa rainure : partie circulaire (rien ne bouge, décalage), partie inclinée (translation), partie circulaire (calage). Touchez-le pour manœuvrer.', ref: 'Livret § 33.3' },
  'ctrl-vcc': { famille: 'Contrôle', nom: 'Contrôleur de VCC (1980)', texte: 'Étape 1 — l’aiguille se ferme : contacts d’ouverture établis, application ouverts. Étape 2 — appliquée, pas verrouillée : tout ouvert ; l’aiguille pousse le piston, qui pousse la came. Étape 3 — appliquée et verrouillée : le C pivote derrière la pièce et fait tourner doigt et came : contacts d’application établis.', ref: 'Livret § 32.5' },
  paulve: { famille: 'Contrôle', nom: 'Contrôleur conduit Paulvé (1973)', texte: 'L’aiguille, par sa ferrure de pointe et la bielle, fait tourner l’axe de came. Application (1-2, 5-6) entre 5 et 6 mm ; ouverture (3-4, 7-8) entre 72 et 75 mm. Coupure bipolaire, environ 7 kg, cadenassable. Interdit de cambrer les équerres de contacts sur place.', ref: 'Livret § 32.4' },
  c1949: { famille: 'Contrôle', nom: 'Contrôleur 1949', texte: 'Entraîné par une fourche sur son arbre. Engagement du téton dans la fourche : 4 mm au moins ; dépassement : 3 mm au moins. Deux circuits établis quand la languette dépasse la tringle spéciale de 40 à 50 mm.', ref: 'Livret § 32.3' },
  moteur: { famille: 'Commande', nom: 'Mécanisme électrique (moteur d’aiguille)', texte: 'Dans le carter : le moteur, un réducteur à engrenages, un plateau-manivelle qui pousse la barre de manœuvre, et un bloc de contacts à cames. Écorché pour voir l’intérieur. Touchez-le pour manœuvrer.', ref: 'Livret § 17 · S6A art. 218 c' },
  'levier-l': { famille: 'Commande', nom: 'Levier L à contrepoids', texte: 'Manœuvre à pied d’œuvre. On bascule le levier d’un côté à l’autre ; le contrepoids maintient la position. Touchez-le pour manœuvrer.', ref: 'Livret § 33.3' },
  'levier-i': { famille: 'Commande', nom: 'Levier I à crans (au poste)', texte: 'Au poste, à distance (raccourci ici). Le cran tient le levier en fin de course. Touchez-le pour manœuvrer.', ref: 'Livret § 33.3' },
  renvoi: { famille: 'Commande', nom: 'Transmission rigide et renvoi d’équerre', texte: 'Les tubes glissent sur des galets guidés ; le renvoi d’équerre tourne et pousse la tringle de manœuvre. Sur voie électrifiée, l’isolement est assuré par des articulations élastiques ou des fourrures isolantes.', ref: 'Livret § 33.3' },
  funiculaire: { famille: 'Commande', nom: 'Fils et poulie de renvoi', texte: 'Deux fils d’acier : l’un tire, l’autre revient. La poulie de renvoi tourne et entraîne la tringle de manœuvre par sa manivelle.', ref: 'Livret § 33.3' },
  saxby: { famille: 'Commande', nom: 'Levier TR à ressort Saxby', texte: 'Le ressort donne un effort de rappel nul à mi-course puis presque constant : il tient la lame appliquée. Au talonnage d’une aiguille TR, le levier bascule avec elle.', ref: 'Livret § 33.3' },
  intermediaires: { famille: 'Croisement', nom: 'Rails intermédiaires', texte: 'Ils relient le talon des aiguilles au croisement : un rail droit pour la voie directe, un rail courbe pour la voie déviée.', ref: 'Livret § 33.1' },
  coeur: { famille: 'Croisement', nom: 'Cœur de croisement', texte: 'Il assure la continuité de la voie au croisement de deux files de rails opposées. Sur LGV, les appareils de très petit angle (tg 0,0154 et 0,0218) ont un cœur à pointe mobile : berceau = les deux contre-aiguilles, pointe mobile = l’aiguille, verrouillé comme un VCC.', ref: 'Livret § 33.1' },
  pattes: { famille: 'Croisement', nom: 'Pattes de lièvre', texte: 'Chaque rail qui arrive au croisement s’écarte après la gorge et longe la branche opposée de la pointe de cœur. Il porte la roue au droit de la lacune, là où sa file est interrompue.', ref: 'Livret § 33.1' },
  'contre-rails': { famille: 'Croisement', nom: 'Contre-rails', texte: 'Face au cœur, sur les files extérieures. Ils retiennent l’essieu par la face arrière de la roue, pour que le boudin de la roue opposée ne heurte pas la pointe de cœur ni ne s’engage dans la mauvaise ornière.', ref: 'Livret § 33.1' },
  traverses: { famille: 'Voie', nom: 'Traverses et ballast', texte: 'Sous l’appareil, les traverses s’allongent pour porter les deux voies. Sous les VCC, une pièce de bois 3A ; ballast réglé 60 mm sous son dessus.', ref: 'Livret § 32.2' },
  signal: { famille: 'Verrouillage', nom: 'Signal de protection (carré)', texte: 'Il protège l’aiguille pour les trains qui l’abordent en pointe. Fermé : deux feux rouges (carré). Ouvert : feu vert pour la voie directe, rappel de ralentissement 30 (deux feux jaunes horizontaux) pour la voie déviée. Il ne s’ouvre que si l’aiguille est contrôlée dans la bonne position ; une fois ouvert, il l’enclenche. Touchez-le pour l’ouvrir ou le fermer.', ref: 'S1A · livret § 33.3' },
  toc: { famille: 'Verrouillage', nom: 'Toc', texte: 'Pièce d’enclenchement mécanique entre leviers. Signal ouvert, le toc entre dans l’encoche du levier d’aiguille et l’immobilise.', ref: 'Livret § 33.3' },
  serrure: { famille: 'Verrouillage', nom: 'Serrure S', texte: 'Serrure à pêne saillant qui condamne un levier à pied d’œuvre. Sa clé est prisonnière au poste tant que l’itinéraire est établi.', ref: 'Livret § 33.3' },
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
