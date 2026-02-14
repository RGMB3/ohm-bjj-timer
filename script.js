// Timer State
let timerState = {
    roundDuration: 300, // seconds
    restDuration: 60,   // seconds
    totalRounds: 5,
    currentRound: 0,
    timeRemaining: 0,
    isRunning: false,
    isResting: false,
    soundEnabled: true,
    intervalId: null
};

// Audio Context for Beeps
let audioContext = null;

// Sound Effects
const soundEffects = {
    roundStart: null,
    roundEnd: null,
    warning: null,
    complete: null
};

// Default presets
const defaultPresets = {
    sparring: { name: 'Sparring', round: 5, rest: 1, rounds: 5 },
    drilling: { name: 'Drilling', round: 3, rest: 0.5, rounds: 6 },
    competition: { name: 'Competition', round: 10, rest: 2, rounds: 3 },
    warmup: { name: 'Warm-up', round: 2, rest: 0.5, rounds: 4 }
};

// Current editing preset
let editingPreset = null;

// Initialize
function init() {
    updateClock();
    setInterval(updateClock, 1000);
    loadSettings();
    loadPresets();
    updatePresetLabels();
    updateDisplay();
    generateSounds();
}

// Generate sound effects
function generateSounds() {
    if (!audioContext) {
        initAudio();
    }

    // Round Start - Boxing bell (3 dings) - Lower, deeper tone
    soundEffects.roundStart = createBellSound(3, 520);

    // Round End - Single bell - Medium tone
    soundEffects.roundEnd = createBellSound(1, 600);

    // Warning - Sharp beep
    soundEffects.warning = createBeepSound(1100, 0.15);

    // Complete - Victory bells (3 high dings) - Higher, celebratory
    soundEffects.complete = createBellSound(3, 800);
}

function createBellSound(count = 1, frequency = 600) {
    return () => {
        if (!timerState.soundEnabled) return;

        for (let i = 0; i < count; i++) {
            setTimeout(() => {
                const now = audioContext.currentTime;

                // Create multiple oscillators for harmonic richness (bell has multiple frequencies)
                const fundamentalFreq = frequency;
                const harmonics = [1, 2.4, 3.8, 5.2]; // Bell-like harmonic ratios
                const gains = [1.0, 0.6, 0.4, 0.2]; // Decreasing amplitudes

                const masterGain = audioContext.createGain();
                masterGain.connect(audioContext.destination);

                harmonics.forEach((ratio, index) => {
                    const osc = audioContext.createOscillator();
                    const oscGain = audioContext.createGain();

                    osc.connect(oscGain);
                    oscGain.connect(masterGain);

                    // Use triangle wave for mellower tone
                    osc.type = 'triangle';
                    osc.frequency.setValueAtTime(fundamentalFreq * ratio, now);

                    // Individual harmonic envelope
                    oscGain.gain.setValueAtTime(0, now);
                    oscGain.gain.linearRampToValueAtTime(gains[index] * 0.3, now + 0.005);
                    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 2.0 - (index * 0.1));

                    osc.start(now);
                    osc.stop(now + 2.0);
                });

                // Master envelope - realistic bell decay
                masterGain.gain.setValueAtTime(1, now);
                masterGain.gain.exponentialRampToValueAtTime(0.01, now + 2.0);

            }, i * 500); // Slightly longer spacing
        }
    };
}

function createBeepSound(frequency = 1000, duration = 0.2) {
    return () => {
        if (!timerState.soundEnabled) return;

        const now = audioContext.currentTime;

        // Create a sharper, attention-getting warning sound
        const osc = audioContext.createOscillator();
        const gainNode = audioContext.createGain();

        osc.connect(gainNode);
        gainNode.connect(audioContext.destination);

        // Use square wave for sharper, more urgent sound
        osc.type = 'square';
        osc.frequency.setValueAtTime(frequency, now);

        // Sharp attack, quick decay for urgency
        gainNode.gain.setValueAtTime(0, now);
        gainNode.gain.linearRampToValueAtTime(0.25, now + 0.01);
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + duration);

        osc.start(now);
        osc.stop(now + duration);
    };
}

// Clock Display
function updateClock() {
    const now = new Date();
    let hours = now.getHours();
    const minutes = now.getMinutes().toString().padStart(2, '0');
    const seconds = now.getSeconds().toString().padStart(2, '0');
    const ampm = hours >= 12 ? 'PM' : 'AM';

    hours = hours % 12;
    hours = hours ? hours : 12; // Convert 0 to 12
    const hoursStr = hours.toString().padStart(2, '0');

    document.getElementById('currentTime').textContent = `${hoursStr}:${minutes}:${seconds} ${ampm}`;
}

// Timer Controls
function startTimer() {
    // Initialize audio context on first user interaction
    if (!audioContext) {
        initAudio();
        generateSounds();
    }

    if (timerState.currentRound === 0) {
        // Starting fresh - Round 1 begins
        timerState.currentRound = 1;
        timerState.timeRemaining = timerState.roundDuration;
        timerState.isResting = false;

        // Play round start sound for first round
        soundEffects.roundStart();
    }

    timerState.isRunning = true;

    if (!timerState.intervalId) {
        timerState.intervalId = setInterval(tick, 1000);
    }

    updateButtons();
    updateDisplay();
}

function pauseTimer() {
    timerState.isRunning = false;
    clearInterval(timerState.intervalId);
    timerState.intervalId = null;
    updateButtons();
}

function resetTimer() {
    pauseTimer();
    timerState.currentRound = 0;
    timerState.timeRemaining = 0;
    timerState.isResting = false;
    updateDisplay();
    updateButtons();
}

function tick() {
    if (!timerState.isRunning) return;

    timerState.timeRemaining--;

    // Warning beep at 10 seconds
    if (timerState.timeRemaining === 10) {
        soundEffects.warning();
    }

    // End of period
    if (timerState.timeRemaining <= 0) {
        if (timerState.isResting) {
            // End of rest, start next round
            timerState.currentRound++;
            if (timerState.currentRound > timerState.totalRounds) {
                // All rounds complete
                completeWorkout();
                return;
            }
            timerState.isResting = false;
            timerState.timeRemaining = timerState.roundDuration;
            soundEffects.roundStart(); // Start of round - boxing bell
        } else {
            // End of round, start rest
            if (timerState.currentRound === timerState.totalRounds) {
                // Last round, no rest
                completeWorkout();
                return;
            }
            timerState.isResting = true;
            timerState.timeRemaining = timerState.restDuration;
            soundEffects.roundEnd(); // End of round - single bell
        }
    }

    updateDisplay();
}

function completeWorkout() {
    pauseTimer();
    timerState.currentRound = timerState.totalRounds;
    timerState.timeRemaining = 0;
    soundEffects.complete(); // Completion fanfare
    updateDisplay();
}

// Display Updates
function updateDisplay() {
    const timerDisplay = document.querySelector('.timer-display');
    const timerLabel = document.getElementById('timerLabel');
    const timerValue = document.getElementById('timerValue');
    const roundInfo = document.getElementById('roundInfo');

    // Remove all state classes
    timerDisplay.classList.remove('work', 'rest', 'complete', 'warning');

    // Update based on state
    if (timerState.currentRound === 0) {
        timerLabel.textContent = 'READY';
        timerValue.textContent = formatTime(timerState.roundDuration);
        roundInfo.textContent = `${timerState.totalRounds} rounds × ${formatTime(timerState.roundDuration)}`;
    } else if (timerState.currentRound > timerState.totalRounds ||
               (timerState.currentRound === timerState.totalRounds && timerState.timeRemaining === 0)) {
        timerLabel.textContent = 'COMPLETE';
        timerValue.textContent = '00:00';
        roundInfo.textContent = `Finished ${timerState.totalRounds} rounds`;
        timerDisplay.classList.add('complete');
    } else {
        if (timerState.isResting) {
            timerLabel.textContent = 'REST';
            timerDisplay.classList.add('rest');
        } else {
            timerLabel.textContent = 'ROLL';
            timerDisplay.classList.add('work');
        }

        timerValue.textContent = formatTime(timerState.timeRemaining);
        roundInfo.textContent = `Round ${timerState.currentRound} of ${timerState.totalRounds}`;

        // Warning color in last 10 seconds of work
        if (!timerState.isResting && timerState.timeRemaining <= 10) {
            timerDisplay.classList.add('warning');
        }
    }
}

function updateButtons() {
    const startBtn = document.getElementById('startBtn');
    const pauseBtn = document.getElementById('pauseBtn');

    if (timerState.isRunning) {
        startBtn.disabled = true;
        pauseBtn.disabled = false;
    } else {
        startBtn.disabled = false;
        pauseBtn.disabled = true;
    }
}

// Helper Functions
function formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

// Settings
function toggleSettings() {
    const panel = document.getElementById('settingsPanel');
    panel.classList.toggle('open');
}

function loadPreset(preset) {
    const presets = getPresets();
    const p = presets[preset];

    if (!p) return;

    document.getElementById('roundMinutes').value = p.round;
    document.getElementById('restMinutes').value = p.rest * 60;
    document.getElementById('totalRounds').value = p.rounds;

    applySettings();
    toggleSettings();
}

function getPresets() {
    const saved = localStorage.getItem('bjjTimerPresets');
    if (saved) {
        return JSON.parse(saved);
    }
    return { ...defaultPresets };
}

function savePresets(presets) {
    localStorage.setItem('bjjTimerPresets', JSON.stringify(presets));
}

function loadPresets() {
    // Ensure presets exist in localStorage
    const presets = getPresets();
    savePresets(presets);
}

function updatePresetLabels() {
    const presets = getPresets();

    for (const [key, config] of Object.entries(presets)) {
        const nameElement = document.getElementById(`preset-${key}-name`);
        const label = document.getElementById(`preset-${key}-label`);

        if (nameElement) {
            nameElement.textContent = config.name || key.charAt(0).toUpperCase() + key.slice(1);
        }

        if (label) {
            const restDisplay = config.rest >= 1
                ? `${config.rest}min`
                : `${config.rest * 60}s`;
            label.textContent = `${config.round}min/${restDisplay} x ${config.rounds}`;
        }
    }
}

function editPreset(presetKey) {
    editingPreset = presetKey;
    const presets = getPresets();
    const preset = presets[presetKey];

    if (!preset) return;

    // Populate editor
    document.getElementById('editPresetDisplayName').value = preset.name || presetKey.charAt(0).toUpperCase() + presetKey.slice(1);
    document.getElementById('editRoundMinutes').value = preset.round;
    document.getElementById('editRestMinutes').value = preset.rest * 60;
    document.getElementById('editTotalRounds').value = preset.rounds;

    // Show editor
    document.getElementById('presetEditor').style.display = 'block';
}

function savePresetEdit() {
    if (!editingPreset) return;

    const name = document.getElementById('editPresetDisplayName').value.trim();
    const roundMinutes = parseFloat(document.getElementById('editRoundMinutes').value);
    const restSeconds = parseFloat(document.getElementById('editRestMinutes').value);
    const rounds = parseInt(document.getElementById('editTotalRounds').value);

    const presets = getPresets();
    presets[editingPreset] = {
        name: name || editingPreset.charAt(0).toUpperCase() + editingPreset.slice(1),
        round: roundMinutes,
        rest: restSeconds / 60,
        rounds: rounds
    };

    savePresets(presets);
    updatePresetLabels();
    cancelPresetEdit();
}

function cancelPresetEdit() {
    editingPreset = null;
    document.getElementById('presetEditor').style.display = 'none';
}

function togglePresetEditMode() {
    const toggle = document.getElementById('presetModeToggle');
    const editButtons = document.querySelectorAll('.preset-item-edit');
    const isActive = toggle.classList.contains('active');

    if (isActive) {
        // Exit edit mode
        toggle.classList.remove('active');
        toggle.textContent = 'edit';
        editButtons.forEach(btn => btn.style.display = 'none');
    } else {
        // Enter edit mode
        toggle.classList.add('active');
        toggle.textContent = 'done';
        editButtons.forEach(btn => btn.style.display = 'block');
    }
}

function applySettings() {
    const roundMinutes = parseInt(document.getElementById('roundMinutes').value);
    const restSeconds = parseInt(document.getElementById('restMinutes').value);
    const rounds = parseInt(document.getElementById('totalRounds').value);
    const soundEnabled = document.getElementById('soundEnabled').checked;

    timerState.roundDuration = roundMinutes * 60;
    timerState.restDuration = restSeconds;
    timerState.totalRounds = rounds;
    timerState.soundEnabled = soundEnabled;

    saveSettings();

    if (timerState.currentRound === 0) {
        updateDisplay();
    }
}

function saveSettings() {
    localStorage.setItem('bjjTimerSettings', JSON.stringify({
        roundDuration: timerState.roundDuration,
        restDuration: timerState.restDuration,
        totalRounds: timerState.totalRounds,
        soundEnabled: timerState.soundEnabled
    }));
}

function loadSettings() {
    const saved = localStorage.getItem('bjjTimerSettings');
    if (saved) {
        const settings = JSON.parse(saved);
        timerState.roundDuration = settings.roundDuration;
        timerState.restDuration = settings.restDuration;
        timerState.totalRounds = settings.totalRounds;
        timerState.soundEnabled = settings.soundEnabled;

        document.getElementById('roundMinutes').value = settings.roundDuration / 60;
        document.getElementById('restMinutes').value = settings.restDuration;
        document.getElementById('totalRounds').value = settings.totalRounds;
        document.getElementById('soundEnabled').checked = settings.soundEnabled;
    }
}

// Apply settings when inputs change
document.addEventListener('DOMContentLoaded', () => {
    const inputs = ['roundMinutes', 'restMinutes', 'totalRounds', 'soundEnabled'];
    inputs.forEach(id => {
        document.getElementById(id).addEventListener('change', applySettings);
    });
});

// Audio
function initAudio() {
    if (!audioContext) {
        audioContext = new (window.AudioContext || window.webkitAudioContext)();
    }
}

// Fullscreen
function toggleFullscreen() {
    if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(err => {
            console.log('Fullscreen error:', err);
        });
    } else {
        document.exitFullscreen();
    }
}

// Keyboard Shortcuts
document.addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
        e.preventDefault();
        if (timerState.isRunning) {
            pauseTimer();
        } else {
            startTimer();
        }
    } else if (e.code === 'KeyR') {
        resetTimer();
    } else if (e.code === 'KeyF') {
        toggleFullscreen();
    } else if (e.code === 'KeyS') {
        toggleSettings();
    }
});

// Initialize on load
init();
