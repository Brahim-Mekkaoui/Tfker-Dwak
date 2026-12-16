const gtts = require('gtts');
const fs = require('fs');
const path = require('path');

/**
 * Service TTS (Text-to-Speech) pour générer des fichiers audio en Darija
 * Utilise Google Text-to-Speech
 */
class TTSService {
  constructor() {
    this.language = process.env.TTS_LANGUAGE || 'ar'; // ar pour arabe/darija
    this.audioDir = path.join(__dirname, '../../audio');
    
    // Créer le dossier audio s'il n'existe pas
    if (!fs.existsSync(this.audioDir)) {
      fs.mkdirSync(this.audioDir, { recursive: true });
      console.log('📁 Audio directory created:', this.audioDir);
    }
  }

  /**
   * Génère un fichier audio MP3 à partir du texte
   * @param {string} text - Texte à convertir en audio (en Darija)
   * @param {string} filename - Nom du fichier de sortie (sans extension)
   * @returns {Promise<string>} - Chemin complet du fichier audio généré
   */
  async generateAudio(text, filename) {
    return new Promise((resolve, reject) => {
      const audioPath = path.join(this.audioDir, `${filename}.mp3`);
      
      // Initialiser gtts avec le texte et la langue
      const tts = new gtts(text, this.language);
      
      // Sauvegarder le fichier audio
      tts.save(audioPath, (err) => {
        if (err) {
          console.error('❌ Error generating audio:', err);
          reject(new Error('Failed to generate audio file'));
        } else {
          console.log('✅ Audio generated successfully:', audioPath);
          resolve(audioPath);
        }
      });
    });
  }

  /**
   * Génère le message de rappel de médicament en Darija
   * @param {string} medicationName - Nom du médicament
   * @returns {Promise<string>} - Chemin du fichier audio généré
   */
  async generateMedicationReminder(medicationName) {
    const message = this.reminderText(medicationName);

    // Nom de fichier unique et sans caractères spéciaux (servi publiquement via /audio)
    const safeName = medicationName.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 40);
    const filename = `reminder_${Date.now()}_${safeName}`;

    return await this.generateAudio(message, filename);
  }

  /**
   * Texte du rappel en Darija (écriture arabe, lue par la voix arabe de Google)
   */
  reminderText(medicationName) {
    return `السلام عليكم، دابا وقت الدوا ديالك: ${medicationName}. الله يشافيك.`;
  }

  /**
   * Nettoie les anciens fichiers audio (plus de 24h)
   */
  cleanupOldAudioFiles() {
    try {
      const files = fs.readdirSync(this.audioDir);
      const now = Date.now();
      const maxAge = 24 * 60 * 60 * 1000; // 24 heures en millisecondes

      files.forEach((file) => {
        const filePath = path.join(this.audioDir, file);
        const stats = fs.statSync(filePath);
        const fileAge = now - stats.mtimeMs;

        if (fileAge > maxAge) {
          fs.unlinkSync(filePath);
          console.log('🗑️ Old audio file deleted:', file);
        }
      });
    } catch (error) {
      console.error('⚠️ Error cleaning up old audio files:', error.message);
    }
  }
}

module.exports = new TTSService();
