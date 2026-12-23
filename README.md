# Sillon

**Simulateur de signalisation ferroviaire pour la formation.**

Un *sillon* est le chemin qu'un train emprunte sur le réseau. C'est exactement
ce que l'agent construit lorsqu'il établit un itinéraire.

Sillon s'exécute entièrement dans le navigateur : aucune installation, aucun
compte, aucune licence.

---

## ⚠️ Avertissement

Sillon est un outil **pédagogique**. Ce n'est pas un système de signalisation
opérationnel et il ne remplace pas la formation réglementaire dispensée par
l'exploitant.

Sillon est un projet **indépendant**. Il n'est ni édité, ni approuvé, ni
cautionné par l'ONCF ni par aucun exploitant ferroviaire. Les noms de gares,
points kilométriques et références réglementaires éventuellement utilisés le
sont à titre documentaire et ne constituent aucune marque d'approbation.

Les installations réelles sont décrites par la consigne d'utilisation des
installations de sécurité du poste concerné. **En cas de divergence, c'est le
document officiel qui fait foi, jamais Sillon.**

---

## Ce qu’on y fait

**Leçons guidées** — quatre leçons pas à pas : lire le TCO et former un
itinéraire ; itinéraire dévié, ralentissement et rappel 30 ; carré fermé,
PPCA et bulletin C-B.A. ; voie unique en cantonnement téléphonique.

**Exercices évalués** — sept exercices sans aide : heure de pointe, raté
d’ouverture, aiguille sans contrôle (moteur), aiguille en dérangement
(l’aiguille elle-même), zone occupée à tort et annulateur de verrou, voie
unique avec carré en dérangement, examen. Chaque faute est relevée avec son
article ; le bilan donne la note et la ponctualité.

**Réviser** — quiz des signaux (S1A), de la conduite à tenir (S1B, S5A, S6A)
et des enclenchements (les 30 affirmations du cours S6A, avec corrigé).

**Appareil de voie en 3D** — branchement simple à gauche, équipable au choix :

| Réglage | Choix |
|---|---|
| Commande | moteur électrique (et manivelle), levier L à pied d’œuvre, levier I + transmission rigide et renvoi d’équerre, transmission funiculaire, levier TR à ressort Saxby |
| Verrouillage | VCC (C-main, pièce de verrouillage, chambres, couloir, tringle d’accouplement), verrou de tringle 1960 (tringle spéciale, languette), appareil d’attaque et de calage 1950, sans verrou |
| Contrôleur | contrôleur de VCC 1980, contrôleur conduit Paulvé 1973 (contacts 1-2/5-6, 3-4/7-8), contrôleur 1949, sans contrôle |
| Talonnage | non talonnable, TNR (tringle élastique tubulaire), TR |

Les combinaisons incompatibles sont corrigées automatiquement (ex. : VCC →
moteur ou levier à crans + transmission rigide, livret § 32.2). On touche les
organes dans la scène pour agir (moteur, levier, renvoi, verrou), on zoome par
double touche, la vue « écorché » rend les capots transparents et la vue
« coupe » montre la lame sur son coussinet de glissement, la butée et le
boudin dans l’ornière. Après chaque manœuvre, l’état est lu comme sur le
terrain : position (à gauche / à droite, livret § 32.1), lame appliquée,
ouverture en mm à la 1re tringle, ce qui tient l’aiguille, contacts établis,
vitesse admise en pointe. Les lames pivotent autour du talon articulé et la
file de roulement de l’itinéraire donné est surlignée de la pointe au cœur.

Chaque pièce porte son nom (repères des documents de formation) : on la
touche pour le lire, ou on active « Noms » pour nommer tout ce qui entoure le
point regardé. VCC I 58 complet (bâti 1, table 1a, tôle d’assise 2, boulon
creux 4, pièce de verrouillage 7, capot 15, targette 16, volet 17, C 18, main
19, tête 20, galet 21, axe 22), verrou de tringle 1960 (socle, plateau,
secteur, guide), appareil d’attaque et de calage 1950 (commande de calage,
balancier, fourche, échancrure), levier « I » à crans (flasques, verrou,
contre-poignée) avec toc, Saxby (rappel à ressorts, Mégiflex, lisse), appareil
« L » à contrepoids (lentille, broche, serrure à agrafe), coussinets de
glissement, butées et crapauds de butée, entretoises de talon, tringles à
chapes et pattes d’écartement, selles et tire-fonds, contre-rails avec
supports et entretoises de liaison, lacunes du cœur.

**Traversées en 3D** — même vue, sélecteur Branchement / Traversée / TJS /
TJD. Traversée oblique : deux cœurs de croisement aux angles aigus (pointe,
pattes de lièvre, lacune, contre-rails sur supports et entretoises de liaison)
et deux cœurs de traversée aux angles obtus (pointes, contre-rails coudés,
lacune, crapauds de butée à la place d’entretoises, pour l’isolement). TJS :
une jonction et ses deux aiguillages, VCC sur chaque aiguille (verrou J sur
l’aiguille intérieure). TJD : deux jonctions, une manœuvre par demi-TJD, VCC
sur les aiguilles extérieures, intérieures reliées. Boutons d’itinéraire (A→A,
A→B, B→A, B→B), liseré des itinéraires établis, train sur A ou sur B, et
talonnage si un côté est mal disposé. Lien direct : `#aiguillage-3d/tjd`.

**Déraillements** — sur le branchement (prise en pointe sans verrou au-delà
de 40 km/h, lames entre deux positions, manœuvre sous le train sans
enclenchement) et sur les TJS/TJD (manœuvre sous le train). Le moment du
déraillement passe au ralenti : point de montée, roues qui tombent (point
de chute), étincelles et ballast projeté, entailles des roues sur chaque
traverse, véhicule qui s’arrête en travers. Les pièces endommagées sont
teintées en rouge et repérées, et un bilan donne la cause, le déroulement,
les dégâts (voie, appareil, matériel) et les mesures à prendre ; l’appareil
reste en dérangement jusqu’à la remise en état.

**Tangente du branchement** — choix tg 0,13 / 0,11 / 0,085 / 0,05 / 0,034 /
0,0218 / 0,0154. La géométrie 3D suit la tangente (rayon théorique
R = e / (1 − cos α), cœur à la bonne distance de la pointe). Fiche : angle,
1/n, rayon, longueur pointe-cœur, vitesse indicative en voie déviée, et un
tableau de 30 à 230 km/h (accélération non compensée γ = V²/R, report de
charge, résultat en voie déviée et en voie directe). En voie déviée, le train
réagit à sa vitesse : passage normal, excès (inconfort), efforts très élevés,
déraillement par escalade du boudin sur la file extérieure (γ ≥ 2 m/s²,
seuil pédagogique) ou renversement (report de charge ≥ 100 %), avec bilan.
La voie directe n’est pas limitée par la tangente.

Un train (locotracteur et wagon, huit essieux) se joue en pointe, en talon, en
talonnage (non talonnable, TNR, TR) et à 30–160 km/h : sans verrou au-delà de
40 km/h, la lame décolle et le train déraille (illustration du livret § 32.1).
Un signal de protection s’ouvre seulement si l’aiguille est contrôlée et
l’enclenche : toc au poste mécanique, serrure S à pied d’œuvre, coupure
électrique sur moteur. Enclenchement d’approche et de transit au choix : hors
service, une manœuvre sous le train fait dérailler. Boulon de calage, remise en
état, relevage.

## Ce que le moteur applique

| Règle | Référence |
| --- | --- |
| Indications des signaux, plaques, règle de l’œilleton, signal éteint | S1A art. 101, 112, 203-219, 220-221, 302-303 |
| Carré fermé : se faire reconnaître, C-B.A. ou 363 C, 30 km/h sur les appareils | S1B art. 101, 103 |
| Sémaphore de B.A.L. franchi de lui-même en marche à vue | S1B art. 201 |
| PPCA avant ouverture ou autorisation | S6A art. 203 |
| Temps moral, fermeture devant un train | S6A art. 206 |
| Enclenchements d’itinéraire, de flanc, zone isolée, transit souple | S6A art. 309, 316, 318 |
| Enclenchement d’approche, destruction temporisée | S6A art. 319, 334 |
| Sens contraires sur voies banalisées | S6A art. 333 |
| Dérangements : aviser, carnet, raté d’ouverture, aiguille | S6A art. 112-113, 216-218 |
| Annulateur de verrou | S6A art. 310-312 |
| Cantonnement téléphonique : demande, annonce, reddition | S5A |

## Modèle de données

La gare est un graphe de nœuds et de zones. Les trains suivent la position
réelle des aiguilles. Le tableau des itinéraires est **calculé depuis la
géométrie** (`src/engine/reseau.ts`), avec protection de flanc, glissement et
incompatibilités : déclarer une gare, c’est déclarer ses voies, ses
diagonales, ses aiguilles et ses signaux (`src/gares/`). Le moteur ne contient
aucune donnée de gare.

## Démarrage

```bash
npm install
npm run dev        # http://localhost:5173
npm run verif      # contrôles automatiques du moteur
npm run build      # typecheck + build statique dans dist/
```

## Déploiement

Chaque push sur `main` lance `.github/workflows/deploy.yml` : contrôles du
moteur, build, puis publication sur GitHub Pages. À activer une fois dans le
dépôt : *Settings → Pages → Source : GitHub Actions*. (Pages sur un dépôt
privé demande un compte GitHub payant ; sinon, rendre le dépôt public.)

Tant que Pages reste en mode « Deploy from a branch », le site fonctionne
quand même : la racine renvoie vers `app/`, une version compilée commitée.
Après toute modification, la régénérer avant de pousser :

```bash
npm run build:pages
```

## Origine

L'architecture (moteur piloté par les données, séparation moteur/gare) et une
partie du moteur de simulation dérivent du projet
[UK Railway Signaller Simulator: Adamfield](https://github.com/tom14343/uk-railway-signaller-simulator),
publié sous licence MIT. La signalisation britannique à quatre aspects a été
entièrement remplacée.

## Licence

MIT. Voir [LICENSE](LICENSE).
