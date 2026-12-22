# NOUVEAU CAP — changer de méthode (22 décembre 2026)

**Priorité absolue, avant tout le reste.** Ce fichier remplace la boucle
« des testeurs jusqu'à 9 sur 10 ». Les textes sont en français pour la clarté ;
le jeu reste en anglais.

---

## LE CONSTAT

- Depuis le 8 décembre : dix tours de testeurs agents, et une vague de
  corrections après chaque tour.
- Les notes ne bougent plus depuis six tours : l'interface autour de 6 sur 10,
  le sentiment de pouvoir agir entre 4 et 6 (voir la page du vendredi).
- Le joueur et un ami humain disent la même chose : « on ne peut pas faire
  grand-chose », « on se sent limité », « il ne se passe pas grand-chose ».
- **Le problème n'est donc pas dans les détails, il est dans le cœur du jeu** :
  ce que le joueur décide à chaque tour, et ce que ça change. Corriger des
  détails ne fera pas passer la note de 6 à 9.

## CE QU'ON ARRÊTE, CE QU'ON GARDE

On arrête les tours de testeurs suivis de petites vagues de corrections, et les
fonctionnalités de détail.

On garde les modèles économiques et leurs théories, le contenu de Construire
l'Europe, les tests et les passages obligés, et les règles du brief.

## 1. LE DIAGNOSTIC (d'abord, court)

Relis tous les rapports des testeurs (tours 5 à 10) et les retours du joueur et
de son ami. Écris dans `docs/DIAGNOSTIC.md`, en une page, pourquoi les notes
bloquent : ce que le joueur décide à chaque tour, combien de fois il refait la
même chose, quand il se sent impuissant, quand il s'ennuie, ce qu'il voulait
faire sans pouvoir le faire. Des chiffres plutôt que des impressions (par
exemple : la part des réunions qui finissent sur « Hold », la taille de l'effet
du joueur à l'écran).

## 2. TROIS IDÉES PROFONDES POUR LE CŒUR DU JEU

Propose trois façons vraiment différentes de jouer, pour les deux modes (le
mandat à la Fed ou à la BCE, et Construire l'Europe). Pas des retouches :
changer ce que le joueur fait à chaque tour. Des pistes, sans t'y limiter :

- moins de décisions, mais plus grosses, aux conséquences spectaculaires ;
- des ressources à dépenser pour oser (la crédibilité, le capital politique),
  comme des réserves d'énergie ;
- un temps plus rapide, pour voir les conséquences en quelques tours ;
- dans chaque scénario, des objectifs et des menaces clairs, avec une
  progression visible.

Inspire-toi des **principes** de vrais jeux de stratégie et de gestion, reconnus
pour leur clarté et leur pouvoir d'accrocher — par exemple Reigns (peu de
décisions, quatre jauges à garder en équilibre), Plague Inc. (une carte où l'on
voit sa stratégie se propager), Democracy (chaque politique reliée visiblement à
ses effets), Frostpunk (des lois à prendre sous pression). Leurs principes,
jamais leur apparence.

## 3. TROIS PROTOTYPES JOUABLES

Chaque idée devient un prototype jouable de cinq minutes — une tranche de
mandat, et un arrêt de Construire l'Europe —, chacun avec son propre style
visuel. **Le joueur n'aime aucune des trois variantes d'interface proposées en
décembre : ne les reprends pas.** Un agent par prototype, en parallèle, chacun
dans son worktree.

Publie une page de comparaison (captures, courte vidéo, lien jouable) et envoie
une notification au joueur. **Attends son choix avant de reconstruire le jeu** :
c'est sa décision, et il est en vacances, donc disponible. En attendant, applique
les décisions de la partie 4.

## 4. LES DÉCISIONS DU JOUEUR (la page du vendredi)

1. **Le style** : aucune des trois variantes ne lui plaît. Garde le style actuel
   en attendant le choix du prototype.
2. **L'énergie** reste hors du score.
3. **Les nouveaux bonus de score** restent.
4. **Volcker 1979** : corrige. Ne rien faire, ce qui t'aurait fait renvoyer, ne
   doit jamais rapporter plus que vaincre l'inflation.
5. **Les barres « histoire » de Construire l'Europe** : plus tard.
6. **Des testeurs humains** : oui, ses amis vont tester. Leur avis passe avant
   celui des agents.

## 5. ENSUITE

Une fois le prototype choisi, reconstruis le jeu autour, mode par mode, en
déployant à chaque étape. Les testeurs agents reviennent alors pour vérifier,
pas pour piloter. Échéance : la fin des vacances de Noël (début janvier).

## RÈGLES DE FONCTIONNEMENT

- Ne pose pas de question au joueur, sauf le choix du prototype.
- Rythme soutenu ; des agents en parallèle quand ça fait vraiment gagner du
  temps ; fais durer la limite hebdomadaire jusqu'à sa remise à zéro, le mardi
  à 9 h.
- Les agents testeurs : chacun son dossier et son port ; personne n'arrête le
  programme d'un autre ni n'écrase ses fichiers ; une action bloquée n'est
  jamais contournée, on s'arrête et on le signale.
