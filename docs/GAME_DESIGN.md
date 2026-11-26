# CRIK -- Analyse Game Design Exhaustive

**Version**: 1.0
**Date**: 2026-11-26
**Statut**: Document de reference pre-developpement
**Phase actuelle du projet**: Phase 0 -- Fondation

---

## TABLE DES MATIERES

1. [Core Gameplay Loop](#1-core-gameplay-loop)
2. [Systeme de Joueur](#2-systeme-de-joueur)
3. [Monde et Exploration](#3-monde-et-exploration)
4. [Combat](#4-combat)
5. [Economie](#5-economie)
6. [Construction et Territoires](#6-construction-et-territoires)
7. [Social](#7-social)
8. [Quetes et Objectifs](#8-systeme-de-quetes--objectifs)
9. [ASCII Art Specifics](#9-ascii-art-specifics)
10. [Monetisation](#10-monetisation)
11. [Risques et Challenges](#11-risques-et-challenges)
12. [Annexes -- Constantes de Reference](#12-annexes--constantes-de-reference)

---

## 1. CORE GAMEPLAY LOOP

### 1.1 Philosophie Centrale

Crik est un MMO sandbox medieval en ASCII Art. L'identite du jeu repose sur trois piliers :

1. **Accessibilite instantanee** -- Un pseudo suffit. Zero friction. Le joueur est dans le monde en moins de 5 secondes.
2. **Emergent gameplay** -- Pas de rails narratifs rigides. Le monde et les joueurs creent l'histoire.
3. **Esthetique ASCII** -- Ce n'est pas une limitation, c'est une signature. L'ASCII est au game design ce que le pixel art est aux plateformers indie : un choix artistique delibere qui force l'imagination.

### 1.2 Boucle Primaire (minute par minute)

```
EXPLORER  -->  RENCONTRER  -->  DECIDER  -->  RECOMPENSE
   |                |               |              |
   v                v               v              v
Se deplacer     Monstre?       Combattre?      XP, loot,
dans le monde   Joueur?        Fuir?           or, items
                Ressource?     Commercer?
                Structure?     Construire?
                PNJ?           Interagir?
```

**Duree cible d'un micro-cycle** : 30 a 90 secondes.

Le joueur ne devrait JAMAIS marcher plus de 60 secondes sans rencontrer quelque chose d'interessant. Cela contraint directement la densite de contenu par chunk.

**Detail de la boucle** :

| Etape | Action | Feedback | Duree |
|-------|--------|----------|-------|
| Explorer | Se deplacer (ZQSD/fleches) | Nouveaux tiles apparaissent, brouillard de guerre se leve | 10-30s |
| Rencontrer | Un element interactif entre dans le champ de vision | Sprite colore, son textuel ("!") | Instantane |
| Decider | Le joueur choisit une action | Menu contextuel rapide ou input clavier | 2-5s |
| Agir | Combat, recolte, dialogue, construction | Animation ASCII, barres de vie, popups | 10-60s |
| Recompense | XP, items, or, decouverte | Notification, son, effet visuel ASCII | Instantane |

### 1.3 Boucle Secondaire (session de jeu, 20-60 minutes)

```
OBJECTIF DE SESSION --> EXECUTION --> PROGRESSION --> SATISFACTION
        |                   |              |               |
        v                   v              v               v
"Aujourd'hui je      Enchainer les    Level up,         Fermer le jeu
vais explorer le     micro-boucles    nouvel equip,     avec un sentiment
marais au nord"      vers l'objectif  nouvelle zone,    d'accomplissement
                                      nouvelle recette
```

**Generateurs d'objectifs de session** :
- **Exploration** : "Je vais decouvrir ce qui est au-dela de cette montagne"
- **Progression** : "Je vais atteindre le niveau 15 pour debloquer le sort X"
- **Economie** : "Je vais farmer assez d'or pour acheter un drapeau de territoire"
- **Social** : "Je rejoins ma guilde pour le raid de ce soir"
- **Construction** : "Je vais finir de fortifier ma base"
- **PvP** : "On va prendre le territoire de la guilde adverse"

**Point critique** : Le jeu doit fournir au joueur un objectif naturel des qu'il se connecte. Si le joueur se connecte et pense "qu'est-ce que je fais ?", on a echoue. Solutions :
- Tableau d'objectifs quotidiens visible au login
- Notifications de guilde ("Votre base est attaquee !")
- Evenements mondiaux en cours affiches
- Objectifs personnels trackables (pin sur la carte)

### 1.4 Boucle Tertiaire (progression long terme, semaines/mois)

```
MAITRISER --> POSSEDER --> INFLUENCER --> LAISSER UNE TRACE
     |            |             |                |
     v            v             v                v
Monter en     Territoire,    Guilde leader,   Nom sur le
niveau,       base,          alliances,       classement,
debloquer     richesse,      guerres,         batiment
competences   equipement     politique        legendaire
              legendaire     du serveur
```

**Facteurs de retention long terme** :
1. **Progression verticale** : Niveaux, stats, competences -- classique mais efficace
2. **Progression horizontale** : Plus de competences, pas toujours plus puissantes -- diversite de gameplay
3. **Propriete** : Le territoire est DANS le monde, visible par tous. C'est la motivation la plus puissante dans un MMO sandbox
4. **Reputation** : Le classement, le nom de guilde reconnu, l'historique de guerres territoriales
5. **Investissement social** : Les amis, la guilde, les alliances -- c'est le verrou de retention #1

### 1.5 Ce Qui Rend Crik Addictif et Different

| Facteur | Comment Crik se differencie |
|---------|---------------------------|
| **Zero friction** | Pas de telechargement, pas de compte, pas de tuto force. Un pseudo et c'est parti. |
| **ASCII comme identite** | Ce n'est pas un jeu "moche". C'est un jeu ou l'imagination fait le travail. L'ASCII permet des mises a jour massives de contenu car le cout de creation de "graphismes" est quasi-nul. |
| **Monde persistant et modifiable** | Chaque construction, chaque territoire est visible par tous les joueurs. Le monde change en permanence. |
| **Emergent PvP** | Pas de file d'attente PvP. Le PvP emerge naturellement des conflits territoriaux. |
| **Profondeur cachee** | L'apparence simple cache une profondeur de gameplay que le joueur decouvre progressivement. |
| **Accessibilite technique** | Tourne sur n'importe quel navigateur, y compris mobile. Pas de GPU requis. |

### Recommandation principale
Prioriser la boucle primaire avant tout. Si explorer-rencontrer-decider-recompense n'est pas fun en 30 secondes, rien d'autre ne compte.

### Alternatives envisagees
- Boucle primaire centree sur le crafting (style Factorio) : Rejetee car trop complexe pour l'onboarding instantane
- Boucle primaire centree sur le PvP (style Realm of the Mad God) : Rejetee car trop punitive pour les nouveaux joueurs

### Points de decision ouverts
- **Vitesse de deplacement** : Trop lente = ennui. Trop rapide = le monde parait petit. A tester intensivement.
- **Densite de contenu par chunk** : Le `STRUCTURE_DENSITY: 0.02` actuel (2% des chunks) est-il suffisant ? Probablement trop faible. Viser 5-10% minimum.
- **Duree de session cible** : Optimise-t-on pour des sessions courtes (10 min, mobile-friendly) ou longues (1h+, guildes et raids) ? Reponse : les deux, mais la boucle primaire doit fonctionner des 5 minutes.

---

## 2. SYSTEME DE JOUEUR

### 2.1 Creation de Personnage

**Flux d'entree** :
```
[Ecran titre ASCII]
        |
        v
[Entrer un pseudo]  -->  Validation (2-20 chars, unique, pas de mots interdits)
        |
        v
[Choix d'apparence]  -->  Couleur du "@" (8 couleurs de base)
        |
        v
[Spawn dans le monde]  -->  Zone de depart securisee
```

**Pas de choix de classe a la creation.** Le joueur commence neutre et se specialise naturellement par ses actions (voir 2.3).

**Justification** : La friction zero est le pilier #1 de Crik. Chaque ecran supplementaire entre "ouvrir le navigateur" et "jouer" est un point de chute. Un choix de classe pre-jeu est une decision que le joueur ne peut pas prendre de maniere eclairee avant d'avoir joue.

**Choix cosmetiques a la creation** :
- Caractere ASCII : `@` par defaut (peut etre change plus tard)
- Couleur primaire : 8 couleurs (blanc, rouge, bleu, vert, jaune, violet, cyan, orange)
- Titre : Aucun au depart, debloques par progression

### 2.2 Statistiques et Progression

#### Statistiques de base

| Stat | Valeur initiale | Par niveau | Description |
|------|----------------|------------|-------------|
| **PV (Points de Vie)** | 100 | +10/niveau | Sante. A 0, le joueur meurt. |
| **ATK (Attaque)** | 10 | +2/niveau | Degats de base en melee |
| **DEF (Defense)** | 5 | +1/niveau | Reduction de degats recus |
| **VIT (Vitesse)** | 5 | +0.5/niveau | Vitesse de deplacement et priorite de tour |
| **END (Endurance)** | 50 | +5/niveau | Resource pour actions speciales (sprinter, competences) |
| **CHA (Charisme)** | 5 | +0 (passif) | Meilleurs prix chez les PNJ, recrutement de guilde |

**Stat secondaires (derivees)** :
- Esquive = VIT * 0.5% (cap a 25%)
- Critique = ATK * 0.3% (cap a 30%)
- Regeneration PV = 1% des PV max toutes les 10 secondes hors combat
- Capacite de charge = 20 + (niveau * 2) slots d'inventaire

#### Systeme de niveaux

**Formule d'XP** : `XP_requis(n) = 100 * 1.5^(n-1)`

| Niveau | XP requis | XP cumule | Temps estime |
|--------|-----------|-----------|-------------|
| 1 -> 2 | 100 | 100 | 10 min |
| 5 -> 6 | 506 | 1631 | 1h |
| 10 -> 11 | 3844 | 11290 | 5h |
| 20 -> 21 | 113906 | 349405 | 40h |
| 30 -> 31 | 3376672 | ~10M | 200h+ |
| 50 (cap) | -- | ~1.3B | 2000h+ |

**Cap de niveau** : 50. Au-dela, la progression continue via les competences et l'equipement, pas les stats brutes.

**Sources d'XP** :
- Tuer un monstre : XP = niveau_monstre * 20 * (1 + bonus_zone)
- Quetes : Variable (100 a 10000 XP)
- Decouverte de zone : 50 XP par nouveau biome visite
- Premier craft d'un item : 25 XP
- Construction : 10 XP par structure posee
- Commerce reussi : 5 XP par transaction

### 2.3 Systeme de Competences (Pas de Classes)

**Recommandation** : Systeme libre inspire de RuneScape/Ultima Online.

Le joueur n'a pas de classe. Il a des **competences** qui montent en les pratiquant.

#### Arbres de competences

**Competences de combat** :
| Competence | Monte en... | Debloque |
|-----------|-------------|----------|
| Epee | Frappant avec une epee | Techniques d'epee, bonus de degats |
| Arc | Tirant a l'arc | Tir a distance, fleches speciales |
| Bouclier | Bloquant des coups | Parades, bash de bouclier |
| Magie | Lançant des sorts | Sorts offensifs et utilitaires |
| Furtivite | Se deplacant accroupi | Invisibilite, coups critiques backstab |

**Competences d'artisanat** :
| Competence | Monte en... | Debloque |
|-----------|-------------|----------|
| Forge | Forgeant des items | Armes et armures de plus en plus puissantes |
| Alchimie | Creant des potions | Potions de soin, buff, poison |
| Construction | Bâtissant des structures | Structures plus resistantes, decorations |
| Cuisine | Preparant de la nourriture | Buffs temporaires, regeneration |
| Enchantement | Enchantant des items | Bonus magiques sur l'equipement |

**Competences de recolte** :
| Competence | Monte en... | Debloque |
|-----------|-------------|----------|
| Minage | Minant de la pierre/minerai | Acces aux minerais rares |
| Buchage | Coupant des arbres | Bois rares, efficacite |
| Peche | Pechant | Poissons rares, cuisine |
| Herboristerie | Ramassant des plantes | Plantes rares pour l'alchimie |

**Niveau max par competence** : 100
**Formule** : XP_competence(n) = 50 * n^1.3

**Avantage de ce systeme** :
- Le joueur se definit par ce qu'il FAIT, pas par un choix initial
- Flexibilite totale : un guerrier peut apprendre la magie
- Encourage l'exploration de tous les systemes
- Pas de "reroll" necessaire

**Inconvenient** :
- Risque de "jack of all trades" ou tout le monde est pareil a haut niveau
- Solution : Systeme de **specialisation** au niveau 50 d'une competence. Choisir 1 branche sur 3 (irreversible). Ex: Epee niveau 50 -> Lame rapide / Executeur / Duelliste.

### 2.4 Equipement et Inventaire

#### Slots d'equipement

```
         [Casque]
[Epaules]        [Amulette]
     [Plastron]
[Main gauche] [Main droite]
     [Pantalon]
      [Bottes]
      [Anneau x2]
      [Cape]
```

Total : **11 slots** d'equipement actif.

#### Inventaire

- **Taille de base** : 20 slots
- **Extension** : +2 slots par niveau (cap 120 slots a niveau 50)
- **Chaque item occupe 1 slot** (pas de systeme de poids complexe -- simplicite)
- **Stackable** : Materiaux et consommables empilables par 99

#### Rarete des items

| Rarete | Couleur ASCII | Drop rate | Bonus stats |
|--------|--------------|-----------|-------------|
| Commun | Blanc `[w]` | 60% | +0-5% |
| Peu commun | Vert `[g]` | 25% | +5-15% |
| Rare | Bleu `[b]` | 10% | +15-30% |
| Epique | Violet `[p]` | 4% | +30-50% |
| Legendaire | Orange `[o]` | 1% | +50-100%, effet unique |

#### Durabilite

- Chaque item a une durabilite (100/100 neuf)
- Perd 1 point par utilisation en combat (arme) ou par coup recu (armure)
- A 0, l'item est "casse" : -50% de ses stats mais pas detruit
- Reparation chez un PNJ forgeron ou par un joueur forgeron
- Cout de reparation = 10% de la valeur de l'item

### 2.5 Mort et Penalites

**Philosophie** : La mort doit avoir un cout significatif pour donner du poids aux decisions, mais jamais etre devastatrice au point de faire quitter le jeu.

**A la mort du joueur** :
1. **Respawn** : Apres 5 secondes (RESPAWN_TIME_MS: 5000), au dernier point de respawn visite
2. **Perte d'XP** : 5% de l'XP du niveau actuel (jamais de perte de niveau)
3. **Drop d'or** : 10% de l'or transporte tombe au sol (recuperable par quiconque)
4. **Durabilite** : Tous les items equipes perdent 10 points de durabilite
5. **PAS de drop d'items** : Les items equipes et en inventaire sont conserves

**Points de respawn** :
- Villages PNJ (automatiquement enregistres en entrant)
- Lit dans une maison de joueur (si le joueur en a construit une)
- Pierre de respawn de guilde

**Zone morte** : Un fantome ASCII (`%` gris) reste visible pendant 30 secondes a l'endroit de la mort, servant de marqueur.

**Variante PvP** (zones PvP uniquement) :
- En zone PvP, le joueur perd en plus **1 item aleatoire** de son inventaire (pas de l'equipement porte)
- Cela cree un risque/recompense pour entrer en zone PvP avec de la valeur

### Recommandation principale
Systeme de competences libre (pas de classes) avec specialisations au niveau 50. C'est le systeme qui correspond le mieux a un sandbox : le joueur se definit par ses actions.

### Alternatives envisagees
- **Systeme de classes** (Guerrier/Mage/Archer/Artisan) : Plus lisible pour le nouveau joueur, mais trop contraignant pour un sandbox. Risque de meta rigide.
- **Systeme hybride** (classe + competences libres) : Complexe a equilibrer, et la classe devient vite irrelevante si les competences sont libres.
- **Aucune progression** (style roguelike) : Pas compatible avec un MMO -- la retention repose sur la progression.

### Points de decision ouverts
- **Nombre de specialisations** : 3 par competence est-il suffisant ? Plus offre de la diversite mais coute du contenu.
- **Reset de specialisation** : Possible ou permanent ? Recommandation : possible mais tres couteux (item rare ou grosse somme d'or).
- **Cap de niveau a 50** : Suffisant ? Trop bas ? A ajuster selon la courbe de progression reelle.
- **Perte d'items en PvP** : Trop punitif ? Pas assez ? C'est l'un des debats les plus polarisants du game design MMO. Option : ne l'activer qu'en "zone rouge" (wilderness tres dangeureuse).

---

## 3. MONDE ET EXPLORATION

### 3.1 Architecture du Monde

**Monde infini** genere proceduralement par chunks de 64x64 tiles.
- Seed deterministe : meme seed = meme monde (WORLD.SEED = 42)
- Generation a la demande : un chunk est genere quand un joueur approche pour la premiere fois
- Persistence : une fois genere, le chunk est sauvegarde en base et ne change plus (sauf modifications de joueurs)

**Coordonnees** : Le joueur spawne aux alentours de (0, 0). Le monde s'etend dans toutes les directions.

#### Structure concentrique du monde

```
                    ZONE ROUGE (PvP total, loot drop)
                 /                                    \
              ZONE CONTESTEE (PvP, pas de loot drop)
            /                                          \
         ZONE NEUTRE (PvP opt-in uniquement)
       /                                                \
    ZONE DE DEPART (PvE uniquement, tutoriel)
   |                                                      |
   |              Centre (0,0)                            |
   |         Rayon 0-500 tiles                            |
    \                                                    /
     \  Rayon 500-2000 tiles                           /
       \                                              /
         \  Rayon 2000-5000 tiles                   /
           \                                       /
             \  Rayon 5000+ tiles                 /
               \_______________________________/
```

| Zone | Rayon (tiles) | PvP | Monstres | Ressources |
|------|--------------|-----|----------|------------|
| Depart | 0-500 | Non | Niv 1-5 | Basiques |
| Neutre | 500-2000 | Duel uniquement | Niv 5-20 | Standard |
| Contestee | 2000-5000 | Oui (sans loot drop) | Niv 15-35 | Rares |
| Rouge | 5000+ | Oui (avec loot drop) | Niv 30-50+ | Tres rares, legendaires |

### 3.2 Biomes

Generation par couches de bruit Simplex :
1. **Elevation** (continentalite) : Determine terre/eau/montagne
2. **Humidite** : Determine desert/plaine/foret/marais
3. **Temperature** : Determine neige/tempere/tropical
4. **Chaos** : Variabilite locale pour eviter l'uniformite

#### Table des biomes

| Biome | Conditions | Tiles ASCII | Couleur dominante | Monstres typiques | Ressources |
|-------|-----------|-------------|-------------------|-------------------|------------|
| **Plaine** | Elev moyenne, humid basse | `. , '` | Vert clair | Loups, bandits | Herbes, pierres |
| **Foret** | Elev moyenne, humid haute | `T t Y` | Vert fonce | Ours, araignees, treants | Bois, champignons, herbes rares |
| **Foret dense** | Elev moyenne, humid tres haute | `T T T` | Vert tres fonce | Treants anciens, fees | Bois rare, cristaux |
| **Montagne** | Elev haute | `^ /\ M` | Gris | Golems, harpies, dragons | Minerai, gemmes |
| **Desert** | Elev moyenne, humid tres basse | `: . .` | Jaune sable | Scorpions, momies, vers | Sable, cactus, oasis |
| **Marais** | Elev basse, humid haute | `~ ; %` | Vert olive/marron | Slimes, morts-vivants, hydres | Plantes veneneuses, tourbe |
| **Toundra** | Temp basse | `_ . *` | Blanc/gris clair | Loups blancs, yetis | Fourrure, minerai glace |
| **Lac/Ocean** | Elev tres basse | `~ ~ ~` | Bleu | Poissons, krakens (profond) | Poisson, perles |
| **Collines** | Elev moyenne-haute | `n ~ .` | Vert-brun | Trolls, brigands | Pierres, minerai |
| **Volcan** | Elev tres haute + temp haute | `^ * !` | Rouge/orange | Elementaires de feu, demons | Obsidienne, soufre |

#### Transitions de biomes
Pas de coupure nette. Les biomes transitent sur 8-16 tiles avec un melange progressif des tiles et des spawns. Exemple : Plaine -> Foret commence par des arbres espaces, puis de plus en plus denses.

### 3.3 Points d'Interet (POI)

**Generes proceduralement mais selon des regles** :

| POI | Biomes possibles | Frequence | Description | Contenu |
|-----|-----------------|-----------|-------------|---------|
| **Village PNJ** | Plaine, collines | 1 pour 50 chunks | 10-30 batiments, PNJ marchands, quetes | Commerce, respawn, quetes |
| **Donjon** | Tous sauf eau | 1 pour 100 chunks | Entree visible (D), instance souterraine | Boss, loot rare, XP |
| **Ruines** | Tous | 1 pour 30 chunks | Structures en ruine, coffres | Loot, lore, puzzles |
| **Mine** | Montagne, collines | 1 pour 40 chunks | Entree de grotte, filons | Minerai, monstres souterrains |
| **Tour de guet** | Tous sauf eau/marais | 1 pour 60 chunks | Tour grimpable | Vue elargie, buff exploration |
| **Autel** | Foret dense, marais | 1 pour 80 chunks | Structure magique | Buff temporaire, respawn |
| **Camp de bandits** | Plaine, foret | 1 pour 25 chunks | Tentes, feu de camp | Combat, butin d'or |
| **Oasis** | Desert uniquement | 1 pour 20 chunks (en desert) | Eau + vegetation | Repos, PNJ marchand |
| **Pont** | Pres des rivieres | Automatique | Traverse un cours d'eau | Passage, embuscade possible |
| **Phare** | Cote | 1 pour 100 chunks (cotiers) | Tour lumineuse | Repere de navigation |

#### Donjons : systeme d'instance

Les donjons sont des **zones instanciees** :
- L'entree est dans le monde ouvert (visible par tous)
- En entrant, le joueur (ou groupe) genere une instance privee
- Duree : 30-60 minutes
- Niveaux : 5 etages generes proceduralement
- Boss final avec loot garanti
- Cooldown de re-entree : 1 heure

### 3.4 Generation Procedurale : Rendre le Monde Interessant

**Le probleme fondamental** : Un monde infini genere par bruit Simplex est monotone. Les biomes sont "corrects" mais sans ame.

**Solutions** :

1. **Landmarks uniques** : Points d'interet visuellement distinctifs (grande tour, arbre enorme, formation rocheuse). Generes rarement (1 pour 500 chunks) mais visibles de loin.

2. **Routes et chemins** : Algorithme de connexion des villages par des routes (`=`). Les routes guident naturellement l'exploration et connectent les POI.

3. **Densification autour des POI** : Dans un rayon de 10 chunks autour d'un village, augmenter la densite de camps, ruines et ressources. Creer des "zones de contenu" plutot que du contenu uniformement reparti.

4. **Storytelling environnemental** : Des combinaisons de tiles qui racontent une histoire. Un chariot renverse sur la route (`/=\`), un cercle de pierres (`ooo`), des traces de pas menant a une grotte.

5. **Seed culturel** : Chaque village PNJ a un "seed culturel" qui determine son nom, ses PNJ, ses quetes locales et son architecture. Deux villages ne se ressemblent jamais exactement.

6. **Gradient de dangerosite** : Plus on s'eloigne de (0,0), plus les monstres sont forts, les ressources rares, et les POI dangereux. Cela cree une direction d'exploration naturelle.

### 3.5 Navigation et Deplacement

**Deplacement de base** :
- Clavier : ZQSD ou fleches directionnelles
- 1 tile par input, avec un cooldown de 150ms (MOVE_COOLDOWN_MS)
- Soit environ 6.6 tiles/seconde = **~400 tiles/minute**
- Pour traverser 1 chunk (64 tiles) : environ 10 secondes

**Montures** :
| Monture | Vitesse | Obtention | Particularite |
|---------|---------|-----------|---------------|
| Cheval | x2 | Achat (500g) ou capture sauvage | Standard |
| Mule | x1.5 | Achat (200g) | +50% capacite inventaire |
| Loup de guerre | x2.5 | Drop rare (zone contestee) | Peut combattre monte |
| Aigle | x3 | Quete legendaire | Survole les obstacles |

**Sprint** : Maintenir Shift = x1.5 vitesse mais consomme 1 END/seconde

**Obstacles** :
- Eau profonde : Infranchissable sans pont ou bateau
- Montagne haute : Infranchissable sauf par les cols
- Murs de joueurs : Infranchissable sauf destruction

**Teleportation** :
- Pierre de retour (item consommable) : Retour au dernier point de respawn
- Portail de guilde : Teleportation vers le QG de guilde (cooldown 30 min)
- Pas de teleportation libre entre joueurs (preserve l'importance de la distance)

### 3.6 Cycle Jour/Nuit

**Duree d'un cycle complet** : 60 minutes en temps reel (30 min jour, 30 min nuit)

| Phase | Duree | Effet visuel | Effet gameplay |
|-------|-------|-------------|----------------|
| Aube | 5 min | Couleurs chaudes progressives | Monstres nocturnes se retirent |
| Jour | 20 min | Palette complete, visibilite max | Vue distance max (40 tiles) |
| Crepuscule | 5 min | Couleurs sombres progressives | Monstres nocturnes commencent a spawner |
| Nuit | 25 min | Palette sombre, vue reduite | Vue distance -30% (28 tiles), monstres +50% puissants, drops +25% |
| Pleine lune (aleatoire) | Toute la nuit | Eclairage lunaire argente | Boss rares, evenements speciaux |

**Implementation ASCII** : Reduction progressive de la palette de couleurs et du contraste. Les couleurs vives deviennent sombres et desaturees. Les torches et feux deviennent visibles (halo de lumiere autour).

### 3.7 Meteo

| Meteo | Probabilite | Effet visuel | Effet gameplay |
|-------|------------|-------------|----------------|
| Clair | 40% | Normal | Aucun |
| Pluie | 20% | Caracteres `/` tombant | VIT -10%, peche +25% |
| Orage | 10% | `/` + flash eclair | VIT -20%, monstres +danger, minerai +10% |
| Brouillard | 15% | Tiles lointains gris/estompes | Vue distance -40%, furtivite +50% |
| Neige (toundra) | 10% | Caracteres `*` tombant | VIT -15%, END consommee x1.5 |
| Tempete de sable (desert) | 5% | Caracteres `,` volant | Vue -50%, degats DOT legers |

**Duree d'un evenement meteo** : 5 a 15 minutes
**Meteo par biome** : Le desert n'a pas de pluie, la toundra n'a pas de tempete de sable, etc.

### Recommandation principale
Un monde en anneaux concentriques de dangerosite avec des zones de contenu dense autour des POI, relies par des routes procedurales. C'est le modele qui guide naturellement l'exploration tout en laissant la liberte sandbox.

### Alternatives envisagees
- **Monde en iles** (archipel) : Interessant visuellement mais complique la generation procedurale infinie et la territorialite.
- **Monde thematique** (un biome par zone cardinale) : Plus lisible mais moins de surprise a l'exploration.
- **Monde fini** (10000x10000 tiles) : Plus maitrise mais manque d'ambition pour un "monde infini".

### Points de decision ouverts
- **Taille exacte des zones** : Les rayons (500, 2000, 5000) sont des estimations. A calibrer avec la vitesse de deplacement reelle.
- **Donjons instancies vs ouverts** : Les instances cassent l'immersion MMO mais evitent le "camping de boss". Compromis a trouver.
- **Impact reel du jour/nuit** : Est-ce juste cosmetique ou un vrai facteur strategique ? Recommandation : impact reel mais modere.
- **Bateau/navigation** : Implemente-t-on la navigation maritime ? Enorme potentiel (iles, peche, piraterie) mais gros scope supplementaire. -> Phase ulterieure.

---

## 4. COMBAT

### 4.1 Philosophie du Combat

Le combat dans Crik doit etre :
1. **Lisible en ASCII** : Chaque action doit etre visible et comprehensible malgre l'absence de graphismes
2. **Rapide** : Un combat PvE normal dure 5-15 secondes, pas 2 minutes
3. **Tactique** : Le positionnement, le timing et les choix comptent
4. **Social** : Le combat de groupe est plus efficace que le solo

### 4.2 Mecanique de Combat : Temps Reel avec Cooldowns

**Pas de tour par tour.** Le combat est en temps reel, synchrone avec le tick rate du serveur (20 ticks/seconde).

```
JOUEUR                           MONSTRE
  @  ---- Attaque (clic/touche) ---->  M
  @  <--- Degats (auto, si a portee) - M
  @  ---- Competence (cooldown) ----->  M
  @  ---- Deplacement (esquive) ----->
  @  <--- Charge (pattern telegraphe) - M
```

**Actions de combat** :

| Action | Touche | Cooldown | Description |
|--------|--------|----------|-------------|
| Attaque de base | Espace / clic | 500ms | Frappe l'entite la plus proche dans la direction regardee |
| Competence 1 | 1 | Variable (3-15s) | Depend de l'arme/competence equipee |
| Competence 2 | 2 | Variable | Idem |
| Competence 3 | 3 | Variable | Idem |
| Competence ultime | 4 | 60-120s | Puissante, longue recharge |
| Bloquer/Parer | E | 1s | Reduit les degats de 50% pendant 0.5s |
| Esquive/roulade | Shift + direction | 2s | Deplacement rapide de 3 tiles, invulnerable 0.2s |
| Potion | Q | 10s | Utilise le consommable assigne |
| Interagir | F | -- | Ramasser le loot, ouvrir un coffre |

**Portee** :
- Melee : 1 tile (adjacent)
- Arc : 8 tiles (ligne de vue requise)
- Magie : 5 tiles (traverse les obstacles legers)

### 4.3 Formules de Degats

**Degats physiques** :
```
degats_bruts = ATK_attaquant * multiplicateur_arme * bonus_competence
reduction = DEF_cible / (DEF_cible + 50)
degats_finaux = degats_bruts * (1 - reduction) * random(0.9, 1.1)
```

Exemple : ATK 50, arme x1.2, DEF cible 30
- Brut = 50 * 1.2 = 60
- Reduction = 30 / 80 = 37.5%
- Final = 60 * 0.625 * ~1.0 = ~37 degats

**Degats magiques** :
```
degats_bruts = pouvoir_sort * (1 + competence_magie / 200)
resistance = DEF_cible * 0.3
degats_finaux = max(1, degats_bruts - resistance)
```

La magie est moins reduite par la DEF mais les sorts coutent de l'END.

**Critique** :
- Probabilite = competence_arme * 0.3% (cap 30%)
- Multiplicateur critique = x1.5 (x2.0 avec specialisation)

### 4.4 PvE : Monstres

#### Types de monstres

**Monstres communs** (par biome) :

| Biome | Monstres | Niveaux | Sprite | Comportement |
|-------|----------|---------|--------|-------------|
| Plaine | Loup `w`, Bandit `b`, Rat `r` | 1-10 | Blanc/gris | Patrouille, aggressif si proche |
| Foret | Araignee `x`, Ours `B`, Goblin `g` | 5-15 | Vert/marron | Embuscade, territorial |
| Montagne | Golem `G`, Harpie `h`, Drake `d` | 15-25 | Gris/rouge | Gardien, charge |
| Marais | Slime `s`, Zombie `z`, Hydre `H` | 10-20 | Vert olive | Lent mais tanky, poison |
| Desert | Scorpion `q`, Momie `m`, Ver `W` | 15-25 | Jaune/marron | Surgissement, DOT |
| Toundra | Yeti `Y`, Loup blanc `w` | 20-30 | Blanc/bleu | Pack, glacial |
| Volcan | Demon `D`, Elementaire `E` | 30-45 | Rouge/orange | AoE feu, enrage |

**Comportements IA** :
1. **Passif** : N'attaque que si attaque (vache, cerf)
2. **Territorial** : Attaque si le joueur entre dans son rayon (ours, golem)
3. **Agressif** : Attaque a vue (loup, bandit, mort-vivant)
4. **Patrouilleur** : Se deplace sur un chemin, attaque les joueurs proches
5. **Embuscade** : Invisible jusqu'a ce que le joueur soit adjacent (araignee, ver)
6. **Pack** : Attaque en groupe, alertent les allies proches (loups, goblins)

**Boss** :
- 1 boss par donjon (5 etages = 5 mini-boss + 1 boss final)
- Boss de monde : spawne rarement dans le monde ouvert (1 par nuit de pleine lune par region)
- Boss ont des **patterns telegraphies** : un symbole `!` ou `*` apparait 1 seconde avant l'attaque speciale
- Loot garanti (1 item rare minimum)

#### Boss de monde (exemples)

| Boss | Biome | Niveau | Sprite | Mecanique speciale |
|------|-------|--------|--------|-------------------|
| Dragon Ancien | Montagne | 40 | `D` rouge | Souffle de feu (ligne de 10 tiles), vol |
| Kraken | Ocean profond | 35 | `K` bleu | Tentacules (AoE), engloutissement |
| Treant Millénaire | Foret dense | 30 | `T` vert | Invocation de treants, racines (immobilise) |
| Liche | Ruines/marais | 45 | `L` violet | Invocation de morts-vivants, drain de vie |
| Titan de Sable | Desert | 50 | `W` jaune | Tempete de sable (AoE massive), enfouissement |

### 4.5 PvP

#### Zones PvP

| Zone | Type de PvP | Penalite mort |
|------|------------|---------------|
| Depart (0-500) | AUCUN | Standard |
| Neutre (500-2000) | Duel consensuel uniquement | Standard |
| Contestee (2000-5000) | Libre, mais pas de loot drop | XP + or |
| Rouge (5000+) | Libre, loot drop 1 item inventaire | XP + or + 1 item |

#### Duels

- Un joueur envoie une demande de duel (clic droit + "Duel")
- L'autre accepte ou refuse
- Combat dans une "arene" invisible : les autres joueurs ne peuvent pas interferer
- Le perdant tombe a 1 PV (pas de mort)
- Enjeu optionnel : mise d'or mutuellement acceptee

#### Systeme de reputation PvP

| Actions | Points de Karma |
|---------|----------------|
| Tuer un joueur de niveau inferieur (-5 niveaux) | -10 karma |
| Tuer un joueur de niveau similaire | -2 karma |
| Tuer un joueur de niveau superieur | +2 karma |
| Defenseur de territoire attaque | 0 karma |
| Attaquant de territoire | -5 karma |
| Aider un joueur en PvE | +1 karma |

**Effets du karma** :
- Karma > 100 : Titre "Protecteur", PNJ amicaux, prix -10%
- Karma 0 a 100 : Neutre
- Karma -100 a 0 : PNJ mefiant, prix +10%
- Karma < -100 : "Hors-la-loi", attaquable partout, bounty sur la tete, PNJ hostiles
- Karma < -500 : "Fleaux", sprite rouge vif visible de loin, bounty enorme

#### Anti-grief

- **Zone de depart** : PvP completement impossible
- **Niveau minimum PvP** : Niveau 10 pour attaquer ou etre attaque (hors zone rouge)
- **Cooldown de mort PvP** : Un joueur tue en PvP a 2 minutes d'immunite au respawn
- **Report system** : Les joueurs peuvent signaler du grief, review par moderation
- **Karma** : Le systeme de karma punit naturellement le griefing

### 4.6 Loot et Recompenses

**Loot PvE** :
```
Monstre tue -> Roll de loot
  |
  +-- Or : toujours (niveau_monstre * 2 +/- 30%)
  +-- Materiau : 50% (correspond au biome)
  +-- Equipement : 10% * (1 + rarete_monstre_bonus)
  +-- Item rare : 1% * (1 + bonus_zone)
  +-- Consommable : 20%
```

**Loot PvP** :
- Zone contestee : L'or drope par le perdant (10%) peut etre ramasse
- Zone rouge : 1 item aleatoire de l'inventaire du perdant
- Pas de loot d'equipement porte (jamais)

**Coffres** :
- Coffres dans les ruines, donjons, camps de bandits
- Rarete du coffre visible : bois (commun), fer (rare), or (epique)
- Cooldown de respawn : 10 min (ruine), 1h (donjon), 30 min (camp)

### 4.7 Scaling de Difficulte par Zone

Le level des monstres dans une zone n'est **pas adaptatif** au joueur. Le monde a des niveaux fixes :

```
Distance de (0,0)     Niveau monstres     Loot tier
0 - 500 tiles         1 - 5               Commun
500 - 1000            5 - 10              Commun+
1000 - 2000           10 - 20             Peu commun
2000 - 3500           20 - 30             Rare
3500 - 5000           30 - 40             Epique
5000+                 40 - 50+            Legendaire
```

**Monstres elite** : 5% des spawns sont "elite" (etoile `*` apres le sprite). Stats x2, loot x3.
**Monstres champion** : 0.5% des spawns. Stats x5, competence unique, loot garanti rare+.

### Recommandation principale
Combat temps reel avec cooldowns, 4 competences + attaque de base. Assez simple pour etre lisible en ASCII, assez profond pour etre tactique. Le PvP est structure par zones avec un systeme de karma pour limiter le grief.

### Alternatives envisagees
- **Tour par tour** : Plus lisible mais casse le rythme d'un MMO temps reel. Possible pour les donjons uniquement (hybride) mais complique.
- **Combat automatique** (auto-battler) : Le joueur ne controle pas les coups, juste le positionnement. Rejetee car manque d'engagement.
- **Full loot PvP partout** (style Albion Online) : Trop hardcore pour la cible de Crik (accessibilite instantanee). Reserve aux zones rouges.

### Points de decision ouverts
- **Nombre de competences actives** : 4 est un bon equilibre, mais certains joueurs trouveront ca limité. Slots supplementaires deblocables ?
- **Aggro en groupe** : Comment gerer la menace quand 5 joueurs attaquent le meme monstre ? Systeme de menace classique (tank/DPS/heal) ou plus organique ?
- **Friendly fire** : Les AoE touchent-elles les allies ? En PvE non, en PvP oui ?
- **Combat monte** : Les montures permettent-elles de combattre ? Si oui, bonus/malus ?

---

## 5. ECONOMIE

### 5.1 Philosophie Economique

L'economie de Crik doit etre :
1. **Lisible** : Une seule monnaie (Or), pas de monnaies multiples
2. **Equilibree** : L'inflation est l'ennemi #1 de toute economie MMO
3. **Joueur-centree** : Le commerce joueur-joueur est le moteur principal
4. **Pas pay-to-win** : Aucun avantage gameplay achetable avec de l'argent reel

### 5.2 Sources d'Or (Faucets)

| Source | Or/heure (estimation niv 15) | Notes |
|--------|------------------------------|-------|
| Monstres PvE | 200-400g | Source principale, scaling avec niveau |
| Quetes | 100-500g par quete | Variable, one-shot |
| Coffres | 50-200g | Cooldown |
| Vente aux PNJ | Variable | PNJ achetent a 30% de la valeur |
| Peche/Recolte + vente | 100-200g | Effort constant, rentable |

**Or total genere par joueur par heure** (estimation) : 400-800g au niveau 15

### 5.3 Puits d'Or (Sinks)

| Puit | Cout | Frequence |
|------|------|-----------|
| **Reparation d'equipement** | 10% valeur item | Reguliere |
| **Drapeau de territoire** | 500g | One-shot |
| **Extension de territoire** | 10g/tile | Variable |
| **Structures joueur** | 50-5000g | Variable |
| **Montures** | 200-5000g | One-shot |
| **Potions/consommables** | 5-50g | Reguliere |
| **Taxe de marche** | 5% sur chaque transaction | Reguliere |
| **Respec de specialisation** | 10000g | Rare |
| **Enchantements** | 100-2000g + materiaux | Variable |
| **Respawn accelere** (optionnel) | 50g | A chaque mort |

**Point critique** : Les puits doivent extraire au moins 60-70% de l'or genere pour eviter l'hyperinflation. La reparation et la taxe de marche sont les deux regulateurs principaux car ils sont automatiques et inevitables.

### 5.4 Commerce Joueur-Joueur

#### Echange direct
- Deux joueurs se font face -> proposer un echange (F)
- Interface d'echange : chaque joueur place des items et/ou de l'or
- Les deux confirment -> echange effectue
- Protection : l'echange est annule si l'un des joueurs s'eloigne

#### Marche / Hotel des Ventes

**Systeme d'Hotel des Ventes (HdV)** accessible via les PNJ "Commissaire-priseur" dans les villages :

```
+--------------------------------------------------+
|  HOTEL DES VENTES - Village de Branfort           |
|--------------------------------------------------|
|  [Rechercher: ___________] [Categorie: Armes v]  |
|                                                    |
|  Item              | Prix   | Vendeur  | Duree   |
|  Epee en fer       | 150g   | DarkLord | 23h     |
|  Arc en chene      | 80g    | xBowman  | 11h     |
|  Potion de soin x5 | 25g    | Healer99 | 47h     |
|  Minerai de fer x20| 200g   | Miner42  | 5h      |
|                                                    |
|  [Acheter]  [Mes ventes]  [Historique]            |
+--------------------------------------------------+
```

**Regles du HdV** :
- Taxe de mise en vente : 2% du prix demande (non remboursable)
- Taxe de vente reussie : 5% du prix final
- Duree max d'une annonce : 48h
- Maximum 20 annonces simultanees par joueur
- Annulation possible (l'item revient, la taxe de mise en vente est perdue)
- Pas d'encheres : prix fixe uniquement (simplicite)

#### Boutique de joueur

Les joueurs avec la competence Commerce > 30 peuvent placer une **boutique** (structure `$`) devant leur base :
- Interface de vente : le joueur definit les items et les prix
- La boutique fonctionne meme quand le joueur est deconnecte
- Maximum 10 items en vente
- Pas de taxe (avantage par rapport au HdV)
- Le joueur doit physiquement se rendre a la boutique

### 5.5 PNJ Marchands

**Types de PNJ marchands** :

| PNJ | Vend | Achete | Localisation |
|-----|------|--------|-------------|
| Forgeron | Armes/armures basiques, reparations | Armes/armures (30% valeur) | Village |
| Alchimiste | Potions de base | Ingredients (40% valeur) | Village |
| Aubergiste | Nourriture de base | Rien | Village (auberge) |
| Marchand general | Outils, torches, sacs | Tout (20% valeur) | Village |
| Marchand itinerant | Items rares, rotatifs | Items specifiques (50% valeur) | Aleatoire sur les routes |

**Le marchand itinerant** est un PNJ special :
- Apparait aleatoirement sur les routes entre villages
- Stock unique et rotatif (change toutes les 6h)
- Vend des items introuvables ailleurs
- Achete certains items a bon prix
- Sprite : `$` jaune clignotant

### 5.6 Equilibrage Economique

**Metriques a surveiller** :
1. **Or total en circulation** : Si ca monte trop vite, ajouter des puits
2. **Prix moyen des items au HdV** : Inflation tracker
3. **Or median par joueur par niveau** : Detecter les exploits
4. **Volume du HdV** : Sante de l'economie joueur

**Leviers d'ajustement** :
- Augmenter/diminuer les taxes du HdV
- Ajuster les prix des PNJ
- Evenements "puits d'or" (construction collective, siege de boss, encheres speciales)
- Ajuster le loot d'or des monstres par hotfix

**Anti-inflation structurelle** :
- Les meilleurs items ne sont PAS achetables chez les PNJ. Ils sont craftes par les joueurs ou droppes. L'or est un moyen, pas une fin.
- Les couts de maintenance (reparation, territoire) sont proportionnels au niveau du joueur et de ses possessions.

### Recommandation principale
Economie simple (1 monnaie, taxe automatique) avec un HdV a prix fixe et commerce direct. La cle est de maintenir suffisamment de puits d'or automatiques pour eviter l'inflation.

### Alternatives envisagees
- **Economie sans monnaie** (troc uniquement) : Trop complexe, cree des problemes de "double coincidence des besoins"
- **Plusieurs monnaies** (or, argent, cuivre) : Complexite inutile, 1 monnaie avec des decimales suffit
- **HdV avec encheres** : Plus dynamique mais plus complexe. A considerer en phase ulterieure.
- **Economie regionale** (prix differents par zone) : Tres interessant pour creer du commerce longue distance mais complexe. -> Phase ulterieure.

### Points de decision ouverts
- **Taxe du HdV a 5%** : Suffisant comme puit ? A ajuster dynamiquement ?
- **Commerce inter-serveur** : Si le jeu a plusieurs instances, le HdV est-il global ou par instance ?
- **Monnaie de guilde** : Les guildes ont-elles une tresorerie commune ? Oui probablement.
- **Limite d'or transportable** : Faut-il une banque pour stocker l'or en securite ? Oui -> le PNJ banquier dans les villages (l'or en banque ne drope pas a la mort).

---

## 6. CONSTRUCTION ET TERRITOIRES

### 6.1 Philosophie

La construction est le systeme de progression long terme le plus visible dans Crik. Un territoire est un **marqueur permanent** de presence dans le monde. C'est ce qui differencie un joueur de passage d'un habitant.

### 6.2 Systeme de Claim (Revendication)

**Etape 1 : Poser un drapeau**
- Item "Drapeau de territoire" : 500g chez un PNJ ou craft
- Se placer sur une tile libre -> poser le drapeau
- Le drapeau cree une **zone de claim** de 5 tiles de rayon (11x11 = 121 tiles)
- Seul le proprietaire peut construire dans cette zone

**Etape 2 : Etendre le territoire**
- Cout : 10g par tile supplementaire (EXPAND_COST_PER_TILE)
- Rayon maximum : 50 tiles (TERRITORY.MAX_RADIUS)
- Territoire max = cercle de 100 tiles de diametre = ~7854 tiles
- Cout total pour un territoire max : ~78 000g (endgame)

**Regles de placement** :
- Minimum 100 tiles entre deux drapeaux (eviter le spam)
- Pas de claim dans la zone de depart (0-500 tiles du centre)
- Pas de claim sur un village PNJ (buffer de 50 tiles)
- Pas de claim sur l'eau profonde
- Maximum 3 territoires par joueur solo, 10 par guilde

### 6.3 Structures Constructibles

#### Structures de base

| Structure | Sprite | Cout | Effet | Prerequis |
|-----------|--------|------|-------|-----------|
| Mur de bois | `▓` | 10g + 5 bois | Bloque le passage, 100 PV | Construction 1 |
| Mur de pierre | `█` | 30g + 10 pierre | Bloque le passage, 300 PV | Construction 15 |
| Porte | `▯` | 20g + 5 bois | Passage controlable (amis/guilde) | Construction 5 |
| Coffre | `C` | 50g + 10 bois | Stockage 20 items | Construction 5 |
| Lit | `=` | 30g + 10 bois | Point de respawn | Construction 1 |
| Feu de camp | `*` | 5g + 3 bois | Regeneration x2 dans un rayon de 3 tiles | Aucun |
| Torche | `!` | 3g + 1 bois | Eclairage rayon 5 tiles | Aucun |
| Atelier | `A` | 200g + 30 bois + 20 pierre | Permet le craft basique | Construction 10 |
| Forge | `F` | 500g + 50 pierre + 20 fer | Permet le craft d'armes/armures | Construction 20, Forge 15 |
| Enclos | `O` | 100g + 20 bois | Stockage de monture | Construction 10 |
| Boutique | `$` | 300g + 20 bois + 10 pierre | Vente automatique aux passants | Commerce 30 |

#### Structures avancees

| Structure | Sprite | Cout | Effet | Prerequis |
|-----------|--------|------|-------|-----------|
| Tour de guet | `I` | 1000g + 100 pierre | Vue elargie +20 tiles pour les allies | Construction 30 |
| Mur fortifie | `#` | 100g + 30 pierre + 10 fer | 1000 PV, resistant au feu | Construction 40 |
| Piege a pointes | `.` (invisible) | 50g + 10 fer | 50 degats aux intrus | Construction 20 |
| Piege a filet | `.` (invisible) | 30g + 10 corde | Immobilise 3 secondes | Construction 15 |
| Garde PNJ | `G` | 500g + entretien 50g/jour | Attaque les intrus, patrouille | Construction 35 |
| Canon | `C` | 2000g + 50 fer + 20 poudre | AoE 5 tiles, 200 degats, cooldown 30s | Construction 45, Forge 30 |
| Autel de guilde | `+` | 5000g + mats rares | Teleportation guilde, buff de zone | Guilde, Construction 40 |
| Ferme | `#` | 200g + 10 bois | Genere de la nourriture passivement | Construction 10 |
| Mine personnelle | `V` | 500g + 30 bois + 20 pierre | Genere du minerai passivement | Construction 25, Minage 20 |

### 6.4 Upgrade de Batiments

Chaque structure peut etre amelioree sur 3 niveaux :

| Niveau | Cout (% du cout de base) | Bonus |
|--------|--------------------------|-------|
| 1 (base) | 100% | Effet standard |
| 2 | +150% | +50% PV, +25% efficacite |
| 3 | +300% | +100% PV, +50% efficacite, effet special |

**Exemple** : Mur de pierre
- Niv 1 : 300 PV
- Niv 2 : 450 PV, apparence renforcee
- Niv 3 : 600 PV, reflete 10% des degats a l'attaquant

### 6.5 Defense de Base

**Systeme de defense en couches** :
```
                    Tour de guet (detection)
                          |
           Canon    Mur fortifie    Canon
            |      |            |      |
   Piege -- Porte ---[Interieur]--- Porte -- Piege
            |      |            |      |
           Garde   Mur fortifie    Garde
                          |
                    Piege a filet
```

**Regles de defense** :
- Les murs bloquent les joueurs et monstres ennemis
- Les portes sont traversables par le proprietaire, sa guilde et ses amis
- Les pieges sont invisibles pour les non-proprietaires
- Les gardes PNJ patrouillent dans le territoire et attaquent les intrus
- Les canons tirent automatiquement sur les joueurs hostiles a portee

### 6.6 Raid System (Destruction par d'Autres Joueurs)

**Un territoire peut etre attaque** dans les conditions suivantes :

| Zone | Raid possible ? | Conditions |
|------|----------------|------------|
| Depart | Non | -- |
| Neutre | Non | Les territoires sont proteges |
| Contestee | Oui, structures endommagees | Reparation possible |
| Rouge | Oui, structures detruites + claim vole | Le drapeau peut changer de main |

**Mecanique de raid** :

1. **Declaration de guerre** (zone contestee) : La guilde attaquante declare la guerre via l'interface. 24h de preparation avant que le raid ne devienne possible. Cela donne le temps au defenseur de preparer sa defense.

2. **Fenetre de raid** : Le raid n'est possible que pendant une fenetre de 2h choisie par le defenseur (prime time). Pas de raid a 4h du matin quand personne n'est connecte.

3. **Siege** :
   - Les attaquants doivent detruire les murs et defenses
   - Les structures ont des PV (voir tableau ci-dessus)
   - Les attaquants peuvent utiliser des items de siege (belier `==>`, catapulte `{o}`)
   - Les defenseurs respawnent a leur lit (avantage defenseur)

4. **Victoire** :
   - Zone contestee : Si le drapeau est atteint et "conteste" pendant 5 minutes (un attaquant reste adjacent), le territoire est neutralise. Les structures restent mais sont endommagees (50% PV).
   - Zone rouge : Le drapeau change de main. Les structures du vaincu sont detruites a 75%.

5. **Cooldown** : Un territoire raideé ne peut pas etre re-raideé pendant 72h.

### 6.7 Limites Anti-Abus

| Contrainte | Valeur | Raison |
|-----------|--------|--------|
| Territoires max (solo) | 3 | Eviter le monopole |
| Territoires max (guilde) | 10 | Scale avec la guilde |
| Structures max par territoire | 100 | Performance serveur |
| Murs max par territoire | 50% des structures | Eviter les labyrinthes |
| Gardes PNJ max par territoire | 5 | Performance + equilibre |
| Canons max par territoire | 3 | Equilibre |

### Recommandation principale
Systeme de drapeau + rayon d'expansion avec des structures progressives. Les raids sont possibles mais encadres (declaration de guerre 24h, fenetre de raid 2h). C'est le compromis entre sandbox pur et protection des joueurs casuals.

### Alternatives envisagees
- **Pas de destruction** (construction purement creative) : Enleve toute tension et raison d'etre des defenses. Rejete.
- **Destruction libre partout** (Rust-like) : Trop punitif. Les joueurs casuals perdraient tout en etant offline. Rejete pour la cible du jeu.
- **Systeme de claim par chunk** (au lieu du rayon) : Plus simple techniquement mais mene a des formes de territoire bizarres (damier).

### Points de decision ouverts
- **Cout de maintenance** : Les structures devraient-elles avoir un cout d'entretien quotidien ? Pro : puit d'or + nettoyage du monde. Con : punit les joueurs absents.
- **Degradation naturelle** : Les structures abandonnees (proprietaire inactif 30j) se degradent-elles ? Oui probablement, pour liberer l'espace.
- **Co-propriete** : Deux joueurs (non guildes) peuvent-ils co-claim un territoire ? Complexe mais demande possible.
- **Decoration** : Panneaux avec texte, drapeaux colores, tapis ? Tres demande par les joueurs mais scope supplementaire.

---

## 7. SOCIAL

### 7.1 Guildes

#### Creation et Gestion

| Action | Cout | Prerequis |
|--------|------|-----------|
| Creer une guilde | 1000g | Niveau 10 |
| Nommer la guilde | Gratuit | 3-20 caracteres, unique |
| Inviter un membre | Gratuit | Permission "inviter" |
| Promouvoir un rang | Gratuit | Permission "promouvoir" |
| Kick un membre | Gratuit | Permission "kick" |
| Dissoudre la guilde | -- | Leader uniquement |

#### Rangs et Permissions

| Rang | Permissions |
|------|------------|
| **Chef** (1 seul) | Toutes. Peut dissoudre la guilde, promouvoir/retrograder, alliance |
| **Officier** (max 5) | Inviter, kick, gerer les territoires de guilde, declarer la guerre |
| **Veteran** | Inviter, acceder aux coffres de guilde niv 1-2, construire sur territoires guilde |
| **Membre** | Acceder aux coffres de guilde niv 1, utiliser le chat guilde |
| **Recrue** | Chat guilde uniquement, 7 jours avant promotion auto |

#### Taille de guilde

- **Minimum** : 1 (le fondateur)
- **Maximum de base** : 20 membres
- **Extension** : +10 membres par territoire de guilde possede (max 50)
- **Extension premium** : Si monetisation, +20 slots (cosmetique, pas pay-to-win car ne donne pas d'avantage de combat)

#### Tresorerie de guilde

- Or commun alimente par les membres (donation volontaire)
- Utilise pour : territoires de guilde, structures de guilde, declarations de guerre
- Logs d'acces visibles par les officiers

### 7.2 Alliances

- Maximum 3 guildes par alliance
- Les membres d'une alliance ne peuvent pas s'attaquer en PvP
- Chat d'alliance partage
- Partage de vision sur la carte des territoires allies
- Declaration de guerre conjointe possible

### 7.3 Guerres de Territoire

**Systeme de conquete** :

```
Guilde A declare la guerre a Guilde B
         |
         v (24h de preparation)
Fenetre de raid ouverte (2h, heure choisie par le defenseur)
         |
         v
Siege : Attaquants vs Defenseurs + structures
         |
    +----+----+
    |         |
 Victoire   Defaite
 Attaquant  Attaquant
    |         |
Territoire   Cooldown
 change de   72h
  main
```

**Classement de guerres** :
- Nombre de territoires possedes par guilde -> classement territorial
- Ratio victoires/defaites en guerre -> classement militaire
- Ces classements sont visibles publiquement

### 7.4 Systeme de Chat

#### Canaux

| Canal | Prefixe | Portee | Acces |
|-------|---------|--------|-------|
| **Local** | (defaut) | 30 tiles autour du joueur | Tous |
| **Global** | /g | Tout le serveur | Niveau 5+ |
| **Commerce** | /t | Tout le serveur | Niveau 10+ |
| **Guilde** | /gu | Membres de guilde | Membres guilde |
| **Alliance** | /a | Membres d'alliance | Membres alliance |
| **Whisper** | /w [pseudo] | 1 joueur specifique | Tous |
| **Groupe** | /p | Membres du groupe | Membres groupe |

#### Implementation ASCII

```
+------------------------------------------+
| [Local] [Global] [Guilde] [Commerce]     |
|------------------------------------------|
| [Local] DarkLord: Quelqu'un pour le      |
|   donjon au nord ?                       |
| [Local] xBowman: Je suis niv 12, ca     |
|   passe ?                                |
| [Guilde] Chef99: Raid ce soir 21h,      |
|   soyez prets                            |
| [Commerce] Miner42: Vends minerai fer    |
|   x50, 300g le lot                       |
|------------------------------------------|
| > _                                      |
+------------------------------------------+
```

#### Moderation du chat

- **Filtre de mots** : Liste de mots interdits (injures, slurs), remplaces par `***`
- **Anti-spam** : Max 1 message/seconde, max 3 messages identiques/minute
- **Mute** : Les joueurs peuvent muter individuellement d'autres joueurs
- **Report** : Bouton de signalement -> file de moderation
- **Sanctions** : Mute temporaire (1h, 24h, 7j), ban du chat, ban du jeu
- **Canal global** : Acces au niveau 5 pour limiter les bots/trolls

### 7.5 Systeme d'Amis

- Ajouter un ami : /friend [pseudo]
- L'autre joueur doit accepter
- Liste d'amis : voir qui est en ligne, leur position approximative (biome)
- Whisper rapide depuis la liste d'amis
- Notifications : "[ami] vient de se connecter"
- Maximum : 100 amis
- Bloquer un joueur : /block [pseudo] (plus de messages, plus d'interactions)

### 7.6 Systeme de Groupe

- Creer un groupe : /invite [pseudo]
- Maximum 5 joueurs par groupe
- XP partagee (repartie egalement)
- Loot : chaque membre a son propre roll (pas de vol de loot)
- Barre de vie des membres visible dans le HUD
- Positionnement des membres sur la minimap

### 7.7 Classements

| Classement | Critere | Visibilite |
|-----------|---------|-----------|
| **Niveau** | Niveau du joueur | Top 100, public |
| **Richesse** | Or total (banque + inventaire) | Top 50, public |
| **PvP** | Kills en PvP (karma pris en compte) | Top 100, public |
| **Artisan** | Somme des niveaux d'artisanat | Top 50, public |
| **Explorateur** | Nombre de chunks decouverts | Top 50, public |
| **Guilde - Territoire** | Nombre de territoires | Top 20, public |
| **Guilde - Puissance** | Somme des niveaux des membres | Top 20, public |
| **Guilde - Guerres** | Ratio victoires/defaites | Top 20, public |

**Hall of Fame** : Les top 3 de chaque classement ont leur pseudo affiche sur un monument au centre du monde (0,0).

### Recommandation principale
Systeme de guildes classique avec rangs/permissions, alliances limitees a 3, et un chat multi-canal. L'accent est mis sur les guerres de territoire comme moteur social.

### Alternatives envisagees
- **Pas de guildes** (clans informels) : Manque de structure, pas de mecaniques de guerre formelles.
- **Guildes illimitees** (pas de cap de membres) : Mega-guildes qui dominent tout, mauvais pour le jeu.
- **Alliances illimitees** : Meme probleme. 3 guildes par alliance force la diplomatie.

### Points de decision ouverts
- **Systeme politique** : Elections de "roi" par zone ? Gouvernement de guilde vote ? Tres emergent mais complexe.
- **Espionnage** : Un joueur peut-il rejoindre une guilde ennemie pour espionner ? Mecaniquement oui. Faut-il l'encourager ou le penaliser ?
- **Communication cross-alliance** : Chat de diplomatie entre guildes en guerre ? Oui, via whisper aux chefs.
- **Heritage** : Si un chef de guilde disparait (inactif 30j), que devient la guilde ? Transfert automatique a l'officier le plus ancien.

---

## 8. SYSTEME DE QUETES / OBJECTIFS

### 8.1 Quetes PNJ

**Les PNJ dans les villages offrent des quetes.** Mais pas des quetes avec un mur de texte et 15 etapes.

**Philosophie** : Les quetes de Crik sont courtes, claires et recompensantes. "Va tuer 5 loups au nord" est acceptable. "Va chercher 12 items dans 4 zones differentes" ne l'est pas.

#### Types de quetes

| Type | Exemple | Duree | XP | Or |
|------|---------|-------|----|----|
| **Chasse** | "Elimine 5 loups" | 5 min | 100 | 50 |
| **Recolte** | "Apporte-moi 10 minerais de fer" | 10 min | 75 | 80 |
| **Exploration** | "Trouve les ruines au sud-est" | 15 min | 150 | 30 |
| **Escorte** | "Protege le marchand jusqu'au village voisin" | 10 min | 200 | 100 |
| **Donjon** | "Nettoie le donjon de la colline" | 30 min | 500 | 200 |
| **Craft** | "Forge-moi une epee en fer" | Variable | 100 | 60 |
| **Livraison** | "Apporte ce colis au village de l'est" | 10-20 min | 100 | 100 |

**Quetes de village** : Chaque PNJ dans un village a 1-3 quetes. Les quetes sont generees semi-proceduralement :
- Le type est choisi selon le PNJ (forgeron = craft/recolte, garde = chasse/escorte)
- La cible est choisie selon le biome et les POI proches
- Les recompenses scalent avec le niveau de la zone

**Quetes repetables** : Les quetes de chasse et recolte sont repetables (cooldown 1h). Les quetes d'exploration et donjon sont one-shot.

### 8.2 Objectifs Dynamiques (Events Mondiaux)

**Events generes par le serveur** basees sur l'etat du monde :

| Event | Declencheur | Description | Recompense |
|-------|------------|-------------|------------|
| **Invasion** | Toutes les 2h | Vague de monstres attaque un village PNJ aleatoire | XP bonus, loot, village sauve |
| **Boss mondial** | Pleine lune (1/cycle) | Boss puissant spawn a un endroit annonce | Loot legendaire pour les participants |
| **Foire commerciale** | Toutes les 6h | Prix PNJ -20% dans un village aleatoire | Economie |
| **Mine d'or** | Aleatoire (rare) | Un filon d'or temporaire apparait (2h) | Or massif pour les premiers arrives |
| **Rift** | Aleatoire (rare) | Portail vers une zone speciale (mini-donjon open world) | Loot epique |
| **Epidemie** | Aleatoire | Un village PNJ est malade, les joueurs doivent trouver le remede | XP, reputation |

**Communication des events** :
- Message global en chat : "[EVENT] Un boss Dragon apparait dans les Montagnes de l'Est !"
- Marqueur sur la minimap (si decouverte)
- Son textuel ("!!!" en rouge dans le HUD)

### 8.3 Achievements (Succes)

**Categories** :

**Exploration** :
- Premier pas : Faire 100 pas
- Cartographe : Decouvrir 100 chunks
- Globe-trotter : Visiter tous les types de biomes
- Pionnier : Etre le premier joueur a decouvrir un chunk (imprime le pseudo sur le chunk)
- Abyssal : Atteindre la zone rouge

**Combat** :
- Premiere mise a mort : Tuer un monstre
- Chasseur de prime : Tuer 100 monstres
- Pourfendeur : Tuer un boss de donjon
- Legendaire : Tuer un boss mondial
- Duel de l'honneur : Gagner un duel
- Guerrier : Gagner 50 combats PvP

**Artisanat** :
- Apprenti forgeron : Crafter 10 items
- Maitre artisan : Atteindre competence 50 dans un metier
- Legendaire forgeron : Crafter un item legendaire

**Social** :
- Sociable : Ajouter 10 amis
- Fondateur : Creer une guilde
- Conquérant : Capturer un territoire ennemi
- Diplomate : Former une alliance

**Economie** :
- Premiere piece : Gagner 100 or
- Riche : Posseder 10 000 or
- Nabab : Posseder 100 000 or
- Marchand : Vendre 50 items au HdV

**Recompenses d'achievements** :
- Titres affichables sous le pseudo (ex: "DarkLord le Legendaire")
- Points d'achievement -> classement
- Certains achievements debloquent des cosmetiques ASCII (couleurs de sprite)

### 8.4 Events Saisonniers

**Calendrier annuel** (IRL, pas in-game) :

| Periode | Event | Theme | Contenu special |
|---------|-------|-------|----------------|
| Decembre-Janvier | Festival d'Hiver | Neige partout, PNJ festifs | Quetes speciales, items cosmetiques, boss hivernal |
| Avril | Reveil du Printemps | Floraison, monstres verts | Monstres speciaux, doubles XP exploration |
| Juillet | Tournoi d'Ete | PvP festif | Arene speciale, classement saisonnier, recompenses PvP |
| Octobre | Nuit des Ombres | Morts-vivants, nuit permanente | Invasion de morts-vivants, donjon special, loot thematique |

**Duree** : 2 semaines par event saisonnier.
**Items saisonniers** : Cosmetiques uniquement (couleurs de sprite, titres), obtenus en participant aux events. Disparaissent du jeu apres l'event (rarete et collectionnisme).

### Recommandation principale
Quetes courtes et claires chez les PNJ, combinees a des events dynamiques generes par le serveur. Les achievements fournissent une couche de progression passive. Les events saisonniers gerent la retention trimestrielle.

### Alternatives envisagees
- **Quete principale (storyline)** : Un arc narratif qui guide le joueur. Interessant mais contradictoire avec l'esprit sandbox. -> Option : une quete principale courte (2h) comme tutoriel avance, puis liberte totale.
- **Pas de quetes du tout** (sandbox pur) : Fonctionne pour les hardcores, mais les casuals ont besoin de direction.
- **Quetes generees par les joueurs** : Les joueurs peuvent poster des "contrats" (bounty, livraison). Tres interessant. -> Phase ulterieure.

### Points de decision ouverts
- **Quete principale ou pas** : Un arc narratif de 2h est-il un bon tutoriel avance, ou une distraction du sandbox ?
- **Reputation par village** : Faire des quetes pour un village augmente-t-il la reputation ? Meilleurs prix, quetes exclusives ? Oui probablement.
- **Daily quests** : Quetes quotidiennes pour la retention ? Oui, 3 dailies rotatifs avec bonus XP/or.
- **Battle pass saisonnier** : Pendant les events, un systeme de tiers avec recompenses progressives ? Potentiellement, mais attention au pay-to-win.

---

## 9. ASCII ART SPECIFICS

### 9.1 Rendre l'ASCII Visuellement Riche et Lisible

**Principe fondamental** : L'ASCII n'est pas une contrainte, c'est un langage visuel. Chaque caractere est choisi pour sa lisibilite et son evocation.

#### Hierarchie visuelle

```
PLAN 1 (premier plan) : Joueurs (@), Monstres (M, w, z...), PNJ (?)
PLAN 2 (structures)    : Murs (█, ▓), Portes (▯), Coffres (C)
PLAN 3 (objets au sol) : Items (*), Or (.), Interactibles (!)
PLAN 4 (terrain)       : Herbe (.), Eau (~), Arbres (T), Rochers (#)
PLAN 5 (fond)          : Couleur de fond du biome
```

**Regle** : Un element d'un plan superieur est TOUJOURS affiche par-dessus les plans inferieurs. Le joueur est toujours visible.

#### Caracteres et leur signification

**Regles de choix des caracteres** :
- Les entites vivantes utilisent des lettres (majuscules = gros, minuscules = petit)
- Les structures utilisent des symboles de block (Unicode block elements)
- Le terrain utilise des symboles simples et repetitifs
- Les effets utilisent des symboles speciaux

| Categorie | Caracteres | Exemples |
|-----------|-----------|----------|
| Joueurs | `@` | Toujours `@`, differencie par la couleur |
| Monstres | `a-z`, `A-Z` | `w` loup, `B` ours, `D` dragon |
| PNJ | `?` `!` `$` | `?` queteur, `!` alerté, `$` marchand |
| Terrain | `. ~ : # ^ T =` | Deja defini dans TILE_ASCII |
| Structures | `█ ▓ ▯ + C` | Murs, portes, coffres |
| Items | `*` coloré | Couleur = rarete |
| Effets | `/ \ | - x o` | Slash d'epee, impact, explosion |

### 9.2 Palette de Couleurs

**Palette de base** (16 couleurs principales + nuances) :

| Usage | Couleur | Hex | Exemple |
|-------|---------|-----|---------|
| Herbe | Vert moyen | #4a7c4f | `.` terrain |
| Foret | Vert sombre | #2d5a27 | `T` arbres |
| Eau | Bleu moyen | #4a8cbf | `~` eau |
| Sable | Jaune sable | #c2b280 | `:` desert |
| Pierre | Gris | #808080 | `#` rocher |
| Montagne | Gris fonce | #6b6b6b | `^` montagne |
| Route | Marron | #8b7355 | `=` chemin |
| Mur bois | Marron fonce | #8b6914 | `▓` mur bois |
| Mur pierre | Gris fonce | #696969 | `█` mur pierre |
| Joueur | Blanc (defaut) | #ffffff | `@` |
| Monstre commun | Rouge | #cc4444 | Monstres agressifs |
| Monstre passif | Jaune | #cccc44 | Animaux neutres |
| PNJ amical | Cyan | #44cccc | Marchands, queteurs |
| Item commun | Blanc | #dddddd | Loot au sol |
| Item rare | Bleu vif | #4488ff | Loot au sol |
| Item epique | Violet | #aa44ff | Loot au sol |
| Item legendaire | Orange | #ffaa00 | Loot au sol |
| Degats | Rouge vif | #ff0000 | Popups de degats |
| Soin | Vert vif | #00ff00 | Popups de soin |
| Or | Jaune vif | #ffdd00 | Gain d'or |

#### Mode nuit
- Tous les hex sont assombris de 40%
- Seuls les 10 tiles autour du joueur (ou des sources de lumiere) gardent la couleur pleine
- Transition progressive (gradient radial)

### 9.3 Animations en ASCII

**Animations possibles malgre les contraintes** :

| Animation | Implementation | Duree |
|-----------|---------------|-------|
| **Attaque melee** | Caractere de slash (`/`, `\`, `-`, `|`) entre joueur et cible pendant 2 frames | 100ms |
| **Attaque a distance** | Projectile (`>`, `*`, `-`) se deplace tile par tile vers la cible | 200-500ms |
| **Sort magique** | Symboles (`*`, `+`, `~`) en expansion radiale depuis le lanceur | 300ms |
| **Explosion** | Cercle de `*` -> `o` -> `.` qui s'etend puis disparait | 500ms |
| **Degats recus** | Le sprite de la cible flashe en rouge (2 frames) + popup de degats | 200ms |
| **Mort** | Le sprite se transforme : `M` -> `x` -> `.` | 500ms |
| **Level up** | Cercle de `!` autour du joueur, couleur dorée | 1s |
| **Loot** | Le `*` au sol pulse (alternance luminosite) | Continu |
| **Eau** | Les `~` ondulent (decalage horizontal periodique) | Continu |
| **Feu de camp** | Le `*` alterne rouge/orange/jaune | Continu |
| **Pluie** | Caracteres `/` tombant en overlay semi-transparent | Continu |
| **Brouillard** | Tiles lointains avec opacite reduite progressivement | Continu |

**Technique de rendu** :
- Le renderer Canvas stocke un buffer de "particules" temporaires (plan 0, au-dessus de tout)
- Chaque particule a : position, caractere, couleur, duree, frame actuelle
- Le renderer dessine les particules actives par-dessus tout le reste
- Les particules expirees sont retirees du buffer

### 9.4 UI/HUD : ASCII vs HTML Overlay

**Recommandation** : Interface hybride.

| Element | Rendu | Raison |
|---------|-------|--------|
| **Monde du jeu** | Canvas ASCII pur | Performance, immersion |
| **Barre de vie joueur** | Canvas overlay (en haut) | Toujours visible, integre au style |
| **Minimap** | Canvas overlay (coin superieur droit) | Rendu ASCII minimaliste |
| **Barres de vie monstres** | Canvas overlay | Au-dessus du sprite du monstre |
| **Chat** | HTML overlay (bas de l'ecran) | Besoin de scroll, input text, selection |
| **Inventaire** | HTML overlay (plein ecran) | Interaction complexe, drag-and-drop |
| **Carte du monde** | HTML overlay (plein ecran) | Zoom, scroll, marqueurs |
| **Menu pause/options** | HTML overlay | Standard web |
| **Hotel des Ventes** | HTML overlay | Tableaux, recherche, tri |
| **Notifications** | Canvas overlay (cote droit) | Court, s'efface, style ASCII |

**Justification** : Le Canvas gere le jeu et l'immersion. Le HTML gere les interactions complexes (texte, listes, formulaires). Le joueur ne devrait jamais ressentir de "cassure" entre les deux.

#### Barre de vie ASCII (Canvas)

```
DarkLord [Niv 15]
PV: [████████░░] 80/100
EN: [██████████] 50/50
Or: 1,250
```

#### Minimap ASCII (Canvas)

```
+--------+
|..T..^..|
|.T@..^..|
|...~~...|
|..~~....|
|........|
+--------+
```

Le `@` est toujours au centre. Les couleurs des tiles sont simplifiees (1 couleur par type). Les joueurs allies sont des points bleus, les ennemis des points rouges.

### 9.5 Accessibilite

| Besoin | Solution |
|--------|----------|
| **Daltonisme** | Mode "symboles uniquement" : chaque type d'entite a un symbole unique EN PLUS de la couleur. Option de palette daltonien. |
| **Taille de police** | Zoom du canvas (Ctrl +/-), ajuste le nombre de tiles visibles |
| **Lecteur d'ecran** | Descriptions textuelles des evenements dans un log accessible (HTML caché) |
| **Controles** | Rebinding complet des touches. Support du gamepad |
| **Contrastes** | Option haut contraste : fond noir pur, couleurs saturees |
| **Epilepsie** | Option pour desactiver les flashs (attaques, eclairs) |

### Recommandation principale
Interface hybride Canvas (jeu) + HTML (menus complexes) avec une palette de 16 couleurs de base extensible. Les animations sont possibles et essentielles en ASCII : elles se font par substitution de caracteres et changements de couleur rapides.

### Alternatives envisagees
- **Tout Canvas (y compris menus)** : Possible mais reinventer la roue pour le texte input, le scroll, etc. Pas rentable.
- **Tout HTML/CSS (pas de Canvas)** : Performance insuffisante pour 2000+ tiles rafraichies a 60fps. Rejete.
- **WebGL** : Plus performant que Canvas 2D mais plus complexe. A considerer uniquement si Canvas montre ses limites.

### Points de decision ouverts
- **Taille de tile** : 12px ? 14px ? 16px ? Affecte directement le nombre de tiles visibles et la lisibilite. A tester.
- **Police** : Monospace obligatoire. Laquelle ? Courier New ? Fira Code ? Source Code Pro ? Tester la lisibilite.
- **Zoom dynamique** : Le joueur peut-il zoomer/dezoomer librement ? Oui, dans une fourchette (8px-24px par tile).
- **Themes de couleur** : Un seul theme ou plusieurs (clair, sombre, retro vert, ambre) ? Plusieurs = plus d'effort mais apprécie.

---

## 10. MONETISATION

### 10.1 Modele : Free-to-Play avec Cosmetiques

**Le jeu est 100% gratuit.** Pas de paywall, pas de limitation de contenu, pas de "energie" ou "vies".

**Revenus via cosmetiques uniquement** :

| Item | Prix (EUR) | Description |
|------|-----------|-------------|
| Pack de couleurs de sprite | 2.99 | 8 couleurs supplementaires pour le `@` |
| Caractere de sprite | 1.99 | Remplacer `@` par un autre symbole (ex: `&`, `%`, `#`) |
| Cadre de pseudo | 0.99 | Bordure decorative autour du pseudo (ex: <<DarkLord>>, **DarkLord**) |
| Titre special | 1.49 | Titres exclusifs non obtenables en jeu |
| Couleur de chat | 0.99 | Messages dans une couleur speciale |
| Effet de trail | 2.99 | Laisser une trace de symboles en marchant (ex: `*`, `~`) pendant 24h |
| Pack saisonnier | 4.99 | Ensemble cosmetique thematique (couleur + titre + trail) |
| Emotes ASCII | 0.49 chacune | Art ASCII affiche au-dessus du personnage |
| Support badge | 4.99 | Badge "Supporter" permanent sous le pseudo |

### 10.2 Regles Strictes Anti-Pay-to-Win

**INTERDIT** :
- Vendre de l'XP boost
- Vendre de l'or
- Vendre des items avec des stats
- Vendre de l'espace d'inventaire supplementaire
- Vendre une vitesse de deplacement superieure
- Vendre un acces prioritaire au serveur
- Vendre un avantage en combat

**AUTORISE** :
- Tout ce qui est purement visuel
- Tout ce qui ne change pas le gameplay
- Le soutien volontaire (donation badge)

### 10.3 Modele Premium Optionnel

**"Crik Supporter"** -- 4.99 EUR/mois :
- Badge "Supporter" (purement visuel)
- Acces a 24 couleurs de sprite supplementaires
- 2 emotes exclusives par mois
- Priorite de file d'attente (si serveur plein)
- Chat multicolore
- **AUCUN avantage de gameplay**

### Recommandation principale
Free-to-play strict avec cosmetiques ASCII uniquement. Le jeu doit etre viable sans aucun paiement. Le premium est un "merci" des joueurs, pas une necessite.

### Alternatives envisagees
- **Pay-to-play** (achat unique) : Barriere a l'entree contradictoire avec l'accessibilite instantanee.
- **Free-to-play avec XP boost** : Pente glissante vers le P2W. Rejete.
- **Publicite in-game** : Tuerait l'immersion dans un jeu ASCII. Rejete.
- **Serveurs premium** (sans publicite/meilleurs perfs) : Divise la communaute. Rejete.

### Points de decision ouverts
- **Prix** : Les prix indiques sont indicatifs. A ajuster selon le marche et les tests.
- **Monnaie virtuelle** : Un intermediaire (Criks?) entre EUR et achats ? Simplifie les micro-transactions mais ajoute de la friction.
- **Battle pass saisonnier** : Pendant les events, un pass a 4.99 EUR avec des tiers de cosmetiques a debloquer ? Tres populaire dans l'industrie. Compatible avec l'anti-P2W si cosmetique uniquement.
- **Timing de la monetisation** : Ne pas implementer avant d'avoir 1000+ DAU. Focus sur le jeu d'abord.

---

## 11. RISQUES ET CHALLENGES

### 11.1 Anti-Triche

| Menace | Impact | Mitigation |
|--------|--------|-----------|
| **Speed hack** (deplacement accelere) | Eleve | Serveur autoritaire : le serveur valide chaque mouvement. Si le client envoie des mouvements plus rapides que MOVE_COOLDOWN_MS, ils sont ignores. |
| **Wallhack** (voir a travers le brouillard) | Moyen | Le serveur n'envoie que les entites dans le VIEW_DISTANCE du joueur. Impossible de voir ce que le serveur n'envoie pas. |
| **Duplication d'items** | Critique | Toutes les operations d'inventaire sont atomiques cote serveur (transactions DB). Validation de chaque echange. |
| **Bot de farming** | Eleve | Detection de patterns : mouvements trop reguliers, temps de reaction trop constant, sessions de 24h+. CAPTCHA periodique (toutes les 4h) ou challenge ASCII. |
| **Injection de messages** | Moyen | Validation cote serveur de chaque message WebSocket (type, payload, taille). Rate limiting. |
| **Exploitation du protocole** | Eleve | MessagePack avec schema strict. Les messages hors schema sont rejetes. |
| **Multi-accounting** | Moyen | Limitation par IP (max 3 comptes par IP). Fingerprinting navigateur. |

**Principe fondamental** : Le serveur est TOUJOURS autoritaire. Le client est un terminal d'affichage. Toute logique de jeu est executee cote serveur.

### 11.2 Moderation du Chat

| Probleme | Solution |
|----------|----------|
| Injures/haine | Filtre automatique + report + mute |
| Spam | Rate limiting (1 msg/s), anti-repetition |
| Publicite/phishing | Detection d'URL, blocage automatique |
| Usurpation de pseudo | Pseudos uniques, pas de caracteres speciaux ambigus |
| Harcèlement | Systeme de block, report avec logs, moderation humaine |
| Contenu illegal | Report -> review prioritaire, cooperation avec autorites si necessaire |

**Equipe de moderation** :
- Phase 1 : Outils automatiques uniquement (filtre + report)
- Phase 2 (1000+ DAU) : 2-3 moderateurs benevoles recrutes dans la communaute
- Phase 3 (5000+ DAU) : Moderateurs remuneres + outils d'IA pour pre-filtrage

### 11.3 Performance avec Beaucoup de Joueurs

| Defi | Solution |
|------|----------|
| **500+ joueurs par instance** | Colyseus rooms = zones geographiques. Chaque room gere une region du monde. |
| **Rendering 2000+ tiles a 60fps** | Dirty-cell tracking : ne redessiner que les tiles modifiees. Buffer off-screen pour le terrain statique. |
| **Bande passante** | Delta updates : seules les entites modifiees sont envoyees. MessagePack (compact). Compression. |
| **Base de donnees** | PgBouncer pour le pooling de connexions. Read replicas pour les lectures. |
| **Pics de charge** | Auto-scaling horizontal via Colyseus + Redis. Load balancer avec sticky sessions. |
| **Hotspots** (tous au meme endroit) | Limitation du nombre de joueurs visibles (afficher les 50 plus proches). Instanciation dynamique si trop de joueurs dans une zone. |

**Metriques de performance cibles** :
- Tick rate serveur : 20/s constant (jamais en dessous de 15)
- Latence client : < 100ms pour 95% des joueurs
- Rendering client : 60fps sur machine standard
- Temps de chargement initial : < 3 secondes
- Memoire client : < 200 MB

### 11.4 Retention des Joueurs

| Phase du joueur | Risque de depart | Solution |
|-----------------|-----------------|----------|
| **Premiere minute** | "Je comprends rien" | Tutorial leger integre (premières 5 minutes de jeu guidées, pas un mur de texte) |
| **Premiere heure** | "C'est repetitif" | Debloquer progressivement les systemes (combat -> craft -> territoire). First blood, premiere decouverte, premier loot rare. |
| **Premiere semaine** | "J'ai fait le tour" | Systeme social (guilde, amis). Premiere guerre de territoire. Objectifs hebdomadaires. |
| **Premier mois** | "Plus de progression" | Specialisations, equipement endgame, raids, classements saisonniers. |
| **Long terme** | "Pas de nouveaute" | Updates regulieres (mensuelles), events saisonniers, nouveau contenu (biomes, monstres, competences). |

**Metriques de retention cibles** :
- D1 (lendemain) : 40%+
- D7 : 20%+
- D30 : 10%+
- Ces chiffres sont ambitieux pour un F2P. Le facteur differentiant de Crik est l'accessibilite zero-friction.

### 11.5 Game Balance

| Probleme | Risque | Solution |
|----------|--------|----------|
| **Une competence trop forte** | Meta rigide, tout le monde la prend | Balancing bihebdomadaire base sur les donnees. Nerfs progressifs, pas brutaux. |
| **Inflation economique** | L'or perd sa valeur, les nouveaux sont desavantages | Puits d'or automatiques (reparation, taxes). Monitoring en temps reel. |
| **Territoire monopolise** | Une mega-guilde possede tout | Limite de territoires par guilde (10). Cout d'entretien exponentiel au-dela de 5. |
| **Grief en zone PvP** | Les nouveaux ne veulent pas sortir de la zone de depart | Zone neutre assez grande (rayon 2000). Karma system. |
| **Ecart de puissance** | Un joueur niv 50 tue un niv 10 en 1 coup | Zones PvP separees par niveau. Le karma punit le griefing. |
| **Bot farming** | Economie detruite | Detection + ban. Economies de captcha. |

**Approche de balancing** :
1. **Data-driven** : Collecter les metriques (DPS moyen par arme, or moyen par heure, taux de victoire PvP par niveau)
2. **Incremental** : Ajustements de 5-10%, jamais de 50%
3. **Communication** : Patch notes publiques expliquant chaque changement
4. **PTR** (Public Test Realm) : Eventuellement un serveur de test pour les changements majeurs

### 11.6 Risques Techniques Specifiques

| Risque | Probabilite | Impact | Mitigation |
|--------|-------------|--------|-----------|
| WebSocket deconnexions massives | Moyen | Perte de joueurs | Reconnexion automatique, etat sauvegarde en DB toutes les 30s |
| Corruption de donnees monde | Faible | Critique | Backups DB toutes les heures. Chunks versiones. |
| DDoS | Moyen | Serveur inaccessible | Cloudflare, rate limiting, geo-blocking si necessaire |
| Fuite de memoire serveur | Moyen | Crash | Monitoring (heap snapshots), redemarrage gracieux automatique |
| Navigateur incompatible | Faible | Perte de joueurs | Support minimum : Chrome 90+, Firefox 90+, Safari 15+, Edge 90+ |

### Recommandation principale
Le serveur autoritaire est la defense #1 contre la triche. La retention se joue dans les 5 premieres minutes (tutoriel leger) et au-dela du premier mois (contenu social et updates regulieres). L'equilibrage doit etre data-driven et incremental.

### Points de decision ouverts
- **CAPTCHA anti-bot** : Quelle forme ? Un challenge ASCII (identifier un caractere parmi du bruit) serait thematique.
- **Moderation IA** : Investir tot dans un filtre ML pour le chat, ou commencer par des regles simples ? -> Commencer simple.
- **Wipe de serveur** : Faut-il prevoir des "saisons" avec wipe (style Path of Exile) ? Un serveur permanent + un serveur saisonnier ?
- **Open source** : Rendre le serveur open source ? Pro : communaute, transparence anti-triche. Con : facilite la triche.

---

## 12. ANNEXES -- CONSTANTES DE REFERENCE

### 12.1 Constantes Existantes (src/shared/constants/index.ts)

```typescript
GAME.TICK_RATE = 20                    // Ticks serveur par seconde
GAME.MAX_PLAYERS_PER_INSTANCE = 500    // Joueurs par instance
GAME.VIEW_DISTANCE = 40               // Tiles visibles du centre
GAME.CHUNK_LOAD_RADIUS = 2            // Chunks charges autour du joueur
GAME.MAX_NAME_LENGTH = 20
GAME.MIN_NAME_LENGTH = 2

PLAYER.BASE_HP = 100
PLAYER.BASE_ATTACK = 10
PLAYER.BASE_DEFENSE = 5
PLAYER.BASE_SPEED = 5
PLAYER.MOVE_COOLDOWN_MS = 150
PLAYER.XP_PER_LEVEL = (level) => Math.floor(100 * 1.5^(level-1))
PLAYER.RESPAWN_TIME_MS = 5000

WORLD.SEED = 42
WORLD.CHUNK_SIZE = 64
WORLD.STRUCTURE_DENSITY = 0.02
WORLD.MONSTER_DENSITY = 0.05
WORLD.BIOME_SCALE = 0.005

TERRITORY.MIN_RADIUS = 5
TERRITORY.MAX_RADIUS = 50
TERRITORY.FLAG_COST = 500
TERRITORY.EXPAND_COST_PER_TILE = 10
```

### 12.2 Constantes a Ajouter (Proposees par ce Document)

```typescript
// Combat
COMBAT.BASE_ATTACK_COOLDOWN_MS = 500
COMBAT.MELEE_RANGE = 1
COMBAT.RANGED_RANGE = 8
COMBAT.MAGIC_RANGE = 5
COMBAT.CRIT_MULTIPLIER = 1.5
COMBAT.DODGE_CAP = 0.25
COMBAT.CRIT_CAP = 0.30
COMBAT.REGEN_RATE = 0.01          // 1% PV max toutes les 10s hors combat
COMBAT.REGEN_INTERVAL_MS = 10000
COMBAT.OUT_OF_COMBAT_DELAY_MS = 5000

// Mort
DEATH.XP_LOSS_PERCENT = 0.05     // 5% de l'XP du niveau actuel
DEATH.GOLD_DROP_PERCENT = 0.10   // 10% de l'or transporte
DEATH.DURABILITY_LOSS = 10
DEATH.PVP_ITEM_DROP_COUNT = 1    // Items drop en zone rouge
DEATH.PVP_IMMUNITY_MS = 120000   // 2 min d'immunite apres mort PvP
DEATH.GHOST_DURATION_MS = 30000  // Duree du marqueur fantome

// Economie
ECONOMY.AUCTION_HOUSE_TAX = 0.05
ECONOMY.LISTING_FEE = 0.02
ECONOMY.NPC_BUY_RATE = 0.30     // PNJ achetent a 30% de la valeur
ECONOMY.MAX_LISTINGS = 20
ECONOMY.LISTING_DURATION_H = 48
ECONOMY.REPAIR_COST_RATE = 0.10

// Competences
SKILLS.MAX_LEVEL = 100
SKILLS.SPECIALIZATION_LEVEL = 50
SKILLS.XP_FORMULA = (n) => Math.floor(50 * Math.pow(n, 1.3))

// Social
SOCIAL.MAX_GUILD_SIZE_BASE = 20
SOCIAL.MAX_GUILD_SIZE_PER_TERRITORY = 10
SOCIAL.MAX_GUILD_SIZE_CAP = 50
SOCIAL.MAX_ALLIANCE_SIZE = 3
SOCIAL.MAX_FRIENDS = 100
SOCIAL.MAX_GROUP_SIZE = 5
SOCIAL.GUILD_CREATION_COST = 1000
SOCIAL.GUILD_CREATION_LEVEL = 10

// Monde
WORLD.ZONE_SAFE_RADIUS = 500
WORLD.ZONE_NEUTRAL_RADIUS = 2000
WORLD.ZONE_CONTESTED_RADIUS = 5000
// > 5000 = zone rouge

// Cycle jour/nuit
DAY_NIGHT.CYCLE_DURATION_MS = 3600000  // 60 min
DAY_NIGHT.DAY_DURATION_MS = 1200000    // 20 min
DAY_NIGHT.NIGHT_DURATION_MS = 1500000  // 25 min
DAY_NIGHT.DAWN_DURATION_MS = 300000    // 5 min
DAY_NIGHT.DUSK_DURATION_MS = 300000    // 5 min
DAY_NIGHT.NIGHT_VIEW_REDUCTION = 0.30  // -30% vue la nuit
DAY_NIGHT.NIGHT_MONSTER_BUFF = 0.50    // +50% stats monstres la nuit
DAY_NIGHT.NIGHT_DROP_BUFF = 0.25       // +25% loot la nuit

// Montures
MOUNT.HORSE_SPEED_MULT = 2.0
MOUNT.MULE_SPEED_MULT = 1.5
MOUNT.MULE_INVENTORY_BONUS = 0.5
MOUNT.WAR_WOLF_SPEED_MULT = 2.5
MOUNT.EAGLE_SPEED_MULT = 3.0

// Raids
RAID.DECLARATION_DELAY_H = 24
RAID.WINDOW_DURATION_H = 2
RAID.COOLDOWN_H = 72
RAID.CONTEST_DURATION_S = 300  // 5 min pour contester un drapeau
```

### 12.3 Roadmap de Game Design par Phase

| Phase | Contenu | Priorite |
|-------|---------|----------|
| **Phase 0** (actuelle) | Fondation technique, types, architecture | FAIT |
| **Phase 1** | Renderer ASCII, deplacement, generation de monde, WebSocket | EN COURS |
| **Phase 2** | Combat PvE basique, monstres, loot | SUIVANT |
| **Phase 3** | Inventaire, equipement, craft basique | |
| **Phase 4** | PNJ, villages, quetes basiques | |
| **Phase 5** | Construction, territoires, drapeaux | |
| **Phase 6** | PvP, zones, karma | |
| **Phase 7** | Guildes, alliances, guerres | |
| **Phase 8** | Economie, HdV, commerce | |
| **Phase 9** | Donjons, boss, events dynamiques | |
| **Phase 10** | Polishing, achievements, classements, monetisation | |

**Chaque phase devrait etre jouable et testable independamment.** Pas de "big bang" ou tout sort en meme temps.

---

## CONCLUSION

Crik est un projet ambitieux mais faisable. Les decisions de design documentees ici forment un tout coherent :

1. **Accessibilite** : Zero friction -> pas de classe, pas de tuto, un pseudo suffit
2. **Profondeur** : Competences libres, crafting, territoires, PvP, guildes
3. **Retention** : Boucles emboitees (minute, session, long terme), progression visible
4. **Equilibre** : Zones concentriques, karma, limites de guilde, puits d'or
5. **Identite** : L'ASCII n'est pas une contrainte, c'est la signature du jeu

**Prochaine etape** : Implementer la Phase 1 (renderer + deplacement + generation) et tester la boucle primaire "explorer-rencontrer" en situation reelle. Tout le reste peut attendre.

---

*Ce document est vivant. Il doit etre mis a jour a chaque decision de design majeure.*
*Derniere mise a jour : 2026-11-26*
