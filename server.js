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

// Expanded 10 Quiz Topics Library
const topicQuizzes = {
  general: {
    title: "General Knowledge 🌍",
    description: "World trivia, geography, history & fun facts",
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
    description: "Web dev, programming languages & tech trivia",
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
    description: "Physics, chemistry, biology & natural phenomena",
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
    description: "Hollywood blockbusters, Marvel, Disney & hit music",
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
    description: "Video game lore, consoles, Pokémon & popular anime",
    questions: [
      { question: 'What is the best-selling video game of all time?', options: ['Tetris', 'Minecraft', 'GTA V', 'Super Mario Bros'], correct: 1, timeLimit: 15 },
      { question: 'In Pokemon, who is Pikachu\'s trainer?', options: ['Ash Ketchum', 'Red', 'Brock', 'Gary Oak'], correct: 0, timeLimit: 15 },
      { question: 'Which anime features the Death Note notebook?', options: ['Naruto', 'One Piece', 'Death Note', 'Attack on Titan'], correct: 2, timeLimit: 15 },
      { question: 'What company makes the PlayStation series?', options: ['Nintendo', 'Microsoft', 'Sega', 'Sony'], correct: 3, timeLimit: 15 },
      { question: 'Which game takes place in the world of Hyrule?', options: ['Final Fantasy', 'The Legend of Zelda', 'Dark Souls', 'Skyrim'], correct: 1, timeLimit: 15 }
    ]
  },
  history: {
    title: "History & Ancient Empires 🏺",
    description: "World history, ancient civilizations & famous rulers",
    questions: [
      { question: 'Who was the first Emperor of Ancient Rome?', options: ['Julius Caesar', 'Augustus', 'Nero', 'Marcus Aurelius'], correct: 1, timeLimit: 15 },
      { question: 'Which ancient wonder of the world is still standing today?', options: ['Hanging Gardens', 'Colossus of Rhodes', 'Great Pyramid of Giza', 'Lighthouse of Alexandria'], correct: 2, timeLimit: 15 },
      { question: 'In which year did World War II end?', options: ['1943', '1945', '1948', '1950'], correct: 1, timeLimit: 15 },
      { question: 'Who was the French general who crowned himself Emperor in 1804?', options: ['Napoleon Bonaparte', 'Louis XIV', 'Charles de Gaulle', 'Joan of Arc'], correct: 0, timeLimit: 15 },
      { question: 'Which empire built Machu Picchu in Peru?', options: ['Aztec Empire', 'Mayan Empire', 'Inca Empire', 'Roman Empire'], correct: 2, timeLimit: 15 }
    ]
  },
  sports: {
    title: "Sports & Athletics ⚽",
    description: "Football, Olympics, basketball & world records",
    questions: [
      { question: 'How many players are on the field for one team in football (soccer)?', options: ['9', '10', '11', '12'], correct: 2, timeLimit: 15 },
      { question: 'Which country has won the most FIFA World Cups?', options: ['Germany', 'Brazil', 'Argentina', 'Italy'], correct: 1, timeLimit: 15 },
      { question: 'How long is a standard marathon in miles?', options: ['20 miles', '26.2 miles', '30 miles', '13.1 miles'], correct: 1, timeLimit: 15 },
      { question: 'Which sport uses the terms "strike", "spare", and "turkey"?', options: ['Baseball', 'Bowling', 'Cricket', 'Golf'], correct: 1, timeLimit: 15 },
      { question: 'Who holds the world record for the 100m sprint?', options: ['Usain Bolt', 'Tyson Gay', 'Yohan Blake', 'Carl Lewis'], correct: 0, timeLimit: 15 }
    ]
  },
  music: {
    title: "Music & Hit Anthems 🎵",
    description: "Chart toppers, legends, instruments & music theory",
    questions: [
      { question: 'Who is known as the "King of Pop"?', options: ['Elvis Presley', 'Michael Jackson', 'Prince', 'Freddie Mercury'], correct: 1, timeLimit: 15 },
      { question: 'Which instrument has 88 keys?', options: ['Guitar', 'Accordion', 'Piano', 'Harp'], correct: 2, timeLimit: 15 },
      { question: 'Which pop star is known for hits like "Shape of You"?', options: ['Ed Sheeran', 'Justin Bieber', 'Drake', 'Shawn Mendes'], correct: 0, timeLimit: 15 },
      { question: 'Who sang the legendary rock song "Bohemian Rhapsody"?', options: ['Queen', 'AC/DC', 'Nirvana', 'Aerosmith'], correct: 0, timeLimit: 15 },
      { question: 'How many strings does a standard acoustic guitar have?', options: ['4', '5', '6', '8'], correct: 2, timeLimit: 15 }
    ]
  },
  space: {
    title: "Space & Sci-Fi 🚀",
    description: "Astronomy, galaxies, space missions & science fiction",
    questions: [
      { question: 'What is the closest star to Earth (besides the Sun)?', options: ['Alpha Centauri', 'Proxima Centauri', 'Sirius', 'Betelgeuse'], correct: 1, timeLimit: 15 },
      { question: 'Who was the first human to travel into space?', options: ['Neil Armstrong', 'Yuri Gagarin', 'Buzz Aldrin', 'John Glenn'], correct: 1, timeLimit: 15 },
      { question: 'What type of galaxy is the Milky Way?', options: ['Elliptical', 'Spiral', 'Irregular', 'Lenticular'], correct: 1, timeLimit: 15 },
      { question: 'In Star Wars, what color is Luke Skywalker\'s lightsaber in Return of the Jedi?', options: ['Blue', 'Red', 'Green', 'Purple'], correct: 2, timeLimit: 15 },
      { question: 'What is the largest planet in our solar system?', options: ['Saturn', 'Jupiter', 'Neptune', 'Uranus'], correct: 1, timeLimit: 15 }
    ]
  },
  food: {
    title: "Food & World Cuisine 🍕",
    description: "Delicacies, ingredients, origins & culinary trivia",
    questions: [
      { question: 'In which country did Pizza originate?', options: ['Greece', 'Italy', 'France', 'Spain'], correct: 1, timeLimit: 15 },
      { question: 'What is the primary ingredient in traditional guacamole?', options: ['Tomato', 'Avocado', 'Lime', 'Onion'], correct: 1, timeLimit: 15 },
      { question: 'Which spice is known as the most expensive spice in the world?', options: ['Vanilla', 'Saffron', 'Cardamom', 'Cinnamon'], correct: 1, timeLimit: 15 },
      { question: 'What type of food is a "Baguette"?', options: ['Cheese', 'Bread', 'Pastry', 'Soup'], correct: 1, timeLimit: 15 },
      { question: 'Which beverage is made from fermented tea leaves and sugar?', options: ['Kombucha', 'Matcha', 'Chai', 'Espresso'], correct: 0, timeLimit: 15 }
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
  
  game.questionStartTime = Date.now();
  game.answeredCount = 0;
  
  for (const playerId in game.players) {
    game.players[playerId].answered = false;
  }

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

    socket.join(pin);
    
    socket.emit('game_created', { pin, topicTitle: topicData.title });
    console.log(`Game ${pin} (${topicData.title}) created by host ${socket.id}`);
  });

  // --- JOIN GAME ---
  socket.on('join_game', ({ pin, name, avatar }) => {
    const game = games[pin];
    
    if (!game) {
      return socket.emit('join_error', { message: 'Game not found' });
    }
    if (game.state !== 'lobby') {
      return socket.emit('join_error', { message: 'Game has already started or finished' });
    }

    if (!name || typeof name !== 'string') {
      return socket.emit('join_error', { message: 'Invalid name' });
    }
    
    const trimmedName = name.trim();
    if (trimmedName.length <= 5) {
      return socket.emit('join_error', { message: 'Name must be more than 5 characters long' });
    }

    const nameLower = trimmedName.toLowerCase();
    for (const playerId in game.players) {
      if (game.players[playerId].name.toLowerCase() === nameLower) {
        return socket.emit('join_error', { message: 'Name already taken in this game' });
      }
    }

    game.players[socket.id] = {
      name: trimmedName,
      score: 0,
      answered: false,
      socketId: socket.id,
      avatar: avatar || '🦊'
    };

    socket.join(pin);
    socket.emit('joined', { pin, name: trimmedName });

    const playersArray = Object.values(game.players).map(p => ({ name: p.name, score: p.score, avatar: p.avatar }));
    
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

    if (game.hostSocketId !== socket.id) return;
    if (game.state !== 'lobby') return;
    if (Object.keys(game.players).length === 0) return;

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
