# Style PionPote — les règles de design

Ce fichier fixe le look de l'appli pour que chaque nouvelle étape (explications, chat, quiz…)
ressemble au reste. Les valeurs sont dans `src/app/globals.css` : **toujours utiliser les variables,
jamais écrire une couleur ou une taille à la main.**

## L'esprit
Un carnet de croquis : papier beige à petits points, écriture au feutre pour le logo et les titres,
traits fins, couleurs franches mais peu nombreuses. Simple et « fait main ».
**À éviter** (l'utilisateur trouve que ça « fait IA ») : émojis dans l'interface, ombres dures décalées,
étiquettes/badges, contours épais partout, effets empilés.
Pensé d'abord pour l'iPhone (une colonne, gros boutons), puis l'ordinateur (2 colonnes dès 900 px).

## Couleurs (chacune a UN sens)
| Variable | Sens |
|---|---|
| `--green` / `--green-soft` | bon coup, action principale (comme la flèche verte) |
| `--red` / `--red-soft` | pièce en danger, gaffe (comme les cases rouges) |
| `--orange` | menace de l'adversaire (flèche orange) |
| `--yellow` | surlignage des cases pendant l'animation d'un coup, focus clavier |
| `--blue-soft` | Pote qui réfléchit |
| `--bg`, `--card`, `--text`, `--muted`, `--ink` | papier, cartes, texte, texte discret, encre |

Le mode sombre est géré automatiquement par les mêmes variables : ne pas le coder composant par composant.

## Logo
Version « feutre » : « PionPote » écrit au marqueur (police **Yusei Magic**, `var(--font-feutre)`),
légèrement penché, souligné d'un coup de feutre vert, avec Pote content au-dessus du « e ».
Le filtre SVG `#trait-main` fait trembler un peu le trait, comme à la main.
Pas d'étiquette, pas de contour, pas d'ombre sur le logo : l'utilisateur trouvait que ça « faisait IA ».

## Typo
- Logo et titres de section : police feutre **Yusei Magic** (`var(--font-feutre)`), classe `.titre`.
- Texte : police du système, 15–16 px, interligne 1.4. Astuces et aides : 13–14 px, couleur `--muted`.
- Coups d'échecs (e4, Cf3) : gras, 20 px.
- La police manga **Bangers** sert uniquement aux onomatopées des animations (BAM !, ÉCHEC !).

## Espacements et formes
- Espacements : seulement `--s1` (4) `--s2` (8) `--s3` (12) `--s4` (16) `--s5` (24).
- Bordure : `var(--line)` (1,5 px). **Pas d'ombre.**
- Arrondis : `--radius` (12 px) pour les cartes, `--radius-sm` (10 px) pour les boutons.

## Composants à réutiliser
- `.btn` bouton normal (trait fin, fond transparent), `.btn btn-main` action principale verte
  (une seule par écran), `.btn btn-petit` petit bouton rond (« voir »). Hauteur mini 44 px.
- Pas d'émoji dans les boutons ni les titres : des mots simples.
- `.card` : cadre au trait fin pour regrouper un bloc (résultats, corriger la position…).
- Choix sélectionné (« Qui joue ? ») : rempli à l'encre (fond `--text`, texte `--bg`).
- Bulle de Pote : couleur selon l'humeur (vert content, rouge paniqué, bleu pensif, blanc neutre).
  Pote parle **toujours** juste au-dessus du plateau sur téléphone.
- Son : petite icône haut-parleur au trait de feutre sous la bulle de Pote (pas de texte, pas d'émoji).
  Elle coupe TOUT le son de l'appli (« toc toc » de Pote + bruitages du plateau), allumé par défaut ;
  même réglage que « Allumés / Coupés » dans Réglages.
  Coupé = gris avec une croix, allumé = à l'encre avec deux ondes. Zone à toucher de 44 px.

## Ordre de l'écran sur téléphone
Photo → Pote → plateau (+ « Annuler le coup ») → « Qui joue ? » ou « Aux Blancs de jouer » + Analyser → la partie (liste des coups) → résultats → chat avec Pote → corriger la position.
(Réglé avec `order` dans `BoardEditor.module.css`.)

## Chat avec Pote
Carte `.card` « Pose une question à Pote » sous les résultats. Questions du joueur à droite (trait fin),
réponses de Pote à gauche avec sa petite tête (`PoteIcon`) et une bulle de la couleur de son humeur.
Questions toutes prêtes en `.btn btn-petit`, champ texte en 16 px (sinon l'iPhone zoome).
Le chat repart à zéro à chaque nouvelle position.

## Exercices (page /exercices)
Même style que l'accueil : en haut le petit logo feutre (composant `Logo` avec `petit`, il ramène au plateau),
le titre « Exercices » au feutre et une petite phrase. Sur l'accueil, une carte `.card` avec Pote pensif mène aux exercices.
Le niveau a une barre « au feutre » (composant `TraitFeutre` : même trait ondulé que le logo, gris puis vert).
Objectif du jour (composant `ObjectifJour`, calculs dans `src/lib/objectifs.ts`) : carte `.card` sous les boutons,
« 2 sur 3 exercices réussis » + `TraitFeutre`, 7 petits ronds tracés au feutre pour la semaine (verts = objectif atteint,
aujourd'hui en gras), série et record, choix 3 / 5 / 10 en `.btn-petit`. Sur l'accueil, la carte Exercices
(`CarteExercices`) rappelle l'objectif du jour avec la même barre.

## Défi chrono (page /exercices/defi)
Carte `.card` « Défi chrono » en haut de la page Exercices. Pendant le défi : minuteur rond au feutre (composant
`Minuteur`, vert puis orange les 10 dernières secondes), score en gros chiffre feutre, petits ronds feutre
(vert = trouvé, rouge = raté), Pote en phrases très courtes, boutons « Passer » / « Arrêter ».
Fin : carte « Ton score » (chiffre vert), record, « Rejouer » en `.btn-main`. Ordre sur téléphone : type d'exercice (petits boutons `.btn-petit`,
le choix en cours rempli à l'encre) → consigne en `.titre` → Pote → plateau → « Indice » / « Voir la solution »
(ou « Exercice suivant » en `.btn-main` une fois fini) → carte `.card` « Ton niveau ».
Pote : pensif pendant l'exercice, paniqué sur un mauvais coup (sans « Toc toc »), content quand c'est réussi.
L'indice surligne la pièce à jouer en jaune.

## Mes exercices (page /exercices/perso)
Carte `.card` « Mes exercices » (Pote pensif) sous « Défi chrono » en haut de la page Exercices.
Accueil : Pote, puis trois `.card` : « Tes erreurs à rejouer » (nombre de positions, « Rejouer mes erreurs » en `.btn-main`),
« Tes points faibles » (3 au plus : nom en gras, phrase en `--muted`, « S'entraîner » en `.btn-petit` qui ouvre
`/exercices?point=…` avec un choix « Pour toi : … » rempli à l'encre), « Chercher dans mes parties » (pseudo Chess.com
facultatif, `TraitFeutre` pendant que Stockfish revoit les parties). Puis l'objectif du jour.
Jeu : consigne « Trouve mieux que dans ta partie » en `.titre` + ligne `--muted` (adversaire, date, coup, position N sur M)
→ Pote (il rappelle le coup joué dans la partie) → plateau → « Indice » / « Voir la solution » (flèche verte),
puis « Position suivante » en `.btn-main` et « Pote, explique-moi ma faute ».

## Pion Bots (page /bots)
Adversaires originaux (esprit « avatar simple et sympathique », aucun élément repris d'un jeu existant) :
même forme de pion que Pote, tête en bois clair, cheveux et corps de couleur (variables `--bot-…` et `--cheveu-…`
de `globals.css`, réservées au dessin des bots). Chaque bot a une coiffure, des yeux, un accessoire, et 4 humeurs
(neutre, content, surpris, triste). Liste : une `.card` par bot (dessin, nom au feutre, niveau en 6 petits ronds
au feutre, description en `--muted`, « Battu N fois » en vert). Partie : le bot et sa bulle blanche au-dessus du
plateau, « Annuler mon coup » / « Abandonner », carte de fin avec « Rejouer » en `.btn-main`.

## Bilan de partie (page /bilan)
Sur l'accueil, la PREMIÈRE carte est « Le bilan de tes parties Chess.com, gratuit » : trait vert (au lieu de l'encre),
Pote content, texte à l'encre, faux bouton `.btn-petit` vert « Voir mon bilan gratuit », et en tout petit
« PionPote n'est pas lié à Chess.com » (pas de logo Chess.com, pas de comparaison de prix).
Inspiré des fonctions des sites d'échecs (revoir une partie coup par coup), mais au style PionPote.
Choix de la partie : trois `.card` (« Tes parties Chess.com » avec le champ pseudo + « Voir mes parties » en `.btn-main`,
« Tes parties contre les Pion Bots », « Coller une partie » repliable). Chaque partie : « contre <nom> », couleur, cadence, date,
et le résultat au feutre (vert gagné, rouge perdu, gris nul). Pendant l'analyse : Pote pensif + `TraitFeutre` qui avance.
Bilan, ordre sur téléphone : Pote (bulle de son humeur) → plateau (dernier coup en jaune, annonce `AnnonceCoup`,
flèche verte avec « Meilleur coup ») → barre d'évaluation horizontale (clair = Blancs, foncé = Noirs, chiffre dedans)
→ « ‹ Précédent » / « Suivant › » (`.btn-main`) → « Meilleur coup » / « Pote, explique-moi » → « Ma prochaine erreur »
→ petits boutons Début, Fin, « Voix de Pote » → courbe de la partie (même couleurs que la barre, ronds rouges/orange
sur tes erreurs, curseur vert, on la touche pour y aller) → `.card` « La partie » (coups en gras, symbole !! ! ?! ? ??
en couleur, coup en cours rempli à l'encre) → `.card` « Ton bilan » (tableau Toi / adversaire).
La voix de Pote est coupée par défaut. Sous « Voix de Pote », une ligne `--muted` dit quelle voix parle (lien « Changer de voix »
vers les Réglages) et propose de télécharger la voix choisie (`.btn-petit` + `TraitFeutre`).

## Réglages (page /reglages) : thèmes du plateau et bruitages
Lien « Réglages » en bas de chaque page. Carte « Couleurs du plateau » : 6 thèmes (`src/lib/themes.ts` : Bois par défaut,
Vert, Bleu, Marron, Ardoise, Lavande), un bouton par thème avec un petit damier 2 x 2 et le nom (le choix en cours rempli
à l'encre), puis un plateau d'aperçu. Tous les plateaux prennent les couleurs via `useCouleursPlateau()` : ne plus écrire
de couleur de case à la main. Les couleurs des cases sont la seule exception à « toujours utiliser les variables ».
Carte « Bruitages » : Allumés / Coupés (allumés par défaut, même réglage que le haut-parleur de Pote) et petits boutons pour écouter chaque bruit.
Carte « Voix de Pote » : une ligne par voix (nom en gras, description et taille en `--muted`, « Écouter » ou « Télécharger »,
« Choisir » rempli à l'encre quand c'est la voix choisie, barre `TraitFeutre` pendant le téléchargement, lien « Effacer du téléphone »).
Voix Piper libres : Tom et Gilles (homme), Siwis (femme), plus « Voix de l'iPhone ». Par défaut : Tom.
Bruitages fabriqués en Web Audio (`src/lib/bruitages.ts`, aucun fichier son) : coup, prise, échec, roque, promotion,
fin de partie, exercice réussi / raté. Le haut-parleur sous la bulle de Pote coupe à la fois ces bruitages et son « toc toc ».

## Animations
Style manga **au trait de feutre** (traits de vitesse dessinés, BAM !, secousse) seulement pour montrer un coup :
- « Voir » un coup proposé : version complète (la pièce glisse en 0,4 s, puis l'impact).
- Pendant la partie, après chaque vrai coup : version rapide (traînée + petits traits d'atterrissage ;
  mot et éclair seulement pour prise, échec, mat, roque, promotion).
- Onomatopées : contour d'encre, **sans ombre**.

Annonce de la qualité d'un coup (composant `AnnonceCoup`, calcul dans `src/lib/qualite.ts`) : après un coup notable,
le mot est écrit au feutre (Yusei Magic, penché, contour couleur papier, **sans ombre**) et souligné d'un trait de feutre,
avec le symbole d'échecs (!!, !, ?!, ?, ??) dans un rond tracé à la main près de la pièce. Couleurs :
vert = « Coup brillant ! » / « Excellent ! », orange = « Imprécision », rouge = « Erreur » / « Gaffe ! ».
Les coups normaux et les mats (déjà annoncés en grand) n'ont pas d'annonce. Le symbole reste dans la liste des coups.
Contre un Pion Bot : seulement ses gaffes, erreurs et coups brillants, avec son nom sous le mot.

Pote est le seul autre élément animé : il saute (content), tremble (paniqué), cligne des yeux (calme),
et **réfléchit** : il scrute le plateau pendant le calcul de Stockfish, puis lève les yeux avec des
bulles de pensée pendant qu'on attend l'explication (prop `reflexion` de `Pote`, trois petits points dans la bulle).
Toujours respecter `prefers-reduced-motion` (tout s'arrête, le texte reste). Pas d'autre animation décorative.

## Pièges iPhone
- Dans les textes, mettre une espace insécable (`\u00a0`) avant ! ? : » et après « pour éviter un signe seul en début de ligne.
- Ajouter `︎` après un symbole d'échecs (♟) sinon l'iPhone l'affiche en émoji.
- Prévoir l'encoche : `env(safe-area-inset-…)` (déjà dans `.container`).
- Après un changement de style, augmenter `CACHE` dans `public/sw.js`.
