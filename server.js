const crypto = require("node:crypto");
const path = require("node:path");
const express = require("express");

const app = express();
const sessions = new Map();
const COOKIE_NAME = "guessno_sid";
const COOKIE_MAX_AGE = 24 * 60 * 60 * 1000;

app.use(express.json());
app.use((req, res, next) => {
  const cookies = Object.fromEntries(
    (req.headers.cookie || "")
      .split(";")
      .map((cookie) => cookie.trim().split("="))
      .filter(([name]) => name)
  );
  let sessionId = cookies[COOKIE_NAME];
  let session = sessions.get(sessionId);

  if (!session) {
    sessionId = crypto.randomUUID();
    session = { userGame: null, aiGame: null };
    sessions.set(sessionId, session);
    res.cookie(COOKIE_NAME, sessionId, {
      httpOnly: true,
      sameSite: "lax",
      maxAge: COOKIE_MAX_AGE,
      path: "/"
    });
  }

  req.session = session;
  next();
});

app.get("/api/state", (req, res) => {
  const userGame = req.session.userGame;
  const aiGame = req.session.aiGame;

  res.json({
    user: userGame
      ? {
          attempts: userGame.attempts,
          lastGuess: userGame.lastGuess,
          status: userGame.finished ? "won" : "playing"
        }
      : { attempts: 0, lastGuess: null, status: "idle" },
    ai: aiGame
      ? {
          attempts: aiGame.attempts,
          guess: aiGame.guess,
          status: aiGame.finished ? "won" : "playing"
        }
      : { attempts: 0, guess: null, status: "idle" }
  });
});

app.post("/api/user-guess", (req, res) => {
  const guess = req.body && req.body.guess;
  if (!Number.isInteger(guess) || guess < 1 || guess > 100) {
    return res.status(400).json({ error: "Guess must be an integer from 1 to 100." });
  }

  if (!req.session.userGame || req.session.userGame.finished) {
    req.session.userGame = {
      secret: crypto.randomInt(1, 101),
      attempts: 0,
      lastGuess: null,
      finished: false
    };
  }

  const game = req.session.userGame;
  game.attempts += 1;
  game.lastGuess = guess;

  if (guess === game.secret) {
    game.finished = true;
    return res.json({ result: "win", attempts: game.attempts });
  }

  return res.json({
    result: guess < game.secret ? "higher" : "lower",
    attempts: game.attempts
  });
});

app.post("/api/ai-guess", (req, res) => {
  const feedback = req.body && req.body.feedback;
  if (!["start", "higher", "lower", "correct"].includes(feedback)) {
    return res.status(400).json({
      error: 'Feedback must be "start", "higher", "lower", or "correct".'
    });
  }

  if (feedback === "start") {
    req.session.aiGame = { low: 1, high: 100, guess: null, attempts: 0, finished: false };
  }

  const game = req.session.aiGame;
  if (!game) {
    return res.status(400).json({ error: "Start a new game first." });
  }
  if (game.finished) {
    return res.status(409).json({ error: "This game is already finished. Start a new game." });
  }
  if (feedback !== "start" && game.guess === null) {
    return res.status(400).json({ error: "The server has not made a guess yet." });
  }

  if (feedback === "correct") {
    game.finished = true;
    return res.json({ result: "win", guess: game.guess, attempts: game.attempts });
  }

  const nextLow = feedback === "higher" ? game.guess + 1 : game.low;
  const nextHigh = feedback === "lower" ? game.guess - 1 : game.high;
  if (nextLow > nextHigh) {
    return res.status(400).json({
      error: "That feedback conflicts with the earlier answers. Start a new game."
    });
  }

  game.low = nextLow;
  game.high = nextHigh;
  game.guess = Math.floor((game.low + game.high) / 2);
  game.attempts += 1;
  return res.json({
    result: "guess",
    guess: game.guess,
    attempts: game.attempts
  });
});

app.post("/api/reset", (req, res) => {
  req.session.userGame = null;
  req.session.aiGame = null;
  res.json({ result: "reset" });
});

app.use(express.static(path.join(__dirname, "public")));

const port = process.env.PORT || 3000;
app.listen(port, () => {
  console.log(`GuessNo is listening on port ${port}`);
});
