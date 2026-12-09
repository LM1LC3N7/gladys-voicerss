# VoiceRSS

Donne à Gladys les voix de **VoiceRSS** pour ses annonces (l’action de scène « Jouer une notification ») et la
réponse de l’assistant vocal, avec **votre propre clé d’API VoiceRSS** (offre gratuite : 350 requêtes par jour).

VoiceRSS et son logo sont des marques de leur titulaire. Cette intégration est non officielle, sans lien avec VoiceRSS ni approuvée par VoiceRSS.

Cette intégration n’a encore jamais été testée avec une vraie clé VoiceRSS : elle a été écrite d’après la
documentation de l’API VoiceRSS ([voicerss.org/api](https://www.voicerss.org/api/)) et testée contre une imitation
locale de cette API.

## Ce qu’elle fait

Gladys envoie un texte (2 000 caractères au plus) et la langue de l’utilisateur. L’intégration choisit la voix
que vous avez retenue pour cette langue (français, anglais ou allemand ; sinon la voix « Langue si inconnue »),
demande à VoiceRSS un clip MP3 (24 kHz, 16 bits, mono) et le remet à Gladys, qui le joue sur vos enceintes.

Gladys elle-même parle français, anglais et allemand. Pour une autre langue (espagnol, italien, néerlandais,
polonais, japonais… 49 langues et 100 voix en tout), choisissez-la dans **Toutes les annonces avec cette voix** :
chaque annonce est alors dite par cette voix, quelle que soit la langue envoyée par Gladys ; écrivez les textes
de vos scènes dans sa langue.

Ensuite, dans Gladys, ouvrez **Intégrations → Intelligence artificielle**, carte **Voix**, et choisissez
**VoiceRSS**.

Limites de Gladys elle-même (pas de cette intégration) : le clip est servi aux enceintes de votre réseau local,
et la réponse de l’assistant vocal reste en texte dans une page HTTPS (voir la documentation de Gladys).

## Ce que ça coûte

VoiceRSS compte des **requêtes par jour** ([offres](https://www.voicerss.org/pricing/), décembre 2026) : l’**offre
gratuite** donne 350 requêtes par jour ; Advanced 1 000 (5 USD par mois), Premium 5 500 (15 USD)… Une annonce est
une requête, quelle que soit sa longueur (100 Ko de texte au plus pour VoiceRSS, 2 000 caractères venant de
Gladys).

Pour rester dans le quota :

- **Limite quotidienne** (350 requêtes par défaut, l’offre gratuite) : comptée en mémoire avant le départ de
  chaque requête, et écrite dans `/data` (écriture attendue 1 s au plus) ; une fois atteinte, plus rien n’est
  envoyé avant le jour suivant (UTC) ou une limite plus haute. VoiceRSS ne dit pas à quelle heure commence sa
  propre journée : gardez une marge. Une requête peut-être comptée (pas de réponse, connexion coupée, clip
  inutilisable) reste comptée ; une requête à laquelle VoiceRSS a répondu par une erreur est rendue. Une annonce
  n’est jamais bloquée par `/data` (retardée de 3 s au plus) : quand il n’est pas encore lu (2 s au plus), en
  lecture seule ou lent, la requête part quand même et le statut dit « le compteur quotidien n’est pas
  enregistré : le plafond n’est garanti que jusqu’au prochain redémarrage » (la pause et un refus qui y sont
  gardés peuvent aussi être inconnus). Une coupure de courant ou un plantage au mauvais moment peut perdre le
  compte d’une requête.
- Le même texte avec la même voix est rejoué depuis la mémoire (24 heures, 20 clips), sans le redemander ;
  demandé plusieurs fois à la fois (une scène qui annonce sur plusieurs enceintes), il fait une seule requête
  dont la réponse sert à toutes.
- Au plus 2 requêtes à la fois et 8 en attente ; au-delà au même moment, refus (« Trop d’annonces »).
- Pas de nouvel essai : une requête échouée n’est pas renvoyée par l’intégration (un renvoi coûterait une
  requête de plus).
- Le bouton Tester compte pour une requête.

## Obtenir la clé d’API

1. Créez un compte gratuit sur [voicerss.org](https://www.voicerss.org) (Register).
2. Une fois connecté, copiez la **clé d’API** (API key) affichée sur la page de votre compte.

## Configuration

| Champ                                 | Rôle                                                                                                                                          |
| ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Clé d’API                             | Gardée par Gladys dans sa base, jamais réaffichée, envoyée seulement à VoiceRSS (dans le corps d’une requête HTTPS, jamais dans une adresse). |
| Voix française / anglaise / allemande | La voix de chaque langue, parmi ses variantes (France, Canada, Suisse ; États-Unis, Royaume-Uni… ; Allemagne, Autriche…).                     |
| Toutes les annonces avec cette voix   | « Non » par défaut ; sinon l’une des 100 voix, utilisée pour toutes les annonces.                                                             |
| Langue si inconnue                    | La voix utilisée quand Gladys n’envoie pas de langue ou en envoie une autre.                                                                  |
| Débit de parole                       | De -10 (le plus lent) à 10 (le plus rapide) ; 0 est le débit normal.                                                                          |
| Limite quotidienne (requêtes)         | 1 à 1 000 000 ; 350 par défaut (l’offre gratuite).                                                                                            |

Le bouton **Tester la voix** demande à VoiceRSS une courte phrase (une requête) avec les réglages enregistrés et
dit combien de temps cela a pris. Rien n’est joué.

## Quand quelque chose ne va pas

Le statut de l’écran Configuration dit pourquoi :

- **VoiceRSS a refusé cette clé d’API** (VoiceRSS a répondu « The API key is not available » ou « The account is
  inactive ») : plus rien n’est envoyé avec elle, même après un redémarrage (une fois `/data` lu), tant que vous
  ne saisissez pas une autre clé ou que le bouton **Tester** ne réussit pas (il envoie quand même). `/data` ne
  garde que deux empreintes de 8 bits (étiquettes différentes) d’une empreinte salée de la clé refusée, jamais la
  clé : après un redémarrage, une autre clé a 1 chance sur 65 536 de sembler refusée ; le bouton Tester l’efface
  alors. Tant que l’intégration tourne, la clé refusée n’est comparée qu’en mémoire.
- **Les requêtes quotidiennes de l’offre sont épuisées, ou l’abonnement a expiré** (VoiceRSS le dit) : aucune
  requête pendant 1 heure, puis 2, 4 et 6 heures si cela continue ; le bouton Tester attend aussi. La pause est
  gardée dans `/data` au redémarrage ; un succès la termine.
- **Ralentir / VoiceRSS a échoué** (HTTP 429 ou 5xx) : aucune requête pendant 60 s, puis 2, 4… minutes jusqu’à
  1 heure si cela continue (plus longtemps quand VoiceRSS le demande avec `Retry-After`, 6 heures au plus).
  Gardée dans `/data` aussi.
- **VoiceRSS a refusé la requête (HTTP 401 ou 403)** sans texte d’erreur de VoiceRSS : pas pris pour un refus de
  la clé ; l’annonce suivante essaie de nouveau.
- **VoiceRSS a refusé la requête** (langue non prise en charge, texte trop long, autre erreur) : seul un code
  court est affiché (`language`, `too_long`, `unknown_error`…), jamais la réponse elle-même.
- **Injoignable, ou connexion coupée** : une coupure après le départ de la requête reste comptée.
- **Pas de réponse à temps** : Gladys attend 30 s ; l’intégration abandonne à 25 s.

## Confidentialité

Le texte à dire est envoyé à VoiceRSS. L’intégration ne l’écrit jamais dans les journaux ni dans `/data` (seule
sa longueur) ; les clips restent en mémoire seulement. La clé voyage dans le corps d’une requête HTTPS POST, pas
dans l’adresse : elle n’apparaît ni dans une adresse, ni dans le journal d’un proxy, ni dans un message d’erreur.
Une redirection depuis l’adresse de VoiceRSS n’est jamais suivie : la clé ne va nulle part ailleurs.
