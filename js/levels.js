loadProgress();

// ---- Theme button ----
const themeBtn = document.getElementById('themeBtn');
if (themeBtn) {
  themeBtn.textContent = GameState.theme === 'dark' ? '🌙' : '☀️';
  themeBtn.addEventListener('click', () => {
    toggleTheme();
    themeBtn.textContent = GameState.theme === 'dark' ? '🌙' : '☀️';
  });
}

function renderLevels() {
  const grid = document.getElementById('levelsGrid');
  grid.innerHTML = '';
  let completedCount = 0;

  LEVELS.forEach((_, index) => {
    const levelNum    = index + 1;
    const isUnlocked  = levelNum <= GameState.highestLevel;
    const stars       = GameState.starsEarned[levelNum] || 0;
    const isCompleted = stars > 0;
    const best        = GameState.bestScores[levelNum];

    if (isCompleted) completedCount++;

    const card = document.createElement('div');
    card.className = `level-card ${isCompleted ? 'completed' : ''} ${!isUnlocked ? 'locked' : ''}`;

    if (isUnlocked) {
      card.innerHTML = `
        <span class="lvl-num">${levelNum}</span>
        <div class="lvl-stars">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</div>
        ${best !== undefined ? `<div class="lvl-best">Best: ${best}</div>` : ''}
      `;
      card.addEventListener('click', () => {
        SoundFX.select();
        startLevel(levelNum);
      });
    } else {
      card.innerHTML = `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
          <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
        </svg>
      `;
      card.addEventListener('click', () => SoundFX.invalid());
    }

    grid.appendChild(card);
  });

  // Re-wire button sounds after rendering cards
  rewireButtonSounds();

  // Update progress bar
  const pct = Math.round((completedCount / LEVELS.length) * 100);
  const bar  = document.getElementById('progressBar');
  const lbl  = document.getElementById('progressLabel');
  if (bar) bar.style.width = pct + '%';
  if (lbl) lbl.textContent = `${completedCount} / ${LEVELS.length}`;
}

function startLevel(levelNum) {
  GameState.currentLevel  = levelNum;
  GameState.moves         = 0;
  GameState.selectedTube  = null;
  GameState.tubes         = LEVELS[levelNum - 1].tubes.map(t => [...t]);
  GameState.history       = [];
  GameState.freezesLeft   = 3;
  GameState.hintsLeft     = 3;
  GameState.undoLeft      = 5;
  GameState.extraTubeUsed = false;
  saveGameSession();
  navigateTo('game');
}

renderLevels();
