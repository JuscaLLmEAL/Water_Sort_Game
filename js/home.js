loadProgress();
loadGameSession();

// ---- Theme button ----
const themeBtn = document.getElementById('themeBtn');
function updateThemeBtn() { themeBtn.textContent = GameState.theme === 'dark' ? '🌙' : '☀️'; }
updateThemeBtn();
themeBtn.addEventListener('click', () => { toggleTheme(); updateThemeBtn(); });

// ---- Reflect saved toggle states ----
document.getElementById('soundToggle').classList.toggle('active', GameState.soundEnabled);
document.getElementById('musicToggle').classList.toggle('active', GameState.musicEnabled);

// ---- Continue button ----
const continueBtn = document.getElementById('continueBtn');
const continueLvl = document.getElementById('continueLvl');
if (GameState.tubes && GameState.tubes.length > 0 && GameState.moves > 0) {
  continueBtn.style.display = '';
  continueLvl.textContent = GameState.currentLevel;
  continueBtn.addEventListener('click', () => {
    SoundFX.click();
    navigateTo('game');
  });
}

// ---- Stats ----
const completedCount = Object.keys(GameState.starsEarned || {}).length;
const totalStars     = Object.values(GameState.starsEarned || {}).reduce((a, b) => a + b, 0);
if (completedCount > 0 || GameState.highestLevel > 1) {
  document.getElementById('statsBlock').style.display = '';
  document.getElementById('statHighest').textContent   = GameState.highestLevel;
  document.getElementById('statStars').textContent     = totalStars;
  document.getElementById('statCompleted').textContent = completedCount;
}

// ---- Play button ----
document.getElementById('playBtn').addEventListener('click', () => {
  SoundFX.select();
  navigateTo('levels');
});

// ---- Sound toggle ----
document.getElementById('soundToggle').addEventListener('click', function () {
  const willBeOn = !this.classList.contains('active');
  this.classList.toggle('active');
  GameState.soundEnabled = this.classList.contains('active');
  saveProgress();
  // Play feedback sound (if turning ON, play after enabling)
  if (GameState.soundEnabled) SoundFX.toggle(true);
});

// ---- Music toggle ----
document.getElementById('musicToggle').addEventListener('click', function () {
  this.classList.toggle('active');
  GameState.musicEnabled = this.classList.contains('active');
  saveProgress();
  if (GameState.musicEnabled) {
    MusicEngine.start();
  } else {
    MusicEngine.stop();
  }
});
