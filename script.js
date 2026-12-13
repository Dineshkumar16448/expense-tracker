// ---------- State ----------
const KEY = "selavu-transactions";
let transactions = load();
let editingId = null;
let chartInstance = null;

function load() {
  try { return JSON.parse(localStorage.getItem(KEY)) || []; }
  catch { return []; }
}
function save() { localStorage.setItem(KEY, JSON.stringify(transactions)); }

// ---------- Elements ----------
const $ = (id) => document.getElementById(id);
const titleEl = $("title"), amountEl = $("amount"), typeEl = $("type"),
      categoryEl = $("category"), dateEl = $("date"), errorEl = $("error"),
      listEl = $("list"), emptyEl = $("empty"), filterEl = $("filter"),
      monthEl = $("month"), chartEmpty = $("chartEmpty"),
      chartBox = $("chartBox"), canvas = $("chart");

dateEl.valueAsDate = new Date();

const rupee = (n) => "₹" + n.toLocaleString("en-IN");

// ---------- Add / Update ----------
$("addBtn").addEventListener("click", () => {
  const title = titleEl.value.trim();
  const amount = Number(amountEl.value);

  if (!title) return (errorEl.textContent = "Title ezhudhunga.");
  if (!amount || amount <= 0) return (errorEl.textContent = "Sariyaana amount podunga.");
  errorEl.textContent = "";

  const data = {
    title, amount,
    type: typeEl.value,
    category: categoryEl.value,
    date: dateEl.value || new Date().toISOString().slice(0, 10),
  };

  if (editingId) {
    transactions = transactions.map((t) => (t.id === editingId ? { ...t, ...data } : t));
  } else {
    transactions.push({ id: Date.now(), ...data });
  }
  save();
  resetForm();
  render();
});

function resetForm() {
  editingId = null;
  titleEl.value = "";
  amountEl.value = "";
  dateEl.valueAsDate = new Date();
  $("addBtn").textContent = "Add";
}

// ---------- Edit & Delete (event delegation) ----------
listEl.addEventListener("click", (e) => {
  const delBtn = e.target.closest(".del");
  const editBtn = e.target.closest(".edit");

  if (delBtn) {
    const id = Number(delBtn.dataset.id);
    transactions = transactions.filter((t) => t.id !== id);
    if (editingId === id) resetForm();
    save();
    render();
  }

  if (editBtn) {
    const t = transactions.find((x) => x.id === Number(editBtn.dataset.id));
    titleEl.value = t.title;
    amountEl.value = t.amount;
    typeEl.value = t.type;
    categoryEl.value = t.category;
    dateEl.value = t.date;
    editingId = t.id;
    $("addBtn").textContent = "Update";
    titleEl.focus();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
});

filterEl.addEventListener("change", render);
monthEl.addEventListener("change", render);

// ---------- Month dropdown ----------
function buildMonthOptions() {
  const selected = monthEl.value || "all";
  const year = new Date().getFullYear();
  const keys = new Set();

  for (let m = 1; m <= 12; m++) keys.add(`${year}-${String(m).padStart(2, "0")}`);
  transactions.forEach((t) => keys.add(t.date.slice(0, 7)));

  const sorted = [...keys].sort().reverse();
  monthEl.innerHTML = '<option value="all">All time</option>';
  sorted.forEach((key) => {
    const [y, m] = key.split("-").map(Number);
    const opt = document.createElement("option");
    opt.value = key;
    opt.textContent = new Date(y, m - 1, 1).toLocaleString("en-IN", { month: "long", year: "numeric" });
    monthEl.appendChild(opt);
  });
  monthEl.value = [...monthEl.options].some((o) => o.value === selected) ? selected : "all";
}

function inSelectedMonth() {
  const month = monthEl.value;
  return transactions.filter((t) => month === "all" || t.date.startsWith(month));
}

// ---------- Render ----------
function render() {
  buildMonthOptions();
  const monthData = inSelectedMonth();

  const income = sum(monthData, "income"), expense = sum(monthData, "expense");
  $("income").textContent = rupee(income);
  $("expense").textContent = rupee(expense);
  $("balance").textContent = rupee(income - expense);

  const f = filterEl.value;
  const shown = monthData
    .filter((t) => f === "all" || t.type === f)
    .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);

  listEl.innerHTML = "";
  shown.forEach((t) => {
    const li = document.createElement("li");
    const sign = t.type === "income" ? "+" : "−";
    li.innerHTML = `
      <div class="info"><strong></strong><small></small></div>
      <div class="right">
        <span class="${t.type === "income" ? "green" : "red"}">${sign}${rupee(t.amount)}</span>
        <button class="edit" data-id="${t.id}" aria-label="Edit">✎</button>
        <button class="del" data-id="${t.id}" aria-label="Delete">✕</button>
      </div>`;
    li.querySelector("strong").textContent = t.title;
    li.querySelector("small").textContent = `${t.category} • ${t.date}`;
    listEl.appendChild(li);
  });
  emptyEl.textContent = monthEl.value === "all"
    ? "Innum transaction illa. Mela oru entry add pannunga."
    : "Indha month-la transaction illa.";
  emptyEl.style.display = shown.length ? "none" : "block";
  drawChart(monthData);
}

function sum(list, type) {
  return list.filter((t) => t.type === type).reduce((s, t) => s + t.amount, 0);
}

// ---------- Chart (Chart.js doughnut) ----------
const COLORS = ["#1fa396", "#e07a3f", "#3b82c4", "#c8402f", "#8a5fbf", "#d4a72c", "#6a7b79"];

function drawChart(list) {
  const totals = {};
  list.filter((t) => t.type === "expense")
    .forEach((t) => (totals[t.category] = (totals[t.category] || 0) + t.amount));
  const entries = Object.entries(totals).sort((a, b) => b[1] - a[1]);

  const hasData = entries.length > 0 && typeof Chart !== "undefined";
  chartBox.style.display = hasData ? "block" : "none";
  chartEmpty.style.display = entries.length ? "none" : "block";

  if (chartInstance) { chartInstance.destroy(); chartInstance = null; }
  if (!hasData) return;

  const ink = getComputedStyle(document.documentElement).getPropertyValue("--ink").trim();

  chartInstance = new Chart(canvas, {
    type: "doughnut",
    data: {
      labels: entries.map(([cat]) => cat),
      datasets: [{
        data: entries.map(([, val]) => val),
        backgroundColor: entries.map((_, i) => COLORS[i % COLORS.length]),
        borderWidth: 0,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position: "right", labels: { color: ink } },
        tooltip: {
          callbacks: { label: (ctx) => ` ${ctx.label}: ${rupee(ctx.parsed)}` },
        },
      },
    },
  });
}

// ---------- CSV export (select panna month data) ----------
$("csvBtn").addEventListener("click", () => {
  const data = inSelectedMonth();
  if (!data.length) return (errorEl.textContent = "Export panna data illa.");
  const esc = (v) => `"${String(v).replace(/"/g, '""')}"`;
  const rows = [["Date", "Title", "Type", "Category", "Amount"]]
    .concat(data.map((t) => [t.date, t.title, t.type, t.category, t.amount]));
  const csv = rows.map((r) => r.map(esc).join(",")).join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  a.download = "transactions.csv";
  a.click();
});

render();

// ---------- Dark mode toggle ----------
const themeBtn = $("themeBtn");
const THEME_KEY = "selavu-theme";

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  themeBtn.textContent = theme === "dark" ? "☀️ Light" : "🌙 Dark";
  render(); // chart colors-um maaranum
}

themeBtn.addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  try { localStorage.setItem(THEME_KEY, next); } catch {}
  applyTheme(next);
});

let savedTheme = null;
try { savedTheme = localStorage.getItem(THEME_KEY); } catch {}
const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
applyTheme(savedTheme || (prefersDark ? "dark" : "light"));
