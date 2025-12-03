import {
  apiListHistory,
  apiListActiveGames,
  apiMe,
  apiUpdateProfile
} from "./storage.js";

const fields = ["username", "firstName", "lastName", "city", "email"];
let currentUser = null;

function renderProfile() {
  apiMe()
    .then(({ user }) => {
      currentUser = user;
      fields.forEach((field) => {
        const input = document.getElementById(field);
        if (input) input.value = user[field] || "";
      });
    })
    .catch(() => {
      window.location.href = "index.html";
    });
}

function bindProfileForm() {
  document.getElementById("saveProfile").addEventListener("click", async () => {
    if (!currentUser) return;
    const statusEl = document.getElementById("profileStatus");
    const profile = {};
    fields.forEach((f) => {
      const val = document.getElementById(f).value.trim();
      if (val && val !== currentUser[f]) profile[f] = val;
    });
    if (Object.keys(profile).length === 0) {
      statusEl.textContent = "Nothing to update.";
      return;
    }
    try {
      const { user } = await apiUpdateProfile(profile);
      currentUser = user;
      statusEl.textContent = "Profile saved.";
    } catch (err) {
      statusEl.textContent = err.message;
    }
  });
}

function renderHistory() {
  const tbody = document.querySelector("#historyTable tbody");
  tbody.innerHTML = "";
  apiListHistory()
    .then(({ games }) => {
      if (!games.length) {
        tbody.innerHTML = `<tr><td colspan="4" class="muted">No games saved yet. Finish a game to log it here.</td></tr>`;
        return;
      }
      games.forEach((entry) => {
        const row = document.createElement("tr");
        row.innerHTML = `
          <td>${entry.status || "Finished"}</td>
          <td>${formatDate(entry.startedAt)}</td>
          <td>${entry.moves}</td>
          <td>${entry.score}</td>
          <td><a href="results.html?gameId=${encodeURIComponent(entry._id)}">Results</a></td>
        `;
        tbody.appendChild(row);
      });
    })
    .catch(() => {
      tbody.innerHTML = `<tr><td colspan="5" class="muted">Error loading history</td></tr>`;
    });
}

function formatDate(dateValue) {
  const date = new Date(dateValue);
  return date.toLocaleString();
}

function renderSavedGames() {
  const tbody = document.querySelector("#savedGamesTable tbody");
  tbody.innerHTML = "";
  apiListActiveGames()
    .then(({ games }) => {
      if (!games.length) {
        tbody.innerHTML = `<tr><td colspan="5" class="muted">No active saves. Hit "Save Game" while playing to resume later.</td></tr>`;
        return;
      }
      games.forEach((g) => {
        const row = document.createElement("tr");
        row.innerHTML = `
          <td>${g.status || "Active"}</td>
          <td>${formatDate(g.startedAt)}</td>
          <td>${g.moves || 0}</td>
          <td>${g.score || 0}</td>
          <td><a href="game.html?gameId=${encodeURIComponent(g._id)}">Resume</a></td>
        `;
        tbody.appendChild(row);
      });
    })
    .catch(() => {
      tbody.innerHTML = `<tr><td colspan="5" class="muted">Error loading saved games</td></tr>`;
    });
}

renderProfile();
bindProfileForm();
renderHistory();
renderSavedGames();
