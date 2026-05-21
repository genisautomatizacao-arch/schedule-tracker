// script.js – Agenda de Embarque & Cursos Tracker (versão ajustada)

// Chave para localStorage
const STORAGE_KEY = "agendaData";

// Estrutura de dados
let agenda = { dias: [], cursos: [] };

// Utilidades
function uuid() {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, c => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function saveToLocal() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(agenda));
  if (window.syncEndpoint) syncToServer();
}

function loadFromLocal() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw) agenda = JSON.parse(raw);
}

// ---------- UI ----------
function renderTabs() {
  const tabs = document.querySelectorAll("nav button.tab");
  const sections = document.querySelectorAll("section.tab-content");
  tabs.forEach(btn => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.tab;
      sections.forEach(sec => {
        sec.style.display = sec.id === target ? "block" : "none";
      });
      tabs.forEach(t => t.classList.toggle("active", t === btn));
    });
  });
  // mostra a primeira aba por padrão
  tabs[0].click();
}

function renderDashboard() {
  const stats = {
    Embarque: 0,
    Folga: 0,
    Trabalhado: 0,
    Treinamento: 0
  };
  agenda.dias.forEach(d => {
    if (stats[d.tipo] !== undefined) stats[d.tipo]++;
  });
  document.querySelector("#stats-embarque .value").textContent = stats.Embarque;
  document.querySelector("#stats-folga .value").textContent = stats.Folga;
  document.querySelector("#stats-trabalho .value").textContent = stats.Trabalhado;
  document.querySelector("#stats-treinamento .value").textContent = stats.Treinamento;

  // Próximos vencimentos de cursos (30 dias antes)
  const upcomingUl = document.querySelector("#upcoming-courses ul");
  upcomingUl.innerHTML = "";
  const today = new Date();
  agenda.cursos
    .filter(c => new Date(c.validade) - today <= 30 * 24 * 60 * 60 * 1000 && new Date(c.validade) >= today)
    .forEach(c => {
      const li = document.createElement("li");
      li.textContent = `${c.nome} – vence em ${Math.round((new Date(c.validade) - today) / (24 * 60 * 60 * 1000))} dias`;
      upcomingUl.appendChild(li);
    });
}

function renderDiasTable() {
  const tbody = document.getElementById("days-body");
  tbody.innerHTML = "";
  agenda.dias.forEach(d => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${d.tipo}</td>
      <td>${d.data}</td>
      <td>${d.detalhe || "-"}</td>
      <td><button class="delete-btn" data-id="${d.id}">🗑️</button></td>
    `;
    tbody.appendChild(tr);
  });
  // eventos de remoção
  tbody.querySelectorAll(".delete-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.id;
      agenda.dias = agenda.dias.filter(d => d.id !== id);
      saveToLocal();
      renderAll();
    });
  });
}

function renderCursosTable() {
  const tbody = document.getElementById("courses-body");
  tbody.innerHTML = "";
  agenda.cursos.forEach(c => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${c.nome}</td>
      <td>${c.realizado}</td>
      <td>${c.validade}</td>
      <td><button class="delete-btn" data-id="${c.id}">🗑️</button></td>
    `;
    tbody.appendChild(tr);
  });
  tbody.querySelectorAll(".delete-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.id;
      agenda.cursos = agenda.cursos.filter(c => c.id !== id);
      saveToLocal();
      renderAll();
    });
  });
}

function openModal(type) {
  const modal = document.getElementById("modal");
  const title = document.getElementById("modal-title");
  const form = document.getElementById("modal-form");
  form.innerHTML = "";
  if (type === "dia") {
    title.textContent = "Adicionar Dia";
    form.innerHTML = `
      <label>Tipo</label>
      <select name="tipo" required>
        <option value="Embarque">Embarque</option>
        <option value="Folga">Folga</option>
        <option value="Trabalhado">Trabalhado</option>
        <option value="Treinamento">Treinamento</option>
      </select>
      <label>Data</label>
      <input type="date" name="data" required />
    `;
  } else {
    title.textContent = "Adicionar Curso";
    form.innerHTML = `
      <label>Nome do Curso</label>
      <input type="text" name="nome" required />
      <label>Data de Realização</label>
      <input type="date" name="realizado" required />
      <label>Data de Validade</label>
      <input type="date" name="validade" required />
    `;
  }
  modal.classList.add("active");
  form.onsubmit = e => {
    e.preventDefault();
    const data = new FormData(form);
    if (type === "dia") {
      agenda.dias.push({
        id: uuid(),
        tipo: data.get("tipo"),
        data: data.get("data"),
        detalhe: ""
      });
    } else {
      agenda.cursos.push({
        id: uuid(),
        nome: data.get("nome"),
        realizado: data.get("realizado"),
        validade: data.get("validade")
      });
    }
    saveToLocal();
    renderAll();
    closeModal();
  };
}

function closeModal() {
  document.getElementById("modal").classList.remove("active");
}

function renderAll() {
  renderDashboard();
  renderDiasTable();
  renderCursosTable();
}

// ---------- Sync opcional ----------
async function syncToServer() {
  if (!window.syncEndpoint) return;
  try {
    await fetch(window.syncEndpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(agenda)
    });
  } catch (e) {
    console.warn("Sincronização falhou", e);
  }
}

// ---------- Inicialização ----------
function init() {
  loadFromLocal();
  renderTabs();
  renderAll();
  // botões de abrir modal
  document.getElementById("add-day-btn").addEventListener("click", () => openModal("dia"));
  document.getElementById("add-course-btn").addEventListener("click", () => openModal("curso"));
  document.getElementById("modal-close").addEventListener("click", closeModal);
  // endpoint opcional (substitua se houver backend)
  // window.syncEndpoint = "https://<seu-endpoint>.vercel.app/api/sync";
}

window.onload = init;
