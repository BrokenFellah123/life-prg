# Life RPG – Document de conception

## Stats du personnage
- Force (musculation), Savoir (médecine), Sagesse (lecture), Stratégie (échecs rapide), Ravitaillement (alimentation, anciennement Vitalité). Chaque stat a sa page de détail.
- Personnalisation libre : pilosité (rasé, moustache courte/longue, barbe courte/longue), lunettes, couleur des baskets (blanches, noires, rouges, bleues).
- Animation : sur la Fiche, l'avatar fait un geste toutes les 20 s (pouce levé, clin d'œil, double biceps), sans son.
- Garde-robe : haut au choix (torse nu, 3 t-shirts, 3 pulls) et bas au choix (3 shorts, 3 pantalons).
- Avatar pixel art à 6 stades selon le niveau de Force : Novice (0), Apprenti (2), Athlète (5), Guerrier (10), Champion (15), Titan (20).

## Règles d'XP et de niveaux
- Niveau n d'une stat : coûte 100 × n XP (niveau 1 = 100 XP, niveau 2 = +200…). Départ au niveau 0.
- Niveau perso = somme des niveaux Force, Savoir, Sagesse, Stratégie ÷ 4 (arrondi vers le bas). Ravitaillement n'a pas de niveau : il a un tier C/B/A/S qui change l'allure de l'avatar.
- Force : 50 XP par séance terminée ; +5 XP par case « Course avant la séance » et « Course après la séance » (icône sentier), +10 XP si « Boisson protéinée après la séance » est cochée (gourde pixel) ; ces cases restent cochables après la séance ; maximum 70 XP par séance ; +10 XP à la 4e séance de la semaine (lundi→dimanche) ; +25 XP (provisoire) par record = charge plus lourde que la meilleure précédente avec toutes les séries réussies. Le premier passage sur un exercice fixe la référence, sans bonus.
- Saisie d'une séance : un bouton « Valider » par exercice (toutes les séries réussies) ou « Raté » (fait, reps incomplètes, ne compte pas pour un record).
- Charges : gérées par l'utilisateur. Chaque exercice est prérempli avec la dernière charge saisie, sans augmentation automatique.
- Savoir : 20 XP par bloc de 1 h 30 de révision (sans plafond ; avant le 01/12/2026 : 10 XP par bloc de 25 min, historique conservé) ; 20 XP par étape de cours (Lu, Appris, Quiz, Maîtrisé), cochables librement. Cours rangés dans des dossiers et sous-dossiers (créer, supprimer ; pas de déplacement, pas de bonus de dossier). +200 XP par examen réussi.
- Cabane : objets débloqués par niveau perso (niv. 1 : lit → suivi du sommeil en heures ; niv. 2 : bureau → journal libre, une page par jour, sans XP). Bien reposé : nuit de 7 h 30 à 10 h incluses → +10 XP par quête quotidienne validée ce jour-là (Force, Savoir, Sagesse, Stratégie ; max +40), sur l'attribut de la quête ; rien en dessous de 7 h 30 ni au-delà de 10 h, aucun malus ; actif seulement avec le lit posé et débloqué.
- Sagesse : 1 XP par page, +100 XP par livre fini.
- Stratégie : 10 XP par série de 10 puzzles ; quête quotidienne = 20 puzzles (2 cases, comme Savoir). Elo rapide affiché.
- Ravitaillement : pas d'XP. Note quotidienne C/B/A/S ; tier = moyenne des 30 derniers jours (jours sans note ignorés). Calories saisies pour info (plus d'objectif affiché), moyenne sur 30 jours. Poids du jour en kg (suivi seulement, sans XP) : dernier poids et évolution depuis la première pesée des 30 derniers jours.
- Aucune pénalité. Quête « Retour » : après 3 jours sans aucune action, l'XP du jour de reprise compte double.
- Récompenses : un objet de garde-robe par niveau perso, du 1 au 10. Ordre : casquette (1), bandeau (2), pantalon rayé (3), lunettes noires (4), chapeau (5), blouse de médecin (6), ceinture de champion (7), cape rouge (8), baskets dorées (9), couronne de roi (10). Estimation avec un usage régulier : niveau 1 en 1 semaine, niveau 5 vers 10 semaines, niveau 10 vers 7 à 8 mois.
- Quête du lendemain : une par jour, texte libre et stat au choix, écrite la veille ; +20 XP si elle est cochée le jour prévu, sans pénalité si elle est ratée.

## Types de quêtes
- Quotidiennes : séance (ou repos prévu), 3 × 1 h 30 de révision, 20 pages, 20 puzzles, note de Ravitaillement (+ kcal).
- 4 séances composées par Boss : Haut du corps A, Haut du corps B, Bas du corps A, Bas du corps B. Cycle proposé HA → BA → HB → BB (la prochaine suit la dernière faite), choix libre. Chaque exercice : nom, séries, reps et type (charge en kg, lesté, en secondes, ou simple = juste à valider). Un exercice ajouté reste dans la séance ; un nom déjà utilisé reprend son historique et sa dernière charge. Retrait par la croix rouge (historique et records gardés).

## Stack technique
- Appli web installable (PWA) : HTML, CSS et JavaScript sans framework ni étape de compilation.
- Données stockées sur l'appareil (localStorage) ; export/import d'une sauvegarde JSON.
- L'XP est recalculée à partir des actions enregistrées : changer une règle s'applique à tout l'historique.
- Fonctionne hors ligne (service worker). Hébergement prévu : GitHub Pages.
- Charte : style « Feu de camp » (fenêtres sombres et chaudes à bord orangé, police Pixelify Sans + Press Start 2P), pas de choix de thème. Deux onglets : Quêtes et Fiche ; Force, Cours, Sagesse, Stratégie et Ravitaillement s'ouvrent depuis la Fiche. Sons Pixel : quête A, onglet B, attribut B, niveau B.
- Icône : paysage de jour en pixel art (château au loin, rivière, vallée fleurie), « LIFE-RPG » et une épée sous le titre.
- Polices du thème Pixel : Press Start 2P pour les titres, VT323 pour les chiffres, police système pour les textes longs.

## Décisions prises
- 23.11.2026 : lancement du projet.
- 23.11.2026 : charte Pixel 16 bits choisie ; prototype v0.1 codé (règles ci-dessus).
- 23.11.2026 : v0.2 : XP pour les blocs de révision, garde-robe de l'avatar, validation d'un exercice en un geste. Appli en fichier unique sur le Mac (Documents › Life RPG), sans GitHub pour l'instant.
- 23.11.2026 : mise en ligne sur GitHub Pages (brokenfellah123.github.io/life-prg), installée sur iPhone depuis l'écran d'accueil.
- 23.11.2026 : v0.3 : récompenses de niveau 1 à 10, quête du lendemain (+20 XP).
- 23.11.2026 : v0.4 : dossiers de cours, étapes Lu / Appris / Quiz / Maîtrisé, choix du thème.
- 23.11.2026 : v0.5 : sons par thème (quête validée, changement d'onglet, attribut touché, montée de niveau). Choix : Pixel A/B/B/B, Échiquier A/B/A/B, Moniteur clinique (sons médicaux) A/A/B/B. Réglage Son activé / coupé ; muet si l'iPhone est en silencieux.
- 23.11.2026 : v0.6 : suppression de la progression automatique +2,5 kg ; dernière charge préremplie.
- 23.11.2026 : v0.7 : Vitalité renommée Ravitaillement, objectif 3500 kcal, XP par paliers 50/75/100 % (s'applique aussi aux jours passés).
- 23.11.2026 : v0.8 : moustache/barbe, lunettes, couleur des chaussures ; animation de l'avatar.
- 23.11.2026 : v0.9 : nouvelle icône paysage ; thèmes Échiquier et Moniteur clinique supprimés avec leurs sons et le sélecteur de thème. Seul Pixel 16 bits reste.
- 23.11.2026 : v1.0 : Ravitaillement sans XP (l'XP passée est retirée). Note quotidienne de qualité C/B/A/S ; tier = moyenne des 30 derniers jours (jours sans note ignorés), lettre la plus proche ; emojis S 🥩, A 🍗, B 🍝, C 🍔 (remplacés en v1.6). Moyenne des calories sur 30 jours (jours saisis). Niveau perso = somme Force, Savoir, Sagesse, Stratégie ÷ 4, affiché « NIV. n · X-tier ». Le tier change l'avatar : S grand sourire, torse bombé, éclats et saut plus haut ; A sourire ; B neutre (aussi sans note) ; C paupières lourdes, cernes, épaules tombantes, tête baissée, animation bâillement au lieu du clin d'œil et du biceps. La quête du lendemain ne peut plus viser Ravitaillement.
- 23.11.2026 : v1.1 : onglet Jour renommé Quêtes. Sections repliables (toucher le titre ouvre ou ferme, état mémorisé) : Quêtes quotidiennes (5, fixes chaque jour), Quête du lendemain, Quêtes principales, Quêtes secondaires. Boss crée lui-même ses quêtes principales et secondaires : texte, attribut (hors Ravitaillement) et XP de 1 à 100 (plafond).
- 24.11.2026 : v1.2 : interface Feu de camp choisie parmi 5 maquettes. Ciel en fond : aube 6h45-7h15, jour 7h15-17h45, crépuscule 17h45-18h15, nuit sinon. Bande de paysage en bas de Quêtes, différente chaque jour (graine = date) : biome (prairie, vallée fleurie, forêt, bois d'automne, col enneigé, lande), montagnes, parfois rivière, château du logo au loin, arbres, pierres, fleurs, feu de camp un jour sur deux ; le perso y est, avec une petite phrase selon l'heure et l'avancement. Fiche : demeure selon le niveau perso (0-1 cabane, 2-3 chalet, 4-5 maison de pierre, 6-7 manoir, 8-9 tour fortifiée, 10+ château, plus d'évolution après 10). La quête du lendemain affiche l'heure où elle a été écrite.
- 24.11.2026 : v1.2.1-1.2.2 : plus de flou ; ciel peint net dans la bande ; grand soleil en second plan (derrière les montagnes) qui se lève à l'aube, traverse le ciel et se couche au crépuscule, position mise à jour chaque minute ; lune la nuit. La bande bloque les touches (rien n'est cliqué à travers).
- 24.11.2026 : v1.2.3-1.2.5 : mise en page de la v1.2 conservée (liste au-dessus du paysage, ~70 % de l'écran), flou fin de 8 px, barre d'onglets en bois sombre, bulle à côté de la tête du perso, légende du lieu en bas de l'image, soleil et lune de même taille sur les deux onglets.
- 24.11.2026 : v1.2.6-1.2.8 : en-têtes fixes (Quêtes : titre, date, XP du jour ; Fiche : perso et garde-robe), seules les listes défilent et réagissent toujours au doigt ; page bloquée (plus de barre qui défile) ; flou juste au-dessus de la demeure ; onglet actif en bois clair avec liseré et petite main.
- 24.11.2026 : v1.2.9-1.3 : flou de Quêtes au niveau des montagnes (juste au-dessus de la bulle), curseur d'onglet cuivre doré, bois sous les onglets jusqu'en bas. Suppressions uniformisées : petite croix rouge dans le coin haut droit (dossiers, cours, examens, pages du jour, quêtes principales/secondaires, quête de demain) ; toute suppression ou action destructive passe par une fenêtre de confirmation de l'appli (Non en vert, Oui en rouge).
- 24.11.2026 : v1.4 : séances Force composées par Boss (Haut du corps A/B, Bas du corps A/B), ancien programme fixe et course de 10 min fixe retirés (historique conservé). Type d'exercice « simple » sans charge ni reps. Boisson protéinée +10 XP avec icône de gourde en pixel art.
- 24.11.2026 : v1.4.1 : la course devient deux cases bonus (avant / après la séance, +5 XP chacune, petit sentier en pixel art), comptées seulement pour les nouvelles séances (pas d'XP rétroactive sur l'ancienne course fixe). Correction : une séance de l'ancien programme restée en cours bloquait l'ajout d'exercices ; elle est maintenant terminée (si des séries sont cochées) ou effacée au chargement.
- 24.11.2026 : v1.5 : Ravitaillement : saisie du poids du jour (sans XP), dernier poids, évolution sur 30 jours, poids dans les 7 derniers jours. Objectif 3500 kcal et sa barre retirés : seulement qualité et total du jour.
- 24.11.2026 : v1.5.1 : encart « Cette semaine · Muscu n/4 » retiré de la Fiche, gardé seulement en bas de l'onglet Quêtes.
- 24.11.2026 : v1.5.2 : l'encart devient « Quête de la semaine » : Muscu n/4, du lundi 0h au dimanche 23h59 (heure locale), dates affichées, repart à 0 chaque lundi, sans pénalité.
- 24.11.2026 : v1.6 : emojis de nourriture remplacés par des icônes pixel art dessinées dans l'appli : C burger, B casse-croûte (pain, saucisson, fromage), A cuisse rôtie, S steak. Partout : Ravitaillement, Fiche, Quêtes.
- 24.11.2026 : v1.7 : fin de l'évolution cabane → château : la cabane reste une cabane dans son champ (jour/nuit). Toucher la cabane ouvre « Ta cabane » : pièce en rondins en pixel art (fenêtre qui suit l'heure), vide au départ. Mobilier débloqué par le niveau perso et ajouté avec « + Ajouter » : niveau 1 = Lit. Le lit débloque le suivi du sommeil : heures de la nuit dernière (demi-heures, virgule acceptée), moyenne sur 7 jours, historique de 14 jours, sans XP. Liste CABANE dans app.js pour les prochains objets.
- 24.11.2026 : v1.7.1 : un objet de la cabane n'est posé que si le niveau perso actuel l'autorise ; si le niveau redescend, il se reverrouille (cadenas, saisie du sommeil masquée) et revient tout seul avec son historique au niveau requis.
- 24.11.2026 : v1.7.6 : son d'entrée dans la cabane = premier « toudoum » d'une vraie porte en bois (Kenney, « RPG Audio », doorOpen_1, CC0), sans le grincement, une demi-octave plus aigu, léger rendu 16 bits, ~0,25 s, fichier sons/porte1.mp3 (3 Ko), préchargé et mis en cache hors ligne. Coupé avec le réglage Son.
- 24.11.2026 : v1.8 : Stratégie 10 XP par série de 10 puzzles (au lieu de 5, s'applique aussi à l'historique) ; quête quotidienne à 20 puzzles avec 2 cases, 10 puzzles donnent quand même 10 XP. Sagesse : quête quotidienne à 20 pages ; l'XP reste 1 par page (= 10 XP par 10 pages). 
- 24.11.2026 : v1.8.1 : bonus « Bien reposé » (version sans malus, validée par Boss) : 7 h ou plus de sommeil → +10 XP par quête quotidienne validée le même jour, même si la quête a été cochée avant la saisie. Bandeau dans Quêtes. Niveau du lit calculé sans ce bonus.
- 24.11.2026 : v1.9 : la bulle du perso (Quêtes) se touche : nouvelle phrase tirée parmi 32 (jamais deux fois la même de suite), écrite lettre par lettre avec un bip discret (coupé avec le Son). La phrase contextuelle reste au démarrage ; la phrase choisie tient jusqu'au lendemain. Seule la bulle est touchable.
- 24.11.2026 : v1.9.1 : toucher le perso du paysage (Quêtes) lance une des animations de la Fiche (pouce, clin d'œil, biceps ; bâillement en C-tier) avec le petit saut selon le tier.
- 25.11.2026 : v1.9.2 : bonus « Bien reposé » limité aux nuits de 7 h 30 à 10 h incluses (avant : 7 h ou plus). En dehors, rien ne change, sans malus. S'applique aussi aux nuits déjà notées.
- 27.11.2026 : v1.9.3 : Sagesse : chaque livre (en cours ou fini) a un bouton « Modifier » (titre et nombre de pages, l'historique suit le nouveau nom) et une croix rouge de suppression. Supprimer un livre retire aussi ses pages lues et son bonus de livre fini (XP indiquée dans la confirmation).
- 29.11.2026 : v2.0 : quêtes quotidiennes personnalisables. Bouton « Gérer » : masquer/afficher les 5 quêtes de base (leur XP vient toujours des actions), créer jusqu'à 10 quêtes perso (texte, attribut hors Ravitaillement, 1 à 100 XP) qui reviennent chaque jour, les modifier ou les supprimer. Une validation garde une copie (texte, attribut, XP) : modifier ou supprimer une quête ne change pas les jours passés ni la validation du jour. Le compteur n/N et la bulle suivent la liste. Le bonus « Bien reposé » compte aussi les quêtes perso validées. Cabane niveau 2 : Bureau, journal libre (une page datée par jour, enregistrée pendant la frappe, pages passées à relire), sans quête ni XP.
- 01.12.2026 : v2.1 : quêtes principales et secondaires réussies rangées automatiquement à minuit (heure du téléphone) : elles disparaissent de l'écran Quêtes, restent validées et gardent leur XP (une ligne indique combien sont rangées). Révision : blocs de 1 h 30 à 20 XP, quête quotidienne à 3 blocs (3 cases). Les anciens blocs de 25 min gardent leur XP (10 chacun) et la validation des jours passés ne change pas.
- 01.12.2026 : v2.2 : grosse mise à jour « Map ». Détail complet dans la section « La Map, les missions et le marché (v2.2) » ci-dessous.

## La Map, les missions et le marché (v2.2)

### Onglets et lieux
- Trois onglets : Quêtes, Map, Fiche.
- La Map est une vue de loin en pixel art. Le ciel suit l'heure, comme ailleurs.
- La maison mène à la cabane. Le village mène au marché.
- La forêt (en haut et à droite) est fermée. Elle marque la frontière et pourra s'ouvrir plus tard.

### Missions du jour
- Chaque matin, 3 missions sont proposées. Le tirage est fixé par la date, donc rouvrir l'appli ne change rien.
- Elles sont tirées parmi 6 lieux : grotte, cueillette, pêche, ruines, col de montagne, traque du loup. Chacune a son dessin.
- Niveau des 3 missions, avec L = niveau perso (minimum 1) :
  - une au niveau L, toujours présente ;
  - une à L+1 ou L+2 ;
  - une au hasard entre L−2 et L+4.
- Le joueur en choisit une seule par jour, avant 20 h, avec une confirmation. Il ne peut plus changer ensuite.
- Le résultat tombe à 20 h, ou à la prochaine ouverture si l'appli était fermée. Un point rouge sur l'onglet Map signale un résultat pas encore vu.
- Chance de base selon l'écart (niveau de la mission − niveau perso) :

| Écart | ≤ −2 | −1 | 0 | +1 | +2 | +3 | ≥ +4 |
|---|---|---|---|---|---|---|---|
| Chance | 100 % | 95 % | 75 % | 35 % | 10 % | 2 % | 1 % |

- Bonus des quêtes : ×1,05 par quête quotidienne validée ce jour-là, plafonné à ×1,2. Sont comptées les quêtes validées au moment du retour.
- La boussole ajoute 10 points à la chance. Une chance finale ne dépasse jamais 100 %.
- Échec : il revient les mains vides. Pas de lot de consolation.
- Succès : il gagne 1 breloque, plus 1 tous les 3 niveaux de mission (niveaux 4, 7, 10…), plus 1 avec le grand sac.
- Aucune XP ne vient des missions ni du marché.

### Breloques (17)

| Rareté | Breloques (valeur en or) | Part au niveau 1 |
|---|---|---|
| Commune | Anneau de fer 8, Perle de verre 6, Plume de geai 5, Dé en os 7, Pièce ancienne 12 | 70 % |
| Peu commune | Bague d'argent 25, Broche fleurie 22, Médaillon 30, Collier de coquillages 20, Flûte en bois 28 | 22 % |
| Rare | Collier d'ambre 70, Bague à rubis 90, Calice doré 110, Dague ornée 85 | 7 % |
| Épique | Couronne ébréchée 300, Œuf de dragon 350 | 0,9 % |
| Légendaire | Coffre au trésor caché 1000 | 0,1 % |

- Au-dessus de « commune », les raretés deviennent plus probables avec le niveau de la mission : ×(1 + 0,35 × (niveau − 1)).
- Une collection (n/17) montre en silhouette sombre les breloques pas encore trouvées.

### Or et marché
- L'or se gagne uniquement en vendant des breloques au marché : une par une, toute une sorte, ou tout le sac.
- L'or est dépensé au marché. Chaque achat passe par une confirmation qui affiche l'or restant.

### Grille de prix et justification
- Une breloque vaut environ 21 or en moyenne au niveau 1.
- Avec une mission à ton niveau (75 %, plus le bonus des quêtes), cela donne environ 16 or par jour, soit environ 110 or par semaine.
- Ce revenu monte avec les niveaux : plus de breloques par mission, et des raretés meilleures.

| Objet | Type | Prix | Durée d'achat approximative |
|---|---|---|---|
| Boussole (+10 % sur la prochaine mission) | à usage unique | 100 | ~1 semaine |
| Lanterne (relance les 3 missions du jour) | à usage unique | 40 | ~3 jours |
| Grand sac (+1 breloque par succès) | permanent | 800 | ~7 semaines |
| Chat roux (compagnon, au feu de camp et dans la cabane) | permanent | 1200 | ~10 semaines |
| Plante en pot / Tapis tressé / Tableau (cabane) | décoration | 150 / 200 / 300 | 1,5 à 3 semaines |
| T-shirt doré / Bottes de voyage / Pull d'aventurier / Pantalon de cuir | tenue | 200 / 220 / 250 / 250 | ~2 semaines |
| Titres « l'Aventurier » / « le Marchand » / « Chasseur de trésors » | titre sous le nom (Fiche) | 150 / 300 / 500 | 1,5 à 4,5 semaines |

- Le grand sac rapporte environ +21 or par succès. Il est donc rentabilisé en 7 à 8 semaines, après quoi il fait gagner du temps sur le reste. C'est pour cela qu'il coûte cher.
- La lanterne est bon marché parce qu'elle ne garantit rien : elle donne seulement un nouveau choix.
- Pas d'objet « carte » pour l'instant, et aucun objet qui donne de l'XP.

### Technique
- Nouveaux champs de la sauvegarde S :
  - `gold` : l'or ;
  - `bag` : les breloques dans le sac, sous la forme `{id, k, d}` ;
  - `found` : la collection ;
  - `owned` : les achats (nombre pour les objets à usage unique, `true` sinon ; `w:` pour une tenue, `t:` pour un titre) ;
  - `mis[date]` : la mission du jour, sous la forme `{salt, offers, pick, L, boost, res}` ;
  - `title` : le titre porté.
- Les tenues du marché sont dans WARDROBE avec `shop` (prix). Tant qu'elles ne sont pas achetées, le cadenas affiche « MARCHÉ ».
- Les décorations et le chat sont ajoutés aux objets dessinés dans `cabinInterior`.
- Le dessin de la map est `mapScene()` dans monde.js. Les zones touchables sont posées par-dessus, en pourcentage de l'image.
- Les réglages sont modifiables dans app.js : MIS_RETOUR (20 h), MIS_CH, RARE, TRINKETS, SHOP.

## v2.13 — Missions de la vraie vie
- Les missions du jour (niveau, % de réussite, retour à 20 h, boussole) sont supprimées.
- **Semaine** : chaque lundi, 3 missions tirées parmi 60. **Mois** : le 1er, 3 missions tirées parmi 40. On en choisit une (« Changer » reste possible tant qu'elle n'est pas validée).
- On la fait dans la vraie vie puis on touche « ✓ Mission accomplie » : l'or et les breloques tombent tout de suite. Une mission pas faite expire à la fin de la semaine ou du mois, sans pénalité (« expirée » dans l'historique).
- Récompenses par palier de difficulté : semaine 80 / 120 / 160 or + 1 breloque ; mois 300 / 450 / 600 or + 2 breloques (meilleur tirage de rareté). Grand sac : +1 breloque par mission.
- Le tirage évite les missions déjà accomplies tant qu'il en reste. La lanterne relance les 3 offres avant le choix.
- Photo souvenir possible sur une mission accomplie.
- Boussole retirée du marché ; les boussoles possédées sont remboursées 100 or chacune. Une ancienne mission en route au moment de la mise à jour revient réussie avec 1 breloque.
- Images : 15 décors pixel art (9 nouveaux : ville, maison, taverne, arène, nuit, marché, forêt, écritoire, route ; 6 anciens : lac, grotte, bois, ruines, col, neige). Chaque mission a un décor de son thème, varié par une graine propre à la mission ; certaines forcent l'aube ou la nuit. Prochaine étape : un objet propre à chaque mission dans le décor.
- Données : `S.mw[lundi]` et `S.mm['AAAA-MM']` = {id, offers, salt, pick, done, gold, loot, name, photo?, seen}.

## v2.14 — Onglet Cabane (lofi) et pluie
- Nouvel onglet en bas : Quêtes · Map · Fiche · **Cabane**. Le bouton « Ta cabane » de la Map est retiré ; on entre toujours par l'épingle de la cabane (« Entrer ») ou en touchant la cabane sur la Fiche.
- La cabane remplit l'écran : intérieur en perspective (vue depuis la porte), style lofi médiéval (tons doux, lumière dorée, léger grain). Éclairage : lanterne au plafond, appliques murales à bougies, bougie du bureau. Décor : plante suspendue, rideaux, pot de fleurs, tasse fumante, herbes, livres, coussin.
- Toucher le **lit** ouvre le panneau Sommeil, toucher le **bureau** ouvre le Journal. Bouton « Meubles » : mobilier et décorations. Un meuble pas encore posé montre une étiquette « + Lit » ou « niv 2 ».
- Décorations du marché dans la pièce : tapis (sol devant), tableau (mur du fond), plante (coin gauche), chat (sur le tapis ou le lit). Place libre gardée pour les futurs meubles.
- La fenêtre suit l'heure : aube, jour, crépuscule, nuit.
- **Pluie** : 4 à 10 jours par mois, tirés de la date (même résultat toute la journée). Ces jours-là, pluie fine animée en fond de l'appli (derrière les fenêtres, ~20 images/s, coupée quand l'appli est cachée) et sur la vitre de la cabane.
- Code : `cabin3D(canvas, mood, {items, rain})` et `isRainy(date)` dans monde.js ; `viewCabane`, `drawCab3d`, `drawRain` dans app.js. L'ancien `cabinInterior` n'est plus utilisé.

## v2.15 — Cabane en vue de dessus
- Choix de Boss : la cabane passe en **vue de dessus** (maquette 2), sans style lofi, sans personnage au centre. `cabinTop()` remplace `cabin3D()` (gardé dans monde.js, inutilisé).
- Mur du haut vu de face : fenêtre (aube, jour, crépuscule, nuit ; gouttes les jours de pluie), rideaux, deux appliques à bougies. Lit en haut à gauche avec table de chevet et bougie, bureau en haut à droite (livre ouvert, encrier, bougie, tasse, herbes) avec sa chaise, tapis rayé au centre, paillasson et lanterne près de la porte en bas.
- La nuit, la pièce s'assombrit et les bougies éclairent ; aube et crépuscule teintent la lumière.
- Le bandeau « Ta cabane » est un bandeau plein en haut ; la pièce commence dessous. Grand espace libre en bas pour les futurs meubles.

## v2.16 — Livres en cours : titre en entier et roue des pages
- Le titre du livre prend toute la largeur (il passe à la ligne s'il est long). Dessous : « Page 151 / 543 » et « Modifier ».
- Les pages lues se saisissent avec une **roue** qui défile (comme un sélecteur iPhone) : elle démarre sur la page actuelle, on la fait monter jusqu'à la nouvelle page, l'étiquette affiche « Page 158 · +7 pages » et « Valider +7 » enregistre la différence. Sans nombre total de pages, la roue va jusqu'à +500.
- Le +10 et le champ chiffré de la Sagesse sont retirés (le +10 rapide reste sur l'onglet Quêtes).

## v2.17 — Âtre et livre de recettes (cabane niveau 3), roue des pages plus petite
- Nouveau meuble au niveau 3 : **Âtre et marmite**, contre le mur de droite (pierres, feu, marmite fumante, tas de bois). Toucher l'âtre ouvre le **livre de recettes**.
- On y ajoute chaque plat cuisiné pour la première fois : nom + icône à choisir parmi **71 icônes pixel art** (soupes, pains et pâtes, viandes, poissons, légumes et fromages, desserts, boissons). Le nom tapé reste quand on choisit l'icône. Un même nom ne peut pas être ajouté deux fois. Retirer un plat demande confirmation.
- Pas d'XP pour l'instant (à décider).
- Roue des pages : lignes de 26 px, 3 lignes visibles (62 × 82 px au lieu de 92 × 108).
- Données : `S.recettes` = [{id, name, icon, date}] ; icônes dans `PLATS` (app.js), couleurs ajoutées à `PAL`.
