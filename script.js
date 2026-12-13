// ---------- State ----------
const KEY = "selavu-transactions";
let transactions = load();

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
      chartEmpty = $("chartEmpty"), canvas = $("chart");

dateEl.valueAsDate = new Date();

const rupee = (n) => "₹" + n.toLocaleString("en-IN");

// ---------- Add ----------
$("addBtn").addEventListener("click", () => {
  const title = titleEl.value.trim();
  const amount = Number(amountEl.value);

  if (!title) return (errorEl.textContent = "Title ezhudhunga.");
  if (!amount || amount <= 0) return (errorEl.textContent = "Sariyaana amount podunga.");
  errorEl.textContent = "";

  transactions.push({
    id: Date.now(),
    title, amount,
    type: typeEl.value,
    category: categoryEl.value,
    date: dateEl.value || new Date().toISOString().slice(0, 10),
  });
  save();
  titleEl.value = ""; amountEl.value = "";
  render();
});

// ---------- Delete (event delegation) ----------
listEl.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-id]");
  if (!btn) return;
  transactions = transactions.filter((t) => t.id !== Number(btn.dataset.id));
  save();
  render();
});

filterEl.addEventListener("change", render);

// ---------- Render ----------
function render() {
  const income = sum("income"), expense = sum("expense");
  $("income").textContent = rupee(income);
  $("expense").textContent = rupee(expense);
  $("balance").textContent = rupee(income - expense);

  const f = filterEl.value;
  const shown = transactions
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
        <button class="del" data-id="${t.id}" aria-label="Delete">✕</button>
      </div>`;
    // textContent use pannuradhu XSS-la irundhu kaapaathum
    li.querySelector("strong").textContent = t.title;
    li.querySelector("small").textContent = `${t.category} • ${t.date}`;
    listEl.appendChild(li);
  });
  emptyEl.style.display = shown.length ? "none" : "block";
  drawChart();
}

function sum(type) {
  return transactions.filter((t) => t.type === type).reduce((s, t) => s + t.amount, 0);
}

// ---------- Chart (plain canvas, library vendaam) ----------
function drawChart() {
  const totals = {};
  transactions.filter((t) => t.type === "expense")
    .forEach((t) => (totals[t.category] = (totals[t.category] || 0) + t.amount));
  const entries = Object.entries(totals).sort((a, b) => b[1] - a[1]);

  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  chartEmpty.style.display = entries.length ? "none" : "block";
  canvas.style.display = entries.length ? "block" : "none";
  if (!entries.length) return;

  const css = getComputedStyle(document.documentElement);
  const accent = css.getPropertyValue("--accent").trim();
  const ink = css.getPropertyValue("--ink").trim();
  const max = entries[0][1];
  canvas.height = Math.max(entries.length * 36, 60);
const rowH = 36;
  ctx.font = "14px Segoe UI, sans-serif";
  ctx.textBaseline = "middle";

  entries.forEach(([cat, val], i) => {
    const y = i * rowH + rowH / 2;
    const w = (val / max) * 380;
    ctx.fillStyle = ink; ctx.fillText(cat, 0, y);
    ctx.fillStyle = accent; ctx.fillRect(100, y - 9, w, 18);
    ctx.fillStyle = ink; ctx.fillText(rupee(val), 108 + w, y);
  });
}

// ---------- CSV export ----------
$("csvBtn").addEventListener("click", () => {
  if (!transactions.length) return (errorEl.textContent = "Export panna data illa.");
  const esc = (v) => `"${String(v).replace(/"/g, '""')}"`;
  const rows = [["Date", "Title", "Type", "Category", "Amount"]]
    .concat(transactions.map((t) => [t.date, t.title, t.type, t.category, t.amount]));
  const csv = rows.map((r) => r.map(esc).join(",")).join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  a.download = "transactions.csv";
  a.click();
});

render();