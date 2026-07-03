let players = [];
let logs = [];
let useG2 = false; // Estado global de la regla G2

// Estructura maestra base de las casillas
function getCellConfigs() {
  const baseCells = [
    { id: 0, bg: "1", name: "Ases", options: [0, 1, 2, 3, 4, 5] },
    { id: 6, bg: "E", name: "Escalera", options: [0, 20, 25] },
    { id: 3, bg: "4", name: "Cuatros", options: [0, 4, 8, 12, 16, 20] },

    { id: 1, bg: "2", name: "Dos", options: [0, 2, 4, 6, 8, 10] },
    { id: 7, bg: "F", name: "Full", options: [0, 30, 35] },
    { id: 4, bg: "5", name: "Quintas", options: [0, 5, 10, 15, 20, 25] },

    { id: 2, bg: "3", name: "Tres", options: [0, 3, 6, 9, 12, 15] },
    { id: 8, bg: "P", name: "Poker", options: [0, 40, 45] },
    { id: 5, bg: "6", name: "Seis", options: [0, 6, 12, 18, 24, 30] },

    { id: 9, bg: "G", name: "Grande", options: [0, 50, 55], isGrande: true },
  ];

  if (useG2) {
    baseCells.push({
      id: 10,
      bg: "G₂",
      name: "Grande 2",
      options: [0, 50, 55],
      isGrande: true,
    });
  }
  return baseCells;
}

let activePlayerIdx = null;
let activeCellIdx = null;

function init() {
  const savedTheme = localStorage.getItem("cacho_theme");
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  if (savedTheme === "dark" || (!savedTheme && prefersDark)) {
    document.documentElement.classList.add("dark");
    document.getElementById("themeBtn").innerText = "☀️";
  }

  const savedPlayers = localStorage.getItem("cacho_v2_save");
  const savedLogs = localStorage.getItem("cacho_v2_logs");
  const savedG2 = localStorage.getItem("cacho_v2_g2");

  useG2 = savedG2 === "true";

  if (savedPlayers) {
    try {
      players = JSON.parse(savedPlayers);
      logs = savedLogs ? JSON.parse(savedLogs) : [];
      if (players.length === 0) openSetupModal();
    } catch (e) {
      openSetupModal();
    }
  } else {
    openSetupModal();
  }

  render();
  renderLogs();
  registerServiceWorker();
}

function toggleTheme() {
  const isDark = document.documentElement.classList.toggle("dark");
  localStorage.setItem("cacho_theme", isDark ? "dark" : "light");
  document.getElementById("themeBtn").innerText = isDark ? "☀️" : "🌙";
}

function save() {
  localStorage.setItem("cacho_v2_save", JSON.stringify(players));
  localStorage.setItem("cacho_v2_logs", JSON.stringify(logs));
  localStorage.setItem("cacho_v2_g2", useG2);
}

// Suma estricta solo recorriendo las casillas configuradas activas
function calculateTotal(player) {
  return getCellConfigs().reduce((sum, config) => {
    const val = player.grid[config.id];
    return sum + (val !== null ? val : 0);
  }, 0);
}

function getRanks() {
  if (players.length === 0) return [];
  let sorted = players
    .map((p, idx) => ({ idx, total: calculateTotal(p) }))
    .sort((a, b) => b.total - a.total);
  let ranks = Array(players.length).fill(0);
  let currentRank = 1;
  for (let i = 0; i < sorted.length; i++) {
    if (i > 0 && sorted[i].total < sorted[i - 1].total) currentRank = i + 1;
    ranks[sorted[i].idx] = currentRank;
  }
  return ranks;
}

function render() {
  const container = document.getElementById("playersContainer");
  container.innerHTML = "";

  if (players.length === 0) {
    container.innerHTML =
      '<div style="grid-column: span 2; text-align: center; color: var(--text-muted); padding: 40px 10px; font-weight: 600; font-size:0.9rem;">Pulsa "Partida" para configurar jugadores</div>';
    return;
  }

  container.style.gridTemplateColumns =
    players.length === 1 ? "1fr" : "repeat(2, 1fr)";
  const ranks = getRanks();
  const activeCells = getCellConfigs();

  players.forEach((player, pIdx) => {
    const total = calculateTotal(player);
    const rank = ranks[pIdx];

    const card = document.createElement("div");
    card.className = `player-card ${rank === 1 && total > 0 ? "winner-1" : ""}`;

    const badge = document.createElement("div");
    badge.className = "rank-badge";
    badge.innerText = rank;
    card.appendChild(badge);

    const nameDiv = document.createElement("div");
    nameDiv.className = "player-name";
    nameDiv.innerText = player.name;
    card.appendChild(nameDiv);

    const gridDiv = document.createElement("div");
    gridDiv.className = "cacho-grid";

    activeCells.forEach((config) => {
      const cell = document.createElement("div");
      const val = player.grid[config.id];

      let cellClass = "grid-cell";
      if (config.isGrande) cellClass += " cell-grande";
      if (val !== null) {
        cellClass += config.isGrande && val > 0 ? " filled-dark" : " filled";
      }
      cell.className = cellClass;

      cell.innerHTML = `
                        <div class="cell-label">${config.bg}</div>
                        <div class="cell-value">${val !== null ? val : ""}</div>
                    `;

      cell.onclick = () => openScoreModal(pIdx, config.id);
      gridDiv.appendChild(cell);
    });

    card.appendChild(gridDiv);

    const bottomRow = document.createElement("div");
    bottomRow.className = "bottom-row";
    bottomRow.innerHTML = `
                    <div class="bottom-label">Total</div>
                    <div class="bottom-val">${total}</div>
                `;

    card.appendChild(bottomRow);
    container.appendChild(card);
  });
}

function renderLogs() {
  const list = document.getElementById("auditList");
  if (logs.length === 0) {
    list.innerHTML =
      '<div style="color: var(--text-muted); text-align: center; padding: 20px 0; font-size: 0.8rem; font-style: italic;">No hay movimientos registrados en esta partida.</div>';
    return;
  }
  list.innerHTML = logs
    .map(
      (log) => `
                <div class="log-item">
                    <span class="log-time">${log.time}</span>
                    <span class="log-text">${log.text}</span>
                </div>
            `,
    )
    .join("");
}

function addLogEntry(playerName, cellName, oldVal, newVal) {
  const timeStr = new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  let text = "";

  if (newVal === null) {
    text = `<span class="player">${playerName}</span> <span class="action-del">borró</span> <span class="category">${cellName}</span>`;
  } else {
    text = `<span class="player">${playerName}</span> <span class="action-add">anotó</span> ${newVal} en <span class="category">${cellName}</span>`;
  }

  logs.unshift({ time: timeStr, text: text });
  if (logs.length > 40) logs.pop();
}

function openScoreModal(pIdx, cellId) {
  activePlayerIdx = pIdx;
  activeCellIdx = cellId;
  const config = getCellConfigs().find((c) => c.id === cellId);

  document.getElementById("modalTitle").innerText =
    `${players[pIdx].name} → ${config.name}`;
  const grid = document.getElementById("optionsGrid");
  grid.innerHTML = "";

  config.options.forEach((opt) => {
    const btn = document.createElement("button");
    btn.className = "opt-btn";
    btn.innerText = opt;
    btn.onclick = () => selectScore(opt);
    grid.appendChild(btn);
  });

  const clearBtn = document.createElement("button");
  clearBtn.className = "opt-btn opt-clear";
  clearBtn.innerText = "Borrar";
  clearBtn.onclick = () => selectScore(null);
  grid.appendChild(clearBtn);

  document.getElementById("scoreModal").style.display = "flex";
}

function selectScore(val) {
  if (activePlayerIdx !== null && activeCellIdx !== null) {
    const player = players[activePlayerIdx];
    const config = getCellConfigs().find((c) => c.id === activeCellIdx);
    const oldVal = player.grid[activeCellIdx];

    if (oldVal !== val) {
      player.grid[activeCellIdx] = val;
      addLogEntry(player.name, config.name, oldVal, val);
      save();
      render();
      renderLogs();
    }
  }
  closeModal("scoreModal");
}

function closeModal(id) {
  document.getElementById(id).style.display = "none";
}

function openSetupModal() {
  document.getElementById("setupModal").style.display = "flex";
  const currentCount = players.length || 4;
  document.getElementById("playerCount").value = currentCount;
  document.getElementById("useG2Toggle").checked = useG2; // Sincroniza estado del toggle
  syncChipsHighlight(currentCount);
  generateNameInputs();
}

function closeSetupModal() {
  if (players.length > 0)
    document.getElementById("setupModal").style.display = "none";
}

function modifyStepper(val) {
  const input = document.getElementById("playerCount");
  let current = parseInt(input.value) || 4;
  current += val;
  if (current < 1) current = 1;
  if (current > 50) current = 50;
  input.value = current;

  syncChipsHighlight(current);
  generateNameInputs();
}

function onStepperInput() {
  const input = document.getElementById("playerCount");
  let current = parseInt(input.value);
  if (isNaN(current) || current < 1) current = 1;
  if (current > 50) {
    current = 50;
    input.value = 50;
  }
  syncChipsHighlight(current);
  generateNameInputs();
}

function setPlayerCountViaChip(val) {
  document.getElementById("playerCount").value = val;
  syncChipsHighlight(val);
  generateNameInputs();
}

function syncChipsHighlight(val) {
  const chips = document.querySelectorAll(".chip-btn");
  chips.forEach((chip) => {
    if (parseInt(chip.innerText) === val) {
      chip.classList.add("active");
    } else {
      chip.classList.remove("active");
    }
  });
}

function generateNameInputs() {
  let count = parseInt(document.getElementById("playerCount").value) || 1;
  const container = document.getElementById("namesContainer");
  container.innerHTML = "";

  for (let i = 1; i <= count; i++) {
    const existingName = players[i - 1] ? players[i - 1].name : `Jugador ${i}`;
    const div = document.createElement("div");
    div.className = "setup-group";
    div.innerHTML = `
                    <label>Nombre Jugador ${i}</label>
                    <input type="text" class="player-name-input" value="${existingName}" maxlength="12">
                `;
    container.appendChild(div);
  }
}

function startCustomGame() {
  const inputs = document.querySelectorAll(".player-name-input");
  const newPlayers = [];

  // Captura la regla de juego seleccionada en el toggle switch
  useG2 = document.getElementById("useG2Toggle").checked;

  inputs.forEach((input, idx) => {
    const name = input.value.trim() || `Jugador ${idx + 1}`;
    // Reservamos siempre 12 espacios vacíos en memoria para evitar colisiones
    newPlayers.push({ name: name, grid: Array(12).fill(null) });
  });

  players = newPlayers;
  logs = [];

  const timeStr = new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const modeDesc = useG2 ? "Modo Alalay con G2" : "Modo Tradicional";
  logs.unshift({
    time: timeStr,
    text: `🏁 <strong>¡Partida iniciada!</strong> (${players.length} jugadores - ${modeDesc})`,
  });

  save();
  render();
  renderLogs();
  document.getElementById("setupModal").style.display = "none";
}

function resetGame() {
  if (players.length === 0) return;
  if (confirm("¿Reiniciar todas las anotaciones actuales?")) {
    players.forEach((p) => (p.grid = Array(12).fill(null)));
    logs = [];

    const timeStr = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    logs.unshift({
      time: timeStr,
      text: `🔄 <strong>Puntajes reiniciados</strong> por el administrador.`,
    });

    save();
    render();
    renderLogs();
  }
}

function registerServiceWorker() {
  if ("serviceWorker" in navigator) {
    const swCode = `
                    self.addEventListener('install', e => self.skipWaiting());
                    self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
                    self.addEventListener('fetch', e => e.respondWith(fetch(e.request).catch(() => new Response('Offline'))));
                `;
    const blob = new Blob([swCode], { type: "application/javascript" });
    const swUrl = URL.createObjectURL(blob);
    navigator.serviceWorker
      .register(swUrl)
      .catch((err) => console.log("SW Error:", err));
  }
}

window.onload = init;
