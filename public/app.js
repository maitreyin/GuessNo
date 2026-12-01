const userForm = document.querySelector("#user-form");
const userMessage = document.querySelector("#user-message");
const aiMessage = document.querySelector("#ai-message");
const userAttempts = document.querySelector("#user-attempts");
const aiAttempts = document.querySelector("#ai-attempts");
const userLastGuess = document.querySelector("#user-last-guess");
const aiCurrentGuess = document.querySelector("#ai-current-guess");
const modeButtons = document.querySelectorAll(".mode-button");
const panels = {
  user: document.querySelector("#user-panel"),
  ai: document.querySelector("#ai-panel")
};
const aiButtons = {
  higher: document.querySelector("#ai-higher"),
  lower: document.querySelector("#ai-lower"),
  correct: document.querySelector("#ai-correct")
};

async function postJson(url, body) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || "Something went wrong.");
  }
  return data;
}

async function getJson(url) {
  const response = await fetch(url);
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || "Something went wrong.");
  }
  return data;
}

function setMode(mode) {
  Object.entries(panels).forEach(([name, panel]) => {
    panel.hidden = name !== mode;
  });
  modeButtons.forEach((button) => {
    const active = button.dataset.mode === mode;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  });
}

function setAiButtons(enabled) {
  Object.values(aiButtons).forEach((button) => {
    button.disabled = !enabled;
  });
}

function celebrate(panel) {
  const hues = [4, 35, 75, 135, 175, 315];
  for (let index = 0; index < 26; index += 1) {
    const piece = document.createElement("span");
    piece.className = "confetti-piece";
    piece.setAttribute("aria-hidden", "true");
    piece.style.setProperty("--x", `${Math.round(Math.random() * 300 - 150)}px`);
    piece.style.setProperty("--y", `${Math.round(Math.random() * -180 - 35)}px`);
    piece.style.setProperty("--spin", `${Math.round(Math.random() * 720 - 360)}deg`);
    piece.style.setProperty("--hue", hues[index % hues.length]);
    panel.append(piece);
    window.setTimeout(() => piece.remove(), 1200);
  }
}

async function restoreGameState() {
  try {
    const state = await getJson("/api/state");
    userAttempts.textContent = state.user.attempts;
    aiAttempts.textContent = state.ai.attempts;

    if (state.user.lastGuess !== null) {
      userLastGuess.textContent = state.user.lastGuess;
    }
    if (state.user.status === "won") {
      userMessage.textContent = "You already found it! Ready for another round? 🎉";
    } else if (state.user.status === "playing") {
      userMessage.textContent = "Your round is waiting for you—keep guessing! 🌷";
    }

    if (state.ai.guess !== null) {
      aiCurrentGuess.textContent = state.ai.guess;
    }
    if (state.ai.status === "playing") {
      aiMessage.textContent = `I was guessing ${state.ai.guess}. Is that your number? 🤔`;
      setAiButtons(true);
    } else if (state.ai.status === "won") {
      aiMessage.textContent = `I found your number: ${state.ai.guess}! 🎊`;
    }
  } catch (error) {
    userMessage.textContent = error.message;
    aiMessage.textContent = error.message;
  }
}

modeButtons.forEach((button) => {
  button.addEventListener("click", () => setMode(button.dataset.mode));
});

userForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const guess = Number(new FormData(userForm).get("guess"));
  try {
    const data = await postJson("/api/user-guess", { guess });
    userLastGuess.textContent = guess;
    userAttempts.textContent = data.attempts;
    if (data.result === "win") {
      userMessage.textContent = `You found it! Such a clever number detective! 🎉`;
      celebrate(panels.user);
    } else {
      userMessage.textContent = data.result === "higher"
        ? "A little higher! You’re getting warmer. 🌷"
        : "A little lower! Keep that hunch going. 🍓";
    }
  } catch (error) {
    userMessage.textContent = error.message;
  }
});

async function sendAiFeedback(feedback) {
  setAiButtons(false);
  try {
    const data = await postJson("/api/ai-guess", { feedback });
    aiCurrentGuess.textContent = data.guess;
    aiAttempts.textContent = data.attempts;
    if (data.result === "win") {
      aiMessage.textContent = `Yay, I found your number: ${data.guess}! 🎊`;
      celebrate(panels.ai);
    } else {
      aiMessage.textContent = `Is your number ${data.guess}? 🤔`;
      setAiButtons(true);
    }
  } catch (error) {
    aiMessage.textContent = error.message;
  }
}

document.querySelector("#ai-start").addEventListener("click", () => sendAiFeedback("start"));
Object.entries(aiButtons).forEach(([feedback, button]) => {
  button.addEventListener("click", () => sendAiFeedback(feedback));
});

document.querySelector("#reset").addEventListener("click", async () => {
  try {
    await postJson("/api/reset", {});
    userMessage.textContent = "Ready when you are, little number detective!";
    aiMessage.textContent = "Keep your number secret. I’m ready to guess!";
    userAttempts.textContent = "0";
    aiAttempts.textContent = "0";
    userLastGuess.textContent = "?";
    aiCurrentGuess.textContent = "?";
    userForm.reset();
    setAiButtons(false);
  } catch (error) {
    userMessage.textContent = error.message;
    aiMessage.textContent = error.message;
  }
});

restoreGameState();
