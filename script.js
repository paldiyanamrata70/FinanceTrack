/* FinTrack - Vanilla JS expense tracker */

(function () {
  "use strict";


  /* =========================================================
     STORAGE
     ========================================================= */

  const TX_KEY = "fintrack.transactions";
  const BUDGET_KEY = "fintrack.budgets";
  const MONTH_KEY = "fintrack.selectedMonth";


  let transactions = load(TX_KEY, []);
  let budgets = load(BUDGET_KEY, {});


  /*
   * The application always starts on the current calendar month.
   *
   * Previous months are still saved and can be opened from
   * the sidebar.
   */
  let selectedMonth =
    todayISO().slice(0, 7);


  let pieChart = null;
  let barChart = null;


  /* =========================================================
     COLORS
     ========================================================= */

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


  /* =========================================================
     STORAGE HELPERS
     ========================================================= */

  function load(key, fallback) {
    try {
      const raw =
        localStorage.getItem(key);

      return raw
        ? JSON.parse(raw)
        : fallback;

    } catch (error) {

      console.warn(
        "FinTrack: could not read storage",
        error
      );

      return fallback;
    }
  }


  function save() {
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
  }


  /* =========================================================
     DOM
     ========================================================= */

  const $ = (id) =>
    document.getElementById(id);


  /* =========================================================
     CURRENCY
     ========================================================= */

  /*
   * Indian currency formatting.
   *
   * Example:
   * ₹100.00
   * ₹2,000.00
   * ₹1,00,000.00
   */
  const currency =
    new Intl.NumberFormat(
      "en-IN",
      {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }
    );


  function money(value) {
    const number =
      Number(value) || 0;

    return `₹${currency.format(number)}`;
  }


  /*
   * PDF currency.
   *
   * HTML entity &#8377; prevents
   * UTF-8 corruption of the rupee symbol.
   */
  function pdfMoney(value) {
    const number =
      Number(value) || 0;

    return `&#8377;${currency.format(number)}`;
  }


  /* =========================================================
     DATE HELPERS
     ========================================================= */

  function todayISO() {
    const now = new Date();

    const year =
      now.getFullYear();

    const month =
      String(
        now.getMonth() + 1
      ).padStart(2, "0");

    const day =
      String(
        now.getDate()
      ).padStart(2, "0");

    return `${year}-${month}-${day}`;
  }


  function monthKey(date) {
    return (date || "").slice(0, 7);
  }


  function monthLabel(key) {
    const [year, month] =
      key.split("-").map(Number);

    return new Date(
      year,
      month - 1,
      1
    ).toLocaleDateString(
      "en-US",
      {
        month: "long",
        year: "numeric",
      }
    );
  }


  function formatDate(iso) {
    const date =
      new Date(
        `${iso}T00:00:00`
      );

    if (
      Number.isNaN(
        date.getTime()
      )
    ) {
      return iso || "—";
    }

    return date.toLocaleDateString(
      "en-US",
      {
        month: "short",
        day: "2-digit",
        year: "numeric",
      }
    );
  }


  /* =========================================================
     SECURITY / HTML
     ========================================================= */

  function escapeHtml(value) {
    return String(value).replace(
      /[&<>"']/g,
      (character) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      }[character])
    );
  }


  function uid() {
    return (
      Date.now().toString(36) +
      Math.random()
        .toString(36)
        .slice(2, 7)
    );
  }


  /* =========================================================
     MONTHLY DATA
     ========================================================= */

  /*
   * This is the most important monthly function.
   *
   * Every transaction belongs to:
   *
   * YYYY-MM
   *
   * based on its actual transaction date.
   *
   * August:
   * 2026-08
   *
   * September:
   * 2026-09
   */
  function getMonthTransactions() {

    return transactions.filter(
      (transaction) =>
        monthKey(
          transaction.date
        ) === selectedMonth
    );
  }


  function categories() {
    return [
      ...new Set(
        transactions
          .map(
            (transaction) =>
              transaction.category
          )
          .filter(Boolean)
      ),
    ].sort(
      (a, b) =>
        a.localeCompare(b)
    );
  }


  function expenseCategories() {
    return [
      ...new Set(
        transactions
          .filter(
            (transaction) =>
              transaction.type ===
              "expense"
          )
          .map(
            (transaction) =>
              transaction.category
          )
          .filter(Boolean)
      ),
    ].sort(
      (a, b) =>
        a.localeCompare(b)
    );
  }


  /* =========================================================
     HEADER
     ========================================================= */

  function renderHeader() {

    $("currentMonth")
      .textContent =
      monthLabel(
        selectedMonth
      );
  }


  /* =========================================================
     DASHBOARD
     ========================================================= */

  function renderDashboard() {

    const monthTransactions =
      getMonthTransactions();


    const income =
      monthTransactions
        .filter(
          (transaction) =>
            transaction.type ===
            "income"
        )
        .reduce(
          (sum, transaction) =>
            sum +
            Number(
              transaction.amount
            ),

          0
        );


    const expense =
      monthTransactions
        .filter(
          (transaction) =>
            transaction.type ===
            "expense"
        )
        .reduce(
          (sum, transaction) =>
            sum +
            Number(
              transaction.amount
            ),

          0
        );


    $("totalIncome")
      .textContent =
      money(income);


    $("totalExpense")
      .textContent =
      money(expense);
  }


  /* =========================================================
     FORM
     ========================================================= */

  function resetForm() {

    $("txForm").reset();

    $("txId").value = "";

    $("type").value =
      "expense";


    /*
     * Always use today's real date.
     *
     * No hard-coded 2026-08-16.
     */
    $("date").value =
      todayISO();


    $("formTitle")
      .textContent =
      "Add Transaction";


    $("submitBtn")
      .textContent =
      "Add Transaction";


    $("cancelEdit")
      .classList.add(
        "hidden"
      );


    hideError();
  }


  function showError(message) {

    const element =
      $("formError");

    element.textContent =
      message;

    element.classList.remove(
      "hidden"
    );
  }


  function hideError() {

    $("formError")
      .classList.add(
        "hidden"
      );
  }


  function handleSubmit(event) {

    event.preventDefault();


    const amount =
      parseFloat(
        $("amount").value
      );


    const category =
      $("category")
        .value
        .trim();


    const date =
      $("date").value;


    const type =
      $("type").value;


    const note =
      $("note")
        .value
        .trim();


    if (
      !Number.isFinite(
        amount
      ) ||
      amount <= 0
    ) {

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


    const payload = {

      type,

      amount:
        Math.round(
          amount * 100
        ) / 100,

      category,

      date,

      note,
    };


    const editingId =
      $("txId").value;


    if (editingId) {

      /*
       * EDIT EXISTING TRANSACTION
       */

      transactions =
        transactions.map(
          (transaction) =>
            transaction.id ===
            editingId
              ? {
                  ...transaction,
                  ...payload,
                }
              : transaction
        );

    } else {

      /*
       * ADD NEW TRANSACTION
       */

      transactions.push({
        id: uid(),
        ...payload,
      });
    }


    /*
     * IMPORTANT:
     *
     * The selected month follows the
     * actual transaction date.
     *
     * Example:
     *
     * If the user chooses:
     * September 1, 2026
     *
     * it goes into:
     * 2026-09
     *
     * and NOT August.
     */
    selectedMonth =
      monthKey(date);


    save();

    resetForm();

    renderAll();
  }


  /* =========================================================
     EDIT
     ========================================================= */

  function startEdit(id) {

    const transaction =
      transactions.find(
        (item) =>
          item.id === id
      );


    if (!transaction) {
      return;
    }


    /*
     * Open the month containing
     * the transaction being edited.
     */
    selectedMonth =
      monthKey(
        transaction.date
      );


    $("txId").value =
      transaction.id;


    $("type").value =
      transaction.type;


    $("amount").value =
      transaction.amount;


    $("category").value =
      transaction.category;


    $("date").value =
      transaction.date;


    $("note").value =
      transaction.note || "";


    $("formTitle")
      .textContent =
      "Edit Transaction";


    $("submitBtn")
      .textContent =
      "Save Changes";


    $("cancelEdit")
      .classList.remove(
        "hidden"
      );


    hideError();


    renderAll();


    $("txForm")
      .scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
  }


  /* =========================================================
     DELETE
     ========================================================= */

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
        (transaction) =>
          transaction.id !== id
      );


    if (
      $("txId").value === id
    ) {
      resetForm();
    }


    save();

    renderAll();
  }


  /* =========================================================
     CATEGORY OPTIONS
     ========================================================= */

  function renderCategoryOptions() {

    $("categoryList")
      .innerHTML =
      categories()
        .map(
          (category) =>
            `<option value="${escapeHtml(
              category
            )}"></option>`
        )
        .join("");
  }


  /* =========================================================
     TRANSACTION LIST
     ========================================================= */

  function renderList() {

    const rows =
      getMonthTransactions()
        .slice()
        .sort(
          (a, b) => {

            if (
              a.date < b.date
            ) {
              return 1;
            }

            if (
              a.date > b.date
            ) {
              return -1;
            }

            return 0;
          }
        );


    const body =
      $("txBody");


    body.innerHTML =
      rows
        .map(
          (transaction) => {

            const isIncome =
              transaction.type ===
              "income";


            const sign =
              isIncome
                ? "+"
                : "-";


            const note =
              transaction.note
                ? escapeHtml(
                    transaction.note
                  )
                : "—";


            return `
              <tr>

                <td>
                  ${escapeHtml(
                    formatDate(
                      transaction.date
                    )
                  )}
                </td>

                <td>
                  <span class="pill">
                    ${escapeHtml(
                      transaction.category
                    )}
                  </span>
                </td>

                <td>
                  ${note}
                </td>

                <td
                  class="ta-right amount--${transaction.type}"
                >
                  ${sign}${money(
                    transaction.amount
                  )}
                </td>

                <td>

                  <div class="row-actions">

                    <button
                      type="button"
                      class="btn btn--icon"
                      data-edit="${escapeHtml(
                        transaction.id
                      )}"
                    >
                      Edit
                    </button>

                    <button
                      type="button"
                      class="btn btn--icon btn--danger"
                      data-delete="${escapeHtml(
                        transaction.id
                      )}"
                    >
                      Delete
                    </button>

                  </div>

                </td>

              </tr>
            `;
          }
        )
        .join("");


    $("txEmpty")
      .classList.toggle(
        "hidden",
        rows.length > 0
      );
  }


  /* =========================================================
     PIE CHART
     ========================================================= */

  function renderPie() {

    const totals = {};


    getMonthTransactions()
      .filter(
        (transaction) =>
          transaction.type ===
          "expense"
      )
      .forEach(
        (transaction) => {

          totals[
            transaction.category
          ] =
            (
              totals[
                transaction.category
              ] || 0
            ) +
            Number(
              transaction.amount
            );
        }
      );


    const labels =
      Object.keys(totals);


    const data =
      labels.map(
        (label) =>
          totals[label]
      );


    const fallback =
      $("pieFallback");


    if (fallback) {

      fallback.classList.toggle(
        "hidden",
        labels.length > 0
      );
    }


    if (!labels.length) {

      if (pieChart) {

        pieChart.destroy();

        pieChart = null;
      }

      return;
    }


    if (pieChart) {
      pieChart.destroy();
    }


    pieChart =
      new Chart(
        $("pieChart"),
        {

          type: "pie",

          data: {

            labels,

            datasets: [
              {
                data,

                backgroundColor:
                  labels.map(
                    (_, index) =>
                      PASTELS[
                        index %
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

                position:
                  "bottom",

                labels: {

                  usePointStyle:
                    true,

                  boxWidth: 8,
                },
              },
            },
          },
        }
      );
  }


  /* =========================================================
     LAST SIX MONTHS
     ========================================================= */

  function lastSixMonths() {

    const months = [];

    const current =
      new Date();


    current.setDate(1);

    current.setHours(
      0,
      0,
      0,
      0
    );


    for (
      let i = 5;
      i >= 0;
      i--
    ) {

      const date =
        new Date(
          current.getFullYear(),
          current.getMonth() - i,
          1
        );


      const key =
        `${date.getFullYear()}-${String(
          date.getMonth() + 1
        ).padStart(2, "0")}`;


      months.push({

        key,

        label:
          date.toLocaleDateString(
            "en-US",
            {
              month: "short",
              year: "2-digit",
            }
          ),
      });
    }


    return months;
  }


  /* =========================================================
     BAR CHART
     ========================================================= */

  function renderBar() {

    const months =
      lastSixMonths();


    function sum(
      month,
      type
    ) {

      return transactions
        .filter(
          (transaction) =>
            transaction.type ===
              type &&
            monthKey(
              transaction.date
            ) === month
        )
        .reduce(
          (total, transaction) =>
            total +
            Number(
              transaction.amount
            ),

          0
        );
    }


    const incomeData =
      months.map(
        (month) =>
          sum(
            month.key,
            "income"
          )
      );


    const expenseData =
      months.map(
        (month) =>
          sum(
            month.key,
            "expense"
          )
      );


    const hasData =
      incomeData.some(
        (value) =>
          value > 0
      ) ||
      expenseData.some(
        (value) =>
          value > 0
      );


    const fallback =
      $("barFallback");


    if (fallback) {

      fallback.classList.toggle(
        "hidden",
        hasData
      );
    }


    if (!hasData) {

      if (barChart) {

        barChart.destroy();

        barChart = null;
      }

      return;
    }


    if (barChart) {
      barChart.destroy();
    }


    barChart =
      new Chart(
        $("barChart"),
        {

          type: "bar",

          data: {

            labels:
              months.map(
                (month) =>
                  month.label
              ),

            datasets: [

              {
                label:
                  "Income",

                data:
                  incomeData,

                backgroundColor:
                  "#B5EAD7",

                borderRadius: 6,
              },

              {
                label:
                  "Expense",

                data:
                  expenseData,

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

                position:
                  "bottom",

                labels: {

                  usePointStyle:
                    true,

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

                beginAtZero:
                  true,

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


  /* =========================================================
     BUDGETS
     ========================================================= */

  function renderBudgets() {

    const categories =
      expenseCategories();


    const list =
      $("budgetList");


    $("budgetEmpty")
      .classList.toggle(
        "hidden",
        categories.length > 0
      );


    list.innerHTML =
      categories
        .map(
          (category) => {

            const spent =
              getMonthTransactions()
                .filter(
                  (transaction) =>
                    transaction.type ===
                      "expense" &&
                    transaction.category ===
                      category
                )
                .reduce(
                  (
                    total,
                    transaction
                  ) =>
                    total +
                    Number(
                      transaction.amount
                    ),

                  0
                );


            const budget =
              Number(
                budgets[category]
              ) || 0;


            const ratio =
              budget > 0
                ? spent / budget
                : 0;


            const percentage =
              Math.min(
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


            const meta =
              budget > 0

                ? `${money(
                    spent
                  )} spent of ${money(
                    budget
                  )} - ${Math.round(
                    ratio * 100
                  )}%`

                : `${money(
                    spent
                  )} spent - no budget set`;


            return `

              <div class="budget">

                <div>

                  <p class="budget__name">
                    ${escapeHtml(
                      category
                    )}
                  </p>

                  <p class="budget__meta">
                    ${escapeHtml(
                      meta
                    )}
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
                    category
                  )}"
                />


                <div class="budget__bar">

                  <div
                    class="budget__fill ${fillClass}"
                    style="width:${
                      budget > 0
                        ? percentage
                        : 0
                    }%"
                  ></div>

                </div>

              </div>
            `;
          }
        )
        .join("");
  }


  /* =========================================================
     PDF EXPORT
     ========================================================= */

  function exportPdf() {

    const monthTransactions =
      getMonthTransactions();


    if (
      !monthTransactions.length
    ) {

      alert(
        `No transactions found for ${monthLabel(
          selectedMonth
        )}.`
      );

      return;
    }


    const rows =
      monthTransactions
        .slice()
        .sort(
          (a, b) => {

            if (
              a.date < b.date
            ) {
              return 1;
            }

            if (
              a.date > b.date
            ) {
              return -1;
            }

            return 0;
          }
        );


    const income =
      monthTransactions
        .filter(
          (transaction) =>
            transaction.type ===
            "income"
        )
        .reduce(
          (sum, transaction) =>
            sum +
            Number(
              transaction.amount
            ),

          0
        );


    const expense =
      monthTransactions
        .filter(
          (transaction) =>
            transaction.type ===
            "expense"
        )
        .reduce(
          (sum, transaction) =>
            sum +
            Number(
              transaction.amount
            ),

          0
        );


    /*
     * Keep the report format.
     *
     * The important difference is that
     * ONLY selectedMonth is exported.
     */

    const generated =
      escapeHtml(
        new Date()
          .toLocaleString(
            "en-US"
          )
      );


    const html =
      `<!DOCTYPE html>

<html lang="en">

<head>

  <meta charset="UTF-8" />

  <meta
    http-equiv="Content-Type"
    content="text/html; charset=UTF-8"
  />

  <meta
    name="viewport"
    content="width=device-width, initial-scale=1.0"
  />

  <title>
    FinTrack Transactions - ${escapeHtml(
      monthLabel(
        selectedMonth
      )
    )}
  </title>


  <style>

    * {
      box-sizing: border-box;
    }


    @page {
      margin: 0;
      size: auto;
    }


    html,
    body {
      margin: 0;
      padding: 0;
    }


    body {

      font-family:
        "Poppins",
        system-ui,
        -apple-system,
        BlinkMacSystemFont,
        "Segoe UI",
        sans-serif;

      padding:
        24px 38px;

      color: #222;

      background: #fff;
    }


    h1 {

      font-size: 18px;

      margin:
        0 0 14px;

      font-weight: 600;
    }


    .generated {

      color: #666;

      font-size: 13px;

      margin:
        0 0 20px;
    }


    .summary {

      display: flex;

      gap: 18px;

      margin-bottom: 20px;
    }


    .summary-card {

      flex: 1;

      padding:
        14px 16px;

      border-radius: 10px;

      background: #f8f9fa;
    }


    .summary-label {

      display: block;

      font-size: 13px;

      font-weight: 600;

      color: #666;

      margin-bottom: 4px;
    }


    .summary-value {

      display: block;

      font-size: 17px;

      font-weight: 500;
    }


    .income {
      color: #2f8f6b;
    }


    .expense {
      color: #d05050;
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
        1px solid #d9d9d9;

      padding:
        9px 12px;

      text-align: left;
    }


    th {

      background: #f4f4f4;

      font-weight: 600;
    }


    td {
      background: #fff;
    }


    .amount {

      text-align: right;

      white-space: nowrap;
    }


    @media print {

      body {

        padding:
          24px 38px;
      }
    }

  </style>

</head>


<body>


  <h1>
    FinTrack Transactions
  </h1>


  <p class="generated">

    Generated on ${generated}

    &middot;

    Total records:
    ${rows.length}

  </p>


  <div class="summary">


    <div class="summary-card">

      <span class="summary-label">
        Total Income
      </span>

      <span class="summary-value income">
        ${pdfMoney(
          income
        )}
      </span>

    </div>


    <div class="summary-card">

      <span class="summary-label">
        Total Expense
      </span>

      <span class="summary-value expense">
        ${pdfMoney(
          expense
        )}
      </span>

    </div>


  </div>


  <table>

    <thead>

      <tr>

        <th>
          Date
        </th>

        <th>
          Category
        </th>

        <th>
          Note
        </th>

        <th class="amount">
          Amount
        </th>

      </tr>

    </thead>


    <tbody>

      ${rows
        .map(
          (transaction) => {

            const income =
              transaction.type ===
              "income";


            const sign =
              income
                ? "+"
                : "-";


            const className =
              income
                ? "income"
                : "expense";


            const note =
              transaction.note
                ? escapeHtml(
                    transaction.note
                  )
                : "&mdash;";


            return `

              <tr>

                <td>
                  ${escapeHtml(
                    formatDate(
                      transaction.date
                    )
                  )}
                </td>

                <td>
                  ${escapeHtml(
                    transaction.category
                  )}
                </td>

                <td>
                  ${note}
                </td>

                <td
                  class="amount ${className}"
                >
                  ${sign}${pdfMoney(
                    transaction.amount
                  )}
                </td>

              </tr>

            `;
          }
        )
        .join("")}

    </tbody>

  </table>


  <script>

    window.onload =
      function () {

        window.print();

      };

  <\/script>


</body>

</html>`;


    const blob =
      new Blob(
        [html],
        {
          type:
            "text/html;charset=UTF-8",
        }
      );


    const url =
      URL.createObjectURL(
        blob
      );


    const popup =
      window.open(
        url,
        "_blank"
      );


    if (!popup) {

      alert(
        "Please allow pop-ups for FinTrack to open the monthly report."
      );

    }


    setTimeout(
      () => {

        URL.revokeObjectURL(
          url
        );

      },
      5000
    );
  }


  /* =========================================================
     MONTH SIDEBAR
     ========================================================= */

  /*
   * Creates the monthly archive.
   *
   * It includes:
   *
   * - Current month
   * - Months with saved transactions
   *
   * Maximum:
   * 6 months
   *
   * Example:
   *
   * August 2026
   * July 2026
   * June 2026
   * May 2026
   * April 2026
   * March 2026
   */

  function getAvailableMonths() {

    const monthSet =
      new Set();


    /*
     * Add all months that
     * actually contain data.
     */

    transactions
      .map(
        (transaction) =>
          monthKey(
            transaction.date
          )
      )
      .filter(Boolean)
      .forEach(
        (month) =>
          monthSet.add(month)
      );


    /*
     * Always create the current
     * calendar month.
     *
     * This means September automatically
     * appears when September starts.
     */

    monthSet.add(
      todayISO().slice(0, 7)
    );


    return [
      ...monthSet,
    ]

      .map(
        (key) => {

          const [year, month] =
            key
              .split("-")
              .map(Number);


          const date =
            new Date(
              year,
              month - 1,
              1
            );


          return {

            key,

            label:
              date.toLocaleDateString(
                "en-US",
                {
                  month:
                    "long",

                  year:
                    "numeric",
                }
              ),

            timestamp:
              date.getTime(),
          };
        }
      )

      .sort(
        (a, b) =>
          b.timestamp -
          a.timestamp
      )

      .slice(0, 6);
  }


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
          (month) => `

            <button
              type="button"
              class="sidebar__month${
                month.key ===
                selectedMonth
                  ? " sidebar__month--active"
                  : ""
              }"
              data-month="${month.key}"
            >
              ${escapeHtml(
                month.label
              )}
            </button>

          `
        )
        .join("");


    nav
      .querySelectorAll(
        ".sidebar__month"
      )
      .forEach(
        (button) => {

          button.addEventListener(
            "click",
            () => {

              selectedMonth =
                button.dataset.month;


              save();


              resetForm();


              renderAll();


              /*
               * Close mobile sidebar
               * after selecting a month.
               */

              closeSidebar();
            }
          );

        }
      );
  }


  /* =========================================================
     SIDEBAR TOGGLE
     ========================================================= */

  function openSidebar() {

    document.body
      .classList.add(
        "sidebar-open"
      );


    $("sidebarToggle")
      .setAttribute(
        "aria-expanded",
        "true"
      );
  }


  function closeSidebar() {

    document.body
      .classList.remove(
        "sidebar-open"
      );


    $("sidebarToggle")
      .setAttribute(
        "aria-expanded",
        "false"
      );
  }


  function toggleSidebar() {

    const open =
      document.body
        .classList.contains(
          "sidebar-open"
        );


    if (open) {
      closeSidebar();
    } else {
      openSidebar();
    }
  }


  /* =========================================================
     RENDER EVERYTHING
     ========================================================= */

  function renderAll() {

    renderHeader();

    renderDashboard();

    renderCategoryOptions();

    renderList();

    renderPie();

    renderBar();

    renderBudgets();

    renderSidebarMonths();
  }


  /* =========================================================
     EVENT BINDINGS
     ========================================================= */

  function bindEvents() {

    /*
     * Transaction form
     */

    $("txForm")
      .addEventListener(
        "submit",
        handleSubmit
      );


    /*
     * Cancel edit
     */

    $("cancelEdit")
      .addEventListener(
        "click",
        resetForm
      );


    /*
     * PDF
     */

    $("exportBtn")
      .addEventListener(
        "click",
        exportPdf
      );


    /*
     * Edit / Delete
     */

    $("txBody")
      .addEventListener(
        "click",
        (event) => {

          const editButton =
            event.target.closest(
              "[data-edit]"
            );


          const deleteButton =
            event.target.closest(
              "[data-delete]"
            );


          if (editButton) {

            startEdit(
              editButton.dataset.edit
            );
          }


          if (deleteButton) {

            deleteTx(
              deleteButton.dataset.delete
            );
          }

        }
      );


    /*
     * Budget inputs
     */

    $("budgetList")
      .addEventListener(
        "input",
        (event) => {

          const input =
            event.target.closest(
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


    /*
     * Sidebar toggle
     */

    $("sidebarToggle")
      .addEventListener(
        "click",
        toggleSidebar
      );


    /*
     * Clicking outside the sidebar
     * on mobile closes it.
     */

    document.addEventListener(
      "click",
      (event) => {

        if (
          window.innerWidth > 700
        ) {
          return;
        }


        const sidebar =
          $("sidebar");


        const toggle =
          $("sidebarToggle");


        if (
          document.body.classList
            .contains(
              "sidebar-open"
            ) &&
          !sidebar.contains(
            event.target
          ) &&
          !toggle.contains(
            event.target
          )
        ) {

          closeSidebar();
        }
      }
    );


    /*
     * Escape key closes mobile sidebar.
     */

    document.addEventListener(
      "keydown",
      (event) => {

        if (
          event.key ===
          "Escape"
        ) {

          closeSidebar();
        }
      }
    );
  }


  /* =========================================================
     BUDGET BAR UPDATE
     ========================================================= */

  function updateBudgetBar(
    input
  ) {

    const category =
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


    const spent =
      getMonthTransactions()
        .filter(
          (transaction) =>
            transaction.type ===
              "expense" &&
            transaction.category ===
              category
        )
        .reduce(
          (sum, transaction) =>
            sum +
            Number(
              transaction.amount
            ),

          0
        );


    const budget =
      Number(
        budgets[category]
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
      budget > 0

        ? `${money(
            spent
          )} spent of ${money(
            budget
          )} - ${Math.round(
            ratio * 100
          )}%`

        : `${money(
            spent
          )} spent - no budget set`;
  }


  /* =========================================================
     START APP
     ========================================================= */

  resetForm();

  bindEvents();

  renderAll();

})();