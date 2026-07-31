const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
  }
});

// Serve static files from the public directory
app.use(express.static(path.join(__dirname, 'public')));

// In-Memory Game State
const games = {}; 
// Each game: { pin, hostSocketId, state ('lobby'|'playing'|'finished'), players: {}, currentQuestionIndex: 0, questionStartTime: null, answeredCount: 0 }
// Each player: { name, score: 0, answered: false, socketId }

// Hardcoded Questions Array
const questions = [
  { question: 'Which planet is known as the Red Planet?', options: ['Venus', 'Mars', 'Jupiter', 'Saturn'], correct: 1, timeLimit: 15 },
  { question: 'What does HTML stand for?', options: ['Hyper Text Markup Language', 'High Tech Modern Language', 'Hyper Transfer Markup Language', 'Home Tool Markup Language'], correct: 0, timeLimit: 15 },
  { question: 'Which gas do plants absorb from the atmosphere?', options: ['Oxygen', 'Nitrogen', 'Carbon Dioxide', 'Hydrogen'], correct: 2, timeLimit: 15 },
  { question: 'What is the largest ocean on Earth?', options: ['Atlantic', 'Indian', 'Arctic', 'Pacific'], correct: 3, timeLimit: 15 },
  { question: 'Who painted the Mona Lisa?', options: ['Van Gogh', 'Picasso', 'Da Vinci', 'Rembrandt'], correct: 2, timeLimit: 15 },
  { question: 'What is the speed of light approximately?', options: ['300,000 km/s', '150,000 km/s', '450,000 km/s', '600,000 km/s'], correct: 0, timeLimit: 20 },
  { question: 'Which language runs in a web browser?', options: ['Java', 'C', 'Python', 'JavaScript'], correct: 3, timeLimit: 15 },
  { question: 'How many continents are there?', options: ['5', '6', '7', '8'], correct: 2, timeLimit: 10 },
  { question: 'What year did the Titanic sink?', options: ['1905', '1912', '1920', '1898'], correct: 1, timeLimit: 15 },
  { question: 'Which element has the chemical symbol O?', options: ['Gold', 'Osmium', 'Oxygen', 'Oganesson'], correct: 2, timeLimit: 15 }
];

// Helper to generate a random 6-digit PIN
function generatePIN() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

// Helper to send the current question to a room
function sendQuestion(pin) {
  const game = games[pin];
  if (!game) return;

  const q = questions[game.currentQuestionIndex];
  
  // Reset question state
  game.questionStartTime = Date.now();
  game.answeredCount = 0;
  
  // Reset all players' answered flag
  for (const playerId in game.players) {
    game.players[playerId].answered = false;
  }

  // Emit the new question to the room
  // Notice we do not send the 'correct' answer index to the clients!
  io.to(pin).emit('new_question', {
    question: q.question,
    options: q.options,
    questionIndex: game.currentQuestionIndex,
    totalQuestions: questions.length,
    timeLimit: q.timeLimit
  });
  
  console.log(`[Game ${pin}] Question ${game.currentQuestionIndex + 1} sent.`);
}

// Socket events
io.on('connection', (socket) => {
  console.log('A user connected:', socket.id);

  // --- CREATE GAME ---
  socket.on('create_game', () => {
    let pin;
    // Generate a unique PIN
    do {
      pin = generatePIN();
    } while (games[pin]);

    // Initialize game object
    games[pin] = {
      pin,
      hostSocketId: socket.id,
      state: 'lobby',
      players: {},
      currentQuestionIndex: 0,
      questionStartTime: null,
      answeredCount: 0
    };

    // Host joins the socket room
    socket.join(pin);
    
    // Notify host that game was created
    socket.emit('game_created', { pin });
    console.log(`Game ${pin} created by host ${socket.id}`);
  });

  // --- JOIN GAME ---
  socket.on('join_game', ({ pin, name, avatar }) => {
    const game = games[pin];
    
    // Validate game exists and is in lobby state
    if (!game) {
      return socket.emit('join_error', { message: 'Game not found' });
    }
    if (game.state !== 'lobby') {
      return socket.emit('join_error', { message: 'Game has already started or finished' });
    }

    // Validate name
    if (!name || typeof name !== 'string') {
      return socket.emit('join_error', { message: 'Invalid name' });
    }
    
    const trimmedName = name.trim();
    if (trimmedName.length <= 5) {
      return socket.emit('join_error', { message: 'Name must be more than 5 characters long' });
    }

    // Check for duplicate names (case-insensitive)
    const nameLower = trimmedName.toLowerCase();
    for (const playerId in game.players) {
      if (game.players[playerId].name.toLowerCase() === nameLower) {
        return socket.emit('join_error', { message: 'Name already taken in this game' });
      }
    }

    // Add player to game
    // Store player with their chosen avatar (default to fox if none provided)
    game.players[socket.id] = {
      name: trimmedName,
      score: 0,
      answered: false,
      socketId: socket.id,
      avatar: avatar || '🦊'
    };

    // Player joins the socket room
    socket.join(pin);

    // Confirm join to the player
    socket.emit('joined', { pin, name: trimmedName });

    // Build player array for broadcast
    const playersArray = Object.values(game.players).map(p => ({ name: p.name, score: p.score, avatar: p.avatar }));
    
    // Broadcast updated player list to the room (including the host)
    io.to(pin).emit('player_joined', {
      playerCount: playersArray.length,
      players: playersArray
    });
    
    console.log(`Player ${trimmedName} joined game ${pin}`);
  });

  // --- START GAME ---
  socket.on('start_game', ({ pin }) => {
    const game = games[pin];
    if (!game) return;

    // Verify sender is the host
    if (game.hostSocketId !== socket.id) return;

    // Verify game is in lobby and has at least 1 player
    if (game.state !== 'lobby') return;
    if (Object.keys(game.players).length === 0) return;

    // Change state and start sending questions
    game.state = 'playing';
    game.currentQuestionIndex = 0;
    
    console.log(`[Game ${pin}] Game started.`);
    sendQuestion(pin);
  });

  // --- SUBMIT ANSWER ---
  socket.on('submit_answer', ({ pin, answerIndex }) => {
    const game = games[pin];
    if (!game || game.state !== 'playing') return;

    const player = game.players[socket.id];
    if (!player) return; // not a registered player

    // Verify player hasn't already answered this question
    if (player.answered) return;

    // Mark as answered and increment counter
    player.answered = true;
    game.answeredCount++;

    const currentQ = questions[game.currentQuestionIndex];
    
    // Calculate elapsed time in seconds
    const elapsed = (Date.now() - game.questionStartTime) / 1000;
    const timeLimit = currentQ.timeLimit;
    const timeRemaining = Math.max(0, timeLimit - elapsed);

    let points = 0;
    let isCorrect = false;

    // Calculate score
    if (answerIndex === currentQ.correct) {
      isCorrect = true;
      // Formula: 500 to 1000 range based on speed
      points = Math.round(500 + (timeRemaining / timeLimit) * 500);
      player.score += points;
    }

    // Send result back to this specific player
    socket.emit('answer_result', {
      correct: isCorrect,
      points,
      totalScore: player.score
    });

    // Broadcast answer progress to the room so host sees how many have answered
    io.to(pin).emit('answer_progress', {
      answeredCount: game.answeredCount,
      totalPlayers: Object.keys(game.players).length
    });
    
    console.log(`[Game ${pin}] Player ${player.name} answered. Correct: ${isCorrect}, Points: ${points}`);
  });

  // --- TIME UP ---
  socket.on('time_up', ({ pin }) => {
    const game = games[pin];
    if (!game || game.hostSocketId !== socket.id) return;

    const currentQ = questions[game.currentQuestionIndex];

    // Build leaderboard: sort players by score desc, take top 10
    const top10Array = Object.values(game.players)
      .sort((a, b) => b.score - a.score)
      .slice(0, 10)
      .map((p, index) => ({ name: p.name, score: p.score, rank: index + 1, avatar: p.avatar }));

    // Broadcast question ended with the correct answer and leaderboard
    io.to(pin).emit('question_ended', {
      correctAnswer: currentQ.correct,
      leaderboard: top10Array
    });
    
    console.log(`[Game ${pin}] Question ${game.currentQuestionIndex + 1} time up.`);
  });

  // --- SKIP TIMER ---
  socket.on('skip_timer', ({ pin }) => {
    const game = games[pin];
    if (!game || game.hostSocketId !== socket.id || game.state !== 'playing') return;

    const currentQ = questions[game.currentQuestionIndex];

    // Build leaderboard: sort players by score desc, take top 10
    const top10Array = Object.values(game.players)
      .sort((a, b) => b.score - a.score)
      .slice(0, 10)
      .map((p, index) => ({ name: p.name, score: p.score, rank: index + 1, avatar: p.avatar }));

    // Broadcast question ended with correct answer and leaderboard
    io.to(pin).emit('question_ended', {
      correctAnswer: currentQ.correct,
      leaderboard: top10Array
    });

    console.log(`[Game ${pin}] Question ${game.currentQuestionIndex + 1} skipped by host.`);
  });

  // --- NEXT QUESTION ---
  socket.on('next_question', ({ pin }) => {
    const game = games[pin];
    if (!game || game.hostSocketId !== socket.id) return;

    game.currentQuestionIndex++;

    if (game.currentQuestionIndex < questions.length) {
      // More questions left
      sendQuestion(pin);
    } else {
      // No more questions, end the game
      game.state = 'finished';
      
      const top10Array = Object.values(game.players)
        .sort((a, b) => b.score - a.score)
        .slice(0, 10)
        .map((p, index) => ({ name: p.name, score: p.score, rank: index + 1, avatar: p.avatar }));

      io.to(pin).emit('game_over', { leaderboard: top10Array });
      console.log(`[Game ${pin}] Game over.`);
    }
  });

  // --- END GAME (Prematurely or manually) ---
  socket.on('end_game', ({ pin }) => {
    const game = games[pin];
    if (!game || game.hostSocketId !== socket.id) return;

    game.state = 'finished';

    const top10Array = Object.values(game.players)
      .sort((a, b) => b.score - a.score)
      .slice(0, 10)
      .map((p, index) => ({ name: p.name, score: p.score, rank: index + 1, avatar: p.avatar }));

    io.to(pin).emit('game_over', { leaderboard: top10Array });
    console.log(`[Game ${pin}] Game forcefully ended by host.`);
  });

  // --- DISCONNECT ---
  socket.on('disconnect', () => {
    console.log('A user disconnected:', socket.id);

    // Look for the socket in all games
    for (const pin in games) {
      const game = games[pin];

      // If the disconnecting socket is the host
      if (game.hostSocketId === socket.id) {
        console.log(`[Game ${pin}] Host disconnected. Ending game.`);
        io.to(pin).emit('game_ended', { message: 'Host disconnected' });
        delete games[pin];
        continue;
      }

      // If the disconnecting socket is a player
      if (game.players[socket.id]) {
        const playerName = game.players[socket.id].name;
        delete game.players[socket.id];
        
        console.log(`[Game ${pin}] Player ${playerName} disconnected.`);

        // Broadcast updated player list to the room if still in lobby
        if (game.state === 'lobby') {
          const playersArray = Object.values(game.players).map(p => ({ name: p.name, score: p.score, avatar: p.avatar }));
          io.to(pin).emit('player_joined', {
            playerCount: playersArray.length,
            players: playersArray
          });
        }
      }
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
