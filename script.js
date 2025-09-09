// Data Model and Storage
const STORAGE_KEY = "otaku_library_v1";

/**
 * Entry schema:
 * {
 *   id: string,
 *   type: 'anime' | 'manga' | 'ln',
 *   title: string,
 *   season: 'Winter'|'Spring'|'Summer'|'Fall'|'',
 *   year: number | null,
 *   totalUnits: number | null, // total episodes/chapters/volumes
 *   progressUnits: number | 0,
 *   rating: number | null, // 0-10
 *   percentage: number | null, // 0-100
 *   timeSpent: number | 0, // hours
 *   status: 'planning' | 'watching' | 'completed' | 'on_hold' | 'dropped',
 *   coverUrl: string | '',
 *   notes: string | '',
 *   updatedAt: number
 * }
 */

const state = {
  entries: [],
  filters: { query: "", type: "all", season: "all", status: "all", sort: "updated_desc" },
  selectedIds: new Set(),
};

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      state.entries = sampleData();
      save();
    } else {
      state.entries = JSON.parse(raw);
    }
  } catch (err) {
    console.error("Failed to load storage", err);
    state.entries = sampleData();
  }
}

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.entries));
}

function uid() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function sampleData() {
  return [
    {
      id: uid(), type: "anime", title: "Fullmetal Alchemist: Brotherhood", season: "Spring", year: 2009,
      totalUnits: 64, progressUnits: 64, rating: 9.6, percentage: 100, timeSpent: 26.0, status: "completed",
      coverUrl: "https://image.tmdb.org/t/p/w342/8CftVdCgAlGu2pQXhniyQ1AhuW6.jpg", notes: "Top-tier storytelling.", updatedAt: Date.now() - 86400000 * 20
    },
    {
      id: uid(), type: "manga", title: "One Piece", season: "Summer", year: 1997,
      totalUnits: 1110, progressUnits: 1070, rating: 9.2, percentage: 96, timeSpent: 300.5, status: "watching",
      coverUrl: "https://image.tmdb.org/t/p/w342/2m1lL5Q0sJmq9zc3rroWAtxEvsC.jpg", notes: "Wano arc hype.", updatedAt: Date.now() - 86400000 * 2
    },
    {
      id: uid(), type: "ln", title: "Mushoku Tensei", season: "Winter", year: 2012,
      totalUnits: 26, progressUnits: 8, rating: 8.4, percentage: 31, timeSpent: 18.2, status: "watching",
      coverUrl: "https://image.tmdb.org/t/p/w342/3pFz3Yg1YgnPZXoqBYwygJyI072.jpg", notes: "Interesting worldbuilding.", updatedAt: Date.now() - 86400000 * 7
    }
  ];
}

// Utilities
function clamp(num, min, max) { return Math.min(Math.max(num ?? 0, min), max); }
function toNumber(value) { const n = Number(value); return Number.isFinite(n) ? n : null; }
function formatHours(h) { return `${(h ?? 0).toFixed(1)}h`; }

// Rendering
const els = {
  grid: document.getElementById("libraryGrid"),
  cardTpl: document.getElementById("cardTemplate"),
  typeFilter: document.getElementById("typeFilter"),
  seasonFilter: document.getElementById("seasonFilter"),
  statusFilter: document.getElementById("statusFilter"),
  sortSelect: document.getElementById("sortSelect"),
  searchInput: document.getElementById("searchInput"),
  entryDialog: document.getElementById("entryDialog"),
  entryForm: document.getElementById("entryForm"),
  statsDialog: document.getElementById("statsDialog"),
  statTotal: document.getElementById("statTotal"),
  statCompleted: document.getElementById("statCompleted"),
  statHours: document.getElementById("statHours"),
  statAvg: document.getElementById("statAvg"),
  themeToggle: document.getElementById("themeToggle"),
  openAdd: document.getElementById("openAdd"),
  openStats: document.getElementById("openStats"),
  bulkDelete: document.getElementById("bulkDelete"),
  bulkComplete: document.getElementById("bulkComplete"),
  exportBtn: document.getElementById("exportBtn"),
  importInput: document.getElementById("importInput"),
};

function render() {
  const filtered = applyFilters(state.entries);
  const sorted = applySort(filtered);
  els.grid.innerHTML = "";
  for (const entry of sorted) {
    const card = renderCard(entry);
    els.grid.appendChild(card);
  }
  updateStats(filtered);
}

function renderCard(entry) {
  const node = els.cardTpl.content.firstElementChild.cloneNode(true);
  const cover = node.querySelector('.cover');
  cover.style.backgroundImage = entry.coverUrl ? `url('${entry.coverUrl}')` : "linear-gradient(135deg, #334155, #1f2937)";
  node.dataset.id = entry.id;
  node.querySelector('.title').textContent = entry.title;
  node.querySelector('.type').textContent = entry.type === 'anime' ? 'ANIME' : entry.type === 'manga' ? 'MANGA' : 'LIGHT NOVEL';
  node.querySelector('.season').textContent = entry.season || '';
  node.querySelector('.year').textContent = entry.year || '';
  node.querySelector('.status').textContent = prettyStatus(entry.status);
  const percent = entry.percentage ?? (entry.totalUnits ? Math.round(100 * (entry.progressUnits ?? 0) / entry.totalUnits) : 0);
  node.querySelector('.fill').style.width = clamp(percent, 0, 100) + '%';
  node.querySelector('.legend').textContent = `${entry.progressUnits ?? 0}/${entry.totalUnits ?? '?'} • ${percent}%`;
  node.querySelector('.rating').textContent = entry.rating != null ? `⭐ ${entry.rating.toFixed(1)}/10` : '⭐ —';
  node.querySelector('.time').textContent = `⏱ ${formatHours(entry.timeSpent)}`;
  node.querySelector('.notes').textContent = entry.notes || '';

  // Selection
  const selectInput = node.querySelector('.select-input');
  selectInput.checked = state.selectedIds.has(entry.id);
  selectInput.addEventListener('change', (e) => {
    if (e.target.checked) state.selectedIds.add(entry.id); else state.selectedIds.delete(entry.id);
  });

  // Actions
  node.querySelector('[data-action="quick-inc"]').addEventListener('click', () => {
    if (typeof entry.progressUnits === 'number') entry.progressUnits += 1; else entry.progressUnits = 1;
    if (typeof entry.totalUnits === 'number' && entry.totalUnits > 0) {
      entry.percentage = clamp(Math.round(100 * entry.progressUnits / entry.totalUnits), 0, 100);
      if (entry.percentage === 100) entry.status = 'completed';
    }
    entry.updatedAt = Date.now();
    save();
    render();
  });
  node.querySelector('[data-action="edit"]').addEventListener('click', () => openEdit(entry.id));
  node.querySelector('[data-action="delete"]').addEventListener('click', () => deleteEntry(entry.id));
  return node;
}

function prettyStatus(s) {
  return ({ planning: 'Planning', watching: 'Watching/Reading', completed: 'Completed', on_hold: 'On Hold', dropped: 'Dropped' })[s] || s;
}

function applyFilters(list) {
  const q = state.filters.query.trim().toLowerCase();
  return list.filter((e) => {
    if (state.filters.type !== 'all' && e.type !== state.filters.type) return false;
    if (state.filters.season !== 'all' && e.season !== state.filters.season) return false;
    if (state.filters.status !== 'all' && e.status !== state.filters.status) return false;
    if (!q) return true;
    const hay = `${e.title} ${e.notes || ''}`.toLowerCase();
    return hay.includes(q);
  });
}

function applySort(list) {
  const arr = [...list];
  switch (state.filters.sort) {
    case 'title_asc':
      arr.sort((a,b) => a.title.localeCompare(b.title)); break;
    case 'title_desc':
      arr.sort((a,b) => b.title.localeCompare(a.title)); break;
    case 'rating_desc':
      arr.sort((a,b) => (b.rating ?? -1) - (a.rating ?? -1)); break;
    case 'progress_desc':
      arr.sort((a,b) => ((b.percentage ?? 0) - (a.percentage ?? 0))); break;
    case 'time_desc':
      arr.sort((a,b) => (b.timeSpent ?? 0) - (a.timeSpent ?? 0)); break;
    case 'updated_desc':
    default:
      arr.sort((a,b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0));
  }
  return arr;
}

// Dialog logic
function openAdd() {
  resetForm();
  document.getElementById('dialogTitle').textContent = 'Add Entry';
  els.entryDialog.showModal();
}

function openEdit(id) {
  const entry = state.entries.find(e => e.id === id);
  if (!entry) return;
  fillForm(entry);
  document.getElementById('dialogTitle').textContent = 'Edit Entry';
  els.entryDialog.showModal();
}

function resetForm() {
  els.entryForm.reset();
  els.entryForm.id.value = '';
}

function fillForm(e) {
  els.entryForm.id.value = e.id;
  els.entryForm.type.value = e.type;
  els.entryForm.title.value = e.title;
  els.entryForm.season.value = e.season || 'Winter';
  els.entryForm.year.value = e.year ?? '';
  els.entryForm.totalUnits.value = e.totalUnits ?? '';
  els.entryForm.progressUnits.value = e.progressUnits ?? '';
  els.entryForm.rating.value = e.rating ?? '';
  els.entryForm.percentage.value = e.percentage ?? '';
  els.entryForm.timeSpent.value = e.timeSpent ?? '';
  els.entryForm.status.value = e.status;
  els.entryForm.coverUrl.value = e.coverUrl || '';
  els.entryForm.notes.value = e.notes || '';
}

function upsertFromForm(ev) {
  ev.preventDefault();
  const form = els.entryForm;
  const entry = {
    id: form.id.value || uid(),
    type: form.type.value,
    title: form.title.value.trim(),
    season: form.season.value,
    year: toNumber(form.year.value),
    totalUnits: toNumber(form.totalUnits.value),
    progressUnits: toNumber(form.progressUnits.value) ?? 0,
    rating: toNumber(form.rating.value),
    percentage: toNumber(form.percentage.value),
    timeSpent: Number(form.timeSpent.value || 0),
    status: form.status.value,
    coverUrl: form.coverUrl.value.trim(),
    notes: form.notes.value.trim(),
    updatedAt: Date.now(),
  };
  const idx = state.entries.findIndex(e => e.id === entry.id);
  if (idx >= 0) state.entries[idx] = entry; else state.entries.unshift(entry);
  save();
  els.entryDialog.close();
  render();
}

function deleteEntry(id) {
  if (!confirm('Delete this entry?')) return;
  state.entries = state.entries.filter(e => e.id !== id);
  state.selectedIds.delete(id);
  save();
  render();
}

// Bulk actions
function bulkDelete() {
  if (state.selectedIds.size === 0) return;
  if (!confirm(`Delete ${state.selectedIds.size} selected entries?`)) return;
  state.entries = state.entries.filter(e => !state.selectedIds.has(e.id));
  state.selectedIds.clear();
  save();
  render();
}
function bulkComplete() {
  if (state.selectedIds.size === 0) return;
  for (const e of state.entries) {
    if (state.selectedIds.has(e.id)) {
      e.status = 'completed';
      if (typeof e.totalUnits === 'number') {
        e.progressUnits = e.totalUnits;
        e.percentage = 100;
      }
      e.updatedAt = Date.now();
    }
  }
  save();
  render();
}

// Import/Export
function exportJson() {
  const blob = new Blob([JSON.stringify(state.entries, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'otaku-library.json'; a.click();
  URL.revokeObjectURL(url);
}
function importJsonFile(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      if (!Array.isArray(data)) throw new Error('Invalid file');
      // mild validation
      state.entries = data.map((d) => ({ ...d, id: d.id || uid(), updatedAt: d.updatedAt || Date.now() }));
      save();
      render();
    } catch (e) { alert('Failed to import JSON'); }
  };
  reader.readAsText(file);
}

// Stats
let typeChart, statusChart;
function updateStats(list) {
  const total = list.length;
  const completed = list.filter(e => e.status === 'completed').length;
  const hours = list.reduce((a, e) => a + (e.timeSpent || 0), 0);
  const ratings = list.map(e => e.rating).filter(n => typeof n === 'number');
  const avg = ratings.length ? (ratings.reduce((a,b)=>a+b,0) / ratings.length) : 0;
  els.statTotal.textContent = total;
  els.statCompleted.textContent = completed;
  els.statHours.textContent = Math.round(hours);
  els.statAvg.textContent = avg.toFixed(2);

  const byType = groupCounts(list, e => e.type);
  const byStatus = groupCounts(list, e => e.status);
  renderCharts(byType, byStatus);
}

function groupCounts(list, keyFn) {
  const map = new Map();
  for (const item of list) {
    const k = keyFn(item);
    map.set(k, (map.get(k) || 0) + 1);
  }
  return map;
}

function renderCharts(byType, byStatus) {
  const typeCtx = document.getElementById('typeChart');
  const statusCtx = document.getElementById('statusChart');
  const typeLabels = ['anime', 'manga', 'ln'];
  const typeData = typeLabels.map(l => byType.get(l) || 0);
  const statusLabels = ['planning','watching','completed','on_hold','dropped'];
  const statusData = statusLabels.map(l => byStatus.get(l) || 0);
  const common = {
    borderWidth: 0,
    backgroundColor: ['#60a5fa', '#f472b6', '#a78bfa', '#34d399', '#fbbf24'],
  };
  if (typeChart) typeChart.destroy();
  if (statusChart) statusChart.destroy();
  typeChart = new Chart(typeCtx, { type: 'doughnut', data: { labels: ['Anime','Manga','Light Novel'], datasets: [{ ...common, data: typeData }] }, options: { plugins: { legend: { labels: { color: getComputedStyle(document.documentElement).getPropertyValue('--text') } } } } });
  statusChart = new Chart(statusCtx, { type: 'bar', data: { labels: ['Planning','Watching/Reading','Completed','On Hold','Dropped'], datasets: [{ ...common, data: statusData }] }, options: { scales: { x: { ticks: { color: getComputedStyle(document.documentElement).getPropertyValue('--muted') } }, y: { ticks: { color: getComputedStyle(document.documentElement).getPropertyValue('--muted') } } } } });
}

// Theme
function loadTheme() {
  const t = localStorage.getItem('theme');
  if (t === 'light') document.documentElement.classList.add('light');
}
function toggleTheme() {
  document.documentElement.classList.toggle('light');
  const isLight = document.documentElement.classList.contains('light');
  localStorage.setItem('theme', isLight ? 'light' : 'dark');
}

// Wire up events
function bind() {
  els.searchInput.addEventListener('input', () => { state.filters.query = els.searchInput.value; render(); });
  els.typeFilter.addEventListener('change', () => { state.filters.type = els.typeFilter.value; render(); });
  els.seasonFilter.addEventListener('change', () => { state.filters.season = els.seasonFilter.value; render(); });
  els.statusFilter.addEventListener('change', () => { state.filters.status = els.statusFilter.value; render(); });
  els.sortSelect.addEventListener('change', () => { state.filters.sort = els.sortSelect.value; render(); });

  els.openAdd.addEventListener('click', openAdd);
  els.openStats.addEventListener('click', () => els.statsDialog.showModal());
  els.themeToggle.addEventListener('click', toggleTheme);

  els.entryDialog.addEventListener('click', (e) => { if (e.target.dataset.action === 'close') els.entryDialog.close(); });
  els.statsDialog.addEventListener('click', (e) => { if (e.target.dataset.action === 'close') els.statsDialog.close(); });

  els.entryForm.addEventListener('submit', upsertFromForm);

  els.bulkDelete.addEventListener('click', bulkDelete);
  els.bulkComplete.addEventListener('click', bulkComplete);
  els.exportBtn.addEventListener('click', exportJson);
  els.importInput.addEventListener('change', () => { const f = els.importInput.files?.[0]; if (f) importJsonFile(f); });
}

// Init
loadTheme();
load();
bind();
render();

