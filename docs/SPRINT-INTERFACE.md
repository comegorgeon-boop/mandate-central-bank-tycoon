# SPRINT — L'INTERFACE (jusqu'au mardi 8 décembre 2026, 9 h, heure de Paris)

**Priorité absolue jusqu'à mardi 9 h, avant tout le reste.** Ce sprint vaut pour
**les deux modes** : un mandat (président de la Fed ou de la BCE) et Construire
l'Europe. Les textes sont en français pour la clarté ; le jeu reste en anglais.

---

## 0. LE BUDGET ET LES AGENTS

D'ici mardi 9 h, tu peux **brûler toute la limite hebdomadaire du joueur** : il
l'a dit. Ne t'arrête pas, ne laisse aucune heure vide.

Lance des sous-agents **en parallèle** (cinq à huit à la fois) partout où ils
font gagner du temps :
- **explorer** plusieurs directions en même temps (partie 6) ;
- **avancer des chantiers indépendants** chacun dans son worktree (partie 7) ;
- **tester avec des yeux neufs** : des agents qui ne savent rien du projet ;
- **relire** (accessibilité, performance, cohérence).

Pas d'agents en parallèle sur **le même écran** : une interface faite à huit
mains n'a plus de style. Un seul agent pilote le système visuel ; les autres
l'appliquent ensuite, un écran chacun, fusionnés un par un.

## 1. CE QUE LE JOUEUR A DIT (6 déc.)

> L'interface est déplorable. Ce n'est pas du tout agréable à jouer. Ça manque
> de couleurs, ce n'est pas fluide, ça fait trop application désignée par l'IA.
> Il faudrait un truc qui a l'air plus humain. L'interface est aussi, voire plus
> importante que le jeu en soi : si elle n'est pas bonne, personne ne va y
> jouer. Le but, c'est que les gens y jouent, et que ça prenne de l'ampleur.

Ce qu'il veut ressentir : **être Iron Man**.
1. Il lance un mandat, et **la situation est claire** d'un coup d'œil : l'état de
   l'économie, simple, lisible, pas un tableau de chiffres.
2. Il voit **tous ses outils au même endroit**, et ce qu'il peut en faire.
3. Il **surveille ses ressources** pendant qu'il règle ses outils, pour obtenir
   le résultat qu'il vise.
4. À la réunion suivante, il **voit concrètement ce que sa politique a fait** à
   l'économie.

Le tout **fluide** : ça bouge, ça réagit, on a envie de recommencer. Et **ça vaut
pour les deux modes**, a-t-il précisé : le mandat à la Fed ou à la BCE, et
Construire l'Europe.

## 2. LE DIAGNOSTIC (captures du 6 déc., réunion 1, téléphone)

- **Une seule colonne de lignes encadrées**, toutes du même poids : objectif,
  jauges, quatre menus, chocs, dépêches, cadran, projection, vote… Rien ne
  domine, donc l'œil ne sait pas où aller.
- **Une seule couleur**, le laiton, plus des pointes de vert et de rouge minuscules.
  Les petites capitales en police à chasse fixe donnent l'air d'un formulaire.
- **Aucune image de l'économie** : des chiffres et des barres de 4 pixels.
- **L'écran de réaction est un document** : un faux journal, puis un tableau de
  marchés. Le joueur l'a dit dès septembre : « ça fait PDF », « document comptable ».
- **Rien ne bouge** : ni transition, ni chiffre qui s'anime, ni réaction quand
  on bouge le curseur, à part une ligne de projection.
- La direction « salle du conseil » (noyer, laiton, papier) est à abandonner.

## 3. LA CIBLE : LE COCKPIT

L'écran de réunion devient **un cockpit** avec quatre parties, et une ligne
d'objectif toujours visible en haut (par exemple « Goal: inflation under 3 %,
unemployment under 5.4 % — 14 meetings »).

1. **LA SITUATION** — l'économie en cinq secondes. Trois ou quatre signes vitaux
   au plus (inflation, chômage, croissance, et la crise du moment s'il y en a
   une). Pour chacun : un grand chiffre, sa couleur d'état, une flèche de
   tendance, un mot de verdict (« too high », « on target »), la cible visible sur
   la jauge. Au-dessus, ce qui se passe en une ligne (la presse, et le détail
   d'un geste).
2. **VOS OUTILS** — tous les instruments au même endroit, un contrôle chacun : le
   taux, la communication, le bilan, les outils de crise de l'institution. Pour
   chacun, ce qu'il fait en cinq mots et ce qu'il coûte. Un outil indisponible
   est grisé, avec la raison en trois mots.
3. **VOS RESSOURCES ET LA PROJECTION** — ce que vous risquez d'épuiser, comme les
   réserves d'énergie d'une armure : la crédibilité, le soutien du conseil, la
   marge de manœuvre. Et la projection, qui **réagit en direct** à vos réglages :
   où vont l'inflation et le chômage dans quatre réunions, avec vous et sans rien
   faire.
4. **L'EFFET** — à la réunion suivante, un moment court et plein écran : la
   courbe « avec vous » se détache de « sans vous », le chiffre défile, une
   phrase concrète (« Your hike took 0.8 points off inflation »). Puis retour au
   cockpit.

**Bureau** : les trois zones visibles d'un coup. **Téléphone** : la situation en
bandeau compact en haut, la projection au milieu, les outils en bas sous le
pouce ; le détail s'ouvre d'un geste. Tout le reste de l'écran actuel (dépêches,
vote, marchés, presse) passe derrière un geste ou dans l'effet.

**Dans Construire l'Europe, le même cockpit**, avec le même style :
1. **La situation** — votre Europe maintenant : l'année en grand, la crise en
   cours, et une carte ou des barres par pays (chômage, coût d'emprunt,
   croissance).
2. **Vos outils** — les réformes du moment, en cartes, toutes visibles d'un coup.
3. **Vos ressources et la projection** — le soutien des peuples (le détail par
   pays d'un geste), la souveraineté cédée, les chances de ratification en
   moyen ; et, en direct, ce que les réformes cochées changeraient à la
   prochaine crise.
4. **L'effet** — les années défilent comme un spectacle : les barres des pays
   bougent, votre Europe se détache de l'histoire, une phrase concrète.

Les quatre règles d'écran du storyboard restent en vigueur.

## 4. LA DIRECTION ARTISTIQUE

**Un centre de commandement — un affichage tête haute d'Iron Man, pas un bureau.**
- **Fond très sombre** (nuit, pas noir pur), la lumière comme matière : lignes
  fines lumineuses, halos légers, grille discrète.
- **La couleur porte l'information** : une couleur par variable (inflation,
  chômage, croissance), la même partout — jauges, courbes, effets ; vert dans
  la cible, ambre attention, rouge danger ; une couleur pour vos outils.
- **Typographie** : une police d'affichage technique pour les chiffres (chiffres
  tabulaires), une sans-serif lisible pour le peu de texte. Pas Inter, Roboto,
  Arial ni la police système. Des tailles très contrastées : le chiffre clé
  énorme, le reste discret.
- **Ce qui fait « application dessinée par l'IA », à bannir** : des cartes
  arrondies identiques avec ombres douces, des colonnes de paragraphes, tout au
  même poids, du gris sur gris, des dégradés violets, des émojis en guise
  d'icônes, une mascotte (le joueur a trouvé la précédente horrible).
- Utilise le plugin **frontend-design** (installé par le joueur) pour toute
  l'interface.
- Le contraste reste au moins au niveau AA : l'audit de contraste reste un
  passage obligé.

## 5. LA FLUIDITÉ

- **Je bouge, ça réagit** : déplacer le curseur du taux met à jour la projection
  et les ressources en moins de 100 ms, avec une animation.
- Les chiffres défilent jusqu'à leur nouvelle valeur, les jauges se remplissent,
  les passages d'un écran à l'autre sont des transitions de 200 à 400 ms, jamais
  un rechargement.
- Fluide sur un téléphone moyen (60 images/s : on anime `transform` et
  `opacity`). Une bibliothèque d'animation est permise si elle reste légère et
  embarquée (aucun réseau pendant le jeu).
- Respecte `prefers-reduced-motion`.

## 6. LA MÉTHODE AVEC LES AGENTS

**Vague 1 — maintenant, en parallèle, chacun dans son worktree :**
- **Quatre agents, quatre prototypes du même cockpit**, chacun en deux écrans —
  une réunion (la Fed, en moyen) et un arrêt de Construire l'Europe (la crise de
  2010) —, pour que le choix vaille pour les deux modes. Mêmes données (une
  graine fixe), quatre directions :
  (A) l'affichage tête haute d'Iron Man ;
  (B) un terminal Bloomberg modernisé ;
  (C) une salle de contrôle de la NASA ;
  (D) une direction libre, la plus audacieuse que l'agent ose.
  Chacun livre des captures téléphone et bureau, et une courte vidéo où l'on
  bouge le taux.
- **Publie une page avec les quatre** (comme la page des captures) et envoie au
  joueur une notification sur son téléphone. Il n'a pas d'exemple en tête : c'est
  en voyant qu'il choisira. **S'il n'a pas choisi dans les trois heures**, prends
  celle que les testeurs naïfs préfèrent et continue.
- En même temps : la partie 7.

**Vague 2 — un seul agent pilote** : la direction choisie devient un système
visuel (couleurs, typographie, composants, mouvements) qui remplace noyer,
laiton et papier, et il l'applique d'abord à l'écran de réunion.

**Vague 3 — en parallèle, un écran par agent** : pour le mandat, l'accueil et la
mise en place, le briefing, l'effet, le résultat ; pour Construire l'Europe, le
moment, les cartes, le vote, les années qui défilent, le récap. Fusion une par
une ; les testeurs naïfs repassent après chaque fusion.

## 7. EN PARALLÈLE, DANS D'AUTRES WORKTREES

- **L'impuissance face à l'énergie** (message du joueur du 6 déc.) : sur une de
  ses parties, sa politique n'a changé l'inflation que de 0,29 point au pic ;
  c'est invisible. Il faut changer le modèle et l'écran, pas les phrases. Ce que
  le joueur contrôle doit compter énormément : l'énergie passe-t-elle dans les
  salaires et les anticipations ? Selon l'ancrage, attendre installe l'inflation
  (les années 1970) ou laisse passer le choc (2023) ; trop serrer casse l'emploi.
  Bien lire la situation doit payer énormément. Le mécanisme manquant doit être
  calibré sur l'histoire, sans coût inventé. À l'écran : l'énergie d'un côté
  (hors de portée, dit une seule fois), ce qu'on contrôle de l'autre (inflation
  hors énergie, salaires, anticipations), un objectif chiffré dessus. Même règle
  pour toutes les crises : difficile oui, impuissant jamais.
- **Les testeurs naïfs** : des sous-agents qui ne savent rien du projet, avec
  seulement le site et des captures — un étudiant qui ne connaît pas l'économie,
  un autre qui la connaît. Ils jouent des parties entières en pensant tout haut,
  et rapportent leurs trois pires moments : perdu, impuissant, ennuyé. Fais un
  premier passage sur la version actuelle, pour mesurer le progrès. Ils jugent
  aussi chaque version de l'interface : comprennent-ils la situation en cinq
  secondes ? Trouvent-ils leurs outils ? Savent-ils dire ce que leur dernière
  décision a changé ?
- **Plus de polissage de phrases** et pas de mode difficile d'ici mardi.

## 8. AMPLIFIER LES EFFETS (décision du joueur, 6 déc.)

> Pour que le jeu soit vraiment dynamique et qu'on sente les choses, il faudrait
> amplifier les effets de tout. L'économie réelle bouge lentement. Il faut que
> les effets soient amplifiés dans une mesure raisonnable, pour que ce ne soit
> pas trop violent ni incontrôlable, mais qu'il y ait du dynamisme et que ça se
> sente comme un jeu. Dans la vie réelle, c'est difficile de faire s'effondrer
> totalement l'économie ; dans le jeu, les effets de nos actions doivent être
> démultipliés.

C'est **une décision de jeu, pas un coefficient tordu** : un seul réglage global,
documenté à un seul endroit, le même pour tous les leviers, pour ne pas changer
qui gagne (les tests de non-dominance doivent toujours passer).

- **Le mandat** : les effets des instruments du joueur sont plus grands. Les chocs
  des scénarios fictifs grossissent dans la même proportion, pour que le joueur
  garde la main. Dans les scénarios historiques, le point de départ et les chocs
  restent ceux de l'histoire ; c'est la prise du joueur qui grossit, donc tout
  écart à l'histoire, bon ou mauvais, se voit davantage. Les délais suivent la
  décision déjà prise (courts en facile et en moyen, réalistes en difficile) ;
  l'amplification vaut pour tous les niveaux.
- **Construire l'Europe** : les écarts que crée l'architecture du joueur (chômage
  par pays, coût d'emprunt, croissance, soutien) grossissent de la même façon,
  pour qu'une bonne et une mauvaise Europe ne se ressemblent pas à l'écran.

**Choisis le facteur par la mesure** (de l'ordre de ×1,5 à ×3), avec les
harnais de stratégies existants :
1. l'effet d'une décision se voit à la réunion suivante, à l'écran, pas à la
   troisième décimale ;
2. un bon joueur garde le contrôle : les politiques raisonnables stabilisent, et
   aucune réunion seule ne peut faire exploser l'économie ;
3. une série de mauvaises décisions peut mener à un vrai effondrement (récession
   profonde, spirale d'inflation, crise bancaire) ;
4. un mastermind obtient des résultats spectaculaires : l'écart entre la
   meilleure et la pire politique raisonnable grandit nettement (il est de 2,3×
   dans QUESTIONS #52) ;
5. le sens et la taille relative de chaque effet restent ceux de la théorie et de
   l'histoire : le jeu reste juste pour réviser.

**Honnêteté** : une ligne dans le jeu le dit (par exemple « The game speeds up
and enlarges effects so you can feel them; their direction and trade-offs are
real. »). Les comparaisons avec l'histoire restent justes : compare à l'histoire
rejouée dans le même moteur, ou dis ce qu'était le chiffre réel.

## 9. CE QUI NE CHANGE PAS

100 % statique, aucun réseau pendant le jeu, anglais, pas de son, aucune citation
inventée, les passages obligés (tests, lint, contraste, hors-ligne) avant chaque
déploiement. Déploie chaque vraie amélioration.

## 10. MARDI 9 H

Tout est déployé, `docs/REPRISE.md` est à jour, et une page montre **avant /
après** sur téléphone et sur bureau (la réunion, l'effet, le résultat,
Construire l'Europe), avec le verdict des testeurs naïfs. Envoie au joueur une
notification : ce qui a changé, ce qui reste.
