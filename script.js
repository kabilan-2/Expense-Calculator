const STORAGE_KEY = "expenses";
let expenses = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
let selectedDate = null;
let currentMonth = new Date();
let chart;
let editingIndex = null;
let selectedChartMonth = null; // Tracks currently selected month

/* ---------- INIT ---------- */
document.addEventListener("DOMContentLoaded", () => {
  initCalendar();
  initCurrency();
  initDarkMode();
  renderExpenses();
});

/* ---------- DARK MODE (AUTO + MANUAL) ---------- */
function initDarkMode() {
  const toggle = document.getElementById("darkToggle");
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)");
  const savedTheme = localStorage.getItem("theme");

  if (savedTheme) {
    document.body.classList.toggle("dark", savedTheme === "dark");
  } else {
    document.body.classList.toggle("dark", prefersDark.matches);
  }

  toggle.addEventListener("click", () => {
    const isDark = document.body.classList.toggle("dark");
    localStorage.setItem("theme", isDark ? "dark" : "light");
  });

  toggle.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      toggle.click();
    }
  });

  prefersDark.addEventListener("change", e => {
    if (!localStorage.getItem("theme")) {
      document.body.classList.toggle("dark", e.matches);
    }
  });
}

/* ---------- CURRENCY ---------- */
function initCurrency() {
  const select = document.getElementById("currency");
  const search = document.getElementById("currencySearch");

  select.innerHTML = "";

  let currencies = [];
  try {
    currencies = Intl.supportedValuesOf("currency");
  } catch {
    currencies = ["USD", "INR", "EUR", "GBP", "JPY", "AUD", "CAD"];
  }

  const displayNames = new Intl.DisplayNames(["en"], { type: "currency" });

  const options = currencies.sort().map(code => {
    let symbol = code;
    try {
      symbol = (0).toLocaleString("en", {
        style: "currency",
        currency: code,
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
      }).replace(/\d/g, "").trim();
    } catch {}

    return {
      code,
      label: `${code} — ${displayNames.of(code)} (${symbol})`
    };
  });

  function renderOptions(filter = "") {
    select.innerHTML = "";
    options
      .filter(o => o.label.toLowerCase().includes(filter.toLowerCase()))
      .forEach(o => {
        const opt = document.createElement("option");
        opt.value = o.code;
        opt.textContent = o.label;
        select.appendChild(opt);
      });
  }

  search.addEventListener("input", e => {
    renderOptions(e.target.value);
  });

  select.addEventListener("change", () => {
    localStorage.setItem("selectedCurrency", select.value);
  });

  renderOptions();

  const saved = localStorage.getItem("selectedCurrency");
  if (saved) {
    select.value = saved;
  } else {
    try {
      const geoCurrency = Intl.NumberFormat().resolvedOptions().currency;
      if (geoCurrency) select.value = geoCurrency;
    } catch {
      select.value = "INR";
    }
  }
}

/* ---------- CALENDAR ---------- */
function initCalendar() {
  const mSel = document.getElementById("monthSelect");
  const yInp = document.getElementById("yearInput");

  ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]
    .forEach((m,i)=> {
      const o = document.createElement("option");
      o.value = i;
      o.textContent = m;
      mSel.appendChild(o);
    });

  document.getElementById("prevMonth").onclick = () => {
    currentMonth.setMonth(currentMonth.getMonth() - 1);
    renderCalendar();
  };

  document.getElementById("nextMonth").onclick = () => {
    currentMonth.setMonth(currentMonth.getMonth() + 1);
    renderCalendar();
  };

  mSel.onchange = e => {
    currentMonth.setMonth(+e.target.value);
    renderCalendar();
  };

  yInp.onchange = e => {
    currentMonth.setFullYear(+e.target.value);
    renderCalendar();
  };

  renderCalendar();
}

function renderCalendar() {
  const grid = document.getElementById("calendarGrid");
  grid.innerHTML = "";

  const y = currentMonth.getFullYear();
  const m = currentMonth.getMonth();

  document.getElementById("monthSelect").value = m;
  document.getElementById("yearInput").value = y;

  const weekdays = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
  weekdays.forEach(day => {
    const h = document.createElement("div");
    h.className = "calendar-day";
    h.style.fontWeight = "700";
    h.textContent = day;
    grid.appendChild(h);
  });

  const firstDay = new Date(y, m, 1).getDay();
  const daysInMonth = new Date(y, m + 1, 0).getDate();
  const expDates = new Set(expenses.map(e => e.date));

  for (let i = 0; i < firstDay; i++) {
    const empty = document.createElement("div");
    empty.className = "calendar-day";
    grid.appendChild(empty);
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const date = `${y}-${String(m+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
    const b = document.createElement("div");
    b.textContent = d;
    b.className = "calendar-day";

    if (expDates.has(date)) b.classList.add("has-expense");
    if (date === selectedDate) b.classList.add("selected");

    b.onclick = () => {
      selectedDate = date;
      renderExpenses();
      renderCalendar();
    };

    grid.appendChild(b);
  }
}

/* ---------- EXPENSE FORM ---------- */
document.getElementById("addExpenseBtn").onclick = () => {
  editingIndex = null;
  document.getElementById("expenseFormElement").reset();
  document.getElementById("saveBtn").textContent = "Save";
  if (selectedDate) document.getElementById("date").value = selectedDate;
  document.getElementById("expenseForm").style.display = "block";
};

document.getElementById("closeExpenseForm").onclick = () => {
  document.getElementById("expenseForm").style.display = "none";
  editingIndex = null;
};

document.getElementById("expenseFormElement").onsubmit = e => {
  e.preventDefault();

  const reason = document.getElementById("reason");
  const amount = document.getElementById("amount");
  const currency = document.getElementById("currency");
  const dateInput = document.getElementById("date");

  const entry = {
    reason: reason.value,
    amount: +amount.value,
    currency: currency.value,
    date: dateInput.value
  };

  if (editingIndex === null) {
    expenses.push(entry);
  } else {
    expenses[editingIndex] = entry;
  }

  localStorage.setItem(STORAGE_KEY, JSON.stringify(expenses));
  e.target.reset();
  document.getElementById("expenseForm").style.display = "none";
  editingIndex = null;
  renderCalendar();
  renderExpenses();
};

/* ---------- RENDER EXPENSES ---------- */
function renderExpenses() {
  const list = document.getElementById("expenseList");

  const data = expenses.map((e, i) => ({ ...e, _idx: i }))
    .filter(e => (selectedDate ? e.date === selectedDate : true));

  list.innerHTML = data.length
    ? data.map(e => `
        <div class="expense-item">
          <strong>${escapeHtml(e.reason)}</strong><br><br>
          ${e.amount} ${e.currency}<br>
          <small>${e.date}</small>
          <div style="margin-top:8px;display:flex;gap:8px;">
            <button class="btn btn-secondary" onclick="editExpense(${e._idx})">Edit</button>
            <button class="btn" style="background:#ef4444;color:#fff" onclick="deleteExpense(${e._idx})">Delete</button>
          </div>
        </div>
      `).join("")
    : "<p>No expenses</p>";

  renderChart();
}

// helper to avoid HTML injection for reason
function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

window.editExpense = function(index) {
  const e = expenses[index];
  if (!e) return;
  editingIndex = index;
  document.getElementById("reason").value = e.reason;
  document.getElementById("amount").value = e.amount;
  document.getElementById("currency").value = e.currency;
  document.getElementById("date").value = e.date;
  document.getElementById("saveBtn").textContent = "Update";
  document.getElementById("expenseForm").style.display = "block";
};

window.deleteExpense = function(index) {
  if (!confirm("Delete this expense?")) return;
  expenses.splice(index, 1);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(expenses));
  if (selectedDate && !expenses.some(e => e.date === selectedDate)) {
    selectedDate = null;
  }
  renderCalendar();
  renderExpenses();
};

/* ---------- CHART + MONTHLY TOTALS ---------- */
function renderChart() {
  const ctx = document.getElementById("monthlyChart");

  // Prepare per-month totals (per currency)
  const monthCurrencyMap = {};  // { "2026-01": { INR: 8200, USD: 45, EUR: 30 } }
  const chartTotals = {};       // total for chart (sum of all currencies)

  expenses.forEach(e => {
    const monthKey = e.date.slice(0, 7); // YYYY-MM

    // Per-currency totals
    if (!monthCurrencyMap[monthKey]) monthCurrencyMap[monthKey] = {};
    monthCurrencyMap[monthKey][e.currency] =
      (monthCurrencyMap[monthKey][e.currency] || 0) + e.amount;

    // Chart total
    chartTotals[monthKey] = (chartTotals[monthKey] || 0) + e.amount;
  });

  const sortedLabels = Object.keys(chartTotals).sort();

  // Default selected month = latest month
  if (!selectedChartMonth && sortedLabels.length) {
    selectedChartMonth = sortedLabels[sortedLabels.length - 1];
  }

  // Destroy old chart
  if (chart) chart.destroy();

  chart = new Chart(ctx, {
    type: "bar",
    data: {
      labels: sortedLabels,
      datasets: [{
        data: sortedLabels.map(m => chartTotals[m]),
        backgroundColor: "#2563eb",
        borderRadius: 6
      }]
    },
    options: {
      responsive: true,
      plugins: { legend: { display: false } },
      onClick: (_, elements) => {
        if (elements.length) {
          selectedChartMonth = sortedLabels[elements[0].index];
          renderSelectedMonthTotals(
            selectedChartMonth,
            monthCurrencyMap[selectedChartMonth]
          );
        }
      }
    }
  });

  // Render totals for default or selected month
  if (selectedChartMonth) {
    renderSelectedMonthTotals(
      selectedChartMonth,
      monthCurrencyMap[selectedChartMonth]
    );
  }
}

/* ---------- SELECTED MONTH TOTALS ---------- */
function renderSelectedMonthTotals(monthKey, currencyMap) {
  const container = document.getElementById("selectedMonthTotals");
  if (!container) return;

  // Format month like "Jan 2026"
  const monthLabel = new Intl.DateTimeFormat(undefined, {
    month: "short",
    year: "numeric"
  }).format(new Date(monthKey + "-01"));

  // Handle empty month (0 expenses)
  if (!currencyMap || Object.keys(currencyMap).length === 0) {
    container.textContent = `${monthLabel} — 0`;
    return;
  }

  // Format each currency like "₹8,200 | $45 | €30"
  const parts = Object.entries(currencyMap).map(([cur, amt]) => {
    let formatted = amt.toFixed(0); // round to nearest integer
    try {
      formatted = new Intl.NumberFormat(undefined, {
        style: "currency",
        currency: cur,
        maximumFractionDigits: 0
      }).format(amt);
    } catch {}
    return formatted;
  });

  container.textContent = `${monthLabel} — ${parts.join(" | ")}`;
}


/* ---------- PDF EXPORT ---------- */
function exportPDF() {
  if (!expenses.length) {
    alert("No expenses to export");
    return;
  }

  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();

  let y = 15;

  // Title
  doc.setFontSize(18);
  doc.text("Expense Report", 14, y);
  y += 10;

  // Table header
  doc.setFontSize(11);
  doc.setFont(undefined, "bold");
  doc.text("Date", 14, y);
  doc.text("Reason", 45, y);
  doc.text("Amount", 120, y);
  doc.text("Currency", 155, y);

  y += 6;
  doc.setFont(undefined, "normal");

  expenses.forEach(e => {
    if (y > 280) {
      doc.addPage();
      y = 20;
    }

    doc.text(e.date, 14, y);
    doc.text(String(e.reason).slice(0, 30), 45, y);
    doc.text(e.amount.toFixed(2), 120, y);
    doc.text(e.currency, 155, y);

    y += 6;
  });

  // Footer
  y += 10;
  doc.setFontSize(10);
  doc.text(`Generated on ${new Date().toLocaleString()}`, 14, y);

  doc.save("expenses.pdf");
}
