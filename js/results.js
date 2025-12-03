import { apiGetGame } from "./storage.js";

const params = new URLSearchParams(window.location.search);
const gameId = params.get("gameId");
const movesList = document.getElementById("movesList");
const meta = document.getElementById("meta");

if (!gameId) {
  meta.textContent = "No game id provided";
} else {
  apiGetGame(gameId)
    .then(({ game }) => renderGame(game))
    .catch(() => {
      meta.textContent = "Failed to load game";
    });
}

function renderGame(game) {
  meta.textContent = `${game.status} • Moves: ${game.moves} • Score: ${game.score}`;
  const history =
    (game.history && game.history.length && game.history) ||
    (game.state && game.state.history) ||
    [];
  // Ensure final state is included
  const snapshots = [...history];
  if (!history.length || history[history.length - 1]?.moves !== game.moves) {
    snapshots.push({ ...game.state, label: "Final", moves: game.moves, score: game.score });
  }
  movesList.innerHTML = "";
  snapshots.forEach((snap, idx) => {
    const li = document.createElement("li");
    li.style.padding = "8px";
    li.style.borderBottom = "1px solid var(--border)";
    const moveNumber = snap.moves != null ? snap.moves : idx + 1;
    li.innerHTML = `<strong>Move ${moveNumber}</strong> — ${snap.label || "snapshot"} (Moves: ${
      snap.moves ?? "?"
    }, Score: ${snap.score ?? "?"})`;
    li.addEventListener("click", () => renderSnapshot(snap));
    movesList.appendChild(li);
  });
  renderSnapshot(snapshots[snapshots.length - 1]);
}

function renderSnapshot(snap) {
  renderStack("replayStock", snap.stock || []);
  renderStack("replayWaste", snap.waste || [], true);
  for (let i = 0; i < 4; i++) {
    renderStack(`replayF${i}`, snap.foundations?.[i] || [], true);
  }
  renderTableau(snap.tableau || []);
}

function renderStack(id, stack, showTopOnly = false) {
  const el = document.getElementById(id);
  if (!el) return;
  el.innerHTML = "";
  if (!stack.length) return;
  if (showTopOnly) {
    const top = stack[stack.length - 1];
    el.appendChild(createCardEl(top, 0, "replay"));
    return;
  }
  stack.forEach((card, idx) => {
    const c = createCardEl(card, idx, "replay");
    c.style.top = `${idx * 2}px`;
    el.appendChild(c);
  });
}

function renderTableau(tableau) {
  const root = document.getElementById("replayTableau");
  root.innerHTML = "";
  for (let i = 0; i < 7; i++) {
    const pile = document.createElement("div");
    pile.className = "pile";
    pile.innerHTML = `<div class="pile-title">Pile ${i + 1}</div><div class="card-stack" data-pile="${i}"></div>`;
    const stackEl = pile.querySelector(".card-stack");
    (tableau[i] || []).forEach((card, idx) => {
      const c = createCardEl(card, idx, "replay");
      c.style.top = `${idx * 18}px`;
      stackEl.appendChild(c);
    });
    root.appendChild(pile);
  }
}

function createCardEl(card, index, source) {
  const div = document.createElement("div");
  div.className = "card-visual";
  if (!card.faceUp) {
    div.classList.add("face-down");
    const img = document.createElement("img");
    img.src = `cards/face_down.jpg`;
    img.alt = "Card back";
    div.appendChild(img);
    return div;
  }
  const img = document.createElement("img");
  img.src = `cards/${cardImageName(card)}`;
  img.alt = `${rankLabel(card.rank)} of ${card.suit}`;
  div.appendChild(img);
  return div;
}

function cardImageName(card) {
  const rankName =
    card.rank === 1
      ? "ace"
      : card.rank === 11
      ? "jack"
      : card.rank === 12
      ? "queen"
      : card.rank === 13
      ? "king"
      : card.rank;
  return `${rankName}_of_${card.suit}.png`;
}

function rankLabel(rank) {
  if (rank === 1) return "A";
  if (rank === 11) return "J";
  if (rank === 12) return "Q";
  if (rank === 13) return "K";
  return String(rank);
}
