// ===================================================================
//  Water Sort Puzzle — game.js  (Fixed)
//  Bug fixes:
//   1. doFreeze() now calls stopTimer() / restarts timer after 5s
//   2. handleTubeClick properly blocks during freeze
//   3. Music button wired correctly
//   4. All button sounds present
// ===================================================================

// ---------- DOM refs ----------
var gameBoard      = document.getElementById('gameBoard');
var moveCountEl    = document.getElementById('moveCount');
var currentLevelEl = document.getElementById('currentLevelNum');
var finalMovesEl   = document.getElementById('finalMoves');
var finalStarsEl   = document.getElementById('finalStars');
var finalTimeEl    = document.getElementById('finalTime');
var timerEl        = document.getElementById('timer');
var hintCountEl    = document.getElementById('hintCount');
var undoCountEl    = document.getElementById('undoCount');
var freezeCountEl  = document.getElementById('freezeCount');
var freezeOverlay  = document.getElementById('freezeOverlay');
var pourCanvas     = document.getElementById('pourCanvas');
var canvasCtx      = pourCanvas ? pourCanvas.getContext('2d') : null;
var toastEl        = document.getElementById('toastMsg');

var pauseModal = document.getElementById('pauseModal');
var winModal   = document.getElementById('winModal');
var loseModal  = document.getElementById('loseModal');

// ---------- canvas resize ----------
function resizeCanvas() {
  if (!pourCanvas) return;
  pourCanvas.width  = window.innerWidth;
  pourCanvas.height = window.innerHeight;
}
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

// ---------- modal helpers ----------
function showModal(el) { el.classList.add('active'); }
function hideModal(el) { el.classList.remove('active'); }

// ---------- toast ----------
var toastTimer = null;
function showToast(msg, color) {
  color = color || 'var(--accent)';
  if (!toastEl) return;
  toastEl.textContent = msg;
  toastEl.style.color = color;
  toastEl.style.borderColor = color;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function() { toastEl.classList.remove('show'); }, 1900);
}

// ---------- color hex map for canvas ----------
var COLOR_HEX = {
  red:    '#ff4d6d',
  blue:   '#0ea5e9',
  green:  '#00e676',
  yellow: '#ffd600',
  purple: '#bb6ef5',
  orange: '#ff8f00',
  pink:   '#f06292',
  cyan:   '#26c6da'
};

// ---------- init ----------
loadProgress();
loadGameSession();

if (!GameState.tubes || GameState.tubes.length === 0) {
  GameState.currentLevel  = 1;
  GameState.moves         = 0;
  GameState.tubes         = LEVELS[0].tubes.map(function(t){ return t.slice(); });
  GameState.history       = [];
  GameState.freezesLeft   = 3;
  GameState.hintsLeft     = 3;
  GameState.undoLeft      = 5;
  GameState.extraTubeUsed = false;
}

// ---------- timer ----------
var startTime  = Date.now();
var elapsed    = 0;
var timerIntId = null;

function startTimer() {
  startTime = Date.now() - elapsed * 1000;
  if (timerIntId) clearInterval(timerIntId);
  timerIntId = setInterval(function() {
    elapsed = Math.floor((Date.now() - startTime) / 1000);
    if (timerEl) timerEl.textContent = formatTime(elapsed);
  }, 1000);
}

function stopTimer() {
  if (timerIntId) clearInterval(timerIntId);
  timerIntId = null;
}

function formatTime(s) {
  var m = Math.floor(s / 60).toString();
  var r = (s % 60).toString();
  if (m.length < 2) m = '0' + m;
  if (r.length < 2) r = '0' + r;
  return m + ':' + r;
}

// ---------- HUD ----------
function updateHud() {
  currentLevelEl.textContent = GameState.currentLevel;
  moveCountEl.textContent    = GameState.moves;
  if (hintCountEl)   hintCountEl.textContent   = GameState.hintsLeft;
  if (undoCountEl)   undoCountEl.textContent   = GameState.undoLeft;
  if (freezeCountEl) freezeCountEl.textContent = GameState.freezesLeft;
}

// ---------- rendering ----------
function renderTubes() {
  gameBoard.innerHTML = '';

  GameState.tubes.forEach(function(tube, index) {
    var container = document.createElement('div');
    container.className = 'tube-container';

    var tubeEl = document.createElement('div');
    tubeEl.className = 'tube';
    if (GameState.selectedTube === index) tubeEl.classList.add('selected');
    if (isCompleteTube(tube)) tubeEl.classList.add('complete');
    tubeEl.dataset.index = index;

    tube.forEach(function(color, k) {
      var seg = document.createElement('div');
      seg.className = 'water-segment water-' + color;
      seg.style.bottom = (k * 25) + '%';
      tubeEl.appendChild(seg);
    });

    (function(idx) {
      tubeEl.addEventListener('click', function(e) {
        spawnRipple(tubeEl, e);
        handleTubeClick(idx);
      });
    })(index);

    container.appendChild(tubeEl);

    var numLabel = document.createElement('div');
    numLabel.className = 'tube-num';
    numLabel.textContent = index + 1;
    container.appendChild(numLabel);

    gameBoard.appendChild(container);
  });
}

function isCompleteTube(tube) {
  return tube.length === TUBE_CAPACITY && tube.every(function(c){ return c === tube[0]; });
}

// ---------- ripple ----------
function spawnRipple(tubeEl, e) {
  var rect = tubeEl.getBoundingClientRect();
  var x = e ? (e.clientX - rect.left) : rect.width / 2;
  var y = e ? (e.clientY - rect.top)  : rect.height / 2;
  var ripple = document.createElement('div');
  ripple.className = 'tube-ripple';
  ripple.style.cssText = 'width:20px;height:20px;left:' + (x-10) + 'px;top:' + (y-10) + 'px;';
  tubeEl.appendChild(ripple);
  setTimeout(function(){ ripple.remove(); }, 400);
}

// ---------- pour rules ----------
function canPour(from, to) {
  if (from.length === 0)          return false;
  if (to.length >= TUBE_CAPACITY) return false;
  if (to.length === 0)            return true;
  return from[from.length - 1] === to[to.length - 1];
}

function doPour(fromIndex, toIndex) {
  var from  = GameState.tubes[fromIndex];
  var to    = GameState.tubes[toIndex];
  var color = from[from.length - 1];
  while (from.length > 0 && from[from.length - 1] === color && to.length < TUBE_CAPACITY) {
    to.push(from.pop());
  }
}

// ---------- click handler ----------
var busy = false;

function handleTubeClick(index) {
  // Block during freeze OR animation
  if (GameState.isFrozen) {
    showToast('❄ Frozen! Wait...', '#26c6da');
    return;
  }
  if (busy) return;

  if (GameState.selectedTube === null) {
    if (GameState.tubes[index].length > 0) {
      GameState.selectedTube = index;
      SoundFX.select();
      renderTubes();
    }
    return;
  }

  if (index === GameState.selectedTube) {
    GameState.selectedTube = null;
    renderTubes();
    return;
  }

  var fromIdx = GameState.selectedTube;
  var from = GameState.tubes[fromIdx];
  var to   = GameState.tubes[index];

  if (canPour(from, to)) {
    // Snapshot for undo
    GameState.history.push({
      tubes: GameState.tubes.map(function(t){ return t.slice(); }),
      moves: GameState.moves
    });
    if (GameState.history.length > 50) GameState.history.shift();

    busy = true;

    var color = from[from.length - 1];
    var count = 0;
    for (var i = from.length - 1; i >= 0 && from[i] === color; i--) count++;

    animatePour(fromIdx, index, color, count, function() {
      doPour(fromIdx, index);
      GameState.moves++;
      GameState.selectedTube = null;
      updateHud();
      renderTubes();
      saveGameSession();
      SoundFX.pour();
      busy = false;

      // Complete-tube glow + sound
      GameState.tubes.forEach(function(tube, i) {
        if (isCompleteTube(tube)) {
          var tubeEls = document.querySelectorAll('.tube');
          if (tubeEls[i]) tubeEls[i].classList.add('complete');
        }
      });

      setTimeout(function() {
        if (checkWin())          handleWin();
        else if (!hasValidMoves()) handleLose();
      }, 200);
    });

  } else {
    SoundFX.invalid();
    // Shake invalid target
    var tubeEls = document.querySelectorAll('.tube');
    if (tubeEls[index]) {
      tubeEls[index].style.animation = 'shake 0.35s ease';
      setTimeout(function(){ if (tubeEls[index]) tubeEls[index].style.animation = ''; }, 380);
    }
    if (GameState.tubes[index].length > 0) {
      GameState.selectedTube = index;
      renderTubes();
    } else {
      GameState.selectedTube = null;
      renderTubes();
    }
  }
}

// ---------- CANVAS POUR ANIMATION ----------
function animatePour(fromIdx, toIdx, color, count, done) {
  var tubes  = document.querySelectorAll('.tube');
  var fromEl = tubes[fromIdx];
  var toEl   = tubes[toIdx];

  if (!fromEl || !toEl || !canvasCtx) {
    animatePourFallback(fromIdx, toIdx, done);
    return;
  }

  var fromRect = fromEl.getBoundingClientRect();
  var toRect   = toEl.getBoundingClientRect();
  var dir      = toIdx > fromIdx ? 1 : -1;

  fromEl.classList.add('pouring');
  fromEl.style.transformOrigin = dir === 1 ? 'bottom right' : 'bottom left';
  fromEl.style.transition = 'transform 0.32s cubic-bezier(0.34,1.56,0.64,1)';
  fromEl.style.transform  = 'rotate(' + (dir * 32) + 'deg) translateY(-10px)';

  var hexColor  = COLOR_HEX[color] || '#00e5a0';
  var spoutX    = dir === 1 ? fromRect.right - 6 : fromRect.left + 6;
  var spoutY    = fromRect.top + 6;
  var fillLevel = GameState.tubes[toIdx].length;
  var toTopY    = toRect.bottom - (fillLevel / TUBE_CAPACITY) * toRect.height + 4;
  var toLandX   = toRect.left + toRect.width / 2;
  var DURATION  = 380 + count * 60;
  var startTs   = null;
  var dripsSpawned = false;

  function drawFrame(ts) {
    if (!startTs) startTs = ts;
    var progress = Math.min((ts - startTs) / DURATION, 1);
    canvasCtx.clearRect(0, 0, pourCanvas.width, pourCanvas.height);

    if (progress < 1) {
      var cpX = (spoutX + toLandX) / 2 + dir * 20;
      var cpY = spoutY - 40;
      var sw  = 3 + progress * 3;

      canvasCtx.beginPath();
      canvasCtx.moveTo(spoutX, spoutY);
      canvasCtx.quadraticCurveTo(cpX, cpY, toLandX, toTopY);
      canvasCtx.lineWidth   = sw;
      canvasCtx.lineCap     = 'round';
      canvasCtx.strokeStyle = hexColor;
      canvasCtx.globalAlpha = 0.85;
      canvasCtx.stroke();

      canvasCtx.beginPath();
      canvasCtx.moveTo(spoutX, spoutY);
      canvasCtx.quadraticCurveTo(cpX - dir*3, cpY - 5, toLandX, toTopY);
      canvasCtx.lineWidth   = sw * 0.35;
      canvasCtx.strokeStyle = 'rgba(255,255,255,0.35)';
      canvasCtx.globalAlpha = 0.5;
      canvasCtx.stroke();

      var t2   = Math.min(progress * 1.4, 1);
      var dropX = (1-t2)*(1-t2)*spoutX + 2*(1-t2)*t2*cpX + t2*t2*toLandX;
      var dropY = (1-t2)*(1-t2)*spoutY + 2*(1-t2)*t2*cpY + t2*t2*toTopY;
      canvasCtx.beginPath();
      canvasCtx.arc(dropX, dropY, 4 + progress*2, 0, Math.PI*2);
      canvasCtx.fillStyle   = hexColor;
      canvasCtx.globalAlpha = 0.9;
      canvasCtx.fill();
      canvasCtx.globalAlpha = 1;

      requestAnimationFrame(drawFrame);
    } else {
      canvasCtx.clearRect(0, 0, pourCanvas.width, pourCanvas.height);
      if (!dripsSpawned) {
        dripsSpawned = true;
        spawnSplash(toLandX, toTopY, hexColor, 5 + count * 2);
      }
      fromEl.style.transition = 'transform 0.25s ease';
      fromEl.style.transform  = '';
      setTimeout(function() {
        fromEl.classList.remove('pouring');
        done();
      }, 260);
    }
  }
  requestAnimationFrame(drawFrame);
}

function spawnSplash(cx, cy, color, count) {
  var ring = document.createElement('div');
  ring.className = 'splash-ring';
  ring.style.cssText = 'left:' + (cx-14) + 'px;top:' + (cy-14) + 'px;width:28px;height:28px;color:' + color + ';animation-duration:0.45s;';
  document.body.appendChild(ring);
  setTimeout(function(){ ring.remove(); }, 460);

  for (var i = 0; i < count; i++) {
    (function() {
      var angle = (Math.PI * 2 / count) * i + (Math.random() - 0.5) * 0.6;
      var speed = 18 + Math.random() * 24;
      var size  = 4  + Math.random() * 6;
      var vx    = Math.cos(angle) * speed;
      var vy    = -Math.abs(Math.sin(angle)) * speed - 10;
      var drop  = document.createElement('div');
      drop.className = 'liquid-drop';
      drop.style.cssText =
        'left:' + (cx - size/2) + 'px;top:' + (cy - size/2) + 'px;' +
        'width:' + size + 'px;height:' + size + 'px;' +
        'background:' + color + ';box-shadow:0 0 6px ' + color + ';' +
        'animation-duration:' + (0.35 + Math.random() * 0.25) + 's;';
      document.body.appendChild(drop);
      var t = 0;
      var id = setInterval(function() {
        t += 16;
        drop.style.left = (cx - size/2 + vx * (t/60)) + 'px';
        drop.style.top  = (cy - size/2 + vy * (t/60) + 0.5 * 9.8 * Math.pow(t/60, 2)) + 'px';
        if (t > 500) { clearInterval(id); drop.remove(); }
      }, 16);
    })();
  }
}

function animatePourFallback(fromIdx, toIdx, done) {
  var tubes  = document.querySelectorAll('.tube');
  var fromEl = tubes[fromIdx];
  if (!fromEl) { done(); return; }
  var dir = toIdx > fromIdx ? 1 : -1;
  fromEl.style.transformOrigin = dir === 1 ? 'bottom right' : 'bottom left';
  fromEl.style.transition = 'transform 0.3s ease';
  fromEl.style.transform  = 'rotate(' + (dir*30) + 'deg) translateY(-10px)';
  setTimeout(function() {
    fromEl.style.transform = '';
    setTimeout(done, 60);
  }, 310);
}

// ---------- win / lose ----------
function checkWin() {
  return GameState.tubes.every(function(tube) {
    return tube.length === 0 ||
           (tube.length === TUBE_CAPACITY && tube.every(function(c){ return c === tube[0]; }));
  });
}

function hasValidMoves() {
  for (var i = 0; i < GameState.tubes.length; i++) {
    for (var j = 0; j < GameState.tubes.length; j++) {
      if (i !== j && canPour(GameState.tubes[i], GameState.tubes[j])) return true;
    }
  }
  return false;
}

function calcStars(levelNum, moves) {
  var par = LEVELS[levelNum - 1].tubes.length * 2;
  if (moves <= par)         return 3;
  if (moves <= par * 1.5)   return 2;
  return 1;
}

function handleWin() {
  stopTimer();
  SoundFX.win();
  launchConfetti();

  var lvl   = GameState.currentLevel;
  var stars = calcStars(lvl, GameState.moves);

  if (GameState.bestScores[lvl] === undefined || GameState.moves < GameState.bestScores[lvl]) {
    GameState.bestScores[lvl] = GameState.moves;
  }
  if ((GameState.starsEarned[lvl] || 0) < stars) {
    GameState.starsEarned[lvl] = stars;
  }
  if (lvl >= GameState.highestLevel) {
    GameState.highestLevel = Math.min(lvl + 1, LEVELS.length);
  }
  saveProgress();
  clearGameSession();

  finalMovesEl.textContent = GameState.moves;
  if (finalTimeEl)  finalTimeEl.textContent = formatTime(elapsed);
  if (finalStarsEl) finalStarsEl.innerHTML  = '★'.repeat(stars) + '☆'.repeat(3 - stars);

  showModal(winModal);
}

function handleLose() {
  SoundFX.lose();
  showModal(loseModal);
}

// ---------- hint ----------
function findHint() {
  for (var i = 0; i < GameState.tubes.length; i++) {
    for (var j = 0; j < GameState.tubes.length; j++) {
      if (i !== j && canPour(GameState.tubes[i], GameState.tubes[j])) {
        var from = GameState.tubes[i];
        if (GameState.tubes[j].length === 0 || from.every(function(c){ return c === from[0]; })) {
          return { from: i, to: j };
        }
      }
    }
  }
  for (var a = 0; a < GameState.tubes.length; a++) {
    for (var b = 0; b < GameState.tubes.length; b++) {
      if (a !== b && canPour(GameState.tubes[a], GameState.tubes[b])) return { from: a, to: b };
    }
  }
  return null;
}

// ---------- restart ----------
function restartLevel() {
  // Clear any active freeze first
  if (GameState.isFrozen) {
    clearTimeout(GameState.freezeTimeout);
    GameState.isFrozen = false;
    if (freezeOverlay) freezeOverlay.classList.remove('active');
    document.querySelectorAll('.tube').forEach(function(t){ t.classList.remove('frozen'); });
  }
  GameState.moves         = 0;
  GameState.selectedTube  = null;
  GameState.tubes         = LEVELS[GameState.currentLevel - 1].tubes.map(function(t){ return t.slice(); });
  GameState.history       = [];
  GameState.extraTubeUsed = false;
  GameState.freezesLeft   = 3;
  GameState.hintsLeft     = 3;
  GameState.undoLeft      = 5;
  elapsed                 = 0;
  startTimer();
  updateHud();
  renderTubes();
  saveGameSession();
  if (canvasCtx) canvasCtx.clearRect(0, 0, pourCanvas.width, pourCanvas.height);
}

// ---------- power-ups ----------
function doUndo() {
  if (GameState.undoLeft <= 0 || GameState.history.length === 0) {
    SoundFX.invalid();
    showToast('No undos left!', 'var(--danger)');
    return;
  }
  var prev = GameState.history.pop();
  GameState.tubes = prev.tubes;
  GameState.moves = prev.moves;
  GameState.undoLeft--;
  GameState.selectedTube = null;
  SoundFX.undo();
  showToast('↩ Undone', 'var(--accent)');
  updateHud();
  renderTubes();
  saveGameSession();
}

function doExtraTube() {
  if (GameState.extraTubeUsed) {
    SoundFX.invalid();
    showToast('Already used extra tube!', 'var(--muted)');
    return;
  }
  GameState.extraTubeUsed = true;
  GameState.tubes.push([]);
  showToast('+ Extra tube added!', 'var(--accent-secondary)');
  SoundFX.click();
  renderTubes();
  saveGameSession();
}

// ================================================================
//  TIME FREEZE FIX
//  - stops the timer interval (so clock visually freezes)
//  - sets isFrozen flag (so tube clicks are blocked)
//  - after 5 s: restores both
// ================================================================
function doFreeze() {
  if (GameState.isFrozen) {
    SoundFX.invalid();
    showToast('Already frozen!', '#26c6da');
    return;
  }
  if (GameState.freezesLeft <= 0) {
    SoundFX.invalid();
    showToast('No freezes left!', 'var(--danger)');
    return;
  }

  GameState.isFrozen = true;
  GameState.freezesLeft--;
  updateHud();

  // ▶ Stop the clock so the timer display is frozen
  stopTimer();

  if (freezeOverlay) freezeOverlay.classList.add('active');
  document.querySelectorAll('.tube').forEach(function(t){ t.classList.add('frozen'); });

  SoundFX.freeze();
  showToast('❄ Timer frozen for 5s!', '#26c6da');

  GameState.freezeTimeout = setTimeout(function() {
    GameState.isFrozen = false;
    if (freezeOverlay) freezeOverlay.classList.remove('active');
    document.querySelectorAll('.tube').forEach(function(t){ t.classList.remove('frozen'); });
    showToast('❄ Freeze ended — timer resumed', 'var(--muted)');

    // ▶ Resume the clock exactly where it left off
    startTimer();
  }, 5000);
}

function doHint() {
  if (GameState.hintsLeft <= 0) {
    SoundFX.invalid();
    showToast('No hints left!', 'var(--danger)');
    return;
  }
  var hint = findHint();
  if (!hint) {
    SoundFX.invalid();
    showToast('No moves available!', 'var(--danger)');
    return;
  }
  GameState.hintsLeft--;
  updateHud();
  saveGameSession();
  SoundFX.hint();
  showToast('💡 Tube ' + (hint.from + 1) + ' → Tube ' + (hint.to + 1), 'var(--warning)');

  var tubeEls = document.querySelectorAll('.tube');
  if (tubeEls[hint.from]) tubeEls[hint.from].classList.add('hint-highlight');
  setTimeout(function(){
    if (tubeEls[hint.to]) tubeEls[hint.to].classList.add('hint-highlight');
  }, 150);
  setTimeout(function(){
    document.querySelectorAll('.tube').forEach(function(t){ t.classList.remove('hint-highlight'); });
  }, 2200);
}

// ---------- confetti ----------
function launchConfetti() {
  var colors = ['#ff4d6d','#00e676','#0ea5e9','#ffd600','#bb6ef5','#ff8f00','#26c6da'];
  for (var i = 0; i < 80; i++) {
    var c    = document.createElement('div');
    c.className = 'confetti';
    var size = 8 + Math.random() * 8;
    var round = Math.random() > 0.5 ? '50%' : '2px';
    c.style.cssText =
      'left:' + (Math.random() * 100) + 'vw;' +
      'background:' + colors[Math.floor(Math.random() * colors.length)] + ';' +
      'animation-delay:' + (Math.random() * 0.6) + 's;' +
      'animation-duration:' + (2 + Math.random() * 2) + 's;' +
      'width:' + size + 'px;height:' + size + 'px;' +
      'border-radius:' + round + ';opacity:0.9;';
    document.body.appendChild(c);
    setTimeout(function(el){ el.remove(); }, 4600, c);
  }
}

// ---------- shake keyframe ----------
(function() {
  if (document.getElementById('_shake_style')) return;
  var s = document.createElement('style');
  s.id = '_shake_style';
  s.textContent =
    '@keyframes shake{' +
    '0%,100%{transform:translateX(0);}' +
    '20%{transform:translateX(-6px) rotate(-2deg);}' +
    '40%{transform:translateX(6px) rotate(2deg);}' +
    '60%{transform:translateX(-4px);}' +
    '80%{transform:translateX(4px);}' +
    '}';
  document.head.appendChild(s);
})();

// ---------- button wiring ----------
document.getElementById('pauseBtn').addEventListener('click', function(){
  SoundFX.click(); stopTimer(); showModal(pauseModal);
});
document.getElementById('resumeBtn').addEventListener('click', function(){
  SoundFX.click(); hideModal(pauseModal); startTimer();
});
document.getElementById('restartBtn').addEventListener('click', function(){
  SoundFX.click(); hideModal(pauseModal); restartLevel();
});
document.getElementById('levelsBtn').addEventListener('click', function(){
  SoundFX.click(); hideModal(pauseModal); navigateTo('levels');
});
document.getElementById('homeBtn').addEventListener('click', function(){
  SoundFX.click(); hideModal(pauseModal); navigateTo('home');
});
document.getElementById('retryBtn').addEventListener('click', function(){
  SoundFX.click(); restartLevel();
});
document.getElementById('retryModalBtn').addEventListener('click', function(){
  SoundFX.click(); hideModal(loseModal); restartLevel();
});
document.getElementById('loseLevelsBtn').addEventListener('click', function(){
  SoundFX.click(); hideModal(loseModal); navigateTo('levels');
});
document.getElementById('nextLevelBtn').addEventListener('click', function(){
  SoundFX.click();
  hideModal(winModal);
  var next = Math.min(GameState.currentLevel + 1, LEVELS.length);
  GameState.currentLevel  = next;
  GameState.moves         = 0;
  GameState.selectedTube  = null;
  GameState.tubes         = LEVELS[next - 1].tubes.map(function(t){ return t.slice(); });
  GameState.history       = [];
  GameState.freezesLeft   = 3;
  GameState.hintsLeft     = 3;
  GameState.undoLeft      = 5;
  GameState.extraTubeUsed = false;
  elapsed                 = 0;
  startTimer();
  updateHud();
  renderTubes();
  saveGameSession();
  if (canvasCtx) canvasCtx.clearRect(0, 0, pourCanvas.width, pourCanvas.height);
});
document.getElementById('winLevelsBtn').addEventListener('click', function(){
  SoundFX.click(); hideModal(winModal); navigateTo('levels');
});

document.getElementById('hintBtn').addEventListener('click',   doHint);
document.getElementById('freezeBtn').addEventListener('click', doFreeze);

var undoBtn = document.getElementById('undoBtn');
if (undoBtn) undoBtn.addEventListener('click', doUndo);

var extraTubeBtn = document.getElementById('extraTubeBtn');
if (extraTubeBtn) extraTubeBtn.addEventListener('click', doExtraTube);

// ---------- music button ----------
var musicBtn = document.getElementById('musicBtn');
function updateMusicBtn() {
  if (!musicBtn) return;
  musicBtn.style.borderColor = GameState.musicEnabled ? 'var(--accent)' : 'var(--border)';
  musicBtn.style.color       = GameState.musicEnabled ? 'var(--accent)' : 'var(--muted)';
  musicBtn.title             = GameState.musicEnabled ? 'Music ON  — click to mute' : 'Music OFF — click to play';
}
if (musicBtn) {
  musicBtn.addEventListener('click', function() {
    SoundFX.click();
    GameState.musicEnabled = !GameState.musicEnabled;
    saveProgress();
    if (GameState.musicEnabled) {
      MusicEngine.start();
    } else {
      MusicEngine.stop();
    }
    updateMusicBtn();
  });
}
updateMusicBtn();

// ---------- keyboard shortcuts ----------
document.addEventListener('keydown', function(e) {
  if (winModal.classList.contains('active') || loseModal.classList.contains('active')) return;
  if (pauseModal.classList.contains('active')) {
    if (e.key === 'Escape') { hideModal(pauseModal); startTimer(); }
    return;
  }
  if (e.key >= '1' && e.key <= '9') {
    var idx = parseInt(e.key, 10) - 1;
    if (idx < GameState.tubes.length) handleTubeClick(idx);
  } else if (e.key === 'u' || e.key === 'U') doUndo();
  else if   (e.key === 'h' || e.key === 'H') doHint();
  else if   (e.key === 'r' || e.key === 'R') restartLevel();
  else if   (e.key === 'f' || e.key === 'F') doFreeze();
  else if   (e.key === 't' || e.key === 'T') doExtraTube();
  else if   (e.key === 'Escape')             { stopTimer(); showModal(pauseModal); }
});

// ---------- kick off ----------
updateHud();
renderTubes();
startTimer();
