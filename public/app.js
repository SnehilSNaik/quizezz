// Initialize Socket.IO
const socket = io();

// Application State Variables
let role = null;        // 'host' or 'player'
let currentPin = null;
let playerName = null;
let timerInterval = null;
let currentTimeLimit = 0;
let timeRemaining = 0;

// Shape icons mapping for multiple choice options
const SHAPE_ICONS = ['▲', '◆', '●', '■'];

// Available avatar emojis for player selection
const AVATARS = [
  '🦊','🐱','🐶','🐼','🐨','🦁','🐯','🐸',
  '🐙','🦄','🐲','🦇','🐺','🦉','🐢','🦈',
  '🐳','🦋','🐝','🦜','🐧','🐬','🦩','🐠'
];

// Randomly pre-select an avatar
let selectedAvatar = AVATARS[Math.floor(Math.random() * AVATARS.length)];

/* =======================================================================
   DOM Element References
======================================================================= */
// Views
const views = document.querySelectorAll('.view');
const landingView = document.getElementById('landing-view');
const hostLobbyView = document.getElementById('host-lobby-view');
const joinView = document.getElementById('join-view');
const waitingView = document.getElementById('waiting-view');
const hostQuestionView = document.getElementById('host-question-view');
const playerQuestionView = document.getElementById('player-question-view');
const feedbackView = document.getElementById('feedback-view');
const leaderboardView = document.getElementById('leaderboard-view');
const gameoverView = document.getElementById('gameover-view');

// Landing Screen
const btnHostRole = document.getElementById('btn-host-role');
const btnPlayerRole = document.getElementById('btn-player-role');

// Host Lobby
const gamePinDisplay = document.getElementById('game-pin');
const playerCountDisplay = document.getElementById('player-count');
const playerGrid = document.getElementById('player-grid');
const btnStartGame = document.getElementById('btn-start-game');
const btnBackLobby = document.getElementById('btn-back-lobby');

// Join Screen
const pinInput = document.getElementById('pin-input');
const nameInput = document.getElementById('name-input');
const nameCharCount = document.getElementById('name-char-count');
const nameError = document.getElementById('name-error');
const btnJoinGame = document.getElementById('btn-join-game');
const btnBackJoin = document.getElementById('btn-back-join');
const avatarPicker = document.getElementById('avatar-picker');

// Waiting Screen
const waitingName = document.getElementById('waiting-name');

// Host Question
const hostQuestionNumber = document.getElementById('host-question-number');
const hostTimerRing = document.getElementById('host-timer-ring');
const hostTimerText = document.getElementById('host-timer-text');
const hostQuestionText = document.getElementById('host-question-text');
const hostOptionsPreview = document.getElementById('host-options-preview');
const hostAnswerProgress = document.getElementById('host-answer-progress');
const btnSkipTimer = document.getElementById('btn-skip-timer');

// Player Question
const playerQuestionNumber = document.getElementById('player-question-number');
const playerTimerRing = document.getElementById('player-timer-ring');
const playerTimerText = document.getElementById('player-timer-text');
const playerQuestionText = document.getElementById('player-question-text');
const playerOptionsGrid = document.getElementById('player-options-grid');

// Feedback
const feedbackCard = document.getElementById('feedback-card');
const feedbackIcon = document.getElementById('feedback-icon');
const feedbackText = document.getElementById('feedback-text');
const feedbackPoints = document.getElementById('feedback-points');

// Leaderboard
const leaderboardTitle = document.getElementById('leaderboard-title');
const leaderboardList = document.getElementById('leaderboard-list');
const leaderboardHostControls = document.getElementById('leaderboard-host-controls');
const btnNextQuestion = document.getElementById('btn-next-question');
const btnEndGame = document.getElementById('btn-end-game');
const playerRankDisplay = document.getElementById('player-rank-display');
const playerRank = document.getElementById('player-rank');
const playerTotalScore = document.getElementById('player-total-score');

// Game Over
const finalLeaderboardList = document.getElementById('final-leaderboard-list');
const btnPlayAgain = document.getElementById('btn-play-again');

/* =======================================================================
   Utility Functions
======================================================================= */

/**
 * Hides all views and displays the specified view by its ID.
 * @param {string} viewId - The ID of the view element to show.
 */
function showView(viewId) {
  views.forEach(view => view.classList.add('hidden'));
  const targetView = document.getElementById(viewId);
  if (targetView) {
    targetView.classList.remove('hidden');
  }
}

/**
 * Escapes HTML characters to prevent XSS attacks when displaying user input.
 * @param {string} text - The raw text to sanitize.
 * @returns {string} Sanitized text safe for innerHTML.
 */
function escapeHtml(text) {
  if (!text) return '';
  const div = document.createElement('div');
  div.innerText = text;
  return div.innerHTML;
}

/* =======================================================================
   Sound Effects (Web Audio API)
======================================================================= */

// Create a single AudioContext for playing simple synthesized sounds
const AudioContext = window.AudioContext || window.webkitAudioContext;
let audioCtx;

function initAudio() {
  if (!audioCtx) {
    try {
      audioCtx = new AudioContext();
    } catch (e) {
      console.warn("Web Audio API not supported", e);
    }
  }
}

let isMuted = false;
const soundToggleBtn = document.getElementById('sound-toggle-btn');

if (soundToggleBtn) {
  soundToggleBtn.addEventListener('click', () => {
    isMuted = !isMuted;
    if (isMuted) {
      soundToggleBtn.textContent = '🔇';
      soundToggleBtn.classList.add('muted');
    } else {
      soundToggleBtn.textContent = '🔊';
      soundToggleBtn.classList.remove('muted');
    }
  });
}

function playTickSound() {
  if (isMuted) return;
  try {
    initAudio();
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(800, audioCtx.currentTime);
    gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.05);
    osc.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.05);
  } catch (e) { /* ignore */ }
}

function playCorrectSound() {
  if (isMuted) return;
  try {
    initAudio();
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(523.25, audioCtx.currentTime); // C5
    osc.frequency.setValueAtTime(659.25, audioCtx.currentTime + 0.1); // E5
    gainNode.gain.setValueAtTime(0.2, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.3);
    osc.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.3);
  } catch (e) { /* ignore */ }
}

function playIncorrectSound() {
  if (isMuted) return;
  try {
    initAudio();
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(200, audioCtx.currentTime);
    gainNode.gain.setValueAtTime(0.2, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.3);
    osc.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.3);
  } catch (e) { /* ignore */ }
}

function playJoinSound() {
  if (isMuted) return;
  try {
    initAudio();
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(400, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(600, audioCtx.currentTime + 0.1);
    gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.1);
    osc.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.1);
  } catch (e) { /* ignore */ }
}

/* =======================================================================
   Timer Logic
======================================================================= */

/**
 * Starts a countdown timer and updates the UI elements.
 * @param {HTMLElement} timerTextEl - The element displaying the remaining seconds.
 * @param {HTMLElement} timerRingEl - The ring element for the progress bar.
 * @param {number} timeLimit - Total time in seconds.
 * @param {Function} onTick - Callback executed every second with remaining time.
 * @param {Function} onEnd - Callback executed when timer reaches 0.
 */
function startTimer(timerTextEl, timerRingEl, timeLimit, onTick, onEnd) {
  clearInterval(timerInterval);
  timeRemaining = timeLimit;
  
  // Update display immediately
  const updateDisplay = () => {
    timerTextEl.textContent = timeRemaining;
    const progress = (timeRemaining / timeLimit) * 100;
    timerRingEl.style.setProperty('--progress', `${progress}%`);
    
    if (timeRemaining <= 5) {
      timerRingEl.classList.add('warning');
    } else {
      timerRingEl.classList.remove('warning');
    }
  };

  updateDisplay();

  timerInterval = setInterval(() => {
    timeRemaining--;
    updateDisplay();
    
    if (onTick) onTick(timeRemaining);

    if (timeRemaining <= 0) {
      clearInterval(timerInterval);
      if (onEnd) onEnd();
    }
  }, 1000);
}

/* =======================================================================
   UI Event Listeners
======================================================================= */

// Landing Screen
btnHostRole.addEventListener('click', () => {
  initAudio();
  showView('topic-select-view');
});

// Topic Selection
const topicCards = document.querySelectorAll('.topic-card');
const btnBackTopic = document.getElementById('btn-back-topic');
const hostTopicBadge = document.getElementById('host-topic-badge');

topicCards.forEach(card => {
  card.addEventListener('click', () => {
    const topic = card.getAttribute('data-topic');
    socket.emit('create_game', { topic });
  });
});

if (btnBackTopic) {
  btnBackTopic.addEventListener('click', () => {
    showView('landing-view');
  });
}

btnPlayerRole.addEventListener('click', () => {
  initAudio();
  showView('join-view');
});

// Host Lobby
btnBackLobby.addEventListener('click', () => {
  window.location.reload(); // Simple reset by reloading the page
});

btnStartGame.addEventListener('click', () => {
  socket.emit('start_game', { pin: currentPin });
});

// Player Join
nameInput.addEventListener('input', (e) => {
  const val = e.target.value.trim();
  nameCharCount.textContent = `${val.length} / 6 min`;
  if (val.length >= 6) {
    nameCharCount.classList.add('valid');
    nameInput.classList.add('valid');
  } else {
    nameCharCount.classList.remove('valid');
    nameInput.classList.remove('valid');
  }
  nameError.textContent = '';
  nameInput.classList.remove('error');
});

pinInput.addEventListener('input', (e) => {
  // Allow only digits
  e.target.value = e.target.value.replace(/\D/g, '');
  pinInput.classList.remove('error');
  nameError.textContent = '';
});

btnJoinGame.addEventListener('click', () => {
  const pin = pinInput.value.trim();
  const name = nameInput.value.trim();
  
  // Validation
  let hasError = false;
  if (pin.length !== 6) {
    pinInput.classList.add('error');
    hasError = true;
  }
  if (name.length < 6) {
    nameInput.classList.add('error');
    hasError = true;
  }
  
  if (hasError) {
    nameError.textContent = 'Please enter a 6-digit PIN and a name with at least 6 characters.';
    return;
  }

  // Attempt to join the game, including the chosen avatar
  socket.emit('join_game', { pin, name, avatar: selectedAvatar });
});

btnBackJoin.addEventListener('click', () => {
  showView('landing-view');
});

// Build the avatar picker grid on page load
(function buildAvatarPicker() {
  AVATARS.forEach(emoji => {
    const btn = document.createElement('div');
    btn.className = 'avatar-option';
    btn.textContent = emoji;
    // Highlight the randomly pre-selected avatar
    if (emoji === selectedAvatar) btn.classList.add('selected');
    btn.addEventListener('click', () => {
      // Deselect all, select this one
      avatarPicker.querySelectorAll('.avatar-option').forEach(b => b.classList.remove('selected'));
      btn.classList.add('selected');
      selectedAvatar = emoji;
    });
    avatarPicker.appendChild(btn);
  });
})();

btnSkipTimer.addEventListener('click', () => {
  socket.emit('skip_timer', { pin: currentPin });
});

// Leaderboard / Next Steps
btnNextQuestion.addEventListener('click', () => {
  socket.emit('next_question', { pin: currentPin });
});

btnEndGame.addEventListener('click', () => {
  socket.emit('end_game', { pin: currentPin });
});

btnPlayAgain.addEventListener('click', () => {
  window.location.reload();
});

/* =======================================================================
   Socket.IO Event Listeners (Network Logic)
======================================================================= */

// --- HOST EVENTS ---

// When the server successfully creates a game
socket.on('game_created', (data) => {
  role = 'host';
  currentPin = data.pin;
  gamePinDisplay.textContent = currentPin;
  if (hostTopicBadge && data.topicTitle) {
    hostTopicBadge.textContent = data.topicTitle;
  }
  showView('host-lobby-view');
});

// --- PLAYER EVENTS ---

// When the server confirms the player successfully joined
socket.on('joined', (data) => {
  role = 'player';
  currentPin = data.pin;
  playerName = data.name;
  waitingName.textContent = escapeHtml(playerName);
  // Show the selected avatar on the waiting screen
  const avatarEl = document.querySelector('.waiting-avatar');
  if (avatarEl) {
    avatarEl.textContent = selectedAvatar;
  } else {
    // Create avatar element if it doesn't exist
    const newAvatar = document.createElement('div');
    newAvatar.className = 'waiting-avatar';
    newAvatar.textContent = selectedAvatar;
    waitingName.parentElement.insertBefore(newAvatar, waitingName.parentElement.firstChild.nextSibling);
  }
  showView('waiting-view');
});

// When the join attempt fails (e.g., invalid PIN, name taken)
socket.on('join_error', (data) => {
  nameError.textContent = data.message || 'Failed to join game.';
  pinInput.classList.add('error');
});

// When the player answers a question and gets the result back
socket.on('answer_result', (data) => {
  clearInterval(timerInterval); // Stop player timer
  
  const { correct, points, totalScore } = data;
  
  showView('feedback-view');
  
  // Reset classes
  feedbackCard.className = 'feedback-card';
  
  if (correct) {
    feedbackCard.classList.add('correct');
    feedbackIcon.textContent = '✅';
    feedbackText.textContent = 'Correct!';
    feedbackPoints.textContent = `+${points} points`;
    playCorrectSound();
  } else {
    feedbackCard.classList.add('incorrect');
    feedbackIcon.textContent = '❌';
    feedbackText.textContent = 'Incorrect!';
    feedbackPoints.textContent = `Total: ${totalScore}`;
    playIncorrectSound();
  }
});


// --- SHARED EVENTS (Host & Player) ---

// When a new player joins the lobby
socket.on('player_joined', (data) => {
  const { playerCount, players } = data;
  
  playerCountDisplay.textContent = playerCount;
  
  // Rebuild the player grid (Host view) with avatars
  if (role === 'host') {
    playerGrid.innerHTML = '';
    players.forEach(player => {
      const span = document.createElement('span');
      span.className = 'player-tag';
      // Add avatar emoji before player name
      const avatarSpan = document.createElement('span');
      avatarSpan.className = 'player-tag-avatar';
      avatarSpan.textContent = player.avatar || '🦊';
      span.appendChild(avatarSpan);
      span.appendChild(document.createTextNode(player.name));
      span.style.animation = 'popIn 0.3s ease-out forwards';
      playerGrid.appendChild(span);
    });

    // Enable start button if at least 1 player
    btnStartGame.disabled = playerCount < 1;
  }
  
  playJoinSound();
});

// When a new question begins
socket.on('new_question', (data) => {
  const { question, options, questionIndex, totalQuestions, timeLimit } = data;
  
  clearInterval(timerInterval);
  currentTimeLimit = timeLimit;
  
  if (role === 'host') {
    showView('host-question-view');
    hostQuestionNumber.textContent = `Question ${questionIndex + 1} / ${totalQuestions}`;
    hostQuestionText.textContent = question;
    hostAnswerProgress.textContent = `0 / ${playerCountDisplay.textContent || '?'} answered`;
    
    // Build preview options for host
    hostOptionsPreview.innerHTML = '';
    options.forEach((opt, idx) => {
      const div = document.createElement('div');
      div.className = 'host-option';
      div.textContent = opt;
      hostOptionsPreview.appendChild(div);
    });
    
    // Start host timer
    startTimer(hostTimerText, hostTimerRing, timeLimit, 
      (time) => {
        if (time <= 5 && time > 0) playTickSound();
      }, 
      () => {
        // Time's up!
        socket.emit('time_up', { pin: currentPin });
      }
    );
    
  } else if (role === 'player') {
    showView('player-question-view');
    playerQuestionNumber.textContent = `Question ${questionIndex + 1} / ${totalQuestions}`;
    playerQuestionText.textContent = question;
    
    // Build interactive options grid for player
    playerOptionsGrid.innerHTML = '';
    options.forEach((opt, idx) => {
      const btn = document.createElement('button');
      btn.className = 'option-btn';
      
      const iconSpan = document.createElement('span');
      iconSpan.className = 'shape-icon';
      iconSpan.textContent = SHAPE_ICONS[idx];
      
      const textNode = document.createTextNode(opt);
      
      btn.appendChild(iconSpan);
      btn.appendChild(textNode);
      
      btn.addEventListener('click', () => {
        // Disable all buttons once an answer is chosen
        const allBtns = playerOptionsGrid.querySelectorAll('.option-btn');
        allBtns.forEach(b => b.disabled = true);
        
        btn.classList.add('selected');
        
        // Submit answer to server
        socket.emit('submit_answer', { pin: currentPin, answerIndex: idx });
      });
      
      playerOptionsGrid.appendChild(btn);
    });
    
    // Start player timer (visual only, host controls real time)
    startTimer(playerTimerText, playerTimerRing, timeLimit);
  }
});

// Host receives live updates of how many players have answered
socket.on('answer_progress', (data) => {
  if (role === 'host') {
    const { answeredCount, totalPlayers } = data;
    hostAnswerProgress.textContent = `${answeredCount} / ${totalPlayers} answered`;
  }
});

// When a question time is up or all players have answered
socket.on('question_ended', (data) => {
  const { correctAnswer, leaderboard } = data;
  clearInterval(timerInterval);
  
  showView('leaderboard-view');
  leaderboardTitle.textContent = 'Leaderboard';
  
  // Rebuild the leaderboard list
  leaderboardList.innerHTML = '';
  leaderboard.forEach((item, i) => {
    const li = document.createElement('li');
    li.className = 'leaderboard-item';
    li.style.animationDelay = `${i * 0.1}s`;
    
    // Add gold/silver/bronze styling for top 3
    if (item.rank === 1) li.classList.add('rank-1');
    else if (item.rank === 2) li.classList.add('rank-2');
    else if (item.rank === 3) li.classList.add('rank-3');
    
    li.innerHTML = `
      <div class="leaderboard-rank">${item.rank}</div>
      <div class="leaderboard-avatar">${item.avatar || '🦊'}</div>
      <div class="leaderboard-name">${escapeHtml(item.name)}</div>
      <div class="leaderboard-score">${item.score.toLocaleString()}</div>
    `;
    leaderboardList.appendChild(li);
  });
  
  if (role === 'host') {
    leaderboardHostControls.classList.remove('hidden');
    playerRankDisplay.classList.add('hidden');
  } else if (role === 'player') {
    leaderboardHostControls.classList.add('hidden');
    playerRankDisplay.classList.remove('hidden');
    
    // Find player's own rank
    const myData = leaderboard.find(p => p.name === playerName);
    if (myData) {
      playerRank.textContent = `#${myData.rank}`;
      playerTotalScore.textContent = myData.score.toLocaleString();
    }
  }
});

// When the entire game is finished
socket.on('game_over', (data) => {
  const { leaderboard } = data;
  clearInterval(timerInterval);
  
  showView('gameover-view');
  
  // Build 3D Winners Podium
  const podiumContainer = document.getElementById('podium-container');
  if (podiumContainer) {
    podiumContainer.innerHTML = '';
    const top3 = leaderboard.slice(0, 3);
    top3.forEach(player => {
      const step = document.createElement('div');
      step.className = `podium-step rank-${player.rank}`;
      const crown = player.rank === 1 ? '<div class="podium-crown">👑</div>' : '';
      step.innerHTML = `
        ${crown}
        <div class="podium-avatar">${player.avatar || '🦊'}</div>
        <div class="podium-name">${escapeHtml(player.name)}</div>
        <div class="podium-score">${player.score.toLocaleString()} pts</div>
        <div class="podium-rank-badge">#${player.rank}</div>
      `;
      podiumContainer.appendChild(step);
    });
  }

  // Rebuild final leaderboard list
  finalLeaderboardList.innerHTML = '';
  leaderboard.forEach((item, i) => {
    const li = document.createElement('li');
    li.className = 'leaderboard-item';
    li.style.animationDelay = `${i * 0.1}s`;
    
    if (item.rank === 1) li.classList.add('rank-1');
    else if (item.rank === 2) li.classList.add('rank-2');
    else if (item.rank === 3) li.classList.add('rank-3');
    
    li.innerHTML = `
      <div class="leaderboard-rank">${item.rank}</div>
      <div class="leaderboard-avatar">${item.avatar || '🦊'}</div>
      <div class="leaderboard-name">${escapeHtml(item.name)}</div>
      <div class="leaderboard-score">${item.score.toLocaleString()}</div>
    `;
    finalLeaderboardList.appendChild(li);
  });
});

// Handle game ended prematurely (e.g., host disconnected)
socket.on('game_ended', (data) => {
  alert(data.message || "Game ended by host.");
  window.location.reload();
});
