# BRIEF — le grand chantier de l'hiver 2026-2027

Ce fichier est le plan maître. Après chaque compaction, relis-le avec
`docs/REPRISE.md`. Tu le suis phase par phase, sans me demander.

Tu tournes en Opus 5.5. Prends tout le temps qu'il faut : des jours, des
semaines. Ma limite hebdomadaire n'est pas un sujet — quand elle tombe, tu
reprends tout seul quand elle revient.

---

## PRIORITÉ ABSOLUE

### 1. RETOURS DE JEU DU JOUEUR ET D'UN AMI (8 déc. 2026) — avant tout le reste

**Plus de sprint** : avancer à un rythme soutenu mais régulier, autant de temps
qu'il faut. Le joueur ne se replonge pas avant **vendredi 11 déc.** : ne pas
l'attendre, ne lui poser aucune question d'ici là. Agents en parallèle quand ça
fait vraiment gagner du temps, mais **faire durer la limite de la semaine (qui
commence mardi 9 h) jusqu'à samedi**. Pour vendredi : une page à lire en trente
secondes — ce qui a changé, les variantes d'interface à comparer, les décisions
qui l'attendent.

**1. Le problème central, dans les deux modes : on se sent limité.** L'ami :
« c'est beaucoup plus lisible » mais « on ne peut pas faire grand-chose ». Le
joueur aussi, au mandat (Fed, BCE) comme dans Construire l'Europe : on fait des
choses, il ne se passe pas grand-chose, on ne voit pas la conséquence de ses
actions. Une interface claire ne suffit pas s'il n'y a rien de fort à décider.
- Chaque décision produit une réaction immédiate et visible, puis des
  conséquences plus tard que le jeu rattache explicitement à elle (« Votre union
  bancaire de 2008 vient d'arrêter la panique en Espagne »).
- Le joueur peut tenter des choses audacieuses : montrer le prix et le risque
  plutôt que griser l'option.
- Davantage de vrais choix à chaque tour : des outils aux effets bien distincts,
  et des moments décisifs où la décision change franchement l'issue.
- Si les conséquences restent trop petites pour qu'on les sente, augmenter
  l'amplification, en gardant le contrôle (partie 8 du sprint, QUESTIONS #54).
- À chaque tour de testeurs : « Qu'avez-vous voulu faire sans pouvoir le
  faire ? Quand avez-vous eu l'impression que votre action ne changeait rien ? »
  Corriger ces moments-là en premier.

**2. Construire l'Europe : les votes sont trop faciles.** Une mesure aberrante,
refusée, passe presque automatiquement si on attend un an ou si on la
redemande. Et (QUESTIONS #55) une réforme à 0 % seule passe à 72 % dans un
traité.
- Fini les relances gratuites : un vote raté coûte du soutien, et on ne revote
  que si quelque chose a vraiment changé (une concession, une dérogation, une
  crise, un soutien qui a monté). Sinon, attendre plusieurs années.
- Une mesure aberrante reste refusée tant que le soutien n'a pas vraiment bougé.
- Un traité est plus dur à faire passer qu'une loi : chaque gouvernement dit
  d'abord oui au Conseil, puis son parlement ou son peuple ratifie.
- Les chances affichées correspondent à ce qui arrive vraiment. Si des votes
  historiques échouent ensuite, chercher ce qui manque dans le modèle du
  soutien, sans tordre de coefficient, et le noter.

**3. L'interface : continuer jusqu'à 9 sur 10, à l'unanimité.** Bien, mais un
peu agressive, et un peu jouet.
- Proposer d'autres variantes à comparer : au moins deux versions plus calmes et
  plus haut de gamme du style actuel, et une direction vraiment différente.
  Publier une page de comparaison et notifier le joueur ; en attendant son
  choix, continuer avec le style actuel.
- Faire tourner des testeurs jusqu'à ce que tous notent au moins 9/10
  l'interface ET le sentiment de pouvoir agir. À chaque tour, des testeurs
  neufs (qui n'ont pas vu les versions précédentes), aux profils différents : un
  novice, un étudiant en économie, un joueur habitué aux jeux de stratégie, un
  designer exigeant. Écrire à l'avance ce que veut dire chaque note (9 = « je le
  recommanderais à mes amis et je continuerais à jouer »), leur demander d'être
  sévères, garder leurs mots exacts dans JOURNAL.md. Ne jamais rédiger leur
  consigne de façon à obtenir une bonne note.
- Quand les amis du joueur testent et contredisent les agents, ce sont les
  humains qui ont raison.

*(Le sprint interface, `docs/SPRINT-INTERFACE.md`, est terminé et déployé le
7 déc. ; ses règles d'écran et la direction D restent en vigueur.)*

### 2. LA CAMPAGNE « CONSTRUIRE L'EUROPE » (5 déc. 2026)

Voir `docs/CAMPAGNE-EUROPE.md`, à implémenter dans l'ordre de sa partie 9.
Il remplace le parcours de `docs/STORYBOARD-EURO.md` ; les quatre règles
d'écran de ce storyboard restent en vigueur.

## CE QUE JE VEUX, EN UNE PHRASE

Un **jeu de stratégie** que j'ai **envie** de jouer : éducatif ET fun. Si je
joue en stratège, les résultats doivent être **époustouflants** ; si je fais
une erreur stratégique, elle doit me **casser**, et je dois le sentir. La
zone euro en est le projet phare.

---

## LES ÉCHÉANCES

- **Si possible**, une première version jouable et déployée du mode zone
  euro vers le **14 décembre 2026**.
- **Au plus tard**, le tout complet et poli pour la **fin des vacances de
  Noël, début janvier 2027**. Après, il faut que ce soit prêt.

Mon budget d'utilisation est limité et peut s'épuiser plusieurs jours. Les
bornes de durée des phases 1 et 2 sont là pour que la zone euro ne soit
jamais sacrifiée : **si tu sens le budget s'épuiser, c'est la zone euro qui
doit être la plus avancée.**

---

## RÈGLES D'AUTONOMIE — elles priment sur tout le reste

1. **TU NE M'ATTENDS JAMAIS.** Une question de conception : tu la notes dans
   `docs/QUESTIONS.md` avec la réponse que tu appliques et comment la
   retourner, et tu continues. Je ne veux pas avoir à revenir devant mon
   ordinateur.

2. **TA MÉMOIRE, CE SONT LES FICHIERS.** Tes compactions vont effacer la
   conversation plusieurs fois. Donc, dès le début :
   - ajoute en tête de `CLAUDE.md` la ligne : « Avant toute chose, lis
     docs/REPRISE.md puis docs/BRIEF.md. » Je t'y autorise : `CLAUDE.md` est
     le seul fichier qui se recharge tout seul après une compaction.
   - tiens `docs/REPRISE.md` à jour en continu : phase en cours, étape
     suivante, ce qui bloque.
   - `docs/JOURNAL.md` : trois lignes par chantier — fait, mesuré, gêne encore.

3. **COMMIT** après chaque étape cohérente : tests, lint, contraste et
   hors-ligne au vert à chaque commit. Jamais de force push, jamais de
   réécriture d'historique, jamais de suppression de branche.
   Premier commit : ce fichier et la ligne ajoutée au `.gitignore`.

4. **FUSIONNE ET DÉPLOIE À LA FIN DE CHAQUE PHASE**, pour que je voie
   l'avancée sur mon téléphone. Le déploiement me demandera sans doute une
   approbation : je la donnerai depuis mon téléphone, et ça me sert de
   signal « nouvelle version à tester ».

5. **OUTILS.** Installe tous les paquets npm dont le PROJET a besoin, et
   utilise librement tes sous-agents pour les balayages longs. Tu peux
   chercher sur le web pour sourcer le contenu. Mais n'installe **aucun
   plugin ni serveur MCP** de toi-même : ils tournent hors du bac à sable
   avec mes droits. Si tu en veux un, écris dans `QUESTIONS.md` lequel et
   pourquoi.

6. **LES RÈGLES DU PROJET NE BOUGENT PAS** : 100 % statique, aucun appel
   réseau pendant le jeu, interface en anglais, pas de son, aucun chiffre
   écrit à la main quand le moteur peut le donner, aucune citation inventée
   d'une personne réelle, chiffres historiques sourcés.

7. **APRÈS CHAQUE PHASE** : l'épreuve des cinq premières minutes (phase 2)
   et une partie complète jouée par toi sur le site déployé.

---

## LES SOURCES

- **Mon polycopié sur la construction européenne** est dans
  **`docs/sources/zone-euro/La_construction_europeenne_V2026.pdf`** (50 pages,
  du vrai texte). C'est le cours de mon professeur pour le chapitre sur
  l'intégration européenne, en quatre parties : la construction du marché
  européen ; la construction monétaire (le cœur de ce qui nous intéresse :
  l'histoire jusqu'à l'euro et sa crise, l'intérêt d'une monnaie unique, la
  théorie des zones monétaires optimales, l'avenir de l'euro) ; l'Europe
  budgétaire et le policy-mix ; l'Europe sociale. **Lis-le en entier avant la
  phase 3.** Le contenu du mode zone euro doit être aligné dessus : ses
  auteurs, ses exemples, ses accents, la façon dont il construit les débats.
  C'est sur ça que je serai interrogé.
- **Sa question centrale est exactement la mécanique du mode** : l'intégration
  rend-elle les politiques économiques plus efficaces grâce à la
  coordination, ou les bride-t-elle en retirant de la souveraineté aux
  États ? Le jeu ne répond pas à ma place — il me fait répondre en jouant.
- **Le programme officiel** : télécharge le programme d'ESH de la voie ECG,
  première ET deuxième année, et range-le dans `docs/sources/programme/`.
  C'est la carte de tout le reste.
- **Ce dossier `docs/sources/` n'est JAMAIS committé** — il est dans le
  `.gitignore`, et le dépôt est public.
- **Le jeu ne reprend jamais le texte des polys.** Il utilise leurs idées et
  leurs références, réécrites avec tes mots. Aucune phrase des polys ne doit
  se retrouver dans le code, la documentation ou un commit.
- Si le dossier des polys est vide quand tu en as besoin, avance sur la
  mécanique avec ce qui suit, note-le dans `QUESTIONS.md`, et réaligne le
  contenu dès que les fichiers y sont.

---

## PHASE 0 — LA REPRISE : TU PARS D'UNE SESSION VIDE

Tu ne te souviens de rien. Avant de toucher une ligne de code, reconstruis
l'image complète du projet. Lis, dans l'ordre :

- `CLAUDE.md` et `MANDATE_MASTER_BUILD_PROMPT.md` (le cahier des charges
  d'origine) ;
- `docs/REPRISE.md`, `docs/JOURNAL.md`, `docs/QUESTIONS.md`,
  `docs/DIRECTION.md`, `docs/BALANCE.md`, `docs/SCENARIOS.md`,
  `docs/SURVIVAL.md`, `docs/EVENTS.md` ;
- `git log` sur au moins les cinquante derniers commits ;
- puis parcours `src/` pour relier tout ça au code.

Écris en tête de `REPRISE.md` un résumé de dix lignes : ce que le jeu est,
ce qui marche, ce que mes testeurs lui reprochent, et ce que tu vas faire.

---

## PHASE 1 — LE MÉGA CHECK (trois jours au plus)

Ce jeu a été construit en trois mois, par morceaux, au début avec des
modèles moins forts que toi. Lis tout le code comme si tu arrivais sur le
projet, et passe-le aux sondes qui correspondent aux défauts que ce projet
produit **vraiment** :

- **Ce qui ne peut jamais se déclencher** (council_lost à 0 sur 60, les
  barrières d'événement fermées) : étends `reachable.test.ts` à TOUT —
  chaque événement, branche, conseiller, variante de texte, fin, succès.
- **Ce qui devient inerte en silence** (les classes qui n'émettaient rien,
  l'opt-out mort qui rapportait des événements sans conséquence).
- **Ce qui est écrit à la main au lieu d'être dérivé** (le seuil « 50 »
  inventé, les libellés 12/16/24).
- **Ce qui est mesuré au mauvais moment** (quiet() qui photographiait un
  ressort en vol, le contrefactuel qui dérivait).
- **Le trempage** : des milliers de parties, toutes institutions,
  difficultés et scénarios, jusqu'au bout. Aucune exception, aucun NaN,
  aucune chaîne vide, aucun « undefined » qui arrive à l'écran.
- **L'architecture** : dis-moi ce que tu restructurerais, et fais ce qui en
  vaut la peine — à comportement identique, prouvé par les tests et par la
  parité de trajectoire à graine égale.

Pour chaque défaut : corrige-le ET écris le contrôle qui l'aurait attrapé.
Liste tout dans `JOURNAL.md`, même le mineur. Au bout de trois jours, passe
à la suite même si tout n'est pas épuisé : note ce qui reste. Fusionne,
déploie.

---

## PHASE 2 — LES FONDATIONS : CLARTÉ, INTERFACE, DOPAMINE

Cette phase passe AVANT la zone euro, parce que le mode zone euro va être
construit dessus : il naîtra clair au lieu d'être refait après. Construis
ici un **système partagé**, puis applique-le aux modes existants.

### Le diagnostic

Tous mes testeurs disent « on ne comprend rien si on n'est pas économiste »
et surtout « on ne sait pas où aller ». J'ai montré le jeu à quelqu'un qui
**connaît** l'économie : perdu dès la première page. Donc ce n'est pas
l'économie qu'ils ne comprennent pas, c'est **le jeu** — ce qu'ils peuvent
faire, combien de décisions, quand ça s'arrête, sur quoi on est noté. Le jeu
explique l'économie et n'explique jamais lui-même. Et personne n'analyse
tout : quand il y a trop à lire, c'est juste chiant.

**La ligne de partage** : prendre les bonnes décisions, c'est le travail du
JOUEUR — ne le guide pas là-dessus. Savoir ce qu'il peut faire, ce qu'il
doit atteindre et où il doit aller, c'est NOTRE travail.

### Ce que je veux

a) **Complexité progressive, pas dévoilement progressif.** Le briefing et
   les panneaux repliables ne suffisent pas : replier derrière un clic ne
   marche pas, le joueur sait qu'il lui manque quelque chose. Le jeu doit
   être **réellement plus petit au début** : première réunion, UN chiffre
   (l'inflation), UN levier (le taux), UN objectif (2 %). Puis chaque élément
   arrive un par un, annoncé en une phrase qui dit pourquoi maintenant —
   l'emploi, puis l'arbitrage, puis les chocs, puis le pari, puis les
   conseillers. C'est l'ouverture de TOUTES les parties, pas un mode
   tutoriel. Donne-moi la courbe : éléments à l'écran aux réunions 1, 3, 6
   et 10.

b) **Beaucoup moins de texte.** Décomplexifie la quantité d'information.
   Le plafond de mots existe : baisse-le encore, et tout ce qui peut être
   montré au lieu d'écrit doit l'être.

c) **Une destination visible en permanence.** Pour chaque cible, une jauge
   avec une ZONE D'ARRIVÉE marquée, et mon curseur dedans ou dehors. Une
   barre de distance n'est pas une destination.

d) **De gros récapitulatifs.** Après chaque décision, un récap court et
   frappant de ce que la décision précédente a produit — le contrefactuel
   transformé en moment, un gros chiffre et une ligne. À la fin de chaque
   grande période et de chaque partie, un **gros récap** : ce qui s'est
   passé, ce que mes choix ont donné, mon score, et la leçon en une ligne
   avec la théorie nommée. Et quand je reprends une partie sauvegardée, un
   récap de là où j'en étais.

e) **Le jeu doit me féliciter.** Les alarmes se déclenchent pour les crises,
   rien ne se déclenche quand ça va bien : on n'a jamais la sensation de
   gagner. Marque les franchissements (l'inflation repasse sous un seuil,
   une jauge entre dans sa zone), les séries (trois réunions d'affilée où
   l'inflation recule), et fais monter le score engrangé à l'écran à chaque
   réunion. Réservé aux vrais moments, plafonné, et ça marque un changement,
   jamais un état. C'est ça, la dopamine qui manque.

f) **L'interface ne va toujours pas** : pas claire, pas assez attirante.
   Refais-la sur ces principes, en gardant la direction terminal de marché
   qui fonctionne, et décide toi-même du reste.

g) **L'épreuve des cinq premières minutes** : un parcours scripté de joueur
   neuf qui capture DANS L'ORDRE chaque écran vu, de l'arrivée sur le site
   jusqu'à la troisième décision, avec pour chacun une ligne : « est-ce que
   cet écran dit au joueur ce qu'il peut faire et ce qu'il doit faire
   maintenant ? ». Dans une page que je regarde en trente secondes. C'est
   devenu le contrôle qui compte.

Borne : trois jours pour le système partagé et son application à l'écran de
réunion. Le reste des écrans peut suivre en phase 4. Fusionne, déploie.

---

## PHASE 2bis — CORRECTIONS DU JOUEUR (4 déc. 2026, PRIORITAIRES sur la phase 3)

Décisions du joueur après avoir joué la version déployée (BCE, moyen, fictif).
Elles priment sur la phase 2 là où elles la contredisent, et la campagne zone
euro les hérite. Ne pas les rediscuter.

1. **Une seule porte d'entrée, deux grands choix.** Aujourd'hui le mandat
   (`/play/setup`) et la zone euro (`/campaign`) sont deux endroits séparés,
   et la zone euro n'est qu'un lien souligné que le joueur n'a pas trouvé.
   La page d'accueil propose deux grands choix, au même niveau : **tenir un
   mandat** (Fed ou BCE, historique ou fictif) ou **construire la zone euro**
   (la campagne ou le bac à sable) — puis la difficulté, avec la même échelle
   pour les deux. Les deux modes restent distincts en dessous ; seule
   l'entrée est commune.
2. **Tous les outils dès la première réunion.** La complexité progressive
   (l'ouverture qui distribue les instruments réunion par réunion) est
   abandonnée : huit réunions avec le seul taux face à une inflation surtout
   énergétique, puis tout d'un coup, c'est l'ennui puis la noyade. On garde
   les jauges avec zone d'arrivée, les récaps et les félicitations.
3. **La difficulté, c'est l'information et l'accompagnement — plus les
   outils.** L'écart entre la vraie économie et les chiffres publiés devient
   le curseur :
   - FACILE = un vrai tutoriel : un conseiller dit tout ce qu'il faut faire à
     chaque réunion ; l'appliquer à la lettre fait gagner. Test : un joueur
     automatique qui suit le conseiller gagne 100 % des mandats faciles.
   - MOYEN = information omnisciente : la vraie économie en temps réel, sans
     bruit, sans retard de publication, sans révision. Bien jouer fait
     gagner. Test : la stratégie compétente tient la grande majorité des
     mandats moyens.
   - DIFFICILE = l'information avec les complexités du réel : bruit,
     retards, révisions, publications manquantes.
   Les états de départ par difficulté restent tels que décidés.
4. **Des résumés qui se déroulent.** Chaque grand sujet (prix, chômage,
   croissance, marchés, le reste) est un bloc résumé avec ses chiffres clés ;
   un petit onglet déroule le détail. Par défaut la page ne montre que les
   résumés. Interface épurée.
5. **Le délai de réaction selon la difficulté.** Délai réaliste seulement en
   difficile ; en facile et moyen un délai très court mais pas nul (sinon
   c'est un thermostat). Dans tous les modes, une réaction immédiate et
   visible à chaque décision (marchés dans la seconde, projection qui se
   plie). Nommer la leçon quand le délai mord en difficile : les délais
   longs et variables de Friedman.
6. **Difficile oui, impuissant jamais.** Toute situation dure vient avec
   quelque chose à faire, même imparfait. Un vrai choix à chaque réunion :
   monter fort fait baisser l'inflation plus vite mais coûte des emplois, et
   c'est le joueur qui choisit le rythme.
7. **La révocation du jeu compétent vers la réunion 11 en BCE moyen doit
   disparaître** avec l'information omnisciente ; la mesurer et donner le
   chiffre.
8. **Puis la campagne zone euro avec ces règles** : chaque institution
   arrive comme la réponse à une crise qu'on vient de vivre (c'est
   l'histoire, pas un outil caché), et la même échelle de difficulté s'y
   applique.

Avant de déployer : l'épreuve des cinq premières minutes ET une partie
complète en BCE moyen fictif, jouée en regardant les captures.

---

## PHASE 3 — LA ZONE EURO : LE PROJET PHARE

Le côté BCE devient en même temps un vrai outil pour comprendre la zone
euro : ses enjeux, ses dynamiques, ses théories. **La Fed reste un jeu de
banque centrale pur ; c'est la BCE qu'on agrandit.** Ce mode est construit
sur les fondations de la phase 2.

### A) Un jeu de stratégie temporel : CONSTRUIRE SA ZONE EURO

Au lieu de décider d'un taux, je décide de **l'architecture** de la zone
euro, à travers le temps, et je vois ce qu'elle produit économiquement.

**Une campagne qui suit la vraie histoire.** C'est le point de conception le
plus important de ce mode, parce qu'il fait d'une seule mécanique la
progressivité, le programme et l'histoire :

- **Le prologue : du plan Werner au SME, et la crise de 1992-1993.** Le
  serpent monétaire, puis des changes fixes mais ajustables avec des
  capitaux libres : le triangle d'incompatibilité de Mundell mord, et je
  découvre POURQUOI le rapport Delors puis Maastricht ont choisi de fusionner
  les monnaies.
- **1999 : l'architecture nue de Maastricht** — un taux unique, des règles
  budgétaires, la clause de non-renflouement, et aucun outil de crise.
- **Puis les époques défilent** — les années de divergence, 2008, la crise
  des dettes souveraines de 2010-2012, 2020, 2022. À chaque époque, je
  choisis quelle institution créer (ou pas), sous contrainte politique, et la
  crise suivante la met à l'épreuve. Le joueur découvre d'abord ce que subit
  une union **sans** outils, puis il les ajoute un par un. C'est la théorie
  des zones monétaires optimales, vécue dans l'ordre.
- **Qui entre dans l'euro.** Les admissions sont des décisions : faire entrer
  la Grèce en 2001, ouvrir aux pays de l'Est. Admettre un pays mal préparé
  doit se payer plus tard — la théorie des zones monétaires optimales
  appliquée à un choix concret.
- **L'échec peut aller jusqu'à l'éclatement.** Une architecture trop fragile
  peut voir un pays sortir, ou l'union se briser. Modélise le coût d'une
  sortie comme mon poly le discute : c'est le prix maximal d'une mauvaise
  stratégie.
- **À chaque crise, le contrefactuel** compare à ce qui s'est réellement
  passé : « avec votre budget fédéral, le chômage espagnol aurait culminé à
  X au lieu de Y ». La machinerie existe déjà.
- **À la fin de chaque époque, le gros récap** de la phase 2 : ce que mon
  architecture a fait pendant la crise, comparé à l'histoire.

**Les leviers, tous tirés du réel** :
- un **budget fédéral**, et sa taille ;
- une **dette commune** (euro-obligations, ou le modèle NextGenerationEU) ;
- l'**union bancaire complète**, avec l'assurance européenne des dépôts ;
- des **règles budgétaires** strictes ou souples ;
- un **prêteur en dernier ressort** pour les États (OMT, TPI) ;
- une **assurance chômage européenne** (SURE comme précédent) ;
- la **mobilité du travail** ;
- les **fonds structurels** et la politique de convergence (le FEDER) ;
- un **salaire minimum européen**, si tu le juges jouable — mon poly le
  discute avec la question de l'harmonisation sociale « par le bas ».

**Les résultats sont économiques, la souveraineté est le prix.** Chaque
levier a des effets que le moteur calcule — absorption des chocs
asymétriques, spreads, divergence, croissance, aléa moral — et un coût de
souveraineté : capital politique, résistance des blocs de pays membres,
unanimité, risque de ratification. La souveraineté n'est pas un résultat
flou : c'est la contrainte qui m'empêche de tout pousser au maximum. Le
cadre de mon poly est l'échelle de Balassa : l'Europe a franchi l'union
économique et monétaire, et chaque levier que je pousse la rapproche de
l'union politique — c'est là que la souveraineté coûte le plus cher. Le
trilemme de Rodrik aide à le formaliser.

**Ensuite, le bac à sable** : je construis librement l'architecture que je
veux, et je **rejoue une vraie crise avec ma zone euro** — le scénario
2010-2012 existe déjà.

**Le policy-mix : là où les deux moitiés du côté BCE se rejoignent.** Mon
poly a toute une partie sur le policy-mix européen et IS-LM-BP dans le cadre
de l'euro : une seule politique monétaire face à vingt politiques
budgétaires nationales. C'est le pont entre le jeu des taux qui existe déjà
et le mode construction : mes choix d'architecture budgétaire changent ce
que le taux de la BCE peut faire, et inversement. Fais-le vivre : une
coordination budgétaire faible doit rendre la politique monétaire moins
efficace dans les pays qui en ont le plus besoin, et je dois le voir.

### B) La profondeur stratégique — c'est ce qui me donnera envie d'y jouer

J'adore les jeux de stratégie. Donc :

- **Le stratège doit être récompensé de façon spectaculaire, l'erreur
  stratégique doit faire mal.** Pas un écart de 0,93 contre 0,96 : une
  bonne architecture traverse 2010 presque sans dommage, une mauvaise
  laisse l'Espagne à 25 % de chômage et fait éclater l'union. Je dois le
  SENTIR, dans le récap comme pendant la crise.
- **Mesure-le** : sur les mêmes chocs, l'écart entre une stratégie experte,
  une stratégie naïve et une stratégie mauvaise doit être énorme et visible.
  Donne-moi les trois chiffres.
- **Plusieurs stratégies gagnantes, aucune dominante.** Voir la neutralité
  ci-dessous : c'est la même règle vue du côté du jeu.
- **Des choix qui engagent** : une institution créée en 2010 change ce qui
  est possible en 2020. L'ordre de mes choix doit compter.

### C) Les théories — enseignées par le JEU, pas par du texte

Chaque idée doit se **vivre** dans une partie, puis être nommée.

**D'abord le socle de mon poly** — c'est celui-là qui compte pour le
concours :

- **La zone monétaire optimale** : Mundell (1961, mobilité du travail),
  McKinnon (1963, ouverture), Kenen (1969, diversification et transferts
  budgétaires).
- **Les chocs asymétriques mesurés** : Bayoumi et Eichengreen, qui comparent
  l'Europe aux régions américaines.
- **Le débat sur l'endogénéité** : Frankel et Rose (l'intégration synchronise
  les cycles) contre Krugman (elle spécialise et multiplie les chocs
  asymétriques).
- **Les principes de la nouvelle économie classique** derrière la BCE :
  indépendance, règles, crédibilité (Kydland et Prescott, Lucas) — déjà au
  cœur du jeu, à relier explicitement.
- **Le policy-mix et IS-LM-BP** dans le cadre européen.
- **L'histoire** : du plan Werner au rapport Delors, du SME à l'euro et à sa
  crise.
- **Les règles budgétaires** : Maastricht et les réformes d'après la crise.
- **Les institutions de crise** : MES, union bancaire (et l'assurance des
  dépôts qui manque toujours), OMT, TPI.
- **L'avenir de l'euro** : les déséquilibres, le coût d'une sortie, les
  solutions alternatives.
- **NextGenerationEU**, et l'Europe sociale : mobilité du travail, assurance
  chômage européenne, salaire minimum européen, rapport Draghi.

**Ensuite, en complément, plus discrets** — légitimes mais absents de mon
poly : la critique de Walters (le même taux nominal donne des taux réels plus
bas là où l'inflation est la plus forte), la fragilité d'une union monétaire
selon De Grauwe (et pourquoi l'OMT de 2012 a suffi), la boucle diabolique
entre banques et États, la dévaluation interne comme seul ajustement
possible.

**La première partie de mon poly** — le marché européen, la PAC, Airbus, la
concurrence — sert de contexte et de lexique, pas de mécanique : n'en fais
pas un jeu, sauf si un lien s'impose naturellement.

Tout doit être **sourcé** et tenir tel quel devant un correcteur : je
réviserai dessus. Pas de thèses ultra-niche. Et rappel : les idées du poly,
jamais son texte.

### D) Les renvois à tout le programme

La zone euro est le plus important, mais pas le seul. Le jeu doit faire des
**renvois croisés** au programme — deuxième année surtout, première année
aussi — là où ils se vivent naturellement :

- **La monnaie** (première année) : ses fonctions, la création monétaire,
  la théorie quantitative et le monétarisme — déjà présents dans la
  mécanique d'inflation, à nommer.
- **Le système monétaire international** : l'étalon-or (le scénario 1929
  l'a déjà, avec la hausse de taux d'octobre 1931), Bretton Woods et le
  **dilemme de Triffin** (le scénario 1972-74 tombe juste après la fin de la
  convertibilité du dollar en 1971), les changes flottants.
- **Le triangle d'incompatibilité de Mundell** : le prologue SME de la
  campagne, et 1931.
- **Les crises de change** : 1992-1993.
- Et tout ce que le programme officiel liste et que le jeu peut faire vivre.

Livre `docs/PROGRAMME.md` : une table concept → année (1re ou 2e) → où il
se vit dans le jeu → comment il y est nommé. Elle me servira aussi de carte
de révision.

### E) Les conseillers et la neutralité

**Les conseillers débattent** de chaque levier : un fédéraliste, un
ordolibéral (clause de non-renflouement, aléa moral, règles), De Grauwe (il
faut un prêteur en dernier ressort), Krugman (la spécialisation multiplie
les chocs). Deux ou trois par décision, par désaccord maximal. Seule
citation réelle autorisée : « whatever it takes » (Draghi, juillet 2012).
Les autres mots, jamais dans la bouche d'une personne réelle.

**Neutralité — et c'est aussi une règle de game design.** Ces questions sont
politiquement disputées. Le moteur doit modéliser **à la fois** le bénéfice
d'assurance des transferts **et** leur coût d'aléa moral, pour que « tout
fédéral » ne soit jamais trivialement optimal. Une stratégie dominante,
c'est à la fois de la propagande et un mauvais jeu. Je veux comprendre
l'arbitrage, pas qu'on me le tranche. Mesure-le : aucune architecture ne
doit dominer toutes les autres sur tous les chocs.

Fusionne et déploie la première version jouable dès qu'elle tient debout,
même incomplète : je veux la voir le plus tôt possible.

---

## PHASE 4 — PROPAGER ET POLIR

Applique les fondations de la phase 2 à tous les écrans qui ne les ont pas
encore, Fed comprise. Repasse l'épreuve des cinq premières minutes sur
chaque mode. Polis la zone euro jusqu'à l'échéance de janvier. Fusionne,
déploie.

---

## PHASE 5 — TES PROPRES IDÉES, ENSUITE SANS FIN

Relis tous mes retours : `JOURNAL.md`, `QUESTIONS.md`, `DIRECTION.md`, et ce
fichier. Mes reproches constants : trop technique, pas clair, on ne sait pas
où aller, trop de texte, pas assez de dopamine, pas assez dynamique,
interface pas assez attirante. Trouve toi-même ce qui les règle, mets-le en
place, mesure, recommence. Zone euro d'abord, puis la Fed. Ce que tu ajoutes
va dans `JOURNAL.md` avec pourquoi, et chaque grand changement de direction
dans `QUESTIONS.md`.

Quand une phase est finie, passe à la suivante sans me demander. Quand la
phase 5 n'a plus d'idée qui vaille, relance l'épreuve des cinq premières
minutes et repars de ce qu'elle montre.
