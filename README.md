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

## Objet

Trois manques ont motivé ce projet :

1. **La langue et le règlement.** Les simulateurs de signalisation existants
   sont anglophones et reposent sur la réglementation britannique ou
   européenne. Aucun ne traite la signalisation de type français telle qu'elle
   est pratiquée au Maroc.
2. **Le mode dégradé.** Les simulateurs disponibles enseignent la marche
   normale. Or le métier commence quand une installation tombe en dérangement :
   signal éteint, aiguille sans contrôle, défaut de libération d'un canton.
3. **L'accès.** Les outils professionnels sont sous licence, hors ligne, et
   réservés aux organismes de formation ou aux exploitants.

## Modèle de données

La définition d'une gare suit la structure de sa consigne d'utilisation des
installations de sécurité (dite « consigne rose » dans la pratique française) :

| Chapitre de la consigne        | Type dans `src/engine/types.ts`                  |
| ------------------------------ | ------------------------------------------------ |
| Plan de voies                  | `VoieDef`, `CantonDef`, `NoeudDef`                |
| Appareils de voie              | `AppareilDeVoieDef`, `ComposantsAppareil`         |
| Signalisation                  | `SignalDef`, `TypeSignal`, `IndicationSignal`     |
| Tableau des itinéraires        | `Itineraire`                                      |
| Enclenchements                 | `Enclenchement`                                   |
| Dérangements                   | `ProcedureDerangement`, `Derangement`             |

Le moteur (`src/engine/`) ne contient aucune donnée de gare. Ajouter une gare,
c'est écrire un fichier dans `src/gares/` — aucune modification du moteur,
aucune compilation privée, aucun outillage réservé.

## Démarrage

```bash
npm install
npm run dev
```

## Production

```bash
npm run build      # typecheck + build dans dist/
```

## Origine

L'architecture (moteur piloté par les données, séparation moteur/gare) et une
partie du moteur de simulation dérivent du projet
[UK Railway Signaller Simulator: Adamfield](https://github.com/tom14343/uk-railway-signaller-simulator),
publié sous licence MIT. La signalisation britannique à quatre aspects a été
entièrement remplacée.

## Licence

MIT. Voir [LICENSE](LICENSE).
