// script.js - Agenda de Embarque & Cursos

// Utility: simple date formatter (pt-BR)
function formatDate(dateStr) {
  const d = new Date(dateStr);
  return d.toLocaleDateString('pt-BR');
}

// Data handling – choose storage method
const STORAGE_KEY = 'scheduleData';
let useLocal = true; // default to localStorage; if API available, we can switch

function loadData() {
  if (useLocal) {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
    // first load: try to fetch mock.json
    return fetch('data/mock.json')
      .then((r) => r.json())
      .then((data) => {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
        return data;
      })
      .catch(() => ({ days: [], courses: [] }));
  } else {
    // API fallback
    return fetch('/api/schedule')
      .then((r) => r.json())
      .catch(() => ({ days: [], courses: [] }));
  }
}

function saveData(data) {
  if (useLocal) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return Promise.resolve();
  } else {
    return fetch('/api/schedule', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }).then((r) => r.json());
  }
}

// UI rendering
function renderDashboard(data) {
  const stats = {
    embarque: 0,
    folga: 0,
    trabalho: 0,
    treinamento: 0,
  };
  data.days.forEach((d) => {
    if (d.type === 'embarque') stats.embarque++;
    else if (d.type === 'folga') stats.folga++;
    else if (d.type === 'trabalho') stats.trabalho++;
    else if (d.type === 'treinamento') stats.treinamento++;
  });
  document.getElementById('stats-embarque').querySelector('.value').textContent = stats.embarque;
  document.getElementById('stats-folga').querySelector('.value').textContent = stats.folga;
  document.getElementById('stats-trabalho').querySelector('.value').textContent = stats.trabalho;
  document.getElementById('stats-treinamento').querySelector('.value').textContent = stats.treinamento;

  // próximos vencimentos de cursos (next 5)
  const upcoming = data.courses
    .filter((c) => new Date(c.expiration) > new Date())
    .sort((a, b) => new Date(a.expiration) - new Date(b.expiration))
    .slice(0, 5);
  const ul = document.getElementById('upcoming-courses').querySelector('ul');
  ul.innerHTML = '';
  upcoming.forEach((c) => {
    const li = document.createElement('li');
    li.textContent = `${c.name} – vence em ${formatDate(c.expiration)}`;
    ul.appendChild(li);
  });
}

function renderDays(data) {
  const tbody = document.getElementById('days-body');
  tbody.innerHTML = '';
  data.days.forEach((d, idx) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${d.type}</td>
      <td>${formatDate(d.date)}</td>
      <td>${d.note || ''}</td>
      <td>
        <button class="edit-btn" data-idx="${idx}">✏️</button>
        <button class="del-btn" data-idx="${idx}">🗑️</button>
      </td>`;
    tbody.appendChild(tr);
  });
}

function renderCourses(data) {
  const tbody = document.getElementById('courses-body');
  tbody.innerHTML = '';
  data.courses.forEach((c, idx) => {
    const tr = document.createElement('tr');
    const today = new Date();
    const exp = new Date(c.expiration);
    const status = exp < today ? 'Vencido' : 'Válido';
    tr.innerHTML = `
      <td>${c.name}</td>
      <td>${formatDate(c.completed)}</td>
      <td>${formatDate(c.expiration)} (${status})</td>
      <td>
        <button class="edit-btn" data-idx="${idx}">✏️</button>
        <button class="del-btn" data-idx="${idx}">🗑️</button>
      </td>`;
    tbody.appendChild(tr);
  });
}

// Modal handling
const modal = document.getElementById('modal');
const modalTitle = document.getElementById('modal-title');
const modalForm = document.getElementById('modal-form');
const modalFields = document.getElementById('modal-fields');
let currentMode = null; // 'day' or 'course'
let editIndex = null;

function openModal(mode, idx = null) {
  currentMode = mode;
  editIndex = idx;
  modalFields.innerHTML = '';
  if (mode === 'day') {
    modalTitle.textContent = idx === null ? 'Adicionar Dia' : 'Editar Dia';
    modalFields.innerHTML = `
      <label>Tipo</label>
      <select name="type" required>
        <option value="embarque">Embarque</option>
        <option value="folga">Folga</option>
        <option value="trabalho">Trabalhado</option>
        <option value="treinamento">Treinamento</option>
      </select>
      <label>Data</label>
      <input type="date" name="date" required />
      <label>Observação</label>
      <input type="text" name="note" />`;
  } else if (mode === 'course') {
    modalTitle.textContent = idx === null ? 'Novo Curso' : 'Editar Curso';
    modalFields.innerHTML = `
      <label>Nome do Curso</label>
      <input type="text" name="name" required />
      <label>Data de Conclusão</label>
      <input type="date" name="completed" required />
      <label>Data de Vencimento</label>
      <input type="date" name="expiration" required />`;
  }
  modal.classList.add('active');
}

function closeModal() {
  modal.classList.remove('active');
}

document.getElementById('modal-close').addEventListener('click', closeModal);
window.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });

modalForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const formData = new FormData(modalForm);
  const dataObj = Object.fromEntries(formData.entries());
  const fullData = await loadData();
  if (currentMode === 'day') {
    if (editIndex !== null) fullData.days[editIndex] = dataObj; else fullData.days.push(dataObj);
  } else if (currentMode === 'course') {
    if (editIndex !== null) fullData.courses[editIndex] = dataObj; else fullData.courses.push(dataObj);
  }
  await saveData(fullData);
  renderAll(fullData);
  closeModal();
});

// Tab navigation
document.querySelectorAll('.tab').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    const target = btn.dataset.tab;
    document.querySelectorAll('.tab-content').forEach((c) => c.classList.remove('active'));
    document.getElementById(target).classList.add('active');
  });
});

// Add button actions
document.getElementById('add-day-btn').addEventListener('click', () => openModal('day'));
document.getElementById('add-course-btn').addEventListener('click', () => openModal('course'));

// Edit / Delete delegation
document.getElementById('days-body').addEventListener('click', async (e) => {
  if (e.target.classList.contains('edit-btn')) {
    const idx = Number(e.target.dataset.idx);
    const fullData = await loadData();
    const day = fullData.days[idx];
    openModal('day', idx);
    // pre‑fill fields after modal opens (use setTimeout to wait for DOM)
    setTimeout(() => {
      modalForm.type.value = day.type;
      modalForm.date.value = day.date;
      modalForm.note.value = day.note || '';
    }, 0);
  } else if (e.target.classList.contains('del-btn')) {
    const idx = Number(e.target.dataset.idx);
    const fullData = await loadData();
    fullData.days.splice(idx, 1);
    await saveData(fullData);
    renderAll(fullData);
  }
});

document.getElementById('courses-body').addEventListener('click', async (e) => {
  if (e.target.classList.contains('edit-btn')) {
    const idx = Number(e.target.dataset.idx);
    const fullData = await loadData();
    const course = fullData.courses[idx];
    openModal('course', idx);
    setTimeout(() => {
      modalForm.name.value = course.name;
      modalForm.completed.value = course.completed;
      modalForm.expiration.value = course.expiration;
    }, 0);
  } else if (e.target.classList.contains('del-btn')) {
    const idx = Number(e.target.dataset.idx);
    const fullData = await loadData();
    fullData.courses.splice(idx, 1);
    await saveData(fullData);
    renderAll(fullData);
  }
});

async function renderAll(data) {
  renderDashboard(data);
  renderDays(data);
  renderCourses(data);
}

// Initial load
loadData().then((data) => {
  // data may be a Promise when using fetch for mock.json
  if (data.then) data.then(renderAll);
  else renderAll(data);
});
