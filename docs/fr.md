# TUB Saint-Brieuc

Les prochains bus de votre arrêt du réseau TUB (Saint-Brieuc Armor Agglomération), dans Gladys.

L'intégration lit les **horaires théoriques** publiés en données ouvertes par le réseau (fichier GTFS). Elle ne connaît ni les retards ni les suppressions : le flux temps réel du réseau n'est pas documenté. Accès cloud uniquement, sans compte ni clé d'API. Fonctionne en France.

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le store des intégrations externes.
2. Cherchez **TUB Saint-Brieuc** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

Ouvrez l'onglet **Configuration** de l'intégration :

- **Nom de l'arrêt** : le nom de votre arrêt comme dans les horaires TUB, par exemple `Gare Centre`. Majuscules et accents sans importance. Tous les quais de ce nom sont surveillés.
- **Ligne (facultatif)** : ne suivre qu'une ligne (`B`, `teo`...). Vide = toutes les lignes.
- **Alerte avant le bus (min)** : délai du déclencheur « Bus en approche » (5 par défaut).
- **Départs listés** : nombre de départs affichés par l'appareil et le widget (5 par défaut).

Cliquez sur **Tester l'arrêt et les horaires** : l'intégration annonce le prochain bus, ou propose des noms d'arrêt proches si le vôtre est introuvable. Un seul arrêt est suivi par installation.

Les horaires (1,3 Mo) sont téléchargés une fois par jour et gardés dans le volume de données de l'intégration. Si le téléchargement échoue, le fichier précédent est utilisé.

## Utilisation

L'appareil **TUB - nom de l'arrêt** apparaît dans l'onglet Découverte. Ajoutez-le, puis utilisez-le dans vos tableaux de bord et vos scènes :

- **Prochain bus** : minutes avant le prochain départ (mis à jour chaque minute) ;
- **Prochains départs** : la liste, par exemple `08:00 B → Langueux Poste (5 min)`.

## Scènes et tableaux de bord

- **Déclencheur « Bus en approche »** : se déclenche une fois par bus quand il part dans le délai d'alerte. Filtre facultatif : la ligne. Variables : `line`, `destination`, `minutes`, `time`.
- **Action « Obtenir le prochain bus »** : lit le prochain départ, éventuellement pour une ligne. Sorties : `found`, `minutes`, `line`, `destination`, `time`.
- **Action « Actualiser les horaires »** : télécharge de nouveau les horaires du réseau. Sortie : `departures`.
- **Widget « Prochains bus »** : minutes avant le prochain bus, liste des prochains départs et bouton d'actualisation.

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/gboulvin/gladys-tub-saint-brieuc/issues).
