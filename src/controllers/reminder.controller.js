const prisma = require('../config/database');
const schedulerService = require('../services/scheduler.service');

/**
 * Controller pour la gestion des rappels de médicaments
 * CRUD complet + activation/désactivation
 */
class ReminderController {
  /**
   * Récupère tous les rappels
   */
  async getAllReminders(req, res) {
    try {
      const reminders = await prisma.reminder.findMany({
        orderBy: {
          createdAt: 'desc',
        },
      });
      res.json(reminders);
    } catch (error) {
      console.error('Error fetching reminders:', error);
      res.status(500).json({ error: 'Failed to fetch reminders' });
    }
  }

  /**
   * Récupère un rappel par ID
   */
  async getReminderById(req, res) {
    try {
      const { id } = req.params;
      const reminder = await prisma.reminder.findUnique({
        where: { id },
      });

      if (!reminder) {
        return res.status(404).json({ error: 'Reminder not found' });
      }

      res.json(reminder);
    } catch (error) {
      console.error('Error fetching reminder:', error);
      res.status(500).json({ error: 'Failed to fetch reminder' });
    }
  }

  /**
   * Crée un nouveau rappel
   */
  async createReminder(req, res) {
    try {
      const {
        patientName,
        phoneNumber,
        medicationName,
        reminderTime,
        frequency,
        daysOfWeek,
      } = req.body;

      // Validation basique
      if (!phoneNumber || !medicationName || !reminderTime || !frequency) {
        return res.status(400).json({
          error: 'Missing required fields: phoneNumber, medicationName, reminderTime, frequency',
        });
      }

      // Calculer la prochaine date d'envoi
      const now = new Date();
      const [hours, minutes] = reminderTime.split(':').map(Number);
      let nextSend = new Date(now);
      nextSend.setHours(hours, minutes, 0, 0);

      // Si l'heure est déjà passée aujourd'hui, passer au jour suivant
      if (nextSend <= now) {
        nextSend.setDate(nextSend.getDate() + 1);
      }

      // Ajuster selon la fréquence
      if (frequency === 'alternate') {
        nextSend.setDate(nextSend.getDate() + 1);
      } else if (frequency === 'specific_days' && daysOfWeek) {
        const days = JSON.parse(daysOfWeek);
        let found = false;
        let attempts = 0;
        
        while (!found && attempts < 7) {
          const dayOfWeek = nextSend.getDay();
          if (days.includes(dayOfWeek)) {
            found = true;
          } else {
            nextSend.setDate(nextSend.getDate() + 1);
            attempts++;
          }
        }
      }

      // Créer le rappel
      const reminder = await prisma.reminder.create({
        data: {
          patientName: patientName || null,
          phoneNumber,
          medicationName,
          reminderTime,
          frequency,
          daysOfWeek: daysOfWeek || null,
          isActive: true,
          nextSend,
          status: 'pending',
        },
      });

      console.log(`✅ Reminder created: ${medicationName} for ${phoneNumber}`);
      res.status(201).json(reminder);
    } catch (error) {
      console.error('Error creating reminder:', error);
      res.status(500).json({ error: 'Failed to create reminder' });
    }
  }

  /**
   * Met à jour un rappel
   */
  async updateReminder(req, res) {
    try {
      const { id } = req.params;
      const {
        patientName,
        phoneNumber,
        medicationName,
        reminderTime,
        frequency,
        daysOfWeek,
        isActive,
      } = req.body;

      // Recalculer nextSend si l'heure ou la fréquence change
      let nextSend = undefined;
      if (reminderTime || frequency) {
        const reminder = await prisma.reminder.findUnique({ where: { id } });
        const newTime = reminderTime || reminder.reminderTime;
        const newFrequency = frequency || reminder.frequency;
        const newDays = daysOfWeek || reminder.daysOfWeek;

        const now = new Date();
        const [hours, minutes] = newTime.split(':').map(Number);
        nextSend = new Date(now);
        nextSend.setHours(hours, minutes, 0, 0);

        if (nextSend <= now) {
          nextSend.setDate(nextSend.getDate() + 1);
        }

        if (newFrequency === 'alternate') {
          nextSend.setDate(nextSend.getDate() + 1);
        } else if (newFrequency === 'specific_days' && newDays) {
          const days = JSON.parse(newDays);
          let found = false;
          let attempts = 0;
          
          while (!found && attempts < 7) {
            const dayOfWeek = nextSend.getDay();
            if (days.includes(dayOfWeek)) {
              found = true;
            } else {
              nextSend.setDate(nextSend.getDate() + 1);
              attempts++;
            }
          }
        }
      }

      const reminder = await prisma.reminder.update({
        where: { id },
        data: {
          ...(patientName !== undefined && { patientName }),
          ...(phoneNumber !== undefined && { phoneNumber }),
          ...(medicationName !== undefined && { medicationName }),
          ...(reminderTime !== undefined && { reminderTime }),
          ...(frequency !== undefined && { frequency }),
          ...(daysOfWeek !== undefined && { daysOfWeek }),
          ...(isActive !== undefined && { isActive }),
          ...(nextSend !== undefined && { nextSend }),
          status: 'pending', // Reset status on update
          errorMessage: null,
        },
      });

      console.log(`✅ Reminder updated: ${reminder.id}`);
      res.json(reminder);
    } catch (error) {
      console.error('Error updating reminder:', error);
      res.status(500).json({ error: 'Failed to update reminder' });
    }
  }

  /**
   * Supprime un rappel
   */
  async deleteReminder(req, res) {
    try {
      const { id } = req.params;

      await prisma.reminder.delete({
        where: { id },
      });

      console.log(`✅ Reminder deleted: ${id}`);
      res.json({ message: 'Reminder deleted successfully' });
    } catch (error) {
      console.error('Error deleting reminder:', error);
      res.status(500).json({ error: 'Failed to delete reminder' });
    }
  }

  /**
   * Active/désactive un rappel (toggle)
   */
  async toggleReminder(req, res) {
    try {
      const { id } = req.params;

      const reminder = await prisma.reminder.findUnique({
        where: { id },
      });

      if (!reminder) {
        return res.status(404).json({ error: 'Reminder not found' });
      }

      const updatedReminder = await prisma.reminder.update({
        where: { id },
        data: {
          isActive: !reminder.isActive,
        },
      });

      console.log(`✅ Reminder toggled: ${id} -> ${updatedReminder.isActive}`);
      res.json(updatedReminder);
    } catch (error) {
      console.error('Error toggling reminder:', error);
      res.status(500).json({ error: 'Failed to toggle reminder' });
    }
  }

  /**
   * Réessaie l'envoi d'un rappel échoué
   */
  async retryFailedReminder(req, res) {
    try {
      const { id } = req.params;

      const reminder = await prisma.reminder.findUnique({
        where: { id },
      });

      if (!reminder) {
        return res.status(404).json({ error: 'Reminder not found' });
      }

      // Réinitialiser pour envoi immédiat
      const updatedReminder = await prisma.reminder.update({
        where: { id },
        data: {
          nextSend: new Date(),
          status: 'pending',
          errorMessage: null,
          isActive: true,
        },
      });

      console.log(`✅ Reminder retry scheduled: ${id}`);
      res.json(updatedReminder);
    } catch (error) {
      console.error('Error retrying reminder:', error);
      res.status(500).json({ error: 'Failed to retry reminder' });
    }
  }

  /**
   * Envoie un rappel immédiatement (pour tester sans attendre l'heure prévue)
   */
  async sendNow(req, res) {
    try {
      const { id } = req.params;
      const reminder = await prisma.reminder.findUnique({ where: { id } });

      if (!reminder) {
        return res.status(404).json({ error: 'Reminder not found' });
      }

      await schedulerService.processReminder(reminder);
      const updated = await prisma.reminder.findUnique({ where: { id } });
      res.json(updated);
    } catch (error) {
      console.error('Error sending reminder now:', error);
      res.status(500).json({ error: 'Failed to send reminder' });
    }
  }
}

module.exports = new ReminderController();
