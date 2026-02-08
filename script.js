(function () {
  'use strict';

  const PLAYER = 'X';
  const AI = 'O';
  const HARD_LEVEL_INTERVAL = 10;
  const STORAGE_KEY = 'xox-leaderboard';

  const WIN_LINES = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6]
  ];

  let state = {
    board: Array(9).fill(''),
    level: 1,
    score: 0,
    isPlayerTurn: true,
    gameOver: false,
    pendingLeaderboardLevel: null
  };

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  const levelEl = $('#level');
  const scoreEl = $('#score');
  const modeEl = $('#mode');
  const modeBadge = $('#modeBadge');
  const turnIndicator = $('#turnIndicator');
  const turnText = $('#turnText');
  const boardEl = $('#board');
  const cells = $$('.cell', boardEl);
  const btnRestart = $('#btnRestart');
  const btnNext = $('#btnNext');
  const messageOverlay = $('#messageOverlay');
  const messageTitle = $('#messageTitle');
  const messageText = $('#messageText');
  const messageActions = $('#messageActions');
  const leaderboardOverlay = $('#leaderboardOverlay');
  const leaderboardSubtitle = $('#leaderboardSubtitle');
  const nameEntry = $('#nameEntry');
  const playerNameInput = $('#playerName');
  const btnSubmitName = $('#btnSubmitName');
  const leaderboardList = $('#leaderboardList');
  const leaderboardListWrapper = $('#leaderboardListWrapper');
  const btnCloseLeaderboard = $('#btnCloseLeaderboard');
  const btnShowLeaderboard = $('#btnShowLeaderboard');

  function isHardLevel(level) {
    return level > 0 && level % HARD_LEVEL_INTERVAL === 0;
  }

  function updateUI() {
    levelEl.textContent = state.level;
    scoreEl.textContent = state.score;
    const hard = isHardLevel(state.level);
    modeEl.textContent = hard ? 'Hard' : 'Easy';
    modeBadge.classList.toggle('hard', hard);

    if (state.gameOver) {
      turnText.textContent = 'Game over';
    } else if (state.isPlayerTurn) {
      turnText.innerHTML = 'Your turn — you play as <strong>X</strong>';
    } else {
      turnText.textContent = "AI's turn...";
    }

    state.board.forEach((mark, i) => {
      const cell = cells[i];
      cell.textContent = mark;
      cell.classList.toggle('taken', !!mark);
      cell.classList.toggle('x', mark === PLAYER);
      cell.classList.toggle('o', mark === AI);
      cell.classList.remove('winning');
    });

    btnNext.disabled = true;
  }

  function getWinner() {
    for (const [a, b, c] of WIN_LINES) {
      const v = state.board[a];
      if (v && state.board[a] === state.board[b] && state.board[b] === state.board[c]) {
        return { mark: v, line: [a, b, c] };
      }
    }
    return null;
  }

  function isDraw() {
    return state.board.every(cell => cell !== '');
  }

  function highlightWinningLine(line) {
    if (!line) return;
    line.forEach(i => cells[i].classList.add('winning'));
  }

  function getEmptyIndices() {
    return state.board.map((v, i) => (v === '' ? i : null)).filter(i => i !== null);
  }

  function easyAIMove() {
    const empty = getEmptyIndices();
    if (empty.length === 0) return -1;
    const center = 4;
    if (state.board[center] === '' && Math.random() < 0.25) return center;
    if (Math.random() < 0.4) return empty[Math.floor(Math.random() * empty.length)];
    const block = findBlockOrWin(AI);
    if (block !== -1) return block;
    const blockPlayer = findBlockOrWin(PLAYER);
    if (blockPlayer !== -1) return blockPlayer;
    return empty[Math.floor(Math.random() * empty.length)];
  }

  function findBlockOrWin(mark) {
    for (const [a, b, c] of WIN_LINES) {
      const vals = [state.board[a], state.board[b], state.board[c]];
      const count = vals.filter(v => v === mark).length;
      const empty = vals.filter(v => v === '').length;
      if (count === 2 && empty === 1) {
        if (state.board[a] === '') return a;
        if (state.board[b] === '') return b;
        return c;
      }
    }
    return -1;
  }

  function minimax(board, depth, isMax, alpha, beta) {
    const winner = getWinnerFromBoard(board);
    if (winner === AI) return 10 - depth;
    if (winner === PLAYER) return depth - 10;
    if (board.every(c => c !== '')) return 0;

    const empty = board.map((v, i) => (v === '' ? i : null)).filter(i => i !== null);
    if (isMax) {
      let best = -Infinity;
      for (const i of empty) {
        board[i] = AI;
        const score = minimax(board, depth + 1, false, alpha, beta);
        board[i] = '';
        best = Math.max(best, score);
        alpha = Math.max(alpha, score);
        if (beta <= alpha) break;
      }
      return best;
    } else {
      let best = Infinity;
      for (const i of empty) {
        board[i] = PLAYER;
        const score = minimax(board, depth + 1, true, alpha, beta);
        board[i] = '';
        best = Math.min(best, score);
        beta = Math.min(beta, score);
        if (beta <= alpha) break;
      }
      return best;
    }
  }

  function getWinnerFromBoard(board) {
    for (const [a, b, c] of WIN_LINES) {
      if (board[a] && board[a] === board[b] && board[b] === board[c]) return board[a];
    }
    return null;
  }

  function hardAIMove() {
    const empty = getEmptyIndices();
    if (empty.length === 0) return -1;
    if (Math.random() < 0.35) return empty[Math.floor(Math.random() * empty.length)];
    const board = [...state.board];
    let bestScore = -Infinity;
    let bestMove = empty[0];
    for (const i of empty) {
      board[i] = AI;
      const score = minimax(board, 0, false, -Infinity, Infinity);
      board[i] = '';
      if (score > bestScore) {
        bestScore = score;
        bestMove = i;
      }
    }
    return bestMove;
  }

  function aiTurn() {
    if (state.gameOver || state.isPlayerTurn) return;
    const delay = 400 + Math.random() * 300;
    setTimeout(() => {
      const idx = isHardLevel(state.level) ? hardAIMove() : easyAIMove();
      if (idx >= 0 && state.board[idx] === '') {
        state.board[idx] = AI;
        updateUI();
        const winner = getWinner();
        if (winner) {
          state.gameOver = true;
          highlightWinningLine(winner.line);
          showMessage('AI wins', "Better luck next time! Click 'Restart level' to try again.", false);
        } else if (isDraw()) {
          state.gameOver = true;
          showMessage('Draw', "It's a tie! Restart to try again.", false);
        } else {
          state.isPlayerTurn = true;
          updateUI();
        }
      }
    }, delay);
  }

  function showMessage(title, text, showNext, fromHardWin) {
    messageTitle.textContent = title;
    messageText.textContent = text;
    messageActions.innerHTML = '';
    if (showNext) {
      const nextBtn = document.createElement('button');
      nextBtn.className = 'btn btn-primary';
      nextBtn.textContent = fromHardWin ? 'Continue to leaderboard →' : 'Next level →';
      nextBtn.addEventListener('click', () => {
        messageOverlay.hidden = true;
        if (fromHardWin) {
          openLeaderboardFromWin();
        } else {
          nextLevel();
        }
      });
      messageActions.appendChild(nextBtn);
    } else {
      const okBtn = document.createElement('button');
      okBtn.className = 'btn btn-primary';
      okBtn.textContent = 'OK';
      okBtn.addEventListener('click', () => {
        messageOverlay.hidden = true;
      });
      messageActions.appendChild(okBtn);
    }
    messageOverlay.hidden = false;
  }

  function nextLevel() {
    state.level += 1;
    startLevel();
  }

  function startLevel() {
    state.board = Array(9).fill('');
    state.isPlayerTurn = true;
    state.gameOver = false;
    updateUI();
  }

  function onPlayerMove(index) {
    if (state.board[index] !== '' || !state.isPlayerTurn || state.gameOver) return;
    state.board[index] = PLAYER;
    state.isPlayerTurn = false;
    updateUI();

    const winner = getWinner();
    if (winner) {
      state.gameOver = true;
      highlightWinningLine(winner.line);
      state.score += state.level;
      const isHard = isHardLevel(state.level);
      if (isHard) {
        state.pendingLeaderboardLevel = state.level;
        showMessage(
          'You won! 🎉',
          `Hard level ${state.level} cleared! You earned ${state.level} points. Continue to add your name to the leaderboard.`,
          true,
          true
        );
      } else {
        showMessage('You won! 🎉', `+${state.level} points. Ready for the next level?`, true, false);
      }
      return;
    }
    if (isDraw()) {
      state.gameOver = true;
      showMessage('Draw', "It's a tie! Restart to try again.", false);
      return;
    }
    aiTurn();
  }

  function getLeaderboard() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function saveLeaderboard(entries) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    } catch (_) {}
  }

  function addToLeaderboard(name, score, level) {
    const list = getLeaderboard();
    list.push({
      name: (name || 'Anonymous').trim().slice(0, 20) || 'Anonymous',
      score,
      level,
      date: Date.now()
    });
    list.sort((a, b) => b.score - a.score);
    const kept = list.slice(0, 50);
    saveLeaderboard(kept);
  }

  function renderLeaderboard(hideNameEntry) {
    const list = getLeaderboard();
    if (hideNameEntry) {
      nameEntry.style.display = 'none';
    } else {
      nameEntry.style.display = 'flex';
      if (state.pendingLeaderboardLevel) {
        leaderboardSubtitle.textContent = `You passed level ${state.pendingLeaderboardLevel}! Enter your name to be ranked.`;
      } else {
        leaderboardSubtitle.textContent = 'Top players by score.';
      }
    }
    leaderboardList.innerHTML = '';
    if (list.length === 0) {
      const li = document.createElement('li');
      li.className = 'leaderboard-empty';
      li.textContent = 'No entries yet. Beat a hard level to appear here!';
      leaderboardList.appendChild(li);
    } else {
      list.forEach((entry, idx) => {
        const li = document.createElement('li');
        li.innerHTML = `<span class="name">${escapeHtml(entry.name)}</span><span class="score">${entry.score} pts (Lv.${entry.level})</span>`;
        leaderboardList.appendChild(li);
      });
    }
    leaderboardOverlay.hidden = false;
  }

  function escapeHtml(s) {
    const div = document.createElement('div');
    div.textContent = s;
    return div.innerHTML;
  }

  function openLeaderboardFromWin() {
    state.pendingLeaderboardLevel = state.level;
    renderLeaderboard(false);
  }

  btnNext.addEventListener('click', () => {
    messageOverlay.hidden = true;
    nextLevel();
  });

  btnRestart.addEventListener('click', () => {
    messageOverlay.hidden = true;
    leaderboardOverlay.hidden = true;
    state.pendingLeaderboardLevel = null;
    startLevel();
  });

  btnSubmitName.addEventListener('click', () => {
    const name = playerNameInput.value.trim();
    addToLeaderboard(name, state.score, state.pendingLeaderboardLevel || state.level);
    playerNameInput.value = '';
    state.pendingLeaderboardLevel = null;
    renderLeaderboard(true);
  });

  playerNameInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') btnSubmitName.click();
  });

  btnCloseLeaderboard.addEventListener('click', () => {
    const wasFromWin = state.pendingLeaderboardLevel !== null;
    leaderboardOverlay.hidden = true;
    state.pendingLeaderboardLevel = null;
    if (wasFromWin && state.gameOver) {
      nextLevel();
    }
  });

  btnShowLeaderboard.addEventListener('click', () => {
    state.pendingLeaderboardLevel = null;
    renderLeaderboard(true);
  });

  cells.forEach((cell) => {
    cell.addEventListener('click', () => {
      const index = parseInt(cell.dataset.index, 10);
      onPlayerMove(index);
    });
  });

  startLevel();
})();
