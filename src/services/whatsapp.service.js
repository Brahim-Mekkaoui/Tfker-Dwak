const axios = require('axios');
const fs = require('fs');
const path = require('path');

/**
 * Service WhatsApp pour l'API Meta Cloud
 * - Mode réel : ACCESS_TOKEN et PHONE_NUMBER_ID définis
 * - Mode démo : sans ces variables, rien n'est envoyé (l'audio reste écoutable dans l'app)
 */
class WhatsAppService {
  constructor() {
    const version = process.env.GRAPH_API_VERSION || 'v23.0';
    this.baseUrl = `https://graph.facebook.com/${version}`;
    this.phoneNumberId = process.env.PHONE_NUMBER_ID;
    this.accessToken = process.env.ACCESS_TOKEN;
    // Modèle envoyé quand la fenêtre de 24 h est fermée (hello_world existe sur tout compte de test)
    this.templateName = process.env.WHATSAPP_TEMPLATE_NAME || 'hello_world';
    this.templateLang = process.env.WHATSAPP_TEMPLATE_LANG || 'en_US';
  }

  isConfigured() {
    return Boolean(this.accessToken && this.phoneNumberId);
  }

  /**
   * Normalise un numéro marocain : "06 12 34 56 78", "+212612345678", "00212..." -> "212612345678"
   */
  normalizePhone(phone) {
    let digits = String(phone).replace(/\D/g, '');
    if (digits.startsWith('00')) digits = digits.slice(2);
    if (digits.length === 10 && digits.startsWith('0')) digits = `212${digits.slice(1)}`;
    return digits;
  }

  headers(extra = {}) {
    return { Authorization: `Bearer ${this.accessToken}`, ...extra };
  }

  /**
   * Upload un fichier audio sur les serveurs Meta
   * @returns {Promise<string>} - ID du média uploadé
   */
  async uploadAudio(audioPath) {
    const formData = new FormData();
    const blob = new Blob([fs.readFileSync(audioPath)], { type: 'audio/mpeg' });
    formData.append('file', blob, path.basename(audioPath));
    formData.append('type', 'audio/mpeg');
    formData.append('messaging_product', 'whatsapp');

    const response = await axios.post(`${this.baseUrl}/${this.phoneNumberId}/media`, formData, {
      headers: this.headers(),
    });
    return response.data.id;
  }

  async postMessage(payload) {
    const response = await axios.post(
      `${this.baseUrl}/${this.phoneNumberId}/messages`,
      { messaging_product: 'whatsapp', ...payload },
      { headers: this.headers({ 'Content-Type': 'application/json' }) }
    );
    return response.data;
  }

  async sendVoiceMessage(to, audioPath) {
    const mediaId = await this.uploadAudio(audioPath);
    return this.postMessage({ to, type: 'audio', audio: { id: mediaId } });
  }

  async sendTextMessage(to, message) {
    return this.postMessage({ to, type: 'text', text: { body: message } });
  }

  async sendTemplate(to) {
    return this.postMessage({
      to,
      type: 'template',
      template: { name: this.templateName, language: { code: this.templateLang } },
    });
  }

  /**
   * Envoie un rappel : note vocale + texte.
   * Si le patient n'a pas écrit au numéro depuis 24 h, Meta refuse les messages libres
   * (erreur 131047) : on envoie alors le modèle pour l'inviter à répondre.
   * @returns {Promise<string>} - 'demo' | 'voice' | 'template'
   */
  async sendReminder(phone, audioPath, text) {
    if (!this.isConfigured()) {
      console.log(`🧪 [DEMO] Rappel non envoyé à ${phone} (WhatsApp non configuré)`);
      return 'demo';
    }

    const to = this.normalizePhone(phone);
    try {
      await this.sendVoiceMessage(to, audioPath);
      await this.sendTextMessage(to, text);
      console.log(`✅ Rappel vocal envoyé à ${to}`);
      return 'voice';
    } catch (error) {
      const apiError = error.response?.data?.error;
      if (apiError?.code === 131047) {
        console.log(`ℹ️ Fenêtre de 24 h fermée pour ${to}, envoi du modèle "${this.templateName}"`);
        try {
          await this.sendTemplate(to);
          return 'template';
        } catch (templateError) {
          throw new Error(this.describeError(templateError));
        }
      }
      throw new Error(this.describeError(error));
    }
  }

  describeError(error) {
    const apiError = error.response?.data?.error;
    if (!apiError) return error.message;
    const hints = {
      190: 'jeton ACCESS_TOKEN expiré ou invalide',
      131030: "numéro non autorisé : ajoutez-le dans la liste des destinataires de test sur Meta",
      132001: 'modèle WhatsApp introuvable',
    };
    return `WhatsApp ${apiError.code}: ${hints[apiError.code] || apiError.message}`;
  }
}

module.exports = new WhatsAppService();
