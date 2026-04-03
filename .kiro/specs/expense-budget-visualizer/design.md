# Design Document: Expense & Budget Visualizer

## Overview

The Expense & Budget Visualizer is a single-page, client-side web application built with plain HTML, CSS, and Vanilla JavaScript. It lets users record income and expense transactions, view a running balance summary, browse a reverse-chronological transaction history, and see a category-breakdown chart — all without a backend or user account. Data is persisted automatically in the browser's Local Storage.

The application is delivered as a single `index.html` file that references one CSS file (`css/styles.css`) and one JavaScript file (`js/app.js`).

---

## Architecture

The app follows a simple **Model → View → Controller** pattern implemented entirely in `js/app.js`:

```
┌─────────────────────────────────────────────────────┐
│                     index.html                      │
│  (static markup: form, summary, list, chart canvas) │
└────────────────────┬────────────────────────────────┘
                     │ DOM events
                     ▼
┌─────────────────────────────────────────────────────┐
│                    js/app.js                        │
│                                                     │
│  ┌──────────┐   ┌──────────────┐   ┌─────────────┐ │
│  │  Storage │   │  Controller  │   │    View     │ │
│  │  (CRUD   │◄──│  (event      │──►│  (render    │ │
│  │  Local   │   │   handlers,  │   │   DOM,      │ │
│  │  Storage)│   │   validation)│   │   chart)    │ │
│  └──────────┘   └──────────────┘   └─────────────┘ │
└─────────────────────────────────────────────────────┘
```

- **Storage layer** — thin wrapper around `localStorage` (serialize/deserialize JSON).
- **Controller layer** — handles form submission, delete clicks, clear-all, and page load; calls Storage and then View.
- **View layer** — pure render functions that read the in-memory transaction array and update the DOM and chart canvas.

No build step, no bundler, no framework. The browser loads the files directly.

---

## Components and Interfaces

### HTML Structure (`index.html`)

| Section | Element | Purpose |
|---|---|---|
| Summary bar | `#summary` | Displays Balance, Total Income, Total Expenses |
| Add-transaction form | `#transaction-form` | Fields: amount, type, category, description, date |
| Validation messages | `.error-msg` spans | Inline field-level validation feedback |
| Transaction list | `#transaction-list` | `<ul>` rendered by JS |
| Chart area | `#chart-canvas` (`<canvas>`) | Category pie/doughnut chart |
| Clear-all button | `#clear-all-btn` | Triggers confirmation then wipes data |

### JavaScript Modules (within `js/app.js`)

#### Storage

```js
storage.load()          // → Transaction[]  (reads + parses localStorage)
storage.save(txns)      // → void           (serializes + writes localStorage)
storage.clear()         // → void           (removes key from localStorage)
```

#### Controller (event-driven)

| Event | Handler | Side-effects |
|---|---|---|
| `DOMContentLoaded` | `init()` | load from storage, render all |
| form `submit` | `handleAdd(e)` | validate → create tx → save → render |
| list `click` (delete btn) | `handleDelete(e)` | remove tx → save → render |
| clear-all `click` | `handleClearAll()` | confirm → clear storage → render |

#### View (render functions)

```js
renderSummary(txns)       // updates #summary totals
renderList(txns)          // rebuilds #transaction-list
renderChart(txns)         // redraws canvas chart
renderAll(txns)           // calls all three above
```

### Chart

The chart is drawn on a `<canvas>` element using the **Canvas 2D API** — no external charting library. It renders a doughnut chart where each arc represents one expense category's share of total spending. Labels and percentages are drawn as text on the canvas.

---

## Data Models

### Transaction

```js
/**
 * @typedef {Object} Transaction
 * @property {string} id          - UUID (crypto.randomUUID or Date.now fallback)
 * @property {'income'|'expense'} type
 * @property {number} amount      - Positive number (stored as-is, sign applied by type)
 * @property {string} category    - e.g. "Food", "Transport", "Entertainment", "Other"
 * @property {string} description - Free-text label
 * @property {string} date        - ISO 8601 date string (YYYY-MM-DD)
 */
```

### Local Storage Schema

```
Key:   "expense_visualizer_transactions"
Value: JSON.stringify(Transaction[])
```

A single key holds the full array. On parse failure the app falls back to `[]` and logs the error.

### In-Memory State

The app holds one mutable variable:

```js
let transactions = []; // Transaction[]
```

All renders derive their data from this array. No other global state is needed.

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*


### Property 1: Balance calculation correctness

*For any* list of transactions, the displayed balance must equal the sum of all income amounts minus the sum of all expense amounts. This holds after every add, delete, and on initial load — including the edge case of an empty list where the balance must be zero.

**Validates: Requirements 1.2, 2.1, 2.2, 2.3**

---

### Property 2: Invalid amount rejection

*For any* amount value that is non-numeric, zero, or negative, submitting the form must be rejected and the transaction list must remain unchanged.

**Validates: Requirements 1.4**

---

### Property 3: Missing field validation

*For any* form submission where one or more required fields (amount, type, category, description, date) are empty, the system must reject the submission and the transaction list must remain unchanged.

**Validates: Requirements 1.3**

---

### Property 4: Form reset after successful submission

*For any* valid transaction submission, after the transaction is added the form fields must be cleared and returned to their default state.

**Validates: Requirements 1.5**

---

### Property 5: Transaction list reverse-chronological ordering

*For any* list of transactions with varying dates, the rendered transaction list must display them in reverse-chronological order (most recent date first).

**Validates: Requirements 3.1, 3.2**

---

### Property 6: Transaction list rendering completeness

*For any* non-empty transaction list, every rendered list item must display the transaction's description, category, amount, type, and date, and must include a delete control.

**Validates: Requirements 3.4, 4.1**

---

### Property 7: Delete round-trip restores state

*For any* transaction that is added to the list and then deleted, the resulting transaction list and Local Storage state must be identical to the state before the transaction was added.

**Validates: Requirements 4.2, 4.3**

---

### Property 8: Chart data correctness

*For any* set of expense transactions, the chart data must group amounts by category such that each category's total equals the sum of all expense amounts in that category, and each category's percentage equals its total divided by the grand total of all expenses.

**Validates: Requirements 5.1, 5.2, 5.4**

---

### Property 9: Storage serialization round-trip

*For any* list of transactions saved to Local Storage, loading the app and reading from Local Storage must produce a transaction list that is deeply equal to the saved list.

**Validates: Requirements 6.1, 6.2**

---

### Property 10: Clear-all resets to empty state

*For any* non-empty transaction list, when the user confirms the clear-all action, the transaction list must be empty, the balance must be zero, and Local Storage must contain no transaction data.

**Validates: Requirements 7.3**

---

### Property 11: Cancel clear-all is a no-op

*For any* transaction list, when the user cancels the clear-all confirmation, the transaction list, balance, chart, and Local Storage must remain completely unchanged.

**Validates: Requirements 7.4**

---

## Error Handling

| Scenario | Handling |
|---|---|
| Local Storage parse failure | Catch JSON.parse error, log descriptive message to console, initialise with `[]` |
| Local Storage write failure (quota exceeded) | Catch `setItem` error, log to console, show user-facing toast/alert |
| Form submitted with invalid data | Inline validation messages per field; submission blocked |
| `crypto.randomUUID` unavailable | Fall back to `Date.now() + Math.random()` for ID generation |
| No expense transactions for chart | Render placeholder text in canvas area instead of chart |
| Empty transaction list | Render "No transactions yet" message in list area |

---

## Testing Strategy

### Dual Testing Approach

Both unit tests and property-based tests are required. They are complementary:

- **Unit tests** cover specific examples, edge cases, and integration points.
- **Property-based tests** verify universal correctness across randomly generated inputs.

### Unit Tests (specific examples and edge cases)

Focus areas:

- Form renders with all required fields present (Req 1.1)
- Empty transaction list shows zero balance and "no transactions" message (Req 2.3, 3.3)
- Chart area shows placeholder when no expense transactions exist (Req 5.3)
- App initialises with empty state when Local Storage is empty (Req 6.3)
- App initialises with empty state and logs error when Local Storage contains invalid JSON (Req 6.4)
- Clear-all button is present in the DOM (Req 7.1)
- Confirmation prompt is shown before clearing data (Req 7.2)

### Property-Based Tests

**Library**: [fast-check](https://github.com/dubzzz/fast-check) (JavaScript, no build step required via CDN or npm)

**Configuration**: Each property test must run a minimum of **100 iterations**.

**Tag format**: `// Feature: expense-budget-visualizer, Property {N}: {property_text}`

| Property | Test description |
|---|---|
| P1 | Generate random arrays of income/expense transactions; assert `balance === sumIncome - sumExpenses` |
| P2 | Generate non-positive and non-numeric amount strings; assert form validation rejects them |
| P3 | Generate form submissions with random subsets of missing fields; assert all are rejected |
| P4 | Generate valid transactions; submit; assert all form fields are empty/default afterwards |
| P5 | Generate transactions with random dates; assert rendered order is newest-first |
| P6 | Generate non-empty transaction arrays; assert each rendered item contains all required fields and a delete button |
| P7 | Generate a transaction list and a random transaction to add then delete; assert list equals original |
| P8 | Generate expense transactions across random categories; assert chart totals match manual grouping |
| P9 | Generate transaction arrays; save to storage; reload; assert deep equality |
| P10 | Generate non-empty transaction lists; confirm clear-all; assert empty state in memory and storage |
| P11 | Generate non-empty transaction lists; cancel clear-all; assert state is unchanged |

Each property-based test must be tagged with a comment referencing the design property it validates, e.g.:

```js
// Feature: expense-budget-visualizer, Property 1: Balance calculation correctness
fc.assert(fc.property(transactionArrayArbitrary, (txns) => {
  const { balance, income, expenses } = computeSummary(txns);
  return balance === income - expenses;
}), { numRuns: 100 });
```
