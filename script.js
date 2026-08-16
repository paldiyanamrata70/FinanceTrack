/* FinTrack - Vanilla JS expense tracker */

(function () {
  "use strict";

  // =========================================================
  // STORAGE KEYS
  // =========================================================

  const TX_KEY = "fintrack.transactions";
  const BUDGET_KEY = "fintrack.budgets";
  const MONTH_KEY = "fintrack.selectedMonth";

  // =========================================================
  // APP STATE
  // =========================================================

  let transactions = [];
  let budgets = {};
  let selectedMonth = "";

  let pieChart = null;
  let barChart = null;

  // =========================================================
  // CHART COLORS
  // =========================================================

  const PASTELS = [
    "#A7C7E7",
    "#F8B4B4",
    "#B5EAD7",
    "#FFF5BA",
    "#D7C7E7",
    "#FFD6BA",
    "#C7E7DF",
    "#E7D7C7",
    "#BAD7FF",
    "#F3C7DC",
  ];

  // =========================================================
  // STORAGE
  // =========================================================

  function load(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (err) {
      console.warn("FinTrack: could not read storage", err);
      return fallback;
    }
  }

  function save() {
    try {
      localStorage.setItem(
        TX_KEY,
        JSON.stringify(transactions)
      );

      localStorage.setItem(
        BUDGET_KEY,
        JSON.stringify(budgets)
      );

      localStorage.setItem(
        MONTH_KEY,
        selectedMonth
      );
    } catch (err) {
      console.warn("FinTrack: could not save storage", err);
    }
  }

  // =========================================================
  // HELPERS
  // =========================================================

  const $ = (id) => document.getElementById(id);

  const currency = new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  });

  const money = (n) => currency.format(Number(n) || 0);

  const todayISO = () =>
    new Date().toISOString().slice(0, 10);

  const monthKey = (iso) =>
    (iso || "").slice(0, 7);

  function formatDate(iso) {
    const d = new Date(iso + "T00:00:00");

    if (isNaN(d)) {
      return iso;
    }

    return d.toLocaleDateString(undefined, {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  }

  function escapeHtml(str) {
    return String(str).replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c]
    );
  }

  function uid() {
    return (
      Date.now().toString(36) +
      Math.random().toString(36).slice(2, 7)
    );
  }

  // =========================================================
  // MONTH DATA
  // =========================================================

  function getMonthTransactions() {
    return transactions.filter(
      (t) => monthKey(t.date) === selectedMonth
    );
  }

  function categories() {
    return [
      ...new Set(
        transactions
          .map((t) => t.category)
          .filter(Boolean)
      ),
    ].sort((a, b) => a.localeCompare(b));
  }

  function expenseCategories() {
    return [
      ...new Set(
        transactions
          .filter((t) => t.type === "expense")
          .map((t) => t.category)
          .filter(Boolean)
      ),
    ].sort((a, b) => a.localeCompare(b));
  }

  // =========================================================
  // HEADER
  // =========================================================

  function renderHeader() {
    const currentMonth = $("currentMonth");

    if (!currentMonth) {
      return;
    }

    const [year, month] =
      selectedMonth.split("-").map(Number);

    if (!year || !month) {
      currentMonth.textContent = "";
      return;
    }

    const label = new Date(
      year,
      month - 1
    ).toLocaleDateString(undefined, {
      month: "long",
      year: "numeric",
    });

    currentMonth.textContent = label;
  }

  // =========================================================
  // DASHBOARD SUMMARY
  // =========================================================

  function renderDashboard() {
    const monthTx = getMonthTransactions();

    const income = monthTx
      .filter((t) => t.type === "income")
      .reduce(
        (sum, t) => sum + Number(t.amount || 0),
        0
      );

    const expense = monthTx
      .filter((t) => t.type === "expense")
      .reduce(
        (sum, t) => sum + Number(t.amount || 0),
        0
      );

    const totalIncome = $("totalIncome");
    const totalExpense = $("totalExpense");

    if (totalIncome) {
      totalIncome.textContent = money(income);
    }

    if (totalExpense) {
      totalExpense.textContent = money(expense);
    }
  }

  // =========================================================
  // FORM
  // =========================================================

  function resetForm() {
    const form = $("txForm");

    if (form) {
      form.reset();
    }

    if ($("txId")) {
      $("txId").value = "";
    }

    if ($("type")) {
      $("type").value = "expense";
    }

    if ($("date")) {
      $("date").value = todayISO();
    }

    if ($("formTitle")) {
      $("formTitle").textContent = "Add Transaction";
    }

    if ($("submitBtn")) {
      $("submitBtn").textContent = "Add Transaction";
    }

    if ($("cancelEdit")) {
      $("cancelEdit").classList.add("hidden");
    }

    hideError();
  }

  function showError(msg) {
    const el = $("formError");

    if (!el) {
      return;
    }

    el.textContent = msg;
    el.classList.remove("hidden");
  }

  function hideError() {
    const el = $("formError");

    if (!el) {
      return;
    }

    el.classList.add("hidden");
  }

  // =========================================================
  // ADD / EDIT TRANSACTION
  // =========================================================

  function handleSubmit(event) {
    event.preventDefault();

    const amount = parseFloat(
      $("amount")?.value
    );

    const category = (
      $("category")?.value || ""
    ).trim();

    const date = $("date")?.value || "";

    // -------------------------
    // Validation
    // -------------------------

    if (!Number.isFinite(amount) || amount <= 0) {
      showError(
        "Please enter an amount greater than 0."
      );
      return;
    }

    if (!category) {
      showError(
        "Please enter a category."
      );
      return;
    }

    if (!date) {
      showError(
        "Please pick a date."
      );
      return;
    }

    // -------------------------
    // Transaction data
    // -------------------------

    const payload = {
      type: $("type")?.value || "expense",

      amount:
        Math.round(amount * 100) / 100,

      category,

      date,

      note: (
        $("note")?.value || ""
      ).trim(),
    };

    const editingId =
      $("txId")?.value || "";

    // -------------------------
    // Edit existing transaction
    // -------------------------

    if (editingId) {
      transactions = transactions.map(
        (t) =>
          t.id === editingId
            ? {
                ...t,
                ...payload,
              }
            : t
      );
    }

    // -------------------------
    // Add new transaction
    // -------------------------

    else {
      transactions.push({
        id: uid(),
        ...payload,
      });
    }

    // =======================================================
    // IMPORTANT FIX
    // Automatically switch dashboard to transaction month
    // =======================================================

    selectedMonth = monthKey(date);

    // -------------------------
    // Save data
    // -------------------------

    save();

    // -------------------------
    // Reset form
    // -------------------------

    resetForm();

    // -------------------------
    // Refresh everything
    // -------------------------

    renderAll();
  }

  // =========================================================
  // EDIT TRANSACTION
  // =========================================================

  function startEdit(id) {
    const tx = transactions.find(
      (t) => t.id === id
    );

    if (!tx) {
      return;
    }

    if ($("txId")) {
      $("txId").value = tx.id;
    }

    if ($("type")) {
      $("type").value = tx.type;
    }

    if ($("amount")) {
      $("amount").value = tx.amount;
    }

    if ($("category")) {
      $("category").value =
        tx.category;
    }

    if ($("date")) {
      $("date").value = tx.date;
    }

    if ($("note")) {
      $("note").value =
        tx.note || "";
    }

    if ($("formTitle")) {
      $("formTitle").textContent =
        "Edit Transaction";
    }

    if ($("submitBtn")) {
      $("submitBtn").textContent =
        "Save Changes";
    }

    if ($("cancelEdit")) {
      $("cancelEdit").classList.remove(
        "hidden"
      );
    }

    hideError();

    // Show the month being edited
    selectedMonth = monthKey(tx.date);

    save();

    const form = $("txForm");

    if (form) {
      form.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }

    renderAll();
  }

  // =========================================================
  // DELETE TRANSACTION
  // =========================================================

  function deleteTx(id) {
    if (
      !confirm(
        "Delete this transaction?"
      )
    ) {
      return;
    }

    transactions =
      transactions.filter(
        (t) => t.id !== id
      );

    if (
      $("txId")?.value === id
    ) {
      resetForm();
    }

    save();

    renderAll();
  }

  // =========================================================
  // FILTER TRANSACTIONS
  // =========================================================

  function getFiltered() {
    const query = (
      $("search")?.value || ""
    )
      .trim()
      .toLowerCase();

    return getMonthTransactions()
      .filter((t) =>
        query
          ? (t.note || "")
              .toLowerCase()
              .includes(query)
          : true
      )
      .sort((a, b) =>
        a.date < b.date
          ? 1
          : a.date > b.date
          ? -1
          : 0
      );
  }

  // =========================================================
  // CATEGORY OPTIONS
  // =========================================================

  function renderCategoryOptions() {
    const list =
      $("categoryList");

    if (!list) {
      return;
    }

    list.innerHTML =
      categories()
        .map(
          (c) =>
            `<option value="${escapeHtml(
              c
            )}"></option>`
        )
        .join("");
  }

  // =========================================================
  // TRANSACTION TABLE
  // =========================================================

  function renderList() {
    const rows = getFiltered();

    const body = $("txBody");

    if (!body) {
      return;
    }

    body.innerHTML = rows
      .map(
        (t) => `
          <tr>
            <td>
              ${formatDate(t.date)}
            </td>

            <td>
              <span class="pill">
                ${escapeHtml(
                  t.category
                )}
              </span>
            </td>

            <td>
              ${escapeHtml(
                t.note || "—"
              )}
            </td>

            <td class="ta-right amount--${t.type}">
              ${
                t.type === "expense"
                  ? "−"
                  : "+"
              }${money(t.amount)}
            </td>

            <td>
              <div class="row-actions">

                <button
                  class="btn btn--icon"
                  data-edit="${t.id}"
                  type="button"
                >
                  Edit
                </button>

                <button
                  class="btn btn--icon btn--danger"
                  data-delete="${t.id}"
                  type="button"
                >
                  Delete
                </button>

              </div>
            </td>
          </tr>
        `
      )
      .join("");

    const empty = $("txEmpty");

    if (empty) {
      empty.classList.toggle(
        "hidden",
        rows.length > 0
      );
    }
  }

  // =========================================================
  // PIE CHART
  // =========================================================

  function renderPie() {
    const canvas = $("pieChart");
    const fallback = $("pieFallback");

    if (!canvas) {
      return;
    }

    const totals = {};

    // Calculate expense totals by category
    getMonthTransactions()
      .filter(
        (t) =>
          t.type === "expense"
      )
      .forEach((t) => {
        totals[t.category] =
          (totals[t.category] || 0) +
          Number(t.amount || 0);
      });

    const labels =
      Object.keys(totals);

    const data = labels.map(
      (label) => totals[label]
    );

    // Destroy old chart first
    if (pieChart) {
      pieChart.destroy();
      pieChart = null;
    }

    // No expense data
    if (!labels.length) {
      if (fallback) {
        fallback.textContent =
          "No expense data for this month yet.";

        fallback.classList.remove(
          "hidden"
        );
      }

      return;
    }

    if (fallback) {
      fallback.classList.add(
        "hidden"
      );
    }

    // Make sure Chart.js exists
    if (
      typeof window.Chart ===
      "undefined"
    ) {
      console.error(
        "FinTrack: Chart.js is not loaded."
      );

      if (fallback) {
        fallback.textContent =
          "Chart.js could not be loaded.";

        fallback.classList.remove(
          "hidden"
        );
      }

      return;
    }

    // Create updated pie chart
    pieChart = new Chart(
      canvas,
      {
        type: "pie",

        data: {
          labels,

          datasets: [
            {
              data,

              backgroundColor:
                labels.map(
                  (_, i) =>
                    PASTELS[
                      i %
                        PASTELS.length
                    ]
                ),

              borderColor:
                "#ffffff",

              borderWidth: 2,
            },
          ],
        },

        options: {
          responsive: true,

          maintainAspectRatio:
            false,

          plugins: {
            legend: {
              position: "bottom",

              labels: {
                usePointStyle: true,
                boxWidth: 8,
              },
            },
          },
        },
      }
    );
  }

  // =========================================================
  // LAST SIX MONTHS
  // =========================================================

  function lastSixMonths() {
    const months = [];

    const d = new Date();

    d.setDate(1);

    for (
      let i = 5;
      i >= 0;
      i--
    ) {
      const m = new Date(
        d.getFullYear(),
        d.getMonth() - i,
        1
      );

      months.push({
        key: `${m.getFullYear()}-${String(
          m.getMonth() + 1
        ).padStart(2, "0")}`,

        label:
          m.toLocaleDateString(
            undefined,
            {
              month: "short",
              year: "2-digit",
            }
          ),
      });
    }

    return months;
  }

  // =========================================================
  // BAR CHART
  // =========================================================

  function renderBar() {
    const canvas = $("barChart");
    const fallback = $("barFallback");

    if (!canvas) {
      return;
    }

    const months =
      lastSixMonths();

    const sum = (
      key,
      type
    ) =>
      transactions
        .filter(
          (t) =>
            t.type === type &&
            monthKey(t.date) === key
        )
        .reduce(
          (sum, t) =>
            sum +
            Number(t.amount || 0),
          0
        );

    const incomeData =
      months.map((m) =>
        sum(m.key, "income")
      );

    const expenseData =
      months.map((m) =>
        sum(m.key, "expense")
      );

    const hasData =
      incomeData.some(
        (v) => v > 0
      ) ||
      expenseData.some(
        (v) => v > 0
      );

    // Destroy old chart
    if (barChart) {
      barChart.destroy();
      barChart = null;
    }

    // No data
    if (!hasData) {
      if (fallback) {
        fallback.textContent =
          "No transaction data for the last six months.";

        fallback.classList.remove(
          "hidden"
        );
      }

      return;
    }

    if (fallback) {
      fallback.classList.add(
        "hidden"
      );
    }

    // Make sure Chart.js exists
    if (
      typeof window.Chart ===
      "undefined"
    ) {
      console.error(
        "FinTrack: Chart.js is not loaded."
      );

      if (fallback) {
        fallback.textContent =
          "Chart.js could not be loaded.";

        fallback.classList.remove(
          "hidden"
        );
      }

      return;
    }

    // Create updated bar chart
    barChart = new Chart(
      canvas,
      {
        type: "bar",

        data: {
          labels:
            months.map(
              (m) => m.label
            ),

          datasets: [
            {
              label: "Income",

              data: incomeData,

              backgroundColor:
                "#B5EAD7",

              borderRadius: 6,
            },

            {
              label: "Expense",

              data: expenseData,

              backgroundColor:
                "#F8B4B4",

              borderRadius: 6,
            },
          ],
        },

        options: {
          responsive: true,

          maintainAspectRatio:
            false,

          plugins: {
            legend: {
              position: "bottom",

              labels: {
                usePointStyle: true,
                boxWidth: 8,
              },
            },
          },

          scales: {
            x: {
              grid: {
                display: false,
              },
            },

            y: {
              beginAtZero: true,

              grid: {
                color:
                  "#F1F3F5",
              },

              border: {
                display: false,
              },
            },
          },
        },
      }
    );
  }

  // =========================================================
  // BUDGETS
  // =========================================================

  function renderBudgets() {
    const cats =
      expenseCategories();

    const list = $("budgetList");

    if (!list) {
      return;
    }

    const empty =
      $("budgetEmpty");

    if (empty) {
      empty.classList.toggle(
        "hidden",
        cats.length > 0
      );
    }

    list.innerHTML = cats
      .map((cat) => {
        const spent =
          getMonthTransactions()
            .filter(
              (t) =>
                t.type ===
                  "expense" &&
                t.category === cat
            )
            .reduce(
              (sum, t) =>
                sum +
                Number(
                  t.amount || 0
                ),
              0
            );

        const budget =
          Number(
            budgets[cat]
          ) || 0;

        const ratio =
          budget > 0
            ? spent / budget
            : 0;

        const pct = Math.min(
          ratio * 100,
          100
        );

        let fillClass = "";

        if (
          budget > 0 &&
          ratio > 0.8
        ) {
          fillClass =
            "budget__fill--over";
        } else if (
          budget > 0 &&
          ratio > 0.6
        ) {
          fillClass =
            "budget__fill--warn";
        }

        return `
          <div class="budget">

            <div>
              <p class="budget__name">
                ${escapeHtml(cat)}
              </p>

              <p class="budget__meta">
                ${money(spent)}
                spent
                ${
                  budget > 0
                    ? ` of ${money(
                        budget
                      )} · ${Math.round(
                        ratio * 100
                      )}%`
                    : " · no budget set"
                }
              </p>
            </div>

            <input
              type="number"
              min="0"
              step="1"
              placeholder="Budget"
              value="${
                budget || ""
              }"
              data-budget="${escapeHtml(
                cat
              )}"
            />

            <div class="budget__bar">
              <div
                class="budget__fill ${fillClass}"
                style="width:${
                  budget > 0
                    ? pct
                    : 0
                }%"
              ></div>
            </div>

          </div>
        `;
      })
      .join("");
  }

  // =========================================================
  // PDF / PRINT EXPORT
  // =========================================================

  function exportPdf() {
    const monthTx =
      getMonthTransactions();

    if (!monthTx.length) {
      alert(
        "Nothing to export yet."
      );
      return;
    }

    const [year, month] =
      selectedMonth
        .split("-")
        .map(Number);

    const label =
      new Date(
        year,
        month - 1
      ).toLocaleDateString(
        undefined,
        {
          month: "long",
          year: "numeric",
        }
      );

    const title =
      `FinTrack — ${label}`;

    const rows =
      monthTx
        .slice()
        .sort((a, b) =>
          a.date < b.date
            ? 1
            : -1
        );

    const income =
      monthTx
        .filter(
          (t) =>
            t.type === "income"
        )
        .reduce(
          (sum, t) =>
            sum +
            Number(
              t.amount || 0
            ),
          0
        );

    const expense =
      monthTx
        .filter(
          (t) =>
            t.type === "expense"
        )
        .reduce(
          (sum, t) =>
            sum +
            Number(
              t.amount || 0
            ),
          0
        );

    const html = `
      <!DOCTYPE html>

      <html>

      <head>

        <meta charset="UTF-8">

        <title>
          ${escapeHtml(title)}
        </title>

        <style>

          body {
            font-family:
              "Poppins",
              system-ui,
              sans-serif;

            padding: 24px;

            color: #222;
          }

          h1 {
            font-size: 18px;

            margin-bottom: 4px;
          }

          p {
            color: #666;

            font-size: 13px;

            margin-bottom: 16px;
          }

          table {
            width: 100%;

            border-collapse:
              collapse;

            font-size: 13px;
          }

          th,
          td {
            border:
              1px solid #ddd;

            padding:
              8px 10px;

            text-align: left;
          }

          th {
            background:
              #f4f4f4;

            font-weight: 600;
          }

          td {
            background:
              #fff;
          }

          .amount {
            text-align:
              right;
          }

          .income {
            color:
              #2f7d5f;
          }

          .expense {
            color:
              #b45050;
          }

          .summary {
            display: flex;

            gap: 16px;

            margin-bottom:
              16px;
          }

          .summary div {
            flex: 1;

            padding:
              10px 12px;

            border-radius:
              8px;

            background:
              #f8f9fa;
          }

          .summary strong {
            display: block;

            font-size: 12px;

            color: #666;

            margin-bottom:
              2px;
          }

          .summary span {
            font-size: 16px;

            font-weight: 600;
          }

        </style>

      </head>

      <body>

        <h1>
          ${escapeHtml(title)}
        </h1>

        <p>
          Generated on
          ${new Date().toLocaleString()}
          · Total records:
          ${rows.length}
        </p>

        <div class="summary">

          <div>
            <strong>
              Total Income
            </strong>

            <span class="income">
              ${money(income)}
            </span>
          </div>

          <div>
            <strong>
              Total Expense
            </strong>

            <span class="expense">
              ${money(expense)}
            </span>
          </div>

        </div>

        <table>

          <thead>

            <tr>
              <th>Date</th>
              <th>Category</th>
              <th>Note</th>
              <th class="amount">
                Amount
              </th>
            </tr>

          </thead>

          <tbody>

            ${rows
              .map(
                (t) => `
                  <tr>

                    <td>
                      ${formatDate(
                        t.date
                      )}
                    </td>

                    <td>
                      ${escapeHtml(
                        t.category
                      )}
                    </td>

                    <td>
                      ${escapeHtml(
                        t.note ||
                          "—"
                      )}
                    </td>

                    <td class="amount ${t.type}">
                      ${
                        t.type ===
                        "expense"
                          ? "−"
                          : "+"
                      }${money(
                        t.amount
                      )}
                    </td>

                  </tr>
                `
              )
              .join("")}

          </tbody>

        </table>

        <script>
          window.print();
        </script>

      </body>

      </html>
    `;

    const blob =
      new Blob(
        [html],
        {
          type:
            "text/html",
        }
      );

    const url =
      URL.createObjectURL(
        blob
      );

    const win =
      window.open(
        url,
        "_blank"
      );

    if (!win) {
      alert(
        "Please allow pop-ups to export the report."
      );
    }

    setTimeout(
      () =>
        URL.revokeObjectURL(
          url
        ),
      1000
    );
  }

  // =========================================================
  // AVAILABLE MONTHS
  // =========================================================

  function getAvailableMonths() {
    const monthSet =
      new Set(
        transactions
          .map((t) =>
            monthKey(t.date)
          )
          .filter(Boolean)
      );

    const current =
      todayISO().slice(
        0,
        7
      );

    if (!monthSet.has(current)) {
      monthSet.add(current);
    }

    return [
      ...monthSet,
    ]
      .map((key) => {
        const [year, month] =
          key
            .split("-")
            .map(Number);

        const d =
          new Date(
            year,
            month - 1
          );

        return {
          key,

          label:
            d.toLocaleDateString(
              undefined,
              {
                month:
                  "long",
                year:
                  "numeric",
              }
            ),

          timestamp:
            d.getTime(),
        };
      })
      .sort(
        (a, b) =>
          b.timestamp -
          a.timestamp
      )
      .slice(0, 6);
  }

  // =========================================================
  // SIDEBAR MONTHS
  // =========================================================

  function renderSidebarMonths() {
    const nav =
      $("monthNav");

    if (!nav) {
      return;
    }

    const months =
      getAvailableMonths();

    nav.innerHTML =
      months
        .map(
          (m) => `
            <button
              type="button"
              class="sidebar__month${
                m.key ===
                selectedMonth
                  ? " sidebar__month--active"
                  : ""
              }"
              data-month="${m.key}"
            >
              ${escapeHtml(
                m.label
              )}
            </button>
          `
        )
        .join("");

    nav
      .querySelectorAll(
        ".sidebar__month"
      )
      .forEach((btn) => {
        btn.addEventListener(
          "click",
          () => {
            selectedMonth =
              btn.dataset.month;

            save();

            renderAll();
          }
        );
      });
  }

  // =========================================================
  // SIDEBAR
  // =========================================================

  function openSidebar() {
    document.body.classList.remove(
      "sidebar-closed"
    );

    const toggle =
      $("sidebarToggle");

    if (toggle) {
      toggle.setAttribute(
        "aria-expanded",
        "true"
      );
    }
  }

  function closeSidebar() {
    document.body.classList.add(
      "sidebar-closed"
    );

    const toggle =
      $("sidebarToggle");

    if (toggle) {
      toggle.setAttribute(
        "aria-expanded",
        "false"
      );
    }
  }

  function toggleSidebar() {
    if (
      document.body.classList.contains(
        "sidebar-closed"
      )
    ) {
      openSidebar();
    } else {
      closeSidebar();
    }
  }

  // =========================================================
  // RENDER EVERYTHING
  // =========================================================

  function renderAll() {
    // Each section is rendered independently.
    // This prevents one section from stopping
    // the rest of the dashboard.

    try {
      renderHeader();
    } catch (err) {
      console.error(
        "Header render error:",
        err
      );
    }

    try {
      renderDashboard();
    } catch (err) {
      console.error(
        "Dashboard render error:",
        err
      );
    }

    try {
      renderCategoryOptions();
    } catch (err) {
      console.error(
        "Category render error:",
        err
      );
    }

    try {
      renderList();
    } catch (err) {
      console.error(
        "Transaction list render error:",
        err
      );
    }

    try {
      renderPie();
    } catch (err) {
      console.error(
        "Pie chart render error:",
        err
      );
    }

    try {
      renderBar();
    } catch (err) {
      console.error(
        "Bar chart render error:",
        err
      );
    }

    try {
      renderBudgets();
    } catch (err) {
      console.error(
        "Budget render error:",
        err
      );
    }

    try {
      renderSidebarMonths();
    } catch (err) {
      console.error(
        "Sidebar render error:",
        err
      );
    }
  }

  // =========================================================
  // EVENT LISTENERS
  // =========================================================

  function bindEvents() {
    const txForm =
      $("txForm");

    if (txForm) {
      txForm.addEventListener(
        "submit",
        handleSubmit
      );
    }

    const cancelEdit =
      $("cancelEdit");

    if (cancelEdit) {
      cancelEdit.addEventListener(
        "click",
        resetForm
      );
    }

    const exportBtn =
      $("exportBtn");

    if (exportBtn) {
      exportBtn.addEventListener(
        "click",
        exportPdf
      );
    }

    // Sidebar toggle
    const sidebarToggle =
      $("sidebarToggle");

    if (sidebarToggle) {
      sidebarToggle.addEventListener(
        "click",
        toggleSidebar
      );
    }

    // Edit / Delete buttons
    const txBody =
      $("txBody");

    if (txBody) {
      txBody.addEventListener(
        "click",
        (e) => {
          const editBtn =
            e.target.closest(
              "[data-edit]"
            );

          const delBtn =
            e.target.closest(
              "[data-delete]"
            );

          if (editBtn) {
            startEdit(
              editBtn.dataset.edit
            );
          }

          if (delBtn) {
            deleteTx(
              delBtn.dataset.delete
            );
          }
        }
      );
    }

    // Search
    const search =
      $("search");

    if (search) {
      search.addEventListener(
        "input",
        renderList
      );
    }

    // Budget input
    const budgetList =
      $("budgetList");

    if (budgetList) {
      budgetList.addEventListener(
        "input",
        (e) => {
          const input =
            e.target.closest(
              "[data-budget]"
            );

          if (!input) {
            return;
          }

          const value =
            parseFloat(
              input.value
            );

          if (
            Number.isFinite(
              value
            ) &&
            value > 0
          ) {
            budgets[
              input.dataset.budget
            ] = value;
          } else {
            delete budgets[
              input.dataset.budget
            ];
          }

          save();

          updateBudgetBar(
            input
          );
        }
      );
    }
  }

  // =========================================================
  // UPDATE BUDGET BAR
  // =========================================================

  function updateBudgetBar(
    input
  ) {
    const cat =
      input.dataset.budget;

    const row =
      input.closest(
        ".budget"
      );

    if (!row) {
      return;
    }

    const fill =
      row.querySelector(
        ".budget__fill"
      );

    const meta =
      row.querySelector(
        ".budget__meta"
      );

    if (!fill || !meta) {
      return;
    }

    const spent =
      getMonthTransactions()
        .filter(
          (t) =>
            t.type ===
              "expense" &&
            t.category ===
              cat
        )
        .reduce(
          (sum, t) =>
            sum +
            Number(
              t.amount || 0
            ),
          0
        );

    const budget =
      Number(
        budgets[cat]
      ) || 0;

    const ratio =
      budget > 0
        ? spent / budget
        : 0;

    fill.style.width =
      `${
        budget > 0
          ? Math.min(
              ratio * 100,
              100
            )
          : 0
      }%`;

    fill.classList.remove(
      "budget__fill--warn",
      "budget__fill--over"
    );

    if (
      budget > 0 &&
      ratio > 0.8
    ) {
      fill.classList.add(
        "budget__fill--over"
      );
    } else if (
      budget > 0 &&
      ratio > 0.6
    ) {
      fill.classList.add(
        "budget__fill--warn"
      );
    }

    meta.textContent =
      `${money(
        spent
      )} spent` +
      (
        budget > 0
          ? ` of ${money(
              budget
            )} · ${Math.round(
              ratio * 100
            )}%`
          : " · no budget set"
      );
  }

  // =========================================================
  // INITIALIZE APP
  // =========================================================

  transactions =
    load(
      TX_KEY,
      []
    );

  budgets =
    load(
      BUDGET_KEY,
      {}
    );

  selectedMonth =
    load(
      MONTH_KEY,
      null
    ) ||
    todayISO().slice(
      0,
      7
    );

  // Make sure selectedMonth is valid
  if (
    !/^\d{4}-\d{2}$/.test(
      selectedMonth
    )
  ) {
    selectedMonth =
      todayISO().slice(
        0,
        7
      );
  }

  // Start application
  bindEvents();

  renderAll();

})();
