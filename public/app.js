// Tfeker Dwak - Application JavaScript
// Gestion de l'interface et des appels API

// Configuration
const API_BASE = '/api';
let authToken = localStorage.getItem('authToken');

// Éléments DOM
const screens = {
    login: document.getElementById('loginScreen'),
    main: document.getElementById('mainScreen'),
    addReminder: document.getElementById('addReminderScreen'),
    remindersList: document.getElementById('remindersListScreen'),
};

// Initialisation
document.addEventListener('DOMContentLoaded', () => {
    initEventListeners();
    checkAuth();
    loadConfig();
});

// Afficher un bandeau si WhatsApp n'est pas configuré (mode démo)
async function loadConfig() {
    try {
        const config = await fetch('/config').then(r => r.json());
        if (config.demoMode) {
            const banner = document.createElement('div');
            banner.className = 'demo-banner';
            banner.innerHTML = '<i class="fas fa-flask"></i> Mode démo : les rappels ne sont pas envoyés sur WhatsApp, écoutez-les ici.';
            document.body.prepend(banner);
        }
    } catch (error) {
        console.error('Error loading config:', error);
    }
}

// Vérifier l'authentification
function checkAuth() {
    if (authToken) {
        showScreen('main');
        loadStats();
    } else {
        showScreen('login');
    }
}

// Initialiser les écouteurs d'événements
function initEventListeners() {
    // Login
    document.getElementById('loginForm').addEventListener('submit', handleLogin);
    document.getElementById('logoutBtn').addEventListener('click', handleLogout);

    // Navigation
    document.getElementById('addReminderBtn').addEventListener('click', () => showScreen('addReminder'));
    document.getElementById('viewRemindersBtn').addEventListener('click', () => {
        loadReminders();
        showScreen('remindersList');
    });
    document.getElementById('backToMainBtn').addEventListener('click', () => showScreen('main'));
    document.getElementById('backToMainFromListBtn').addEventListener('click', () => {
        showScreen('main');
        loadStats();
    });
    document.getElementById('addFirstReminderBtn').addEventListener('click', () => showScreen('addReminder'));

    // Formulaire d'ajout
    document.getElementById('addReminderForm').addEventListener('submit', handleAddReminder);
    document.getElementById('frequency').addEventListener('change', handleFrequencyChange);
    document.getElementById('voiceInputBtn').addEventListener('click', handleVoiceInput);
}

// Afficher un écran
function showScreen(screenName) {
    Object.values(screens).forEach(screen => screen.classList.add('hidden'));
    screens[screenName].classList.remove('hidden');
}

// Gérer le login
async function handleLogin(e) {
    e.preventDefault();
    const password = document.getElementById('password').value;

    showLoading(true);

    try {
        const response = await fetch('/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ password }),
        });

        const data = await response.json();

        if (data.success) {
            authToken = data.token;
            localStorage.setItem('authToken', authToken);
            showScreen('main');
            loadStats();
            showToast('Login réussi', 'success');
        } else {
            showToast('Mot de passe incorrect', 'error');
        }
    } catch (error) {
        console.error('Login error:', error);
        showToast('Erreur de connexion', 'error');
    } finally {
        showLoading(false);
    }
}

// Gérer le logout
function handleLogout() {
    authToken = null;
    localStorage.removeItem('authToken');
    showScreen('login');
    showToast('Déconnexion réussie', 'success');
}

// Charger les statistiques
async function loadStats() {
    try {
        const reminders = await fetchWithAuth('/reminders');
        const active = reminders.filter(r => r.isActive).length;
        const sent = reminders.filter(r => r.status === 'sent').length;

        document.getElementById('activeCount').textContent = active;
        document.getElementById('sentCount').textContent = sent;
    } catch (error) {
        console.error('Error loading stats:', error);
    }
}

// Charger la liste des rappels
async function loadReminders() {
    showLoading(true);

    try {
        const reminders = await fetchWithAuth('/reminders');
        renderReminders(reminders);
    } catch (error) {
        console.error('Error loading reminders:', error);
        showToast('Erreur de chargement', 'error');
    } finally {
        showLoading(false);
    }
}

// Afficher les rappels
function renderReminders(reminders) {
    const container = document.getElementById('remindersList');
    const emptyState = document.getElementById('emptyState');

    if (reminders.length === 0) {
        container.innerHTML = '';
        emptyState.classList.remove('hidden');
        return;
    }

    emptyState.classList.add('hidden');
    container.innerHTML = reminders.map(reminder => createReminderCard(reminder)).join('');

    // Attacher les événements aux boutons
    reminders.forEach(reminder => {
        document.getElementById(`toggle-${reminder.id}`).addEventListener('change', () => toggleReminder(reminder.id));
        document.getElementById(`delete-${reminder.id}`).addEventListener('click', () => deleteReminder(reminder.id));
        
        document.getElementById(`sendnow-${reminder.id}`).addEventListener('click', () => sendNow(reminder.id));

        if (reminder.status === 'failed') {
            document.getElementById(`retry-${reminder.id}`).addEventListener('click', () => retryReminder(reminder.id));
        }
    });
}

// Créer une carte de rappel
function createReminderCard(reminder) {
    const statusClass = reminder.status === 'failed' ? 'failed' : reminder.status === 'sent' ? 'sent' : '';
    const statusText = reminder.status === 'pending' ? 'En attente' : 
                      reminder.status === 'sent' ? 'Envoyé' : 'Échoué';
    const statusClassBadge = `status-${reminder.status}`;

    const nextSend = new Date(reminder.nextSend);
    const nextSendText = nextSend.toLocaleString('fr-FR', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        hour: '2-digit',
        minute: '2-digit',
    });

    const frequencyText = reminder.frequency === 'daily' ? 'Kul nhar' :
                        reminder.frequency === 'alternate' ? 'Nhar w nhar' : 'Ayam mou3ayanin';

    const retryButton = reminder.status === 'failed' ? 
        `<button id="retry-${reminder.id}" class="btn btn-warning">
            <i class="fas fa-redo"></i> Réessayer
        </button>` : '';

    return `
        <div class="reminder-card ${!reminder.isActive ? 'inactive' : ''} ${statusClass}">
            <div class="reminder-header">
                <div>
                    <div class="reminder-title">${reminder.medicationName}</div>
                    <div class="reminder-time">${reminder.reminderTime}</div>
                </div>
                <label class="toggle-switch">
                    <input type="checkbox" id="toggle-${reminder.id}" ${reminder.isActive ? 'checked' : ''}>
                    <span class="toggle-slider"></span>
                </label>
            </div>
            
            <div class="reminder-details">
                <div class="reminder-detail">
                    <i class="fas fa-phone"></i>
                    ${reminder.phoneNumber}
                </div>
                <div class="reminder-detail">
                    <i class="fas fa-calendar-alt"></i>
                    ${frequencyText}
                </div>
                ${reminder.patientName ? `
                    <div class="reminder-detail">
                        <i class="fas fa-user"></i>
                        ${reminder.patientName}
                    </div>
                ` : ''}
            </div>

            <span class="reminder-status ${statusClassBadge}">${statusText}</span>
            
            <div class="reminder-next-send">
                <i class="fas fa-clock"></i> Prochain envoi: ${nextSendText}
            </div>

            ${reminder.errorMessage ? `
                <div class="reminder-detail" style="color: var(--danger-color); margin-bottom: 10px;">
                    <i class="fas fa-exclamation-triangle"></i>
                    ${reminder.errorMessage}
                </div>
            ` : ''}

            ${reminder.lastAudio ? `
                <audio class="reminder-audio" controls preload="none" src="/audio/${encodeURIComponent(reminder.lastAudio)}"></audio>
            ` : ''}

            <div class="reminder-actions">
                <button id="sendnow-${reminder.id}" class="btn btn-primary">
                    <i class="fas fa-paper-plane"></i> Envoyer maintenant
                </button>
                ${retryButton}
                <button id="delete-${reminder.id}" class="btn btn-danger">
                    <i class="fas fa-trash"></i> Supprimer
                </button>
            </div>
        </div>
    `;
}

// Gérer le changement de fréquence
function handleFrequencyChange(e) {
    const specificDaysGroup = document.getElementById('specificDaysGroup');
    
    if (e.target.value === 'specific_days') {
        specificDaysGroup.classList.remove('hidden');
    } else {
        specificDaysGroup.classList.add('hidden');
    }
}

// Gérer la saisie vocale
function handleVoiceInput() {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
        showToast('Saisie vocale non supportée', 'error');
        return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    
    recognition.lang = 'fr-FR';
    recognition.continuous = false;
    recognition.interimResults = false;

    const btn = document.getElementById('voiceInputBtn');
    btn.classList.add('listening');

    recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        document.getElementById('medicationName').value = transcript;
        btn.classList.remove('listening');
    };

    recognition.onerror = (event) => {
        console.error('Speech recognition error:', event.error);
        btn.classList.remove('listening');
        showToast('Erreur de reconnaissance vocale', 'error');
    };

    recognition.onend = () => {
        btn.classList.remove('listening');
    };

    recognition.start();
}

// Ajouter un rappel
async function handleAddReminder(e) {
    e.preventDefault();

    const medicationName = document.getElementById('medicationName').value;
    const phoneNumber = document.getElementById('phoneNumber').value;
    const reminderTime = document.getElementById('reminderTime').value;
    const frequency = document.getElementById('frequency').value;
    const patientName = document.getElementById('patientName').value;

    let daysOfWeek = null;
    if (frequency === 'specific_days') {
        const checkedDays = Array.from(document.querySelectorAll('input[name="days"]:checked'))
            .map(cb => parseInt(cb.value));
        
        if (checkedDays.length === 0) {
            showToast('Sélectionnez au moins un jour', 'error');
            return;
        }
        
        daysOfWeek = JSON.stringify(checkedDays);
    }

    showLoading(true);

    try {
        const reminder = await fetchWithAuth('/reminders', {
            method: 'POST',
            body: JSON.stringify({
                medicationName,
                phoneNumber,
                reminderTime,
                frequency,
                daysOfWeek,
                patientName: patientName || null,
            }),
        });

        showToast('Rappel ajouté avec succès', 'success');
        document.getElementById('addReminderForm').reset();
        document.getElementById('specificDaysGroup').classList.add('hidden');
        showScreen('main');
        loadStats();
    } catch (error) {
        console.error('Error adding reminder:', error);
        showToast('Erreur lors de l\'ajout', 'error');
    } finally {
        showLoading(false);
    }
}

// Toggle un rappel
async function toggleReminder(id) {
    try {
        await fetchWithAuth(`/reminders/${id}/toggle`, { method: 'POST' });
        loadReminders();
        loadStats();
    } catch (error) {
        console.error('Error toggling reminder:', error);
        showToast('Erreur', 'error');
    }
}

// Supprimer un rappel
async function deleteReminder(id) {
    if (!confirm('Êtes-vous sûr de vouloir supprimer ce rappel ?')) {
        return;
   }

    showLoading(true);

    try {
        await fetchWithAuth(`/reminders/${id}`, { method: 'DELETE' });
        showToast('Rappel supprimé', 'success');
        loadReminders();
        loadStats();
    } catch (error) {
        console.error('Error deleting reminder:', error);
        showToast('Erreur de suppression', 'error');
    } finally {
        showLoading(false);
    }
}

// Réessayer un rappel échoué
async function retryReminder(id) {
    showLoading(true);

    try {
        await fetchWithAuth(`/reminders/${id}/retry`, { method: 'POST' });
        showToast('Rappel programmé pour réessai', 'success');
        loadReminders();
    } catch (error) {
        console.error('Error retrying reminder:', error);
        showToast('Erreur', 'error');
    } finally {
        showLoading(false);
    }
}

// Envoyer un rappel immédiatement
async function sendNow(id) {
    showLoading(true);

    try {
        const reminder = await fetchWithAuth(`/reminders/${id}/send-now`, { method: 'POST' });
        showToast(reminder.status === 'failed' ? 'Échec de l\'envoi' : 'Rappel envoyé', reminder.status === 'failed' ? 'error' : 'success');
        loadReminders();
        loadStats();
    } catch (error) {
        console.error('Error sending reminder:', error);
        showToast('Erreur', 'error');
    } finally {
        showLoading(false);
    }
}

// Fetch avec authentification
async function fetchWithAuth(endpoint, options = {}) {
    const url = `${API_BASE}${endpoint}`;
    
    const headers = {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${authToken}`,
        ...options.headers,
    };

    const response = await fetch(url, {
        ...options,
        headers,
    });

    if (response.status === 401 || response.status === 403) {
        handleLogout();
        throw new Error('Unauthorized');
    }

    if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
    }

    return response.json();
}

// Afficher/masquer le loading
function showLoading(show) {
    const overlay = document.getElementById('loadingOverlay');
    if (show) {
        overlay.classList.remove('hidden');
    } else {
        overlay.classList.add('hidden');
    }
}

// Afficher un toast
function showToast(message, type = 'info') {
    const toast = document.getElementById('toast');
    const toastMessage = document.getElementById('toastMessage');
    
    toast.className = `toast ${type}`;
    toastMessage.textContent = message;
    toast.classList.remove('hidden');

    setTimeout(() => {
        toast.classList.add('hidden');
    }, 3000);
}

// Service Worker Registration (PWA)
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js')
            .then(registration => {
                console.log('ServiceWorker registered:', registration);
            })
            .catch(error => {
                console.log('ServiceWorker registration failed:', error);
            });
    });
}
