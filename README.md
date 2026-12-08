# ARGraphic

Site vitrine d'**ARGraphic**, designer web pour l'univers des boissons (domaines viticoles, brasseries, coffee shops, bars, marques de boissons).
Intégration HTML / CSS / JS (vanilla, sans dépendance) de la maquette Figma « AR GRAPHIC ».

## Lancer en local

Aucune installation nécessaire, PowerShell suffit :

```powershell
powershell -ExecutionPolicy Bypass -File .\serve.ps1
```

Puis ouvrir <http://localhost:5500>. (Port différent : `-Port 8080`.)

## Structure

```
index.html            page unique
404.html              page d'erreur
assets/css/style.css  styles + responsive + mode mouvement réduit
assets/js/main.js     animations (scroll, lettres), menu déroulant, langue Fr/En, formulaire
assets/img/           visuels exportés de la maquette (optimisés)
serve.ps1             serveur statique local
```

## Animations (notes de la maquette)

| Note Figma | Implémentation |
|---|---|
| Titre AR Graphic lettre par lettre depuis le bas | Lettres découpées en JS, apparition décalée (`data-split`) |
| Sous-titre et paragraphe qui rentrent par la gauche | Glissement depuis la gauche à l'ouverture |
| « Choisissez votre univers ! » lettre par lettre avec un léger délai | Même effet, démarré après le titre |
| Menu dropdown depuis le verre (CLICK) | Le verre bascule, liste des 8 univers ; survol noir / texte blanc |
| Animation carrousel automatique | Bandeau des univers en défilement infini (pause au survol) |
| Cartes entassées | Les 8 cartes sont déjà empilées sous le titre à l'arrivée sur la section |
| Split comme la page « Choose card end » | Les cartes s'écartent en grille 4×2 (2×4 sur mobile) |
| Bouton devis + effacement de « Choisissez votre univers ! » | Titre effacé (clip-path) puis apparition du bouton « Demander un devis » |
| Effet de lumière sur ARGraphic | Reflet lumineux qui balaie le logo + halo |
| Tarifs / Contact à gauche, Devis à droite, ARGraphic disparaît, footer apparaît | Sorties latérales, flou + zoom du logo, footer qui monte au scroll |

`prefers-reduced-motion` et l'absence de JavaScript affichent une version statique complète.

## Formulaire de contact

Le formulaire envoie les messages à **argraph54@gmail.com** via [FormSubmit](https://formsubmit.co) (gratuit, sans compte).
Au tout premier envoi, FormSubmit envoie un e-mail d'activation à cette adresse : il faut cliquer sur le lien une seule fois pour activer la réception.
L'adresse est aussi affichée en lien `mailto:` en bas du pied de page.

La barre de navigation est fixe : elle suit le défilement et se resserre légèrement après les premiers pixels.

## Déploiement

- `CI` (à chaque PR) : validation HTML, syntaxe JS, ressources manquantes, poids des images, smoke test.
- `Déploiement GitHub Pages` : publication automatique à chaque push sur `main`.


## Pages

| Page | Fichier | Contenu |
|---|---|---|
| Accueil | `index.html` | Hero, univers, outro + formulaire rapide |
| Contact | `contact.html` | Formulaire (nom, email, tél., message, activité) |
| Tarifs | `tarifs.html` | Formules Essentiel / Signature / Premium, maintenance, FAQ |
| Devis spécialisé | `devis.html` | Questionnaire en 4 étapes |

Les styles propres aux trois pages sont dans `assets/css/pages.css` ; le JS (`main.js`) est commun.
Les cartes et le menu déroulant ouvrent `contact.html?univers=…` (message pré-rempli) ;
les boutons « Choisir » ouvrent `devis.html?formule=…`.
Tous les formulaires envoient vers argraph54@gmail.com via FormSubmit.

### Pages univers

| Page | Fichier |
|---|---|
| Vin (choix de l'activité) | `vin.html` → `domaine.html`, `cave.html`, `bar-a-vin.html` |
| Spiritueux (effet fumée sur le gin) | `spiritueux.html` |
| Cocktails (pétillement du spritz) | `cocktails.html` |
| Café | `cafe.html` |
| Bière | `biere.html` |
| Soft (pétillement) | `soft.html` |
| Thé (vapeur réaliste) | `the.html` |
| Énergisante (éclairs électriques) | `energisante.html` |

Styles : `assets/css/univers.css`. Photos : `assets/img/univers/` (extraites des vidéos de la maquette).
Les cartes Vin / Spiritueux / Cocktail et le menu du verre mènent à ces pages ; les autres univers ouvrent la page Contact.

Les fonds des pages univers sont de vraies vidéos (`assets/video/`, issues des dossiers « Page vin / Spiritueux / cocktail ») :
12 s en boucle, sans son, 1280 px, lues uniquement quand elles sont à l'écran ; l'image de `assets/img/univers/` sert d'affiche
et reste affichée si la vidéo ne se charge pas ou si l'utilisateur a réduit les animations.


## Mise en production

- **Polices auto-hébergées** (`assets/fonts/`, WOFF sous-ensemble latin, licence SIL OFL) : aucune requête vers Google Fonts — plus rapide et conforme RGPD.
- **SEO** : balises `title`/`description`, URL canonique, Open Graph + Twitter (image `assets/img/og-image.jpg`), `sitemap.xml`, `robots.txt`, données structurées (ProfessionalService, FAQ).
- **Icônes** : favicon SVG, `apple-touch-icon`, `site.webmanifest`.
- **Pages légales** : `mentions-legales.html` et `confidentialite.html` (FR/EN).
- **Formulaires** : FormSubmit avec piège anti-spam (`_honey`), mention RGPD sous chaque formulaire.
- **Vapeur café/thé** : moteur de particules canvas (`main.js` §3d), arrêté hors écran et désactivé si l'utilisateur réduit les animations.
- **CI** : validation HTML, liens, poids des images (< 400 Ko) et vidéos (< 2 Mo), sitemap, balises SEO, smoke test de toutes les pages.
- Le site est servi à la racine du domaine `https://argraphic.eu/` (fichier `CNAME`) : `404.html` utilise donc des chemins absolus `/assets/…`. Pour tester en local, servir le dossier à la racine.
