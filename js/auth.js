import { apiLogin, apiRegister, apiMe } from "./storage.js";

const loginBtn = document.getElementById("loginBtn");
const registerBtn = document.getElementById("registerBtn");
const registerToggle = document.getElementById("registerToggle");
const registerForm = document.getElementById("registerForm");
const registerActions = document.getElementById("registerActions");
const messageEl = document.getElementById("authMessage");
const loginPanel = document.getElementById("loginPanel");

registerToggle.addEventListener("click", () => {
  const visible = registerForm.style.display !== "none";
  registerForm.style.display = visible ? "none" : "grid";
  registerActions.style.display = visible ? "none" : "flex";
});

loginBtn.addEventListener("click", async () => {
  try {
    const usernameOrEmail = document.getElementById("login-username").value.trim();
    const password = document.getElementById("login-password").value.trim();
    await apiLogin({ usernameOrEmail, password });
    messageEl.textContent = "Logged in. Go play!";
    window.location.href = "game.html";
  } catch (err) {
    messageEl.textContent = err.message;
  }
});

registerBtn.addEventListener("click", async () => {
  try {
    const payload = {
      username: document.getElementById("reg-username").value.trim(),
      email: document.getElementById("reg-email").value.trim(),
      password: document.getElementById("reg-password").value.trim(),
      firstName: document.getElementById("reg-first").value.trim(),
      lastName: document.getElementById("reg-last").value.trim(),
      city: document.getElementById("reg-city").value.trim()
    };
    await apiRegister(payload);
    messageEl.textContent = "Account created. Logged in!";
    window.location.href = "game.html";
  } catch (err) {
    messageEl.textContent = err.message;
  }
});

// Hide login panel if already authenticated
apiMe()
  .then(({ user }) => {
    if (user && loginPanel) {
      loginPanel.style.display = "none";
    }
  })
  .catch(() => {
    // ignore; show login
  });
