# FinTrack Dashboard

A clean, minimal expense tracker built with plain HTML, CSS, and JavaScript.

## Features

- Track income and expenses
- Filter transactions by type, category, date range, and search notes
- Visual analytics with pie and bar charts (Chart.js)
- Set monthly budgets per category with progress bars
- Export transactions to CSV
- All data saved locally in your browser (persists across sessions)

## Getting Started

Open `index.html` directly in your browser, or run a local server:

```sh
npm install
npm run dev
```

Then open http://localhost:5173

## Tech Stack

- HTML5, CSS3, Vanilla JavaScript
- Chart.js for analytics
- LocalStorage for data persistence

## Data Persistence

All transactions and budgets are stored in your browser's LocalStorage. Your data stays on your device and will be available even if you reopen the app after months.
