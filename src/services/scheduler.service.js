const cron = require('node-cron');
const path = require('path');
const prisma = require('../config/database');
const whatsappService = require('./whatsapp.service');
const ttsService = require('./tts.service');

/**
 * Service Scheduler pour gérer l'envoi automatique des rappels
 * Vérifie toutes les minutes si un rappel doit être envoyé
 */
class SchedulerService {
  constructor() {
    this.isRunning = false;
    this.task = null;
  }

  /**
   * Calcule la prochaine date d'envoi pour un rappel
   * @param {object} reminder - Objet reminder
   * @returns {Date} - Prochaine date d'envoi
   */
  calculateNextSend(reminder) {
    const now = new Date();
    const [hours, minutes] = reminder.reminderTime.split(':').map(Number);
    
    let nextDate = new Date(now);
    nextDate.setHours(hours, minutes, 0, 0);

    // Si l'heure est déjà passée aujourd'hui, passer au jour suivant
    if (nextDate <= now) {
      nextDate.setDate(nextDate.getDate() + 1);
    }

    switch (reminder.frequency) {
      case 'daily':
        // Chaque jour à la même heure
        break;
      
      case 'alternate':
        // Un jour sur deux
        nextDate.setDate(nextDate.getDate() + 1);
        break;
      
      case 'specific_days':
        // Jours spécifiques de la semaine
        const daysOfWeek = JSON.parse(reminder.daysOfWeek || '[]');
        let found = false;
        let attempts = 0;
        
        while (!found && attempts < 7) {
          const dayOfWeek = nextDate.getDay(); // 0 = Dimanche, 1 = Lundi, etc.
          if (daysOfWeek.includes(dayOfWeek)) {
            found = true;
          } else {
            nextDate.setDate(nextDate.getDate() + 1);
            attempts++;
          }
        }
        break;
      
      default:
        // Par défaut: quotidien
        break;
    }

    return nextDate;
  }

  /**
   * Traite un rappel: génère l'audio et l'envoie via WhatsApp
   * @param {object} reminder - Objet reminder à traiter
   */
  async processReminder(reminder) {
    try {
      console.log(`📋 Processing reminder: ${reminder.medicationName} for ${reminder.phoneNumber}`);

      // Générer le message audio en Darija
      const audioPath = await ttsService.generateMedicationReminder(reminder.medicationName);
      const text = ttsService.reminderText(reminder.medicationName);

      // Envoyer via WhatsApp (ou mode démo). L'audio est gardé 24 h pour être écouté dans l'app.
      const mode = await whatsappService.sendReminder(reminder.phoneNumber, audioPath, text);

      // Mettre à jour le rappel dans la base de données
      const nextSend = this.calculateNextSend(reminder);
      await prisma.reminder.update({
        where: { id: reminder.id },
        data: {
          lastSent: new Date(),
          nextSend: nextSend,
          status: 'sent',
          lastAudio: path.basename(audioPath),
          errorMessage: mode === 'template'
            ? 'Fenêtre de 24 h fermée : modèle envoyé, le patient doit répondre pour recevoir les notes vocales'
            : null,
        },
      });

      console.log(`✅ Reminder sent successfully: ${reminder.medicationName}`);
    } catch (error) {
      console.error(`❌ Error processing reminder ${reminder.id}:`, error.message);

      // Marquer le rappel comme échoué
      await prisma.reminder.update({
        where: { id: reminder.id },
        data: {
          status: 'failed',
          errorMessage: error.message,
        },
      });
    }
  }

  /**
   * Vérifie et traite tous les rappels qui doivent être envoyés
   */
  async checkAndSendReminders() {
    try {
      const now = new Date();
      
      // Récupérer tous les rappels actifs dont nextSend est passé
      const remindersToSend = await prisma.reminder.findMany({
        where: {
          isActive: true,
          nextSend: {
            lte: now,
          },
        },
      });

      if (remindersToSend.length === 0) {
        console.log('ℹ️ No reminders to send at this time');
        return;
      }

      console.log(`📬 Found ${remindersToSend.length} reminder(s) to send`);

      // Traiter chaque rappel
      for (const reminder of remindersToSend) {
        await this.processReminder(reminder);
      }
    } catch (error) {
      console.error('❌ Error in checkAndSendReminders:', error);
    }
  }

  /**
   * Démarre le scheduler
   * Vérifie toutes les minutes
   */
  start() {
    if (this.isRunning) {
      console.log('⚠️ Scheduler is already running');
      return;
    }

    console.log('🚀 Starting scheduler...');
    
    // Tâche cron: s'exécute toutes les minutes
    this.task = cron.schedule('* * * * *', async () => {
      await this.checkAndSendReminders();
    });

    this.isRunning = true;
    console.log('✅ Scheduler started (checking every minute)');
  }

  /**
   * Arrête le scheduler
   */
  stop() {
    if (!this.isRunning) {
      console.log('⚠️ Scheduler is not running');
      return;
    }

    if (this.task) {
      this.task.stop();
      this.task = null;
    }

    this.isRunning = false;
    console.log('⏹️ Scheduler stopped');
  }

  /**
   * Nettoie les anciens fichiers audio (toutes les heures)
   */
  startCleanupTask() {
    cron.schedule('0 * * * *', () => {
      console.log('🧹 Running audio cleanup...');
      ttsService.cleanupOldAudioFiles();
    });
    console.log('✅ Audio cleanup task started (every hour)');
  }
}

module.exports = new SchedulerService();
