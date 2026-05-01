// ===================================================================
//  Water Sort Puzzle — shared.js  (Fixed)
//  Fixes:
//   1. Music engine — single shared AudioContext, proper resume,
//      music persists across page interactions, no stale ctx refs
//   2. All button sounds wired globally
// ===================================================================

const TUBE_CAPACITY = 4;

const GameState = {
  currentLevel:  1,
  highestLevel:  1,
  moves:         0,
  selectedTube:  null,
  tubes:         [],
  history:       [],
  bestScores:    {},
  starsEarned:   {},
  freezesLeft:   3,
  hintsLeft:     3,
  undoLeft:      5,
  extraTubeUsed: false,
  soundEnabled:  true,
  musicEnabled:  true,
  isFrozen:      false,
  freezeTimeout: null,
  theme:         'dark'
};

// -------------------- LEVEL DATA --------------------
const LEVELS = [
  { tubes: [['red','red','blue','blue'], ['blue','blue','red','red'], [], []] },
  { tubes: [['red','blue','green','red'], ['green','red','blue','green'], ['blue','green','red','blue'], [], []] },
  { tubes: [['red','blue','green','yellow'], ['yellow','red','blue','green'], ['green','yellow','red','blue'], ['blue','green','yellow','red'], [], []] },
  { tubes: [['purple','red','blue','green'], ['green','purple','red','blue'], ['blue','green','purple','red'], ['red','blue','green','purple'], [], []] },
  { tubes: [['red','blue','red','blue'], ['green','yellow','green','yellow'], ['blue','red','blue','red'], ['yellow','green','yellow','green'], [], []] },
  { tubes: [['red','blue','green','yellow'], ['purple','red','blue','green'], ['yellow','purple','red','blue'], ['green','yellow','purple','red'], ['blue','green','yellow','purple'], [], []] },
  { tubes: [['orange','red','blue','green'], ['green','orange','red','blue'], ['blue','green','orange','red'], ['red','blue','green','orange'], [], []] },
  { tubes: [['red','blue','green','yellow'], ['purple','orange','red','blue'], ['green','yellow','purple','orange'], ['yellow','red','blue','green'], ['orange','purple','yellow','red'], ['blue','green','orange','purple'], [], []] },
  { tubes: [['pink','red','blue','green'], ['green','pink','red','blue'], ['blue','green','pink','red'], ['red','blue','green','pink'], ['cyan','cyan','cyan','pink'], ['cyan','cyan','cyan','cyan'], [], []] },
  { tubes: [['red','blue','green','yellow'], ['purple','orange','pink','cyan'], ['yellow','red','blue','green'], ['green','yellow','red','blue'], ['blue','green','yellow','red'], ['cyan','pink','orange','purple'], [], []] },
  { tubes: [['red','blue','green','yellow'], ['yellow','red','blue','green'], ['green','yellow','red','blue'], ['blue','green','yellow','red'], [], []] },
  { tubes: [['purple','orange','pink','purple'], ['orange','pink','purple','orange'], ['pink','purple','orange','pink'], [], []] },
  { tubes: [['red','blue','green','yellow'], ['purple','orange','red','blue'], ['green','yellow','purple','orange'], ['yellow','red','blue','green'], ['orange','purple','yellow','red'], ['blue','green','orange','purple'], [], []] },
  { tubes: [['cyan','pink','cyan','pink'], ['orange','purple','orange','purple'], ['pink','cyan','pink','cyan'], ['purple','orange','purple','orange'], [], []] },
  { tubes: [['red','blue','green','yellow'], ['purple','orange','pink','cyan'], ['yellow','red','blue','green'], ['green','yellow','red','blue'], ['blue','green','yellow','red'], ['cyan','pink','orange','purple'], [], []] }
];

const ALL_COLORS = ['red','blue','green','yellow','purple','orange','pink','cyan'];

function generateSolvableLevel(numColors, extraEmpty, scrambleSteps) {
  extraEmpty    = extraEmpty    || 2;
  scrambleSteps = scrambleSteps || 30;
  const colors = ALL_COLORS.slice(0, numColors);
  const tubes  = colors.map(function(c){ return [c,c,c,c]; });
  for (var e = 0; e < extraEmpty; e++) tubes.push([]);
  for (var step = 0; step < scrambleSteps; step++) {
    var candidates = [];
    for (var i = 0; i < tubes.length; i++) {
      if (!tubes[i].length) continue;
      var topColor = tubes[i][tubes[i].length - 1];
      for (var j = 0; j < tubes.length; j++) {
        if (i === j || tubes[j].length >= TUBE_CAPACITY) continue;
        var topJ = tubes[j].length ? tubes[j][tubes[j].length - 1] : null;
        if (topJ === null || topJ === topColor) candidates.push([i, j]);
      }
    }
    if (!candidates.length) break;
    var pick = candidates[Math.floor(Math.random() * candidates.length)];
    tubes[pick[1]].push(tubes[pick[0]].pop());
  }
  var solved = tubes.every(function(t){
    return t.length === 0 || (t.length === TUBE_CAPACITY && t.every(function(c){ return c === t[0]; }));
  });
  if (solved) return generateSolvableLevel(numColors, extraEmpty, scrambleSteps);
  return { tubes: tubes };
}

for (var _li = LEVELS.length; _li < 50; _li++) {
  var _nc = Math.min(4 + Math.floor(_li / 8), 8);
  LEVELS.push(generateSolvableLevel(_nc, 2, 25 + _li));
}

// -------------------- NAVIGATION --------------------
function navigateTo(page) {
  var routes = { home:'index.html', levels:'levels.html', help:'help.html', game:'game.html', aboutus:'aboutus.html' };
  if (routes[page]) window.location.href = routes[page];
}

// -------------------- PERSISTENCE --------------------
function saveProgress() {
  try {
    localStorage.setItem('waterSortProgress', JSON.stringify({
      highestLevel: GameState.highestLevel,
      soundEnabled: GameState.soundEnabled,
      musicEnabled: GameState.musicEnabled,
      bestScores:   GameState.bestScores,
      starsEarned:  GameState.starsEarned,
      theme:        GameState.theme
    }));
  } catch(e) {}
}

function loadProgress() {
  try {
    var saved = localStorage.getItem('waterSortProgress');
    if (saved) {
      var p = JSON.parse(saved);
      GameState.highestLevel = (p.highestLevel !== undefined) ? p.highestLevel : 1;
      GameState.soundEnabled = (p.soundEnabled !== undefined) ? p.soundEnabled : true;
      GameState.musicEnabled = (p.musicEnabled !== undefined) ? p.musicEnabled : true;
      GameState.bestScores   = p.bestScores   || {};
      GameState.starsEarned  = p.starsEarned  || {};
      GameState.theme        = p.theme        || 'dark';
    }
  } catch(e) {}
  applyTheme();
}

function saveGameSession() {
  try {
    localStorage.setItem('waterSortSession', JSON.stringify({
      currentLevel:  GameState.currentLevel,
      moves:         GameState.moves,
      tubes:         GameState.tubes,
      history:       GameState.history,
      freezesLeft:   GameState.freezesLeft,
      hintsLeft:     GameState.hintsLeft,
      undoLeft:      GameState.undoLeft,
      extraTubeUsed: GameState.extraTubeUsed
    }));
  } catch(e) {}
}

function loadGameSession() {
  try {
    var saved = localStorage.getItem('waterSortSession');
    if (saved) {
      var s = JSON.parse(saved);
      GameState.currentLevel  = s.currentLevel  || 1;
      GameState.moves         = s.moves         || 0;
      GameState.tubes         = s.tubes         || [];
      GameState.history       = s.history       || [];
      GameState.freezesLeft   = (s.freezesLeft  !== undefined) ? s.freezesLeft  : 3;
      GameState.hintsLeft     = (s.hintsLeft    !== undefined) ? s.hintsLeft    : 3;
      GameState.undoLeft      = (s.undoLeft     !== undefined) ? s.undoLeft     : 5;
      GameState.extraTubeUsed = s.extraTubeUsed || false;
    }
  } catch(e) {}
}

function clearGameSession() {
  try { localStorage.removeItem('waterSortSession'); } catch(e) {}
}

// -------------------- THEME --------------------
function applyTheme() {
  document.documentElement.setAttribute('data-theme', GameState.theme);
}
function toggleTheme() {
  GameState.theme = (GameState.theme === 'dark') ? 'light' : 'dark';
  applyTheme();
  saveProgress();
}

// ===================================================================
//  AUDIO ENGINE
//  Single AudioContext shared by SoundFX and MusicEngine.
//  getAudioCtx() always returns a resumed context.
// ===================================================================
var _sharedAudioCtx = null;

function getAudioCtx() {
  if (!_sharedAudioCtx) {
    try {
      _sharedAudioCtx = new (window.AudioContext || window.webkitAudioContext)();
    } catch(e) { return null; }
  }
  if (_sharedAudioCtx.state === 'suspended') {
    _sharedAudioCtx.resume();
  }
  return _sharedAudioCtx;
}

// ===================================================================
//  SOUND FX ENGINE
// ===================================================================
var SoundFX = (function() {

  function tone(freq, duration, type, vol, delay) {
    duration = duration || 0.1;
    type     = type     || 'sine';
    vol      = vol      || 0.13;
    delay    = delay    || 0;
    if (!GameState.soundEnabled) return;
    var c = getAudioCtx(); if (!c) return;
    var osc  = c.createOscillator();
    var gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, c.currentTime + delay);
    gain.gain.setValueAtTime(0, c.currentTime + delay);
    gain.gain.linearRampToValueAtTime(vol, c.currentTime + delay + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + delay + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(c.currentTime + delay);
    osc.stop(c.currentTime + delay + duration + 0.02);
  }

  function pourSound() {
    if (!GameState.soundEnabled) return;
    var c = getAudioCtx(); if (!c) return;
    // Noise burst (water sound)
    var bufSize = Math.floor(c.sampleRate * 0.4);
    var buf  = c.createBuffer(1, bufSize, c.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < bufSize; i++) data[i] = (Math.random() * 2 - 1) * 0.04;
    var noise  = c.createBufferSource();
    var nGain  = c.createGain();
    var filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 600;
    filter.Q.value = 2;
    noise.buffer = buf;
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(c.destination);
    nGain.gain.setValueAtTime(0.07, c.currentTime);
    nGain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.38);
    noise.start();
    noise.stop(c.currentTime + 0.4);
    // Tone glide
    var osc  = c.createOscillator();
    var gain = c.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(820, c.currentTime);
    osc.frequency.exponentialRampToValueAtTime(380, c.currentTime + 0.36);
    gain.gain.setValueAtTime(0.11, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.38);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start();
    osc.stop(c.currentTime + 0.4);
  }

  function clickSound() {
    if (!GameState.soundEnabled) return;
    var c = getAudioCtx(); if (!c) return;
    var osc  = c.createOscillator();
    var gain = c.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, c.currentTime);
    osc.frequency.exponentialRampToValueAtTime(280, c.currentTime + 0.06);
    gain.gain.setValueAtTime(0.09, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.07);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start();
    osc.stop(c.currentTime + 0.09);
  }

  function toggleSound(on) {
    var c = getAudioCtx(); if (!c) return;
    if (on) {
      // Allow playing even when soundEnabled is false momentarily (turning ON)
      var orig = GameState.soundEnabled;
      GameState.soundEnabled = true;
      tone(660, 0.09, 'sine', 0.12, 0);
      tone(880, 0.09, 'sine', 0.10, 0.08);
      GameState.soundEnabled = orig;
    } else {
      if (!GameState.soundEnabled) return;
      tone(440, 0.09, 'sine', 0.12, 0);
      tone(330, 0.09, 'sine', 0.10, 0.08);
    }
  }

  function themeToggleSound() {
    if (!GameState.soundEnabled) return;
    tone(740, 0.08, 'triangle', 0.1, 0);
    tone(987, 0.10, 'triangle', 0.08, 0.07);
  }

  function completeSound() {
    tone(784,  0.08, 'sine', 0.10, 0);
    tone(1047, 0.12, 'sine', 0.10, 0.09);
  }

  function freezeSound() {
    tone(900, 0.12, 'sine', 0.12, 0);
    tone(700, 0.12, 'sine', 0.12, 0.11);
    tone(500, 0.18, 'sine', 0.10, 0.23);
  }

  return {
    click   : clickSound,
    toggle  : toggleSound,
    theme   : themeToggleSound,
    select  : function(){ tone(660, 0.08, 'sine', 0.11); },
    pour    : pourSound,
    invalid : function(){ tone(160, 0.22, 'square', 0.08); },
    win     : function(){
      tone(523,  0.12, 'sine', 0.13, 0);
      tone(659,  0.12, 'sine', 0.13, 0.14);
      tone(784,  0.12, 'sine', 0.13, 0.28);
      tone(1047, 0.30, 'sine', 0.13, 0.42);
    },
    lose    : function(){
      tone(330, 0.20, 'sawtooth', 0.10, 0);
      tone(220, 0.30, 'sawtooth', 0.10, 0.22);
    },
    hint    : function(){ tone(880, 0.14, 'sine', 0.10); },
    undo    : function(){ tone(500, 0.08, 'triangle', 0.10); tone(350, 0.10, 'triangle', 0.08, 0.09); },
    freeze  : freezeSound,
    complete: completeSound
  };
}());

// ===================================================================
//  MUSIC ENGINE — ambient pentatonic loop, Web Audio only
//  FIX: uses getAudioCtx() directly (no stale cached ctx reference)
//       scheduleLoop checks playing flag before each phrase
//       start() is idempotent; stop() clears all timeouts
// ===================================================================
var MusicEngine = (function() {
  var masterGain  = null;
  var playing     = false;
  var loopTimeout = null;

  // Pentatonic scale — Hz values, two octaves
  var PENTA = [
    261.63, 293.66, 329.63, 392.00, 440.00,
    523.25, 587.33, 659.25, 783.99, 880.00
  ];

  function ensureMaster() {
    var c = getAudioCtx(); if (!c) return null;
    if (!masterGain) {
      masterGain = c.createGain();
      masterGain.gain.value = 0;
      masterGain.connect(c.destination);
    }
    return masterGain;
  }

  function padNote(freq, startTime, dur, vol) {
    vol = vol || 0.055;
    var c  = getAudioCtx(); if (!c) return;
    var mg = ensureMaster();  if (!mg) return;
    var osc  = c.createOscillator();
    var gain = c.createGain();
    var filt = c.createBiquadFilter();
    osc.type = 'sine';
    osc.frequency.value = freq;
    filt.type = 'lowpass';
    filt.frequency.value = 1400;
    filt.Q.value = 0.7;
    gain.gain.setValueAtTime(0, startTime);
    gain.gain.linearRampToValueAtTime(vol, startTime + 0.3);
    gain.gain.setValueAtTime(vol, startTime + dur - 0.4);
    gain.gain.linearRampToValueAtTime(0, startTime + dur);
    osc.connect(filt);
    filt.connect(gain);
    gain.connect(mg);
    osc.start(startTime);
    osc.stop(startTime + dur + 0.1);
  }

  function pluck(freq, startTime, vol) {
    vol = vol || 0.045;
    var c  = getAudioCtx(); if (!c) return;
    var mg = ensureMaster();  if (!mg) return;
    var osc  = c.createOscillator();
    var gain = c.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 1.0);
    osc.connect(gain);
    gain.connect(mg);
    osc.start(startTime);
    osc.stop(startTime + 1.1);
  }

  function shimmer(startTime) {
    var c  = getAudioCtx(); if (!c) return;
    var mg = ensureMaster();  if (!mg) return;
    var freq = PENTA[Math.floor(Math.random() * PENTA.length)] * 2;
    var osc  = c.createOscillator();
    var gain = c.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.025, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.38);
    osc.connect(gain);
    gain.connect(mg);
    osc.start(startTime);
    osc.stop(startTime + 0.42);
  }

  function noisePad(startTime, dur) {
    var c  = getAudioCtx(); if (!c) return;
    var mg = ensureMaster();  if (!mg) return;
    var bufSize = Math.floor(c.sampleRate * dur);
    var buf  = c.createBuffer(1, bufSize, c.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
    var src  = c.createBufferSource();
    var filt = c.createBiquadFilter();
    var gain = c.createGain();
    filt.type = 'bandpass';
    filt.frequency.value = 350;
    filt.Q.value = 0.4;
    src.buffer = buf;
    gain.gain.setValueAtTime(0, startTime);
    gain.gain.linearRampToValueAtTime(0.015, startTime + 0.8);
    gain.gain.setValueAtTime(0.015, startTime + dur - 0.8);
    gain.gain.linearRampToValueAtTime(0, startTime + dur);
    src.connect(filt);
    filt.connect(gain);
    gain.connect(mg);
    src.start(startTime);
    src.stop(startTime + dur + 0.1);
  }

  function playPhrase(startTime) {
    var c = getAudioCtx(); if (!c) return;
    // Ambient noise bed
    noisePad(startTime, 8.5);
    // Pick a random root
    var rootIdx = Math.floor(Math.random() * 5);
    var n0 = PENTA[rootIdx];
    var n1 = PENTA[(rootIdx + 2) % PENTA.length];
    var n2 = PENTA[(rootIdx + 4) % PENTA.length];
    // Pad chords
    padNote(n0, startTime,       4.2, 0.055);
    padNote(n1, startTime + 0.1, 4.2, 0.045);
    padNote(n0, startTime + 4.3, 4.0, 0.050);
    padNote(n2, startTime + 4.4, 4.0, 0.040);
    // Melodic plucks
    [0.6, 1.5, 2.3, 3.2, 4.1, 5.4, 6.2, 7.3].forEach(function(t) {
      var n = PENTA[Math.floor(Math.random() * PENTA.length)];
      pluck(n, startTime + t, 0.04 + Math.random() * 0.025);
    });
    // Shimmer sparkles
    [1.1, 2.9, 4.6, 6.5].forEach(function(t) {
      shimmer(startTime + t);
      shimmer(startTime + t + 0.14);
    });
  }

  function fadeGain(targetVol, duration) {
    var c  = getAudioCtx(); if (!c) return;
    var mg = ensureMaster();  if (!mg) return;
    mg.gain.cancelScheduledValues(c.currentTime);
    mg.gain.setValueAtTime(mg.gain.value, c.currentTime);
    mg.gain.linearRampToValueAtTime(targetVol, c.currentTime + duration);
  }

  function scheduleLoop() {
    if (!playing) return;
    var c = getAudioCtx(); if (!c) return;
    playPhrase(c.currentTime);
    // Schedule next phrase ~8 s later (slight overlap)
    loopTimeout = setTimeout(scheduleLoop, 8000);
  }

  return {
    start: function() {
      if (playing) return;          // already playing
      var c = getAudioCtx(); if (!c) return;
      ensureMaster();
      playing = true;
      fadeGain(1.0, 1.8);
      scheduleLoop();
    },
    stop: function() {
      playing = false;
      clearTimeout(loopTimeout);
      loopTimeout = null;
      fadeGain(0, 1.2);
    },
    isPlaying: function() { return playing; },
    setVolume: function(v) {
      var c  = getAudioCtx(); if (!c) return;
      var mg = ensureMaster();  if (!mg) return;
      mg.gain.cancelScheduledValues(c.currentTime);
      mg.gain.setValueAtTime(v, c.currentTime);
    }
  };
}());

// ===================================================================
//  GLOBAL BUTTON SOUND WIRING
// ===================================================================
function wireButtonSounds() {
  // Regular buttons — soft click
  var btns = document.querySelectorAll(
    'button, .btn-primary, .btn-secondary, .btn-icon, .nav-link'
  );
  for (var i = 0; i < btns.length; i++) {
    (function(el) {
      if (el.dataset.soundWired) return;
      el.dataset.soundWired = '1';
      el.addEventListener('click', function() {
        // Skip buttons that fire their own richer sounds
        var skipIds = ['playBtn','hintBtn','undoBtn','freezeBtn',
                       'retryBtn','retryModalBtn','extraTubeBtn',
                       'pauseBtn','nextLevelBtn','musicBtn'];
        if (!el.id || skipIds.indexOf(el.id) === -1) {
          SoundFX.click();
        }
      });
    })(btns[i]);
  }

  // Toggle switches — on/off chord
  var toggles = document.querySelectorAll('.toggle-switch');
  for (var j = 0; j < toggles.length; j++) {
    (function(el) {
      if (el.dataset.soundWired) return;
      el.dataset.soundWired = '1';
      el.addEventListener('click', function() {
        // After the click the class has already toggled
        SoundFX.toggle(el.classList.contains('active'));
      });
    })(toggles[j]);
  }

  // Theme button
  var themeBtns = document.querySelectorAll('#themeBtn, .theme-btn');
  for (var k = 0; k < themeBtns.length; k++) {
    (function(el) {
      if (el.dataset.soundWired) return;
      el.dataset.soundWired = '1';
      el.addEventListener('click', function() { SoundFX.theme(); });
    })(themeBtns[k]);
  }
}

function rewireButtonSounds() { wireButtonSounds(); }

// Wire sounds after DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', wireButtonSounds);
} else {
  wireButtonSounds();
}

// ── Music auto-start on first user interaction (browser policy) ──
// Uses a one-shot listener; after it fires, music runs until stopped.
function _tryStartMusic() {
  var c = getAudioCtx();   // ensure context exists and is resumed
  if (c && GameState.musicEnabled && !MusicEngine.isPlaying()) {
    MusicEngine.start();
  }
  document.removeEventListener('click',   _tryStartMusic);
  document.removeEventListener('keydown', _tryStartMusic);
  document.removeEventListener('touchstart', _tryStartMusic);
}
document.addEventListener('click',      _tryStartMusic);
document.addEventListener('keydown',    _tryStartMusic);
document.addEventListener('touchstart', _tryStartMusic);

window.addEventListener('beforeunload', function() { saveProgress(); });
