# Tfeker Dwak - Rappels Médicaments

Application web complète pour la gestion des rappels de médicaments destinée aux personnes âgées, rurales et analphabètes au Maroc. Les rappels sont envoyés automatiquement via WhatsApp avec des messages vocaux en Darija.

## 🌟 Fonctionnalités

- **Interface PWA intuitive** en Darija avec gros boutons et icônes pour les personnes âgées
- **Rappels automatiques** via WhatsApp Cloud API avec messages vocaux en Darija
- **Fréquences flexibles** : quotidien, un jour sur deux, ou jours spécifiques de la semaine
- **Saisie vocale** du nom du médicament via Web Speech API
- **Gestion complète** : créer, modifier, activer/désactiver, supprimer des rappels
- **Statistiques** en temps réel sur les rappels actifs et envoyés
- **Base de données SQLite** pour un déploiement simple
- **Mode offline** grâce au Service Worker (PWA)

## 📋 Prérequis

- Node.js (version 14 ou supérieure)
- npm ou yarn
- Un compte Meta Developer avec une application WhatsApp Business

## 🚀 Installation

1. **Cloner ou télécharger le projet**

```bash
cd tfeker-dwak
```

2. **Installer les dépendances**

```bash
npm install
```

3. **Configurer les variables d'environnement**

Copiez le fichier `.env.example` vers `.env` et remplissez les valeurs :

```bash
cp .env.example .env
```

Éditez le fichier `.env` avec vos informations :

```env
PORT=3000

# Meta WhatsApp Cloud API Credentials
APP_ID=1913081726269947
APP_SECRET=votre_app_secret_ici
PHONE_NUMBER_ID=votre_phone_number_id_ici
ACCESS_TOKEN=votre_access_token_ici
VERIFY_TOKEN=votre_verify_token_ici

# Admin Password
ADMIN_PASSWORD=votre_mot_de_passe_admin

# Database (SQLite)
DATABASE_URL="file:./dev.db"

# TTS Configuration
TTS_LANGUAGE=ar
```

### Obtenir les identifiants Meta

1. Allez sur [Meta for Developers](https://developers.facebook.com/)
2. Sélectionnez votre application WhatsApp Business
3. Dans le dashboard, récupérez :
   - **App ID** : déjà fourni (1913081726269947)
   - **App Secret** : dans Settings > Basic
   - **Phone Number ID** : dans WhatsApp > API Setup
   - **Access Token** : générez un token permanent dans WhatsApp > API Setup
   - **VERIFY_TOKEN** : choisissez une chaîne secrète pour valider le webhook

4. **Initialiser la base de données**

```bash
npx prisma migrate dev --name init
```

Cette commande créera automatiquement le fichier `prisma/dev.db` (SQLite).

5. **Démarrer le serveur**

```bash
npm start
```

Le serveur démarrera sur le port configuré (par défaut 3000).

## 🌐 Configuration du Webhook Meta

Pour recevoir les statuts de livraison des messages WhatsApp :

1. Déployez votre application (voir section Déploiement)
2. Allez sur votre dashboard Meta Developer > WhatsApp > Configuration
3. Dans la section Webhooks, cliquez sur "Add webhook"
4. **Webhook URL** : `https://votre-domaine.com/webhook`
5. **Verify Token** : la même valeur que dans votre `.env`
6. Abonnez-vous aux champs :
   - `messages`
   - `message_delivery`

## 📱 Utilisation

1. Ouvrez votre navigateur sur `http://localhost:3000`
2. Entrez le mot de passe admin configuré dans `.env`
3. Cliquez sur **"Zid Rappel"** pour ajouter un nouveau rappel
4. Remplissez le formulaire :
   - **Ism l dawa** : Nom du médicament (avec saisie vocale possible)
   - **Numéro WhatsApp** : Format 2126XXXXXXXX (avec indicatif pays)
   - **Wa9t l akhra** : Heure de prise
   - **Tkarib** : Fréquence (Kul nhar, Nhar w nhar, Ayam mou3ayanin)
   - **Ism l marid** : Nom du patient (optionnel)
5. Cliquez sur **"Sajel"** pour enregistrer
6. Le rappel sera automatiquement envoyé via WhatsApp à l'heure programmée

## 🏗️ Structure du Projet

```
tfeker-dwak/
├── .env                    # Variables d'environnement (à créer)
├── .env.example            # Exemple de configuration
├── package.json            # Dépendances Node.js
├── server.js               # Point d'entrée du serveur
├── prisma/
│   └── schema.prisma       # Schéma de la base de données
├── src/
│   ├── config/
│   │   └── database.js     # Connexion Prisma
│   ├── services/
│   │   ├── whatsapp.service.js    # API WhatsApp
│   │   ├── tts.service.js         # Text-to-Speech
│   │   └── scheduler.service.js   # Cron job
│   ├── controllers/
│   │   └── reminder.controller.js # Logique métier
│   ├── routes/
│   │   └── api.routes.js          # Routes REST
│   └── webhooks/
│       └── meta.webhook.js        # Webhook Meta
├── public/                 # Frontend PWA
│   ├── index.html
│   ├── style.css
│   ├── app.js
│   ├── manifest.json
│   └── sw.js               # Service Worker
├── audio/                  # Fichiers audio temporaires (créé auto)
└── README.md
```

## 🚢 Déploiement

### Sur Render.com (gratuit)

Le fichier `render.yaml` décrit le service :

1. Sur [Render.com](https://render.com/), **New > Blueprint**, puis choisissez ce dépôt
2. Renseignez `ADMIN_PASSWORD` (et, pour WhatsApp, `ACCESS_TOKEN` et `PHONE_NUMBER_ID`)
3. Déployez

**Mode démo** : sans `ACCESS_TOKEN`/`PHONE_NUMBER_ID`, rien n'est envoyé sur WhatsApp ; l'audio du rappel est écoutable dans l'app (bouton « Envoyer maintenant »).

Limites de l'offre gratuite : le service s'endort après 15 min sans trafic (le planificateur s'arrête aussi) et la base SQLite est réinitialisée à chaque redéploiement. Un ping gratuit sur `/health` toutes les 10 min (cron-job.org, UptimeRobot) le garde éveillé.

**WhatsApp gratuit** : le numéro de test Meta envoie gratuitement à 5 numéros vérifiés au maximum. Les notes vocales ne passent que si le patient a écrit au numéro dans les dernières 24 h ; sinon l'app envoie le modèle `hello_world` pour l'inviter à répondre.

### Sur Railway

1. Créez un compte sur [Railway.app](https://railway.app/)
2. Créez un nouveau projet
3. Déployez depuis GitHub
4. Configurez les variables d'environnement
5. Déployez !

### Sur VPS (Ubuntu)

```bash
# Installer Node.js
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# Cloner le projet
git clone <votre-repo>
cd tfeker-dwak

# Installer les dépendances
npm install

# Configurer .env
cp .env.example .env
nano .env

# Installer PM2 pour la gestion de processus
npm install -g pm2

# Démarrer avec PM2
pm2 start server.js --name tfeker-dwak
pm2 save
pm2 startup
```

## 🔧 Développement

Pour le développement avec auto-reload :

```bash
npm run dev
```

## 🐛 Dépannage

### Le serveur ne démarre pas

- Vérifiez que Node.js est installé : `node --version`
- Vérifiez que les dépendances sont installées : `npm install`
- Vérifiez que le fichier `.env` existe et est correctement configuré

### Les messages WhatsApp ne s'envoient pas

- Vérifiez que `ACCESS_TOKEN` et `PHONE_NUMBER_ID` sont corrects dans `.env`
- Vérifiez que votre application Meta est en mode "Development" ou "Production"
- Consultez les logs du serveur pour les erreurs

### La base de données ne se crée pas

- Exécutez manuellement : `npx prisma migrate dev --name init`
- Vérifiez que vous avez les droits d'écriture dans le dossier

### Le webhook Meta échoue

- Vérifiez que `VERIFY_TOKEN` est identique dans `.env` et dans le dashboard Meta
- Vérifiez que votre serveur est accessible depuis Internet (pas localhost)
- Vérifiez que le port est correctement ouvert

## 🔒 Sécurité

- Le mot de passe admin est stocké dans `.env` - ne le communiquez pas
- Ne committez jamais le fichier `.env` dans Git
- Utilisez des tokens d'accès avec les permissions minimales nécessaires
- En production, utilisez HTTPS

## 📝 Notes importantes

- L'application utilise **gtts** (Google Text-to-Speech) pour générer les fichiers audio
- Les fichiers audio sont stockés temporairement dans le dossier `audio/` et nettoyés après 24h
- Le scheduler vérifie les rappels toutes les minutes
- L'interface est optimisée pour les personnes âgées avec une police large et des gros boutons

## 🤝 Contribution

Ce projet est développé pour aider les personnes âgées au Maroc à gérer leurs médicaments. N'hésitez pas à proposer des améliorations !

## 📄 Licence

ISC

## 📞 Support

Pour toute question ou problème, consultez les logs du serveur ou ouvrez une issue sur le repository.
