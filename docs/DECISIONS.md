# Crik - Decisions de Game Design

**Date**: 2026-11-26
**Statut**: VERROUILLE

---

## 1. Progression: Systeme skill-based libre
**Choix**: Option A - Pas de classes. Competences libres type RuneScape.
- Le joueur monte chaque competence en l'utilisant (combat, mining, crafting, etc.)
- Specialisation naturelle vers niveau 50+
- Plus de liberte, replayability, builds uniques
- Pas de choix initial bloquant pour les nouveaux joueurs

## 2. PvP: Zones concentriques
**Choix**: Option A - Monde en anneaux.
```
[Centre/Spawn] → Zone Safe (pas de PvP)
     ↓
[Zone Neutre] → PvP consensuel uniquement (duels)
     ↓
[Zone Contestee] → PvP actif, territoires, guerres
     ↓
[Zone Rouge] → PvP libre, full loot, monstres puissants, meilleurs rewards
```
- Plus on s'eloigne du centre, plus c'est dangereux ET remunerateur
- Systeme de karma pour limiter le grief en zone neutre

## 3. Persistance: Guest + compte optionnel
**Choix**: Option A - Frictionless entry.
- Pseudo seul suffit pour jouer immediatement
- Les guests perdent leur progression en fermant l'onglet
- Possibilite de creer un compte (email/mot de passe) pour sauvegarder
- Incitation douce a creer un compte (notification apres 10min de jeu, apres premier level up)
- Pas de CAPTCHA au join, rate limiting IP cote serveur

## 4. Raids: Declaration 24h + fenetre 2h
**Choix**: Option A - Systeme structure.
- Declaration de raid 24h a l'avance (visible par le defenseur)
- Fenetre d'attaque de 2h (choisie par l'attaquant dans les 24h suivantes)
- Cooldown de 72h entre raids sur le meme territoire
- Protege les casuals tout en gardant le drama strategique
- Les defenseurs peuvent preparer leurs defenses

## 5. Economie: Hotel des ventes + commerce en monde + echange
**Choix**: Option C etendue - Triple systeme.
- **Hotel des ventes**: Interface globale, taxe de 5%, pratique pour les objets courants
- **Boutiques joueurs**: Structures construisibles dans le monde, personnalisables
- **Echange direct**: Systeme de trade securise entre 2 joueurs (fenetre de confirmation)
- L'hotel des ventes pour la commodite, les boutiques pour l'immersion, l'echange pour le social

## 6. Monetisation: Cosmetiques + pub discrete
**Choix**: Options A + B combinees.
- **Cosmetiques ASCII payants**: Couleurs de sprite speciales, particules, titres, effets de chat
- **Abonnement "Supporter"** (~5EUR/mois): Purement visuel (badge, couleurs exclusives, emotes)
- **Pub discrete**: Banderole en bas ou sur le cote, non-intrusive, pas de pop-up
- **Zero pay-to-win**: Aucun avantage gameplay payant, jamais
- La pub disparait pour les Supporters

## 7. Scope du MVP
**Choix**: Valide tel que propose.
1. Rendu ASCII Canvas (monde + entites)
2. Generation procedurale avec biomes
3. Connexion WebSocket (pseudo → jouer)
4. Deplacement temps reel (voir les autres joueurs)
5. Monstres basiques + combat
6. Chat global

---

## Resume des piliers du jeu

| Pilier | Decision |
|--------|----------|
| Progression | Skill-based libre, pas de classes |
| PvP | Zones concentriques (safe → rouge) |
| Acces | Guest instant + compte optionnel |
| Territoires | Raids declares, structure, pas de grief |
| Economie | AH + boutiques + echange direct |
| Monetisation | Cosmetiques + pub discrete, zero P2W |
| MVP | 6 features core, jouable end-to-end |
