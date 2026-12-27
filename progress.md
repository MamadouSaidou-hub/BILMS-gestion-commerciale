# Progrès — BILMS Management System

> Dernière mise à jour : 27 décembre 2026 (commit `c7f7e54`).

## 0. Origine

Fork du système de gestion commerciale BGM (Barry-Gate Multi Service), adapté pour BILMS
(Barry Ibrahima Labbo Multi Services — distribution de savon). Au moment du fork (2 octobre 2026),
le code applicatif, l'architecture (Next.js 16 + Drizzle ORM + Postgres/Supabase + better-auth) et les
fonctionnalités métier étaient identiques — seuls le branding (`lib/company-info.ts`), le vocabulaire
d'unité (`lib/business-config.ts`) et le catalogue de démo (`lib/db/seed.ts`) avaient été adaptés.

**Base et déploiement entièrement séparés de BGM** : projet Supabase propre
(réf. `yzqeidwvtwhfalkdmuuz`, région `eu-central-1`, compte imamdiallo389@gmail.com), projet Vercel
propre, aucun partage de données entre les deux.

Depuis, les deux projets ont divergé : **69 commits** ont été livrés sur BILMS après le fork, dont
deux modules entiers qui n'existent pas dans BGM.

## 1. État actuel

**L'application est en production et utilisée par le client avec de vraies données.** Ce n'est plus
un projet en préparation — toute intervention sur la base doit être traitée comme une intervention
sur des données réelles (voir section 4).

Tout ce qui restait à faire avant mise en production dans l'ancienne version de ce document est
terminé : projet Supabase créé, schéma poussé, logo et favicon réels en place
(`public/logo-bilms.png`, `public/logo-bilms-mark.png`, `app/icon.png`, `app/apple-icon.png`),
`lib/company-info.ts` complété avec les vraies coordonnées légales (siège social, RCCM, NIF, numéro
de compte), dépôt GitHub (`MamadouSaidou-hub/BILMS-gestion-commerciale`) et projet Vercel en place,
cachet et signature ajoutés aux documents (`public/cachet-bilms.png`, `public/signature-bilms.png`).

### Modules

| Module | Chemin | Ajouté |
|---|---|---|
| Tableau de bord | `/` | fork |
| Ventes | `/ventes` | fork |
| Stock | `/stock` | fork |
| Transferts | `/transferts` | fork |
| Trésorerie | `/tresorerie` | fork |
| Clients & créances | `/clients` | fork |
| Fournisseurs | `/fournisseurs` | fork |
| Magasins, Rapports, Utilisateurs | `/magasins`, `/rapports`, `/utilisateurs` | fork |
| **Immobilier** (immeubles, locataires, baux, loyers, quittances, rapports) | `/immo` | 2 nov. 2026 |
| **Location voiture** (véhicules, locations, charges, rapports) | `/location-voiture` | 2 nov. 2026 |
| **Caisse & Dépenses** | `/caisse` | déc. 2026 |

### Vocabulaire d'unité — a changé depuis le fork

L'ancienne description (unité de base « Pièce », unité groupée « Carton », conversion par produit via
`sackWeightKg`) **n'est plus exacte**. Le client a demandé un choix simple sac-ou-carton par produit :

- chaque produit porte un champ `unit` (`'sack' | 'carton'`, fixé à la création) qui pilote le libellé
  affiché à la vente ;
- `sackWeightKg` est devenu **legacy** : la saisie en tonnes avec conversion n'est plus proposée dans
  l'UI, la colonne est conservée uniquement pour que les anciennes lignes `sale_items.unit = 'tonne'`
  restent lisibles ;
- `businessConfig.unit` reste la source des libellés génériques, mais ne décide plus de l'unité d'un
  produit donné.

## 2. Ce qui a été livré depuis le fork

Regroupé par thème plutôt que par commit (voir `git log` pour le détail).

### Deux nouveaux métiers
- **Immobilier** : immeubles et unités, locataires, baux (durée, caution, garant, préavis, pénalité de
  retard), encaissement des loyers mois par mois, quittances PDF, renouvellements de bail datés,
  charges d'immeuble, rapports et export.
- **Location voiture** : véhicules, réservations avec tarif par location, trajet
  départ/destination, charges en ligne au moment de la réservation, factures multi-lignes,
  renouvellements datés, charges véhicule, rapports et export.
- **Caisse & Dépenses** sur la Boutique, alimentée automatiquement par les ventes et les paiements.

### Contrat de bail
Contrat généré et brandé par locataire, puis enrichi en décembre 2026 à la demande du bailleur :
clause forage (garantie pompe/électricité, exclusion des phénomènes naturels), restriction de
stationnement aux véhicules en état de marche, interdiction du mortier à piler et des matériels de
cuisine gênants, inspection plomberie/électricité tous les trois mois avec préavis de trois jours.
La **date du contrat est libre, y compris antérieure** (`?date=AAAA-MM-JJ`, voir
`resolveContractDate`), et les durées sont épelées en toutes lettres pour n'importe quelle valeur
(`spellNumber`, jusqu'à vingt-quatre), plus seulement 1–3 ans.

### Bail entièrement modifiable
Un bail déjà signé peut être corrigé sans limite : date de début, date de fin, durée en mois,
caution, préavis, pénalité de retard, garant. Déplacer la date de début **décale la date de fin du
même écart** (`shiftDateRange`) au lieu de la recalculer depuis la durée — un bail renouvelé court
légitimement plus longtemps que sa durée contractuelle, et un recalcul annulerait silencieusement les
mois accordés par le renouvellement. L'écart durée/dates est signalé à l'écran, jamais interdit.
Mutations auditées dédiées : `updateLeaseTerm`, `updateLeaseDeposit`.

### Traçabilité
Une table `audit_log` append-only (`entity_type`, `entity_id`, `action`, acteur, motif, `before_data`,
`after_data`) et un helper `writeAuditLog` couvrent désormais la modification et la suppression par un
admin sur : ventes, loyers encaissés, locations de voiture, charges immeuble/véhicule, encaissements
trésorerie, comptages de stock, livraisons et paiements fournisseurs, paiements clients, mouvements de
caisse et de dépenses, et les baux.

### Dates et périodes
Chaque opération porte sa propre date (ventes, réceptions, paiements, locations, renouvellements),
les ventes sont rapportées à la date où elles ont eu lieu, et les écrans acceptent des filtres mois,
année et plage personnalisée, par défaut sur l'année en cours. Arithmétique de dates en chaînes
`AAAA-MM-JJ` dans `lib/dates.ts` pour éviter toute dérive de fuseau.

### Sécurité et fiabilité
Fuite de données inter-magasins corrigée pour les comptes gestionnaire, prix de revient produit ne
fuitant plus côté client, pages admin réellement bloquées (plus seulement masquées dans le menu),
courses de duplication corrigées (référence de vente/transfert, double réservation, barème de
remise), détection des retards réparée (elle ne se déclenchait jamais), changement de mot de passe en
self-service, Next.js tenu à jour (16.4.6, avis de sécurité).

### Documents et UX
Factures PDF professionnelles avec en-tête, pied de page légal, signature et cachet ; quittances de
loyer ; passe mobile-first (en-tête collant, cibles tactiles, modales, PWA installable) ; thème
clair/sombre/système ; notifications d'échéances globales ; import produits en masse et scan de
code-barres ; exports CSV/Excel/PDF.

## 3. Tests

20 fichiers de test Vitest (`tests/`). **`fileParallelism` est désactivé** : toutes les suites
partagent la même instance Supabase distante.

Quatre fichiers seulement sont purs (aucun import de `lib/db`) et peuvent être lancés sans risque :
`format.test.ts`, `session.test.ts`, `lease-contract-content.test.ts`, `lease-dates.test.ts`.
**Les 16 autres écrivent et suppriment des lignes dans la base** — y compris
`custom-period.test.ts`, dont le nom ne le laisse pas deviner. Voir section 4.

## 4. Points d'attention

1. **`tests/setup.ts` charge `.env.local`, qui pointe sur la base de production.** Il n'y a ni base
   locale, ni `.env.test`. Lancer `pnpm test` en entier fait donc écrire et supprimer des lignes dans
   les données réelles du client. Ne lancer que les fichiers purs listés en section 3, sauf accord
   explicite et ciblé.
2. **Pas de dossier `drizzle/` et aucune migration versionnée.** Toute évolution de schéma passerait
   par `pnpm db:push`, qui peut supprimer des colonnes et leurs données sans avertissement.
   `pnpm db:seed` et `pnpm db:seed-admin` écraseraient de même des données réelles.
3. **`lib/db/seed.ts` contient toujours le catalogue de démo générique** (4 types de savon, prix
   fictifs). Ce n'est pas un bug — le vrai catalogue vit en base, saisi par le client — mais le
   fichier de seed ne reflète pas la production et ne doit pas être rejoué dessus.
4. **Le README est en retard.** Sa section 7 (« Guide de test des fonctionnalités ») ne couvre ni
   Immo, ni Location voiture, ni Caisse & Dépenses, et son `BETTER_AUTH_URL` d'exemple est resté sur
   `localhost`. L'URL de production n'est documentée nulle part dans le dépôt.
5. **Compte de démo** : vérifier s'il a été retiré après création du vrai compte admin du client.
6. `app/api/baux/[id]/route.ts` applique les corrections de bail en **plusieurs mutations
   successives** (terme, caution, conditions contractuelles) et non dans une transaction unique : un
   échec en milieu de route laisserait une correction partiellement appliquée, chaque partie restant
   cohérente et auditée de son côté.

## 5. Reste à faire

1. **Vérifier la correction de durée sur un bail renouvelé** (ex. Appt C2) : passer la durée à 24,
   enregistrer, régénérer le contrat et confirmer qu'il annonce « une durée de deux (02) ans » et que
   la date de fin reste en 2027, les loyers déjà encaissés intacts.
2. **Trancher l'intention du client sur la durée des baux** : les baux renouvelés portent tous
   `duration_months = 12` plus un renouvellement de 12 mois, alors que le client pensait avoir saisi
   2 ans. Soit passer ces baux à `24`, soit garder `12` (juridiquement « un an, tacitement
   reconductible »).
3. **Tester le sélecteur de date du contrat de bout en bout** : choisir une date *passée* et
   confirmer qu'elle se propage à l'écran, à l'impression et au PDF. Seul le comportement par défaut
   (date du jour) est prouvé à ce stade.
4. Mettre le README à jour (sections manquantes, URL de production).
5. Mettre en place une base de test séparée (`.env.test`) pour pouvoir relancer la suite complète
   sans toucher à la production.
