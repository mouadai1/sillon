import type { HoraireTrain, Scenario } from '../engine/types';

const H7 = 7 * 3600;

const voy = (numero: string, entree: string, heureEntree: number, destination: string, depart: number, voiePrevue?: string): HoraireTrain => ({
  numero, nature: 'voyageurs', designation: entree.startsWith('CASA') ? 'Voyageurs Casablanca → Kénitra' : 'Voyageurs Kénitra → Casablanca',
  entree, heureEntree, destination, arret: { duree: 60, depart }, vmax: 140, longueur: 200, voiePrevue,
});
const rapide = (numero: string, entree: string, heureEntree: number, destination: string, passage: number): HoraireTrain => ({
  numero, nature: 'voyageurs', designation: 'Rapide sans arrêt', entree, heureEntree, destination, passage, vmax: 160, longueur: 250,
});
const fret = (numero: string, entree: string, heureEntree: number, destination: string, passage: number): HoraireTrain => ({
  numero, nature: 'fret', designation: 'Marchandises', entree, heureEntree, destination, passage, vmax: 80, longueur: 500,
});

export const SCENARIOS: Scenario[] = [
  // =========================================================================
  // LEÇONS GUIDÉES
  // =========================================================================
  {
    id: 'lecon-1',
    titre: 'Leçon 1 — Lire le TCO et former un itinéraire',
    resume: 'Voies, zones, carrés, aiguilles. Former un itinéraire, le voir s’enclencher, l’ouverture du carré, la fermeture automatique et le transit souple.',
    niveau: 'lecon',
    articles: ['S1A art. 203', 'S6A art. 203, 318'],
    heureDebut: H7,
    duree: 1200,
    trains: [voy('1301', 'CASA-V2', 90, 'KEN-V2', 330, 'V2')],
    evenements: [],
    objectifs: ['Recevoir le 1301 à quai voie 2', 'L’expédier vers Kénitra par la voie 2'],
    guide: [
      {
        titre: 'Le poste de Bab Sillon',
        texte: 'Ce tableau est le TCO (tableau de contrôle optique). À gauche, Casablanca ; à droite, Kénitra. Les trois voies principales V1, V2, V4 sont BANALISÉES : elles peuvent être parcourues dans les deux sens, en block automatique lumineux (B.A.L.). En bas, la voie d’évitement V6 et la voie unique vers la Gare B.\n\nZone grise : libre. Blanche : enclenchée par un itinéraire. Rouge : occupée.',
      },
      {
        titre: 'Un carré',
        texte: 'Touchez le signal C 13, à l’entrée de la gare sur la voie 2.',
        condition: (s) => s.selection.nature === 'signal' && s.selection.id === 'C13',
        surbrillance: ['C13'],
      },
      {
        titre: 'Le carré est fermé',
        texte: 'Deux feux rouges : c’est un CARRÉ fermé (S1A art. 203), arrêt absolu. Il porte la plaque Nf. Un signal de protection ne s’ouvre que si les appareils de voie sont convenablement disposés, la partie de voie libre et le parcours protégé (S6A art. 203 — le « PPCA »). Ici, c’est l’installation qui vérifie ces conditions pour vous : il suffit de former l’itinéraire.',
      },
      {
        titre: 'Former l’itinéraire d’entrée',
        texte: 'Touchez C 13, puis la destination proposée C 33 (sortie de la voie 2 à quai). Vous pouvez aussi passer par l’onglet « Itinéraires ».',
        condition: (s) => s.itineraireForme('C13', 'C33'),
        surbrillance: ['C13', 'C33'],
      },
      {
        titre: 'Ce qui vient de se passer',
        texte: 'Les zones du parcours sont tracées en blanc : elles sont ENCLENCHÉES. Les aiguilles 103 et 102 sont immobilisées en position directe — vous ne pouvez plus les manœuvrer (essayez !). L’aiguille 104 est enclenchée elle aussi : protection de flanc.\n\nC 13 présente un feu JAUNE : avertissement. Le carré suivant, C 33, est fermé : le conducteur doit pouvoir s’arrêter devant lui (30 km/h au plus à 200 m, S1A art. 211).',
      },
      {
        titre: 'Former la sortie',
        texte: 'Le 1301 s’arrête à quai puis repart vers Kénitra. Formez C 33 → V2 côté Kénitra.',
        condition: (s) => s.itineraireForme('C33', 'S9'),
        surbrillance: ['C33'],
      },
      {
        titre: 'Lancer la simulation',
        texte: 'C 13 est passé au vert : voie libre. Lancez la simulation (bouton ▶). Accélérez si vous voulez (×4).',
        condition: (s) => s.enMarche,
      },
      {
        titre: 'Fermeture automatique',
        texte: 'Regardez C 13 quand le train le franchit : il se referme tout seul, derrière la tête du train. C’est la fermeture automatique : un même itinéraire ne sert qu’à une circulation.',
        condition: (s) => s.trainPasse('1301', 'V2@1500'),
      },
      {
        titre: 'Transit souple',
        texte: 'À mesure que le train dégage les zones, elles redeviennent grises : chaque aiguille est libérée dès qu’elle est dégagée (transit souple, S6A art. 318). Attendez que le 1301 quitte la gare.',
        condition: (s) => s.trainSorti('1301'),
      },
      { titre: 'Terminé', texte: 'Bien joué. Passez à la leçon 2 : l’itinéraire dévié.' },
    ],
  },
  {
    id: 'lecon-2',
    titre: 'Leçon 2 — Itinéraire dévié : ralentissement et rappel 30',
    resume: 'Recevoir un train de la voie 1 sur la voie 2, puis le renvoyer sur la voie 1. Comprendre la chaîne ralentissement → rappel.',
    niveau: 'lecon',
    articles: ['S1A art. 302', 'S6A art. 203'],
    heureDebut: H7,
    duree: 1200,
    trains: [voy('1103', 'CASA-V1', 90, 'KEN-V1', 330, 'V2')],
    evenements: [],
    objectifs: ['Recevoir le 1103 (venant de V1) à quai voie 2', 'Le réexpédier sur la voie 1 côté Kénitra'],
    guide: [
      {
        titre: 'La situation',
        texte: 'Le 1103 arrive par la voie 1, mais le quai 1 est indisponible : on le reçoit voie 2. Il faut le faire passer par la communication X1 (aiguilles 101 et 102 en position déviée).',
      },
      {
        titre: 'Former l’itinéraire dévié',
        texte: 'Formez C 11 → C 33 (par la voie 2).',
        condition: (s) => s.itineraireForme('C11', 'C33'),
        surbrillance: ['C11', 'C33'],
      },
      {
        titre: 'Le rappel 30',
        texte: 'Touchez C 11. Il présente deux feux jaunes VERTICAUX : rappel 30, groupé avec le carré qui précède l’aiguille (S1A art. 302). Le train doit franchir l’aiguille en déviation à 30 km/h au plus. Avec le feu jaune en plus : avertissement, C 33 est fermé.',
        condition: (s) => s.selection.nature === 'signal' && s.selection.id === 'C11',
      },
      {
        titre: 'Le ralentissement 30',
        texte: 'Touchez maintenant S 1, en amont. Deux feux jaunes HORIZONTAUX : ralentissement 30. Il annonce à distance que le train sera dévié au signal suivant. Ralentissement à distance, rappel au carré : c’est la chaîne.',
        condition: (s) => s.selection.nature === 'signal' && s.selection.id === 'S1',
      },
      {
        titre: 'La sortie, déviée aussi',
        texte: 'Formez C 33 → V1 côté Kénitra (communication X4, aiguilles 201 et 202). Puis lancez la simulation.',
        condition: (s) => s.itineraireForme('C33', 'S7') && s.enMarche,
      },
      {
        titre: 'Observer',
        texte: 'Suivez la vitesse du 1103 dans l’onglet Circulations : il ralentit à 30 km/h pour franchir les communications.',
        condition: (s) => s.trainSorti('1103'),
      },
      { titre: 'Terminé', texte: 'Retenez : ralentissement = annonce, à distance. Rappel = exécution, au carré, au droit de l’aiguille.' },
    ],
  },
  {
    id: 'lecon-3',
    titre: 'Leçon 3 — Carré fermé : PPCA et bulletin C-B.A.',
    resume: 'Le carré ne s’ouvre pas. Le conducteur se fait reconnaître. Vérifier les conditions, remettre le bon bulletin, aviser, inscrire.',
    niveau: 'lecon',
    articles: ['S1B art. 101, 103', 'S6A art. 112-113, 203, 216'],
    heureDebut: H7,
    duree: 1500,
    trains: [fret('50105', 'CASA-V4', 60, 'KEN-V4', 500)],
    evenements: [{ t: 0, type: 'rate_ouverture', signal: 'C15' }],
    objectifs: ['Faire franchir C 15 en dérangement au 50105', 'Prendre les mesures réglementaires'],
    guide: [
      {
        titre: 'Préparer le passage',
        texte: 'Le train de marchandises 50105 arrive par la voie 4 et traverse la gare sans arrêt. Formez C 15 → C 35, puis C 35 → V4 côté Kénitra, et lancez la simulation.',
        condition: (s) => s.itineraireForme('C15', 'C35') && s.itineraireForme('C35', 'S11') && s.enMarche,
      },
      {
        titre: 'Un carré qui reste fermé',
        texte: 'Touchez C 15. L’itinéraire est formé, les zones sont libres, les aiguilles contrôlées… et le carré reste fermé. C’est un RATÉ D’OUVERTURE (S6A art. 216). Le signal à distance S 5 reste à l’avertissement, ce qui protège le train.\n\nAttendez que le 50105 s’arrête et appelle.',
        condition: (s) => s.trainArrete('50105'),
      },
      {
        titre: 'Avant toute autorisation : le PPCA',
        texte: 'Avant d’autoriser un train à franchir un carré fermé, vous vous assurez que TOUTES les conditions sont remplies (S1B art. 103, S6A art. 203) :\n• Protection du parcours assurée\n• Partie de voie intéressée libre\n• Croisements dégagés\n• Appareils convenablement disposés et collant.\n\nSélectionnez C 15 puis, dans l’onglet Mesures, « Vérifier PPCA ».',
        condition: (s) => s.actionFaite('verifier_ppca', 'C15'),
      },
      {
        titre: 'Le bon bulletin',
        texte: 'La section est en B.A.L. : le carré fermé se franchit sur BULLETIN C-B.A. — marche à vue jusqu’à la fin du canton, 30 km/h au plus sur les appareils de voie (S1B art. 103.1, 103.3). Ailleurs (section sans block automatique) ce serait le 363 C.\n\nRépondez au conducteur dans l’onglet Radio : « Bulletin C-B.A. ».',
        condition: (s) => s.actionFaite('bulletin_cba', 'C15'),
      },
      {
        titre: 'Les mesures qui suivent tout dérangement',
        texte: 'Tout dérangement : on annote le carnet de dérangements et on fait aviser l’agent d’entretien — même s’il est fugitif (S6A art. 112). Signalisation, puisqu’il s’agit d’une installation électrique (art. 113).\n\nDans Mesures : « Inscrire au carnet » et « Aviser Signalisation ».',
        condition: (s) => s.actionFaite('inscrire_carnet') && s.actionFaite('aviser_signalisation'),
      },
      { titre: 'Terminé', texte: 'Le 50105 repart en marche à vue. L’agent Signalisation viendra relever le dérangement. Ouvrez le bilan à la fin pour voir votre évaluation.' },
    ],
  },
  {
    id: 'lecon-4',
    titre: 'Leçon 4 — Voie unique : cantonnement téléphonique',
    resume: 'Expédier un train vers la Gare B, en recevoir un. Demande de voie libre, annonce, reddition (S5A).',
    niveau: 'lecon',
    articles: ['S5A'],
    heureDebut: H7,
    duree: 2100,
    trains: [
      { ...voy('2201', 'CASA-V4', 60, 'GARE-B', 300, 'V4'), designation: 'Voyageurs Casablanca → Gare B' },
      { ...voy('2202', 'GARE-B', 900, 'CASA-V4', 1140, 'V4'), designation: 'Voyageurs Gare B → Casablanca' },
    ],
    evenements: [],
    objectifs: ['Expédier le 2201 vers la Gare B', 'Recevoir le 2202 et rendre la voie libre'],
    guide: [
      {
        titre: 'Le système de base',
        texte: 'La voie unique vers la Gare B est en CANTONNEMENT TÉLÉPHONIQUE (S5A) : pas de block automatique. C’est le système de base, celui vers lequel on retombe quand un block est en dérangement. Ce sont les échanges entre gares qui empêchent deux trains de se rencontrer.\n\nRecevez d’abord le 2201 voie 4 : formez C 15 → C 35 et lancez la simulation.',
        condition: (s) => s.itineraireForme('C15', 'C35') && s.enMarche,
      },
      {
        titre: 'Demander la voie libre',
        texte: 'Avant d’expédier un train sur la voie unique, il faut que la Gare B vous donne la voie libre. Onglet Mesures : « Demander voie libre à Gare B ».',
        condition: (s) => s.actionFaite('demander_voie_libre'),
      },
      {
        titre: 'Expédier',
        texte: 'Quand la Gare B répond « voie libre », formez C 35 → Voie unique. Le carré n’ouvrira pas sans cette voie libre : c’est la protection.',
        condition: (s) => s.itineraireForme('C35', 'segment:VU'),
      },
      {
        titre: 'Reddition',
        texte: 'Le 2201 part. La Gare B vous préviendra quand il sera arrivé COMPLET chez elle : c’est la reddition de voie libre.',
        condition: (s) => s.trainSorti('2201'),
      },
      {
        titre: 'L’annonce de la Gare B',
        texte: 'Plus tard, la Gare B vous demande si elle peut vous expédier le 2202. Vous ne donnez voie libre que si AUCUN train n’est engagé ni prévu vers elle. Répondez dans l’onglet Radio.',
        condition: (s) => s.actionFaite('donner_voie_libre'),
      },
      {
        titre: 'Recevoir le 2202',
        texte: 'Formez C 28 → C 46 (voie 4 à quai) pour le recevoir.',
        condition: (s) => s.itineraireForme('C28', 'C46'),
      },
      {
        titre: 'Rendre la voie libre',
        texte: 'Quand le 2202 est entièrement en gare — train complet, protégé par vos signaux — rendez la voie libre à la Gare B (onglet Mesures). Pas avant !',
        condition: (s) => s.actionFaite('donner_voie_libre', 'reddition'),
      },
      {
        titre: 'Expédier le 2202',
        texte: 'Formez C 46 → V4 côté Casablanca.',
        condition: (s) => s.trainSorti('2202'),
      },
      { titre: 'Terminé', texte: 'Annonce, voie libre, reddition : trois messages, une sécurité. Sur voie unique, une voie libre donnée à tort, c’est un nez-à-nez.' },
    ],
  },

  // =========================================================================
  // EXERCICES ÉVALUÉS
  // =========================================================================
  {
    id: 'ex-pointe',
    titre: 'Heure de pointe',
    resume: 'Sept circulations dans les deux sens sur trois voies banalisées. Un train de marchandises lent à garer sur l’évitement pour laisser passer un rapide.',
    niveau: 'intermediaire',
    articles: ['S6A art. 203, 333', 'S1A art. 211, 302'],
    heureDebut: H7,
    duree: 2100,
    trains: [
      voy('1301', 'CASA-V2', 60, 'KEN-V2', 300, 'V2'),
      voy('2304', 'KEN-V2', 120, 'CASA-V2', 420, 'V2'),
      fret('50101', 'CASA-V4', 150, 'KEN-V4', 900),
      voy('1305', 'CASA-V1', 420, 'KEN-V1', 660, 'V1'),
      rapide('1307', 'CASA-V4', 560, 'KEN-V4', 700),
      voy('2306', 'KEN-V1', 520, 'CASA-V1', 780, 'V1'),
      fret('50208', 'KEN-V4', 760, 'CASA-V4', 1100),
    ],
    evenements: [],
    objectifs: [
      'Aucune faute de sécurité',
      'Retard inférieur à 3 minutes pour chaque train',
      'Garer le 50101 sur V6 pour laisser passer le rapide 1307',
    ],
  },
  {
    id: 'ex-rate',
    titre: 'Raté d’ouverture',
    resume: 'Un carré d’entrée ne s’ouvre plus. Trains dans les deux sens. Appliquer S1B et S6A sans aide.',
    niveau: 'initiation',
    articles: ['S1B art. 101-103', 'S6A art. 112-113, 203, 216'],
    heureDebut: H7,
    duree: 1800,
    trains: [
      voy('1301', 'CASA-V2', 60, 'KEN-V2', 330, 'V2'),
      voy('2304', 'KEN-V1', 200, 'CASA-V1', 480, 'V1'),
      voy('1305', 'CASA-V2', 600, 'KEN-V2', 900, 'V2'),
    ],
    evenements: [{ t: 0, type: 'rate_ouverture', signal: 'C13' }],
    objectifs: ['Faire franchir C 13 en sécurité', 'Mesures réglementaires du dérangement'],
  },
  {
    id: 'ex-moteur',
    titre: 'Aiguille sans contrôle — commande électrique',
    resume: 'L’aiguille 102 perd son contrôle. Arrêter, retenir, identifier la cause, rétablir la circulation.',
    niveau: 'intermediaire',
    articles: ['S6A art. 112-113, 203, 218 c'],
    heureDebut: H7,
    duree: 1800,
    trains: [
      voy('1301', 'CASA-V2', 240, 'KEN-V2', 480, 'V2'),
      voy('1103', 'CASA-V1', 420, 'KEN-V1', 700, 'V1'),
      voy('2304', 'KEN-V2', 300, 'CASA-V2', 640, 'V2'),
    ],
    evenements: [{ t: 120, type: 'aiguille_derangement', aiguille: '102', cause: 'moteur' }],
    objectifs: ['Rétablir la circulation dans les conditions normales', 'Mesures réglementaires du dérangement'],
  },
  {
    id: 'ex-talonnage',
    titre: 'Aiguille en dérangement — l’aiguille elle-même',
    resume: 'L’aiguille 104 ne colle plus. Examen, boulon de calage, franchissement au pas. Le bon interlocuteur.',
    niveau: 'avance',
    articles: ['S6A art. 113, 218 a, annexe 1'],
    heureDebut: H7,
    duree: 2100,
    trains: [
      fret('50105', 'CASA-V4', 200, 'KEN-V4', 700),
      voy('1301', 'CASA-V2', 300, 'KEN-V2', 560, 'V2'),
    ],
    evenements: [{ t: 60, type: 'aiguille_derangement', aiguille: '104', cause: 'aiguille' }],
    objectifs: ['Faire passer le 50105 en sécurité', 'Mesures réglementaires du dérangement'],
    delaiAgent: 600,
  },
  {
    id: 'ex-zone',
    titre: 'Zone occupée à tort et annulateur de verrou',
    resume: 'Une zone reste occupée sans train. L’aiguille qu’elle contient est immobilisée. Avant de conclure au dérangement…',
    niveau: 'avance',
    articles: ['S6A art. 113, 301, 310-312, 316', 'S1B art. 201'],
    heureDebut: H7,
    duree: 2100,
    trains: [
      voy('1301', 'CASA-V2', 40, 'KEN-V2', 300, 'V2'),
      fret('50107', 'CASA-V2', 500, 'KEN-V4', 1000),
    ],
    evenements: [{ t: 240, type: 'zone_occupee_a_tort', zone: 'V2:1500' }],
    objectifs: ['Acheminer le 50107 vers la voie 4', 'Ne lever un enclenchement qu’après s’être assuré que la zone est libre'],
  },
  {
    id: 'ex-vu',
    titre: 'Voie unique et carré en dérangement',
    resume: 'Expédier vers la Gare B par un carré qui ne s’ouvre plus. Recevoir un train de la voie unique. Quel bulletin ?',
    niveau: 'avance',
    articles: ['S5A', 'S1B art. 103.2', 'S6A art. 216'],
    heureDebut: H7,
    duree: 2400,
    trains: [
      { ...voy('2201', 'CASA-V4', 60, 'GARE-B', 300, 'V4'), designation: 'Voyageurs Casablanca → Gare B' },
      voy('1301', 'CASA-V2', 200, 'KEN-V2', 460, 'V2'),
      { ...voy('2202', 'GARE-B', 1100, 'CASA-V4', 1360, 'V4'), designation: 'Voyageurs Gare B → Casablanca' },
    ],
    evenements: [{ t: 0, type: 'rate_ouverture', signal: 'C35' }],
    objectifs: ['Expédier le 2201 vers la Gare B', 'Recevoir le 2202', 'Aucune faute de sécurité'],
  },
  {
    id: 'ex-examen',
    titre: 'Examen — service complet',
    resume: 'Trafic dense, voies banalisées, voie unique, et deux dérangements imprévus. Aucune aide.',
    niveau: 'avance',
    articles: ['S1A', 'S1B', 'S5A', 'S6A'],
    heureDebut: H7,
    duree: 2700,
    trains: [
      voy('1301', 'CASA-V2', 60, 'KEN-V2', 300, 'V2'),
      voy('2304', 'KEN-V2', 120, 'CASA-V2', 430, 'V2'),
      { ...voy('2201', 'CASA-V4', 240, 'GARE-B', 520, 'V4'), designation: 'Voyageurs Casablanca → Gare B' },
      fret('50101', 'CASA-V1', 380, 'KEN-V1', 760),
      voy('2306', 'KEN-V1', 600, 'CASA-V1', 900, 'V1'),
      rapide('1307', 'CASA-V2', 700, 'KEN-V2', 850),
      { ...voy('2202', 'GARE-B', 1300, 'CASA-V4', 1560, 'V4'), designation: 'Voyageurs Gare B → Casablanca' },
      fret('50208', 'KEN-V4', 1000, 'CASA-V4', 1400),
    ],
    evenements: [
      { t: 480, type: 'extinction', signal: 'C24' },
      { t: 900, type: 'aiguille_derangement', aiguille: '203', cause: 'moteur' },
    ],
    objectifs: ['Aucune faute de sécurité', 'Retards maîtrisés', 'Mesures réglementaires des dérangements'],
  },
];
