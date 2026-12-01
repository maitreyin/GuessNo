const userForm = document.querySelector("#user-form");
const userMessage = document.querySelector("#user-message");
const aiMessage = document.querySelector("#ai-message");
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

function setAiButtons(enabled) {
  Object.values(aiButtons).forEach((button) => {
    button.disabled = !enabled;
  });
}

userForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const guess = Number(new FormData(userForm).get("guess"));
  try {
    const data = await postJson("/api/user-guess", { guess });
    const message = data.result === "win"
      ? `You got it in ${data.attempts} ${data.attempts === 1 ? "guess" : "guesses"}!`
      : `${data.result === "higher" ? "Go higher" : "Go lower"}. Attempts: ${data.attempts}.`;
    userMessage.textContent = message;
  } catch (error) {
    userMessage.textContent = error.message;
  }
});

async function sendAiFeedback(feedback) {
  setAiButtons(false);
  try {
    const data = await postJson("/api/ai-guess", { feedback });
    if (data.result === "win") {
      aiMessage.textContent = `The server got it: ${data.guess} (${data.attempts} guesses).`;
    } else {
      aiMessage.textContent = `Is your number ${data.guess}? (Guess ${data.attempts})`;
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
    userMessage.textContent = "Make your first guess.";
    aiMessage.textContent = "Ready when you are.";
    userForm.reset();
    setAiButtons(false);
  } catch (error) {
    userMessage.textContent = error.message;
    aiMessage.textContent = error.message;
  }
});
