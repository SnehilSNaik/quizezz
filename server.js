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
// Each game: { pin, hostSocketId, state ('lobby'|'playing'|'finished'), players: {}, currentQuestionIndex: 0, questionStartTime: null, answeredCount: 0, topic, topicTitle, questions: [] }

// Structured Quiz Library by Topic
const topicQuizzes = {
  general: {
    title: "General Knowledge 🌍",
    questions: [
      { question: 'Which planet is known as the Red Planet?', options: ['Venus', 'Mars', 'Jupiter', 'Saturn'], correct: 1, timeLimit: 15 },
      { question: 'What is the largest ocean on Earth?', options: ['Atlantic', 'Indian', 'Arctic', 'Pacific'], correct: 3, timeLimit: 15 },
      { question: 'Who painted the Mona Lisa?', options: ['Van Gogh', 'Picasso', 'Da Vinci', 'Rembrandt'], correct: 2, timeLimit: 15 },
      { question: 'How many continents are there on Earth?', options: ['5', '6', '7', '8'], correct: 2, timeLimit: 10 },
      { question: 'What year did the Titanic sink?', options: ['1905', '1912', '1920', '1898'], correct: 1, timeLimit: 15 }
    ]
  },
  tech: {
    title: "Tech & Coding 💻",
    questions: [
      { question: 'What does HTML stand for?', options: ['Hyper Text Markup Language', 'High Tech Modern Language', 'Hyper Transfer Markup Language', 'Home Tool Markup Language'], correct: 0, timeLimit: 15 },
      { question: 'Which programming language runs natively in web browsers?', options: ['Java', 'C++', 'Python', 'JavaScript'], correct: 3, timeLimit: 15 },
      { question: 'What does CSS stand for?', options: ['Cascading Style Sheets', 'Computer Style Syntax', 'Creative Sheet System', 'Central Style Software'], correct: 0, timeLimit: 15 },
      { question: 'Which company developed the React JS library?', options: ['Google', 'Meta (Facebook)', 'Microsoft', 'Apple'], correct: 1, timeLimit: 15 },
      { question: 'What does API stand for?', options: ['Application Programming Interface', 'Automated Process Integration', 'Access Point Instruction', 'App Protocol Identifier'], correct: 0, timeLimit: 15 }
    ]
  },
  science: {
    title: "Science & Nature 🔬",
    questions: [
      { question: 'Which gas do plants absorb from the atmosphere?', options: ['Oxygen', 'Nitrogen', 'Carbon Dioxide', 'Hydrogen'], correct: 2, timeLimit: 15 },
      { question: 'What is the speed of light in a vacuum approximately?', options: ['300,000 km/s', '150,000 km/s', '450,000 km/s', '600,000 km/s'], correct: 0, timeLimit: 20 },
      { question: 'Which element has the chemical symbol O?', options: ['Gold', 'Osmium', 'Oxygen', 'Oganesson'], correct: 2, timeLimit: 15 },
      { question: 'What is the hardest natural substance on Earth?', options: ['Gold', 'Iron', 'Diamond', 'Titanium'], correct: 2, timeLimit: 15 },
      { question: 'What planet is closest to the Sun?', options: ['Venus', 'Earth', 'Mercury', 'Mars'], correct: 2, timeLimit: 15 }
    ]
  },
  popculture: {
    title: "Pop Culture & Movies 🎬",
    questions: [
      { question: 'Which movie features the song "Let It Go"?', options: ['Moana', 'Tangled', 'Frozen', 'Brave'], correct: 2, timeLimit: 15 },
      { question: 'Who played Iron Man in the Marvel Cinematic Universe?', options: ['Chris Evans', 'Robert Downey Jr.', 'Chris Hemsworth', 'Mark Ruffalo'], correct: 1, timeLimit: 15 },
      { question: 'Which fictional city is Batman\'s home?', options: ['Metropolis', 'Gotham City', 'Star City', 'Central City'], correct: 1, timeLimit: 15 },
      { question: 'How many Harry Potter books are there in total?', options: ['5', '6', '7', '8'], correct: 2, timeLimit: 15 },
      { question: 'Which band sang the hit song "Yellow Submarine"?', options: ['The Beatles', 'Queen', 'The Rolling Stones', 'Led Zeppelin'], correct: 0, timeLimit: 15 }
    ]
  },
  gaming: {
    title: "Gaming & Anime 🎮",
    questions: [
      { question: 'What is the best-selling video game of all time?', options: ['Tetris', 'Minecraft', 'GTA V', 'Super Mario Bros'], correct: 1, timeLimit: 15 },
      { question: 'In Pokemon, who is Pikachu\'s trainer?', options: ['Ash Ketchum', 'Red', 'Brock', 'Gary Oak'], correct: 0, timeLimit: 15 },
      { question: 'Which anime features the Death Note notebook?', options: ['Naruto', 'One Piece', 'Death Note', 'Attack on Titan'], correct: 2, timeLimit: 15 },
      { question: 'What company makes the PlayStation series?', options: ['Nintendo', 'Microsoft', 'Sega', 'Sony'], correct: 3, timeLimit: 15 },
      { question: 'Which game takes place in the world of Hyrule?', options: ['Final Fantasy', 'The Legend of Zelda', 'Dark Souls', 'Skyrim'], correct: 1, timeLimit: 15 }
    ]
  }
};

// Helper to generate a random 6-digit PIN
function generatePIN() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

// Helper to send the current question to a room
function sendQuestion(pin) {
  const game = games[pin];
  if (!game) return;

  const q = game.questions[game.currentQuestionIndex];
  
  // Reset question state
  game.questionStartTime = Date.now();
  game.answeredCount = 0;
  
  // Reset all players' answered flag
  for (const playerId in game.players) {
    game.players[playerId].answered = false;
  }

  // Emit the new question to the room
  io.to(pin).emit('new_question', {
    question: q.question,
    options: q.options,
    questionIndex: game.currentQuestionIndex,
    totalQuestions: game.questions.length,
    timeLimit: q.timeLimit,
    topicTitle: game.topicTitle
  });
  
  console.log(`[Game ${pin}] Question ${game.currentQuestionIndex + 1} sent.`);
}

// Socket events
io.on('connection', (socket) => {
  console.log('A user connected:', socket.id);

  // --- CREATE GAME ---
  socket.on('create_game', (data = {}) => {
    let pin;
    do {
      pin = generatePIN();
    } while (games[pin]);

    const topic = data && data.topic ? data.topic : 'general';
    const selectedTopicKey = topicQuizzes[topic] ? topic : 'general';
    const topicData = topicQuizzes[selectedTopicKey];

    // Initialize game object
    games[pin] = {
      pin,
      hostSocketId: socket.id,
      state: 'lobby',
      players: {},
      currentQuestionIndex: 0,
      questionStartTime: null,
      answeredCount: 0,
      topicKey: selectedTopicKey,
      topicTitle: topicData.title,
      questions: topicData.questions
    };

    // Host joins the socket room
    socket.join(pin);
    
    // Notify host that game was created with topic details
    socket.emit('game_created', { pin, topicTitle: topicData.title });
    console.log(`Game ${pin} (${topicData.title}) created by host ${socket.id}`);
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

    // Add player to game with avatar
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
    if (!player) return;

    if (player.answered) return;

    player.answered = true;
    game.answeredCount++;

    const currentQ = game.questions[game.currentQuestionIndex];
    
    const elapsed = (Date.now() - game.questionStartTime) / 1000;
    const timeLimit = currentQ.timeLimit;
    const timeRemaining = Math.max(0, timeLimit - elapsed);

    let points = 0;
    let isCorrect = false;

    if (answerIndex === currentQ.correct) {
      isCorrect = true;
      points = Math.round(500 + (timeRemaining / timeLimit) * 500);
      player.score += points;
    }

    socket.emit('answer_result', {
      correct: isCorrect,
      points,
      totalScore: player.score
    });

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

    const currentQ = game.questions[game.currentQuestionIndex];

    const top10Array = Object.values(game.players)
      .sort((a, b) => b.score - a.score)
      .slice(0, 10)
      .map((p, index) => ({ name: p.name, score: p.score, rank: index + 1, avatar: p.avatar }));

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

    const currentQ = game.questions[game.currentQuestionIndex];

    const top10Array = Object.values(game.players)
      .sort((a, b) => b.score - a.score)
      .slice(0, 10)
      .map((p, index) => ({ name: p.name, score: p.score, rank: index + 1, avatar: p.avatar }));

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

    if (game.currentQuestionIndex < game.questions.length) {
      sendQuestion(pin);
    } else {
      game.state = 'finished';
      
      const top10Array = Object.values(game.players)
        .sort((a, b) => b.score - a.score)
        .slice(0, 10)
        .map((p, index) => ({ name: p.name, score: p.score, rank: index + 1, avatar: p.avatar }));

      io.to(pin).emit('game_over', { leaderboard: top10Array });
      console.log(`[Game ${pin}] Game over.`);
    }
  });

  // --- END GAME ---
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

    for (const pin in games) {
      const game = games[pin];

      if (game.hostSocketId === socket.id) {
        console.log(`[Game ${pin}] Host disconnected. Ending game.`);
        io.to(pin).emit('game_ended', { message: 'Host disconnected' });
        delete games[pin];
        continue;
      }

      if (game.players[socket.id]) {
        const playerName = game.players[socket.id].name;
        delete game.players[socket.id];
        
        console.log(`[Game ${pin}] Player ${playerName} disconnected.`);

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
