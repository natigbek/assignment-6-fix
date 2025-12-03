import {
  appendHistory,
  loadProfile,
  apiCreateGame,
  apiUpdateGame,
  apiFinishGame,
  apiGetGame,
  apiMe,
  apiLogout
} from "./storage.js";

const suits = ["hearts", "diamonds", "clubs", "spades"];
const ranks = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];

const colorForSuit = (suit) =>
  suit === "hearts" || suit === "diamonds" ? "red" : "black";

const rankLabel = (rank) => {
  if (rank === 1) return "A";
  if (rank === 11) return "J";
  if (rank === 12) return "Q";
  if (rank === 13) return "K";
  return String(rank);
};

const state = {
  id: null,
  stock: [],
  waste: [],
  foundations: [[], [], [], []],
  tableau: [[], [], [], [], [], [], []],
  moves: 0,
  score: 0,
  startedAt: new Date(),
  status: "Active",
  history: []
};

let selected = null;
const undoStack = [];
const redoStack = [];
const tableauRow = document.getElementById("tableauRow");
const stockStack = document.getElementById("stockStack");
const wasteStack = document.getElementById("wasteStack");
const moveCountEl = document.getElementById("moveCount");
const scoreCountEl = document.getElementById("scoreCount");
const statusTextEl = document.getElementById("statusText");
const hintTextEl = document.getElementById("hintText");

document.getElementById("newGameBtn").addEventListener("click", newGame);
document.getElementById("saveGameBtn").addEventListener("click", saveGame);
document.getElementById("finishBtn").addEventListener("click", finishGame);
document.getElementById("helpBtn").addEventListener("click", showRules);
document.getElementById("logoutBtn").addEventListener("click", async () => {
  await apiLogout();
  window.location.href = "index.html";
});
document.getElementById("undoBtn").addEventListener("click", undo);
document.getElementById("redoBtn").addEventListener("click", redo);
stockStack.addEventListener("click", onStockClick);
wasteStack.addEventListener("click", (e) => onWasteClick(e));
wasteStack.addEventListener("dblclick", tryWasteToFoundation);

function buildTableauDOM() {
  tableauRow.innerHTML = "";
  for (let i = 0; i < 7; i++) {
    const pile = document.createElement("div");
    pile.className = "pile";
    pile.dataset.pile = i;
    pile.innerHTML = `<div class="pile-title">Pile ${i + 1}</div><div class="card-stack" data-pile="${i}"></div>`;
    tableauRow.appendChild(pile);
  }
  tableauRow.addEventListener("click", (e) => onTableauClick(e));
  tableauRow.querySelectorAll(".card-stack").forEach((stackEl) => {
    stackEl.addEventListener("dragover", (e) => e.preventDefault());
    stackEl.addEventListener("drop", (e) => onDropTableau(e, Number(stackEl.dataset.pile)));
  });
}

function newGame() {
  const deck = createDeck();
  shuffle(deck);
  state.stock = [];
  state.waste = [];
  state.foundations = [[], [], [], []];
  state.tableau = [[], [], [], [], [], [], []];
  state.moves = 0;
  state.score = 0;
  state.startedAt = new Date();
  state.status = "Active";
  state.history = [];
  state.id = null;
  selected = null;
  undoStack.length = 0;
  redoStack.length = 0;

  for (let i = 0; i < 7; i++) {
    for (let j = 0; j <= i; j++) {
      const card = deck.pop();
      state.tableau[i].push({ ...card, faceUp: j === i });
    }
  }
  state.stock = deck.map((card) => ({ ...card, faceUp: false }));
  updateStatus("New deal ready");
  recordSnapshot("Initial deal");
  render();
}

async function finishGame() {
  state.status = "Finished";
  recordSnapshot("Finish");
  await persistFinish();
  alert("Game saved to history.");
  window.location.href = "index.html";
}

async function saveGame() {
  state.status = "Active";
  recordSnapshot("Save");
  await persistSave();
  updateStatus("Game saved (active)");
  alert("Game saved as Active. Resume it from your profile.");
  window.location.href = "index.html";
}

function showRules() {
  alert(
    "Basic rules: Alternate colors in descending order on the tableau. Move Aces to foundations, then build up by suit.\n\nControls:\n- Click the stock to draw a card (draw 1)\n- Click a face-up card to select it, then click the destination pile to move\n- Drag a face-up card/stack or the top waste card onto a pile/foundation\n- Double-click a top card (tableau or waste) to auto-send to a foundation if valid\n- Save Game keeps it Active (resume from Profile), Finish marks it complete and logs history"
  );
}

function createDeck() {
  const deck = [];
  suits.forEach((s) =>
    ranks.forEach((r) => deck.push({ suit: s, rank: r, faceUp: false }))
  );
  return deck;
}

function shuffle(deck) {
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
}

function onStockClick() {
  if (state.stock.length === 0) {
    if (state.waste.length === 0) return;
    pushUndo();
    state.stock = state.waste.reverse().map((c) => ({ ...c, faceUp: false }));
    state.waste = [];
    state.score -= 1;
    state.moves += 1;
    recordSnapshot("Recycle stock");
    updateStatus("Recycled stock");
    render();
    return;
  }
  pushUndo();
  const card = state.stock.pop();
  card.faceUp = true;
  state.waste.push(card);
  state.moves += 1;
  recordSnapshot("Draw card");
  updateStatus("Drew a card");
  render();
  checkEndOfGame();
}

function onWasteClick() {
  if (!state.waste.length) return;
  select({ source: "waste", index: state.waste.length - 1, stack: [topWaste()] });
}

function onTableauClick(event) {
  const cardEl = event.target.closest(".card-visual");
  const pileStack = event.target.closest(".card-stack");
  const destPileIndex = pileStack && pileStack.dataset.pile != null ? Number(pileStack.dataset.pile) : null;

  // If already selected, a second click on any pile tries the move.
  if (selected && destPileIndex != null) {
    if (
      cardEl &&
      selected.source === "tableau" &&
      Number(cardEl.dataset.pile) === selected.pile &&
      Number(cardEl.dataset.index) === selected.index
    ) {
      selected = null;
      render();
      return;
    }
    attemptMoveToTableau(destPileIndex);
    return;
  }

  // No selection yet: clicking a face-up card selects that stack.
  if (cardEl && cardEl.dataset.pile != null) {
    const pileIndex = Number(cardEl.dataset.pile);
    const cardIndex = Number(cardEl.dataset.index);
    const pile = state.tableau[pileIndex];
    const card = pile[cardIndex];
    if (!card.faceUp) return;
    const movingStack = pile.slice(cardIndex);
    select({ source: "tableau", pile: pileIndex, index: cardIndex, stack: movingStack });
    return;
  }

  // Clicking empty pile area selects top card if present.
  if (!selected && destPileIndex != null) {
    const destPile = state.tableau[destPileIndex];
    if (destPile.length && destPile[destPile.length - 1].faceUp) {
      const cardIndex = destPile.length - 1;
      const movingStack = destPile.slice(cardIndex);
      select({ source: "tableau", pile: destPileIndex, index: cardIndex, stack: movingStack });
    }
  }
}

function select(sel) {
  selected = sel;
  render();
}

function attemptMoveToTableau(destPileIndex) {
  if (!selected) return;
  if (selected.source === "tableau" && selected.pile === destPileIndex) {
    selected = null;
    render();
    return;
  }
  const destPile = state.tableau[destPileIndex];
  const movingCard = selected.stack[0];
  if (!canPlaceOnTableau(movingCard, destPile)) {
    updateStatus("Invalid move");
    setHint("Needs alternate color and one rank lower.");
    selected = null;
    render();
    return;
  }
  executeMove(destPileIndex, destPile);
}

function executeMove(destPileIndex, destPile) {
  pushUndo();
  if (selected.source === "tableau") {
    const srcPile = state.tableau[selected.pile];
    const moved = srcPile.splice(selected.index);
    destPile.push(...moved);
    flipLast(srcPile);
  } else if (selected.source === "waste") {
    const card = state.waste.pop();
    destPile.push(card);
  } else if (selected.source === "foundation") {
    const [fIndex] = selected.stack;
    const card = state.foundations[fIndex].pop();
    destPile.push(card);
  }
  state.moves += 1;
  selected = null;
  recordSnapshot("Move to tableau");
  updateStatus("Moved card");
  render();
  checkEndOfGame();
}

function attemptMoveToFoundation(foundIndex) {
  if (!selected) return;
  const foundation = state.foundations[foundIndex];
  const movingCard = selected.stack[0];
  if (!canPlaceOnFoundation(movingCard, foundation)) {
    updateStatus("Invalid foundation move");
    setHint("Foundations must start at A and build same suit ascending.");
    selected = null;
    render();
    return;
  }
  pushUndo();
  if (selected.source === "tableau") {
    const srcPile = state.tableau[selected.pile];
    if (selected.index !== srcPile.length - 1) {
      updateStatus("Only the top tableau card can move to a foundation");
      selected = null;
      render();
      return;
    }
    foundation.push(srcPile.pop());
    flipLast(srcPile);
  } else if (selected.source === "waste") {
    foundation.push(state.waste.pop());
  }
  state.moves += 1;
  state.score += 5;
  selected = null;
  recordSnapshot("To foundation");
  updateStatus("To foundation");
  render();
  checkEndOfGame();
}

function tryWasteToFoundation() {
  if (!state.waste.length) return;
  const card = topWaste();
  const foundationIndex = findFoundationFor(card);
  if (foundationIndex == null) return;
  select({ source: "waste", index: state.waste.length - 1, stack: [card] });
  attemptMoveToFoundation(foundationIndex);
}

function canPlaceOnTableau(card, destPile) {
  if (!destPile.length) return card.rank === 13;
  const top = destPile[destPile.length - 1];
  if (!top.faceUp) return false;
  const colorOk = colorForSuit(card.suit) !== colorForSuit(top.suit);
  const rankOk = card.rank === top.rank - 1;
  return colorOk && rankOk;
}

function canPlaceOnFoundation(card, foundation) {
  if (!foundation.length) return card.rank === 1;
  const top = foundation[foundation.length - 1];
  return card.suit === top.suit && card.rank === top.rank + 1;
}

function findFoundationFor(card) {
  for (let i = 0; i < state.foundations.length; i++) {
    if (canPlaceOnFoundation(card, state.foundations[i])) return i;
  }
  return null;
}

function flipLast(pile) {
  if (!pile.length) return;
  const last = pile[pile.length - 1];
  if (!last.faceUp) {
    last.faceUp = true;
    state.score += 1;
    recordSnapshot("Flip card");
  }
}

function topWaste() {
  return state.waste[state.waste.length - 1];
}

function updateStatus(text) {
  statusTextEl.textContent = `${text} — Moves: ${state.moves} • Score: ${state.score}`;
}

function setHint(text) {
  if (hintTextEl) hintTextEl.textContent = text;
}

function recordSnapshot(label) {
  const snapshot = {
    label,
    moves: state.moves,
    score: state.score,
    timestamp: new Date().toISOString(),
    tableau: clonePiles(state.tableau),
    foundations: clonePiles(state.foundations),
    stock: cloneStack(state.stock),
    waste: cloneStack(state.waste)
  };
  state.history = state.history || [];
  state.history.push(snapshot);
}

function hasAnyFoundationMove() {
  // waste top
  const wasteCard = topWaste();
  if (wasteCard && canPlaceOnAnyFoundation(wasteCard)) return true;
  // tableau top cards
  for (let i = 0; i < state.tableau.length; i++) {
    const pile = state.tableau[i];
    if (!pile.length) continue;
    const top = pile[pile.length - 1];
    if (!top.faceUp) continue;
    if (canPlaceOnAnyFoundation(top)) return true;
  }
  return false;
}

function canPlaceOnAnyFoundation(card) {
  return findFoundationFor(card) != null;
}

function isAllFoundationsComplete() {
  return state.foundations.every((pile) => pile.length === 13);
}

function checkEndOfGame() {
  if (isAllFoundationsComplete()) {
    alert("All foundations filled. Marking game finished.");
    finishGame();
    return;
  }
  // If stock has cards, player can still draw; don't prompt.
  if (state.stock.length > 0) {
    setHint("Draw from stock or rearrange tableau.");
    return;
  }
  const anyFoundationMove = hasAnyFoundationMove();
  const anyTableauMove = hasAnyTableauMove();
  const wasteCard = topWaste();
  const wasteToTableau = wasteCard && canPlaceOnAnyTableau(wasteCard);
  if (!anyFoundationMove && !anyTableauMove && !wasteToTableau) {
    const end = confirm("No valid moves remain (stock empty). End game?");
    if (end) {
      finishGame();
    } else {
      setHint("No moves found. Undo, or restart if you want a new deal.");
    }
  }
}

function hasAnyTableauMove() {
  for (let i = 0; i < state.tableau.length; i++) {
    const pile = state.tableau[i];
    // consider any face-up card in pile
    for (let idx = 0; idx < pile.length; idx++) {
      const card = pile[idx];
      if (!card.faceUp) continue;
      if (canPlaceOnAnyTableau(card, i)) return true;
    }
  }
  // waste to tableau handled separately
  return false;
}

function canPlaceOnAnyTableau(card, fromPileIndex = null) {
  for (let j = 0; j < state.tableau.length; j++) {
    if (j === fromPileIndex) continue;
    if (canPlaceOnTableau(card, state.tableau[j])) return true;
  }
  return false;
}

function clonePiles(piles) {
  return piles.map((pile) => pile.map((c) => ({ ...c })));
}

function cloneStack(stack) {
  return stack.map((c) => ({ ...c }));
}

function pushUndo() {
  undoStack.push(serializeState());
  if (undoStack.length > 200) undoStack.shift();
  redoStack.length = 0; // clear redo on new action
}

function loadSnapshotState(snapshot) {
  loadSavedState({ state: snapshot, status: snapshot.status || state.status });
}

function undo() {
  if (!undoStack.length) return;
  redoStack.push(serializeState());
  const prev = undoStack.pop();
  loadSnapshotState(prev);
}

function redo() {
  if (!redoStack.length) return;
  undoStack.push(serializeState());
  const next = redoStack.pop();
  loadSnapshotState(next);
}

function renderStock() {
  stockStack.innerHTML = "";
  if (!state.stock.length) return;
  const card = createCardEl({ rank: 0, suit: "back", faceUp: false }, 0, "stock");
  stockStack.appendChild(card);
}

function renderWaste() {
  wasteStack.innerHTML = "";
  if (!state.waste.length) return;
  const top = topWaste();
  const card = createCardEl(top, state.waste.length - 1, "waste");
  card.classList.add(colorForSuit(top.suit));
  wasteStack.appendChild(card);
}

function renderFoundations() {
  document.querySelectorAll(".foundation").forEach((stackEl) => {
    const index = Number(stackEl.dataset.foundation);
    const pile = state.foundations[index];
    stackEl.innerHTML = "";
    if (!pile.length) return;
    const top = pile[pile.length - 1];
    const card = createCardEl(top, pile.length - 1, "foundation");
    card.classList.add(colorForSuit(top.suit));
    stackEl.appendChild(card);
  });

  document.querySelectorAll(".foundation").forEach((stackEl) => {
    stackEl.onclick = () => attemptMoveToFoundation(Number(stackEl.dataset.foundation));
    stackEl.addEventListener("dragover", (e) => e.preventDefault());
    stackEl.addEventListener("drop", (e) => onDropFoundation(e, Number(stackEl.dataset.foundation)));
  });
}

function renderTableau() {
  document.querySelectorAll("#tableauRow .card-stack").forEach((stackEl) => {
    const pileIndex = Number(stackEl.dataset.pile);
    const pile = state.tableau[pileIndex];
    stackEl.innerHTML = "";
    pile.forEach((card, idx) => {
      const el = createCardEl({ ...card, pileIndex, cardIndex: idx }, idx, "tableau");
      el.dataset.pile = pileIndex;
      el.dataset.index = idx;
      if (card.faceUp) {
        el.classList.add(colorForSuit(card.suit));
        el.addEventListener("dblclick", () => {
          if (idx !== pile.length - 1) return;
          const foundationIndex = findFoundationFor(card);
          if (foundationIndex != null) {
            select({ source: "tableau", pile: pileIndex, index: idx, stack: [card] });
            attemptMoveToFoundation(foundationIndex);
          }
        });
      }
      el.style.top = `${idx * 24}px`;
      stackEl.appendChild(el);
    });
  });
}

function render() {
  renderStock();
  renderWaste();
  renderFoundations();
  renderTableau();
  moveCountEl.textContent = state.moves;
  scoreCountEl.textContent = state.score;

  if (selected && selected.source !== "foundation") {
    let selector = "";
    if (selected.source === "waste") {
      selector = `.card-visual[data-source="waste"][data-index="${selected.index}"]`;
    } else if (selected.source === "tableau") {
      selector = `.card-visual[data-source="tableau"][data-pile="${selected.pile}"][data-index="${selected.index}"]`;
    }
    if (selector) {
      const el = document.querySelector(selector);
      if (el) el.classList.add("selected");
    }
  }
}

function createCardEl(card, index, source) {
  const div = document.createElement("div");
  div.className = "card-visual";
  div.dataset.index = index;
  div.dataset.source = source;
  if (!card.faceUp) {
    div.classList.add("face-down");
    const img = document.createElement("img");
    img.src = `cards/${cardBackImage()}`;
    img.alt = "Card back";
    div.appendChild(img);
    return div;
  }
  const img = document.createElement("img");
  img.src = `cards/${cardImageName(card)}`;
  img.alt = `${rankLabel(card.rank)} of ${card.suit}`;
  if (source === "tableau") {
    img.draggable = true;
    img.addEventListener("dragstart", (e) =>
      onDragStart(e, { source: "tableau", pile: card.pileIndex, index: card.cardIndex })
    );
  } else if (source === "waste" && index === state.waste.length - 1) {
    img.draggable = true;
    img.addEventListener("dragstart", (e) => onDragStart(e, { source: "waste", index }));
  }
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

function cardBackImage() {
  return "face_down.jpg";
}

function serializeState() {
  return {
    ...state,
    startedAt: state.startedAt instanceof Date ? state.startedAt.toISOString() : state.startedAt,
    history: state.history || []
  };
}

function loadSavedState(game) {
  const saved = game.state || {};
  state.id = game._id || game.id || saved.id || null;
  state.stock = saved.stock || [];
  state.waste = saved.waste || [];
  state.foundations = saved.foundations || [[], [], [], []];
  state.tableau = saved.tableau || [[], [], [], [], [], [], []];
  state.moves = saved.moves || game.moves || 0;
  state.score = saved.score || game.score || 0;
  state.startedAt = saved.startedAt ? new Date(saved.startedAt) : new Date();
  state.status = game.status || saved.status || "Active";
  state.history = saved.history || game.history || [];
  selected = null;
  updateStatus(`Resumed saved game ${state.id}`);
  render();
}

async function persistSave() {
  const payload = serializeState();
  if (!state.id) {
    const { game } = await apiCreateGame(payload);
    state.id = game._id;
    return game;
  }
  const { game } = await apiUpdateGame(state.id, payload);
  return game;
}

async function persistFinish() {
  const payload = serializeState();
  if (!state.id) {
    const { game } = await apiCreateGame(payload);
    state.id = game._id;
  }
  const { game } = await apiFinishGame(state.id, payload);
  return game;
}

function getQueryParam(key) {
  const params = new URLSearchParams(window.location.search);
  return params.get(key);
}

function symbolFor(suit) {
  switch (suit) {
    case "hearts":
      return "♥";
    case "diamonds":
      return "♦";
    case "clubs":
      return "♣";
    case "spades":
      return "♠";
    default:
      return "";
  }
}

function hydrateHeader() {
  apiMe()
    .then(({ user }) => {
      statusTextEl.textContent = `Playing as ${user.username}`;
      if (!state.id) {
        state.playerId = user.id || user._id;
      }
    })
    .catch(() => {
      statusTextEl.textContent = "Not logged in";
      window.location.href = "index.html";
    });
}

function onDragStart(event, payload) {
  const visual = event.target.closest(".card-visual");
  if (visual && event.dataTransfer && event.dataTransfer.setDragImage) {
    const clone = visual.cloneNode(true);
    clone.style.position = "absolute";
    clone.style.top = "-999px";
    clone.style.left = "-999px";
    clone.style.opacity = "1";
    document.body.appendChild(clone);
    event.dataTransfer.setDragImage(clone, clone.offsetWidth / 2, clone.offsetHeight / 2);
    requestAnimationFrame(() => document.body.removeChild(clone));
  }
  event.dataTransfer.setData("application/json", JSON.stringify(payload));
  event.dataTransfer.effectAllowed = "move";
}

function selectionFromPayload(payload) {
  if (payload.source === "waste") {
    if (!state.waste.length) return null;
    return { source: "waste", index: state.waste.length - 1, stack: [topWaste()] };
  }
  if (payload.source === "tableau") {
    const pile = state.tableau[payload.pile];
    if (!pile) return null;
    const movingStack = pile.slice(payload.index);
    return { source: "tableau", pile: payload.pile, index: payload.index, stack: movingStack };
  }
  return null;
}

function onDropTableau(event, destPileIndex) {
  event.preventDefault();
  const raw = event.dataTransfer.getData("application/json");
  if (!raw) return;
  const payload = JSON.parse(raw);
  const sel = selectionFromPayload(payload);
  if (!sel) return;
  selected = sel;
  attemptMoveToTableau(destPileIndex);
}

function onDropFoundation(event, foundationIndex) {
  event.preventDefault();
  const raw = event.dataTransfer.getData("application/json");
  if (!raw) return;
  const payload = JSON.parse(raw);
  const sel = selectionFromPayload(payload);
  if (!sel) return;
  selected = sel;
  attemptMoveToFoundation(foundationIndex);
}

buildTableauDOM();
hydrateHeader();
const resumeId = getQueryParam("gameId");
if (resumeId) {
  apiGetGame(resumeId)
    .then(({ game }) => loadSavedState(game))
    .catch(() => newGame());
} else {
  newGame();
}
