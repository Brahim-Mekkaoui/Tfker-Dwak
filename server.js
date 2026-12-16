require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');
const { execSync } = require('child_process');

// Import des services et routes
const apiRoutes = require('./src/routes/api.routes');
const { verifyWebhook, handleWebhookEvent } = require('./src/webhooks/meta.webhook');
const schedulerService = require('./src/services/scheduler.service');
const whatsappService = require('./src/services/whatsapp.service');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, 'public')));
// Fichiers audio générés (noms aléatoires, supprimés après 24 h)
app.use('/audio', express.static(path.join(__dirname, 'audio')));

// Middleware d'authentification admin simple
const authMiddleware = (req, res, next) => {
  const authHeader = req.headers.authorization;
  const adminPassword = process.env.ADMIN_PASSWORD;

  if (!adminPassword) {
    return res.status(500).json({ error: 'ADMIN_PASSWORD not configured' });
  }

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const token = authHeader.substring(7); // Remove 'Bearer ' prefix

  if (token !== adminPassword) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  next();
};

// Routes Webhook Meta (pas d'authentification requise)
app.get('/webhook', verifyWebhook);
app.post('/webhook', handleWebhookEvent);

// Routes API (protégées par authentification)
app.use('/api', authMiddleware, apiRoutes);

// Route de santé
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Configuration publique pour l'interface (mode démo ou WhatsApp réel)
app.get('/config', (req, res) => {
  res.json({ demoMode: !whatsappService.isConfigured() });
});

// Route pour l'authentification admin (login simple)
app.post('/auth/login', (req, res) => {
  const { password } = req.body;
  const adminPassword = process.env.ADMIN_PASSWORD;

  if (password === adminPassword) {
    res.json({ success: true, token: adminPassword });
  } else {
    res.status(401).json({ success: false, error: 'Invalid password' });
  }
});

// Route par défaut pour le PWA
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Initialisation de la base de données Prisma
// "db push" crée/met à jour les tables sans interaction (compatible hébergement)
async function initializeDatabase() {
  try {
    console.log('🔄 Syncing database schema...');
    execSync('npx prisma db push --skip-generate', { stdio: 'inherit' });
    console.log('✅ Database initialized successfully');
  } catch (error) {
    console.error('❌ Error initializing database:', error.message);
  }
}

// Démarrage du serveur
async function startServer() {
  try {
    // Initialiser la base de données
    await initializeDatabase();

    // Démarrer le scheduler
    schedulerService.start();
    schedulerService.startCleanupTask();

    // Démarrer le serveur Express
    app.listen(PORT, () => {
      console.log('🚀 Tfeker Dwak server started successfully');
      console.log(`📡 Server running on port ${PORT}`);
      console.log(`📱 WhatsApp: ${whatsappService.isConfigured() ? 'configured' : 'DEMO MODE (not configured)'}`);
      console.log(`🔐 Admin password: ${process.env.ADMIN_PASSWORD ? 'configured' : 'NOT CONFIGURED'}`);
    });
  } catch (error) {
    console.error('❌ Error starting server:', error);
    process.exit(1);
  }
}

// Gestion de l'arrêt gracieux
process.on('SIGINT', () => {
  console.log('\n⏹️ Shutting down gracefully...');
  schedulerService.stop();
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('\n⏹️ Shutting down gracefully...');
  schedulerService.stop();
  process.exit(0);
});

startServer();
