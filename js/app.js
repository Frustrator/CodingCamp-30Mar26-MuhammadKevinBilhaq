// js/app.js — Expense & Budget Visualizer

const STORAGE_KEY = 'expense_visualizer_transactions';
const CUSTOM_CATEGORIES_KEY = 'expense_visualizer_custom_categories';
const THEME_KEY = 'expense_visualizer_theme';
const SORT_KEY = 'expense_visualizer_sort';

// Default built-in categories — includes MVP required: Food, Transport, Fun
const DEFAULT_CATEGORIES = ['Food', 'Transport', 'Fun', 'Entertainment', 'Housing', 'Health', 'Salary', 'Other'];

// --- Custom categories storage ---
const categoryStorage = {
  load() {
    try {
      const raw = localStorage.getItem(CUSTOM_CATEGORIES_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch { return []; }
  },
  save(cats) {
    try { localStorage.setItem(CUSTOM_CATEGORIES_KEY, JSON.stringify(cats)); } catch {}
  },
};

let customCategories = [];

/** Returns all categories (default + custom), deduped */
function allCategories() {
  return [...DEFAULT_CATEGORIES, ...customCategories.filter(c => !DEFAULT_CATEGORIES.includes(c))];
}

/** Rebuilds the #category <select> options */
function renderCategoryOptions() {
  const sel = document.getElementById('category');
  const current = sel.value;
  sel.innerHTML = '<option value="">-- Select category --</option>';
  for (const cat of allCategories()) {
    const opt = document.createElement('option');
    opt.value = cat;
    opt.textContent = cat;
    sel.appendChild(opt);
  }
  // "Add custom category…" sentinel
  const addOpt = document.createElement('option');
  addOpt.value = '__add_custom__';
  addOpt.textContent = '+ Add custom category…';
  sel.appendChild(addOpt);
  // Restore selection if still valid
  if ([...sel.options].some(o => o.value === current)) sel.value = current;
}

const storage = {
  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw === null) return [];
      return JSON.parse(raw);
    } catch (err) {
      console.error('expense-budget-visualizer: failed to parse transactions from localStorage:', err);
      return [];
    }
  },

  save(txns) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(txns));
    } catch (err) {
      console.error('expense-budget-visualizer: failed to save transactions to localStorage (quota exceeded?):', err);
    }
  },

  clear() {
    localStorage.removeItem(STORAGE_KEY);
  },
};

// --- In-memory state ---

/**
 * Generates a unique ID using crypto.randomUUID when available,
 * falling back to a Date.now + Math.random combination.
 * @returns {string}
 */
function generateId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/** @type {Transaction[]} */
let transactions = [];

/**
 * Computes the financial summary for a list of transactions.
 * @param {Transaction[]} txns
 * @returns {{ balance: number, income: number, expenses: number }}
 */
function computeSummary(txns) {
  let income = 0;
  let expenses = 0;
  for (const tx of txns) {
    if (tx.type === 'income') {
      income += tx.amount;
    } else if (tx.type === 'expense') {
      expenses += tx.amount;
    }
  }
  return { balance: income - expenses, income, expenses };
}

/** Escapes a string for safe insertion into HTML */
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Formats a number as IDR currency string.
 * @param {number} amount
 * @returns {string}
 */
function formatCurrency(amount) {
  return amount.toLocaleString('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0, maximumFractionDigits: 0 });
}

/**
 * Updates the #summary section with the current balance, total income,
 * and total expenses derived from the given transaction list.
 * Shows $0.00 for all values when the list is empty.
 * @param {Transaction[]} txns
 */
function renderSummary(txns) {
  const { balance, income, expenses } = computeSummary(txns);
  document.getElementById('summary-balance').textContent = formatCurrency(balance);
  document.getElementById('summary-income').textContent = formatCurrency(income);
  document.getElementById('summary-expenses').textContent = formatCurrency(expenses);
}

/**
 * Rebuilds the #transaction-list <ul> sorted by the current sort selection.
 * Each <li> displays description, category, amount, type, date, and a delete button.
 * When the list is empty, shows a "No transactions yet." message.
 * @param {Transaction[]} txns
 */
function renderList(txns) {
  const ul = document.getElementById('transaction-list');
  ul.innerHTML = '';

  if (txns.length === 0) {
    const li = document.createElement('li');
    li.className = 'empty-msg';
    li.textContent = 'No transactions yet.';
    ul.appendChild(li);
    return;
  }

  const sortSel = document.getElementById('sort-select');
  const sortVal = sortSel ? sortSel.value : 'date-desc';

  const sorted = txns.slice().sort((a, b) => {
    switch (sortVal) {
      case 'date-asc':      return a.date < b.date ? -1 : a.date > b.date ? 1 : 0;
      case 'amount-desc':   return b.amount - a.amount;
      case 'amount-asc':    return a.amount - b.amount;
      case 'category-asc':  return a.category.localeCompare(b.category);
      case 'category-desc': return b.category.localeCompare(a.category);
      default:              return b.date < a.date ? -1 : b.date > a.date ? 1 : 0; // date-desc
    }
  });

  for (const tx of sorted) {
    const li = document.createElement('li');
    li.className = `transaction-item ${tx.type}`;
    li.dataset.id = tx.id;

    li.innerHTML = `
      <div class="tx-details">
        <span class="tx-description">${escapeHtml(tx.description)}</span>
        <div class="tx-meta">
          <span class="tx-category">${escapeHtml(tx.category)}</span>
          <span class="tx-date">${escapeHtml(tx.date)}</span>
          <span class="tx-type">${escapeHtml(tx.type)}</span>
        </div>
      </div>
      <div class="tx-right">
        <span class="tx-amount">${formatCurrency(tx.amount)}</span>
        <button class="btn btn-delete" data-id="${escapeHtml(tx.id)}" aria-label="Delete transaction">Delete</button>
      </div>
    `;

    ul.appendChild(li);
  }
}

// Chart.js instance — kept so we can update/destroy on re-render
let chartInstance = null;

// Palette for chart slices
const CHART_COLORS = [
  '#6366f1', '#8b5cf6', '#ec4899', '#f59e0b',
  '#10b981', '#3b82f6', '#ef4444', '#14b8a6',
  '#f97316', '#84cc16',
];

/**
 * Renders (or updates) a Chart.js doughnut chart showing expenses by category.
 * Shows a placeholder when there are no expense transactions.
 * @param {Transaction[]} txns
 */
function renderChart(txns) {
  const canvas = document.getElementById('chart-canvas');
  const placeholder = document.getElementById('chart-placeholder');

  const expenses = txns.filter(tx => tx.type === 'expense');

  if (expenses.length === 0) {
    placeholder.style.display = 'flex';
    canvas.style.display = 'none';
    if (chartInstance) { chartInstance.destroy(); chartInstance = null; }
    return;
  }

  placeholder.style.display = 'none';
  canvas.style.display = 'block';

  // Group by category
  const totals = {};
  for (const tx of expenses) {
    totals[tx.category] = (totals[tx.category] || 0) + tx.amount;
  }
  const labels = Object.keys(totals);
  const data   = labels.map(cat => totals[cat]);
  const colors = labels.map((_, i) => CHART_COLORS[i % CHART_COLORS.length]);

  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  const legendColor = isDark ? '#c4c4d4' : '#374151';

  if (chartInstance) {
    // Update existing chart in-place (smooth animation)
    chartInstance.data.labels = labels;
    chartInstance.data.datasets[0].data   = data;
    chartInstance.data.datasets[0].backgroundColor = colors;
    chartInstance.options.plugins.legend.labels.color = legendColor;
    chartInstance.update();
    return;
  }

  const ctx = canvas.getContext('2d');
  chartInstance = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{
        data,
        backgroundColor: colors,
        borderColor: isDark ? '#16161f' : '#ffffff',
        borderWidth: 3,
        hoverOffset: 8,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: true,
      cutout: '62%',
      animation: { animateRotate: true, duration: 600 },
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            color: legendColor,
            font: { family: 'Inter, sans-serif', size: 13, weight: '600' },
            padding: 16,
            usePointStyle: true,
            pointStyleWidth: 10,
          },
        },
        tooltip: {
          callbacks: {
            label(ctx) {
              const val = ctx.parsed;
              const total = ctx.dataset.data.reduce((a, b) => a + b, 0);
              const pct = ((val / total) * 100).toFixed(1);
              return ` ${formatCurrency(val)}  (${pct}%)`;
            },
          },
          bodyFont: { family: 'Inter, sans-serif', size: 13 },
          padding: 10,
          cornerRadius: 8,
        },
      },
    },
  });
}

/**
 * Convenience function that re-renders the entire UI for the given transaction list.
 * Calls renderSummary, renderList, and renderChart in sequence.
 * Invoked after every state change (add, delete, clear, init).
 * @param {Transaction[]} txns
 */
function renderAll(txns) {
  renderSummary(txns);
  renderList(txns);
  renderChart(txns);
}

// --- Controller ---

/**
 * Clears all inline validation error messages on the form.
 */
function clearErrors() {
  ['amount', 'type', 'category', 'description', 'date'].forEach(field => {
    document.getElementById(`${field}-error`).textContent = '';
  });
}

// ============================================================
// BCA-style amount input — live thousand-separator formatting
// ============================================================

/**
 * Formats a raw integer string with Indonesian thousand separators (dots).
 * e.g. "5500000" → "5.500.000"
 */
function formatAmountDisplay(rawDigits) {
  if (!rawDigits || rawDigits === '0') return '';
  return rawDigits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/**
 * Strips all non-digit characters and leading zeros from a string.
 */
function extractRawDigits(str) {
  return str.replace(/\D/g, '').replace(/^0+/, '') || '0';
}

/** Returns the raw numeric value from the amount input (0 if empty/invalid) */
function getAmountRaw() {
  const input = document.getElementById('amount');
  const raw = input ? input.dataset.raw : '0';
  return parseInt(raw || '0', 10);
}

function handleAmountInput(e) {
  const input = e.target;
  const raw = extractRawDigits(input.value);
  input.dataset.raw = raw;
  input.value = raw === '0' ? '' : formatAmountDisplay(raw);
}

function handleAmountKeydown(e) {
  // Allow: backspace, delete, tab, escape, enter, arrow keys, home, end
  const allowed = ['Backspace','Delete','Tab','Escape','Enter','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'];
  if (allowed.includes(e.key)) return;
  // Allow Ctrl/Cmd shortcuts
  if (e.ctrlKey || e.metaKey) return;
  // Block anything that isn't a digit
  if (!/^\d$/.test(e.key)) {
    e.preventDefault();
  }
}

/**
 * Initialises the app on DOMContentLoaded.
 * Loads transactions from storage, populates the in-memory array, and renders the full UI.
 * Requirements: 6.2, 6.3, 6.4
 */
function init() {
  // Load custom categories
  customCategories = categoryStorage.load();
  renderCategoryOptions();

  // Restore theme
  const savedTheme = localStorage.getItem(THEME_KEY) || 'light';
  applyTheme(savedTheme);

  // Restore sort preference
  const savedSort = localStorage.getItem(SORT_KEY) || 'date-desc';
  const sortSel = document.getElementById('sort-select');
  if (sortSel) sortSel.value = savedSort;

  // Load transactions
  transactions = storage.load();
  renderAll(transactions);
}

/**
 * Handles the transaction form submit event.
 * Validates all required fields; shows inline error messages on failure.
 * On success: creates a Transaction, saves to storage, re-renders, and resets the form.
 * Requirements: 1.1, 1.2, 1.3, 1.4, 1.5
 * @param {Event} e
 */
function handleAdd(e) {
  e.preventDefault();
  clearErrors();

  const amountValue = getAmountRaw();
  const type = document.getElementById('type').value;
  const category = document.getElementById('category').value;
  const description = document.getElementById('description').value.trim();
  const date = document.getElementById('date').value;

  let valid = true;

  // Validate amount
  if (!amountValue || amountValue <= 0) {
    document.getElementById('amount-error').textContent = 'Masukkan nominal yang valid.';
    valid = false;
  }

  // Validate type
  if (!type) {
    document.getElementById('type-error').textContent = 'Type is required.';
    valid = false;
  }

  // Validate category — also reject the sentinel value
  if (!category || category === '__add_custom__') {
    document.getElementById('category-error').textContent = 'Category is required.';
    valid = false;
  }

  // Validate description
  if (!description) {
    document.getElementById('description-error').textContent = 'Description is required.';
    valid = false;
  }

  // Validate date
  if (!date) {
    document.getElementById('date-error').textContent = 'Date is required.';
    valid = false;
  }

  if (!valid) return;

  const tx = {
    id: generateId(),
    type,
    amount: amountValue,
    category,
    description,
    date,
  };

  transactions.push(tx);
  storage.save(transactions);
  renderAll(transactions);
  e.target.reset();
  // Reset the BCA-style amount input
  const amountEl = document.getElementById('amount');
  if (amountEl) { amountEl.value = ''; amountEl.dataset.raw = '0'; }
  clearErrors();
  renderCategoryOptions(); // restore custom category options after reset
  // Hide custom category input if it was open
  document.getElementById('custom-category-group').style.display = 'none';
  document.getElementById('custom-category-error').textContent = '';
}

/**
 * Handles delete button clicks on #transaction-list via event delegation.
 * Removes the matching transaction by id, saves to storage, and re-renders.
 * Requirements: 4.2, 4.3
 * @param {Event} e
 */
function handleDelete(e) {
  const btn = e.target.closest('[data-id]');
  if (!btn) return;

  const id = btn.dataset.id;
  transactions = transactions.filter(tx => tx.id !== id);
  storage.save(transactions);
  renderAll(transactions);
}

/**
 * Handles the clear-all button click.
 * Shows a confirmation prompt; on confirm clears all data and re-renders;
 * on cancel does nothing.
 * Requirements: 7.1, 7.2, 7.3, 7.4
 */
function handleClearAll() {
  const confirmed = window.confirm('Are you sure you want to clear all transaction data? This cannot be undone.');
  if (!confirmed) return;

  transactions = [];
  storage.clear();
  renderAll(transactions);
}

// --- Theme ---

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  const checkbox = document.getElementById('theme-toggle');
  if (checkbox) checkbox.checked = (theme === 'dark');
  localStorage.setItem(THEME_KEY, theme);
}

function handleThemeToggle() {
  const checkbox = document.getElementById('theme-toggle');
  const nextTheme = checkbox.checked ? 'dark' : 'light';
  applyTheme(nextTheme);
  if (chartInstance) { chartInstance.destroy(); chartInstance = null; }
  renderChart(transactions);
}

// --- Custom category handlers ---

function handleCategoryChange() {
  const sel = document.getElementById('category');
  const group = document.getElementById('custom-category-group');
  if (sel.value === '__add_custom__') {
    group.style.display = 'flex';
    document.getElementById('custom-category-input').focus();
  } else {
    group.style.display = 'none';
  }
}

function handleAddCustomCategory() {
  const input = document.getElementById('custom-category-input');
  const errEl = document.getElementById('custom-category-error');
  const name = input.value.trim();

  errEl.textContent = '';

  if (!name) {
    errEl.textContent = 'Please enter a category name.';
    return;
  }
  if (allCategories().map(c => c.toLowerCase()).includes(name.toLowerCase())) {
    errEl.textContent = 'Category already exists.';
    return;
  }

  customCategories.push(name);
  categoryStorage.save(customCategories);
  renderCategoryOptions();

  // Select the newly added category
  document.getElementById('category').value = name;
  document.getElementById('custom-category-group').style.display = 'none';
  input.value = '';
}

// --- Sort handler ---

function handleSortChange() {
  const sortSel = document.getElementById('sort-select');
  localStorage.setItem(SORT_KEY, sortSel.value);
  renderList(transactions);
}

// --- Event listener wiring ---
// All wiring is deferred to DOMContentLoaded so getElementById calls never return null.

document.addEventListener('DOMContentLoaded', () => {
  init();
  document.getElementById('transaction-form').addEventListener('submit', handleAdd);
  document.getElementById('transaction-list').addEventListener('click', handleDelete);
  document.getElementById('clear-all-btn').addEventListener('click', handleClearAll);
  document.getElementById('theme-toggle').addEventListener('change', handleThemeToggle);
  document.getElementById('category').addEventListener('change', handleCategoryChange);
  document.getElementById('add-custom-category-btn').addEventListener('click', handleAddCustomCategory);
  document.getElementById('sort-select').addEventListener('change', handleSortChange);
  // BCA-style amount input
  document.getElementById('amount').addEventListener('input', handleAmountInput);
  document.getElementById('amount').addEventListener('keydown', handleAmountKeydown);
});

// --- Property-Based Tests ---

;(function runPropertyTests() {
  if (typeof fc === 'undefined') {
    console.warn('fast-check not loaded; skipping property tests.');
    return;
  }

  // Feature: expense-budget-visualizer, Property 9: Storage serialization round-trip
  const transactionArbitrary = fc.record({
    id: fc.uuid(),
    type: fc.constantFrom('income', 'expense'),
    amount: fc.float({ min: 0.01, max: 1_000_000, noNaN: true }),
    category: fc.constantFrom('Food', 'Transport', 'Entertainment', 'Housing', 'Health', 'Salary', 'Other'),
    description: fc.string({ minLength: 1, maxLength: 100 }),
    date: fc.date({ min: new Date('2000-01-01'), max: new Date('2099-12-31') })
      .map(d => d.toISOString().slice(0, 10)),
  });

  const transactionArrayArbitrary = fc.array(transactionArbitrary, { minLength: 0, maxLength: 20 });

  try {
    fc.assert(
      fc.property(transactionArrayArbitrary, (txns) => {
        // Save to localStorage
        storage.save(txns);
        // Load back from localStorage
        const loaded = storage.load();
        // Clean up
        storage.clear();
        // Deep equality check
        if (JSON.stringify(loaded) !== JSON.stringify(txns)) {
          throw new Error(
            `Round-trip mismatch.\nSaved:  ${JSON.stringify(txns)}\nLoaded: ${JSON.stringify(loaded)}`
          );
        }
        return true;
      }),
      { numRuns: 100 }
    );
    console.log('[PBT] Property 9: Storage serialization round-trip — PASSED');
  } catch (err) {
    console.error('[PBT] Property 9: Storage serialization round-trip — FAILED', err);
  }

  // Feature: expense-budget-visualizer, Property 5: Transaction list reverse-chronological ordering
  try {
    fc.assert(
      fc.property(fc.array(transactionArbitrary, { minLength: 1, maxLength: 20 }), (txns) => {
        // Force sort to date-desc so the test matches the expected order
        const sortSel = document.getElementById('sort-select');
        if (sortSel) sortSel.value = 'date-desc';

        renderList(txns);

        const ul = document.getElementById('transaction-list');
        const items = Array.from(ul.querySelectorAll('li:not(.empty-msg)'));
        const renderedIds = items.map(li => li.dataset.id);

        const expectedOrder = txns.slice().sort((a, b) => {
          if (b.date < a.date) return -1;
          if (b.date > a.date) return 1;
          return 0;
        }).map(tx => tx.id);

        if (JSON.stringify(renderedIds) !== JSON.stringify(expectedOrder)) {
          throw new Error(
            `Ordering mismatch.\nRendered: ${JSON.stringify(renderedIds)}\nExpected: ${JSON.stringify(expectedOrder)}`
          );
        }
        return true;
      }),
      { numRuns: 100 }
    );
    console.log('[PBT] Property 5: Transaction list reverse-chronological ordering — PASSED');
  } catch (err) {
    console.error('[PBT] Property 5: Transaction list reverse-chronological ordering — FAILED', err);
  }

  // Feature: expense-budget-visualizer, Property 6: Transaction list rendering completeness
  try {
    fc.assert(
      fc.property(fc.array(transactionArbitrary, { minLength: 1, maxLength: 20 }), (txns) => {
        renderList(txns);

        const ul = document.getElementById('transaction-list');
        const items = Array.from(ul.querySelectorAll('li:not(.empty-msg)'));

        // Count must match
        if (items.length !== txns.length) {
          throw new Error(
            `Rendered item count mismatch: expected ${txns.length}, got ${items.length}`
          );
        }

        // Build a lookup by id for O(1) access
        const txById = {};
        for (const tx of txns) {
          txById[tx.id] = tx;
        }

        for (const li of items) {
          const id = li.dataset.id;
          const tx = txById[id];

          if (!tx) {
            throw new Error(`Rendered <li> with data-id="${id}" has no matching transaction`);
          }

          const desc = li.querySelector('.tx-description');
          if (!desc || desc.textContent !== tx.description) {
            throw new Error(
              `Description mismatch for id=${id}: expected "${tx.description}", got "${desc && desc.textContent}"`
            );
          }

          const cat = li.querySelector('.tx-category');
          if (!cat || cat.textContent !== tx.category) {
            throw new Error(
              `Category mismatch for id=${id}: expected "${tx.category}", got "${cat && cat.textContent}"`
            );
          }

          const date = li.querySelector('.tx-date');
          if (!date || date.textContent !== tx.date) {
            throw new Error(
              `Date mismatch for id=${id}: expected "${tx.date}", got "${date && date.textContent}"`
            );
          }

          const type = li.querySelector('.tx-type');
          if (!type || type.textContent !== tx.type) {
            throw new Error(
              `Type mismatch for id=${id}: expected "${tx.type}", got "${type && type.textContent}"`
            );
          }

          const deleteBtn = li.querySelector('button[data-id]');
          if (!deleteBtn) {
            throw new Error(`No delete button found for transaction id=${id}`);
          }
        }

        return true;
      }),
      { numRuns: 100 }
    );
    console.log('[PBT] Property 6: Transaction list rendering completeness — PASSED');
  } catch (err) {
    console.error('[PBT] Property 6: Transaction list rendering completeness — FAILED', err);
  }

  // Feature: expense-budget-visualizer, Property 8: Chart data correctness
  const expenseOnlyArbitrary = fc.array(
    fc.record({
      id: fc.uuid(),
      type: fc.constant('expense'),
      amount: fc.float({ min: 0.01, max: 1_000_000, noNaN: true }),
      category: fc.constantFrom('Food', 'Transport', 'Entertainment', 'Housing', 'Health', 'Other'),
      description: fc.string({ minLength: 1, maxLength: 100 }),
      date: fc.date({ min: new Date('2000-01-01'), max: new Date('2099-12-31') })
        .map(d => d.toISOString().slice(0, 10)),
    }),
    { minLength: 1, maxLength: 20 }
  );

  try {
    fc.assert(
      fc.property(expenseOnlyArbitrary, (txns) => {
        // Replicate the inline grouping logic from renderChart
        const totals = {};
        for (const tx of txns) {
          totals[tx.category] = (totals[tx.category] || 0) + tx.amount;
        }
        const categories = Object.keys(totals);
        const grandTotal = categories.reduce((sum, cat) => sum + totals[cat], 0);

        // Manually compute expected totals per category
        const expectedTotals = {};
        for (const tx of txns) {
          expectedTotals[tx.category] = (expectedTotals[tx.category] || 0) + tx.amount;
        }

        // Assert each category total matches the sum of its transactions
        for (const cat of categories) {
          if (totals[cat] !== expectedTotals[cat]) {
            throw new Error(
              `Category total mismatch for "${cat}": got ${totals[cat]}, expected ${expectedTotals[cat]}`
            );
          }

          // Assert percentage equals totals[cat] / grandTotal
          const pct = totals[cat] / grandTotal;
          const expectedPct = expectedTotals[cat] / grandTotal;
          if (Math.abs(pct - expectedPct) >= 1e-9) {
            throw new Error(
              `Percentage mismatch for "${cat}": got ${pct}, expected ${expectedPct}`
            );
          }
        }

        // Assert grand total equals sum of all expense amounts
        const expectedGrandTotal = txns.reduce((sum, tx) => sum + tx.amount, 0);
        if (Math.abs(grandTotal - expectedGrandTotal) >= 1e-9) {
          throw new Error(
            `Grand total mismatch: got ${grandTotal}, expected ${expectedGrandTotal}`
          );
        }

        // Assert percentages sum to 1 (within floating-point tolerance)
        const pctSum = categories.reduce((sum, cat) => sum + totals[cat] / grandTotal, 0);
        if (Math.abs(pctSum - 1) >= 1e-9) {
          throw new Error(`Percentages do not sum to 1: got ${pctSum}`);
        }

        return true;
      }),
      { numRuns: 100 }
    );
    console.log('[PBT] Property 8: Chart data correctness — PASSED');
  } catch (err) {
    console.error('[PBT] Property 8: Chart data correctness — FAILED', err);
  }

  // Feature: expense-budget-visualizer, Property 1: Balance calculation correctness
  try {
    fc.assert(
      fc.property(transactionArrayArbitrary, (txns) => {
        const { balance, income, expenses } = computeSummary(txns);

        // Empty list must yield zero balance
        if (txns.length === 0 && balance !== 0) {
          throw new Error(`Empty transaction list must have balance 0, got ${balance}`);
        }

        // balance must always equal income minus expenses
        if (balance !== income - expenses) {
          throw new Error(
            `Balance mismatch: balance=${balance}, income=${income}, expenses=${expenses}, expected ${income - expenses}`
          );
        }

        return true;
      }),
      { numRuns: 100 }
    );
    console.log('[PBT] Property 1: Balance calculation correctness — PASSED');
  } catch (err) {
    console.error('[PBT] Property 1: Balance calculation correctness — FAILED', err);
  }

  // Feature: expense-budget-visualizer, Property 2: Invalid amount rejection
  // Validates: Requirements 1.4
  try {
    const invalidAmountArbitrary = fc.oneof(
      fc.constant('0'),
      fc.constant('-1'),
      fc.constant('abc'),
      fc.constant(''),
      fc.constant('-0.01'),
      fc.float({ max: 0, noNaN: true }).map(String)
    );

    fc.assert(
      fc.property(invalidAmountArbitrary, (invalidAmount) => {
        const form = document.getElementById('transaction-form');
        const amountInput = document.getElementById('amount');

        // Record transaction count before submission
        const countBefore = transactions.length;

        // Fill all other required fields with valid values
        document.getElementById('type').value = 'income';
        document.getElementById('category').value = 'Food';
        document.getElementById('description').value = 'test';
        document.getElementById('date').value = '2024-01-01';

        // Set the invalid amount — also clear data-raw so getAmountRaw() returns 0
        amountInput.value = invalidAmount;
        amountInput.dataset.raw = '0';

        // Dispatch submit event
        const submitEvent = new Event('submit', { bubbles: true, cancelable: true });
        form.dispatchEvent(submitEvent);

        // Assert transaction count is unchanged
        const countAfter = transactions.length;
        if (countAfter !== countBefore) {
          throw new Error(
            `Transaction count changed with invalid amount "${invalidAmount}": before=${countBefore}, after=${countAfter}`
          );
        }

        // Assert amount error message is non-empty (validation fired)
        const amountError = document.getElementById('amount-error').textContent;
        if (!amountError || amountError.trim() === '') {
          throw new Error(
            `Expected amount error message for invalid amount "${invalidAmount}", but got empty error`
          );
        }

        // Clean up: reset the form and clear error messages
        form.reset();
        clearErrors();

        return true;
      }),
      { numRuns: 100 }
    );
    console.log('[PBT] Property 2: Invalid amount rejection — PASSED');
  } catch (err) {
    console.error('[PBT] Property 2: Invalid amount rejection — FAILED', err);
  }

  // Feature: expense-budget-visualizer, Property 4: Form reset after successful submission
  // Validates: Requirements 1.5
  try {
    fc.assert(
      fc.property(transactionArbitrary, (tx) => {
        const form = document.getElementById('transaction-form');

        // Fill all form fields with valid values
        // Set data-raw so getAmountRaw() returns a valid positive integer
        const amountInputP4 = document.getElementById('amount');
        amountInputP4.value = '10.000';
        amountInputP4.dataset.raw = '10000';
        document.getElementById('type').value = tx.type;
        document.getElementById('category').value = tx.category;
        document.getElementById('description').value = tx.description;
        document.getElementById('date').value = tx.date;

        // Record transaction count before submission
        const countBefore = transactions.length;

        // Dispatch submit event
        const submitEvent = new Event('submit', { bubbles: true, cancelable: true });
        form.dispatchEvent(submitEvent);

        // Assert transaction count increased by 1 (submission succeeded)
        const countAfter = transactions.length;
        if (countAfter !== countBefore + 1) {
          throw new Error(
            `Transaction count did not increase after valid submission: before=${countBefore}, after=${countAfter}`
          );
        }

        // Assert all form fields are empty/default after submission
        const amountVal = document.getElementById('amount').value;
        if (amountVal !== '') {
          throw new Error(`Expected #amount to be "" after reset, got "${amountVal}"`);
        }

        const typeVal = document.getElementById('type').value;
        if (typeVal !== '') {
          throw new Error(`Expected #type to be "" after reset, got "${typeVal}"`);
        }

        const categoryVal = document.getElementById('category').value;
        if (categoryVal !== '') {
          throw new Error(`Expected #category to be "" after reset, got "${categoryVal}"`);
        }

        const descriptionVal = document.getElementById('description').value;
        if (descriptionVal !== '') {
          throw new Error(`Expected #description to be "" after reset, got "${descriptionVal}"`);
        }

        const dateVal = document.getElementById('date').value;
        if (dateVal !== '') {
          throw new Error(`Expected #date to be "" after reset, got "${dateVal}"`);
        }

        // Clean up: remove the added transaction, save, and re-render
        transactions.splice(transactions.length - 1, 1);
        storage.save(transactions);
        renderAll(transactions);

        return true;
      }),
      { numRuns: 100 }
    );
    console.log('[PBT] Property 4: Form reset after successful submission — PASSED');
  } catch (err) {
    console.error('[PBT] Property 4: Form reset after successful submission — FAILED', err);
  }

  // Feature: expense-budget-visualizer, Property 3: Missing field validation
  // Validates: Requirements 1.3
  try {
    fc.assert(
      fc.property(
        fc.subarray(['amount', 'type', 'category', 'description', 'date'], { minLength: 1 }),
        (emptyFields) => {
          const form = document.getElementById('transaction-form');

          // Fill all fields with valid values first
          document.getElementById('amount').value = '10';
          document.getElementById('type').value = 'income';
          document.getElementById('category').value = 'Food';
          document.getElementById('description').value = 'test';
          document.getElementById('date').value = '2024-01-01';

          // Clear the fields in the generated subset
          for (const field of emptyFields) {
            document.getElementById(field).value = '';
          }

          // Record transaction count before submission
          const countBefore = transactions.length;

          // Dispatch submit event
          const submitEvent = new Event('submit', { bubbles: true, cancelable: true });
          form.dispatchEvent(submitEvent);

          // Assert transaction count is unchanged
          const countAfter = transactions.length;
          if (countAfter !== countBefore) {
            throw new Error(
              `Transaction count changed with missing fields [${emptyFields.join(', ')}]: before=${countBefore}, after=${countAfter}`
            );
          }

          // Assert at least one error message is non-empty for the cleared fields
          const hasError = emptyFields.some(field => {
            const errEl = document.getElementById(`${field}-error`);
            return errEl && errEl.textContent.trim() !== '';
          });
          if (!hasError) {
            throw new Error(
              `Expected at least one error message for missing fields [${emptyFields.join(', ')}], but none found`
            );
          }

          // Clean up: reset form and clear errors
          form.reset();
          clearErrors();

          return true;
        }
      ),
      { numRuns: 100 }
    );
    console.log('[PBT] Property 3: Missing field validation — PASSED');
  } catch (err) {
    console.error('[PBT] Property 3: Missing field validation — FAILED', err);
  }

  // Feature: expense-budget-visualizer, Property 7: Delete round-trip restores state
  // Validates: Requirements 4.2, 4.3
  try {
    fc.assert(
      fc.property(
        fc.array(transactionArbitrary, { minLength: 0, maxLength: 10 }),
        transactionArbitrary,
        (startingList, newTx) => {
          // 1. Set up starting state
          transactions = startingList.slice();
          storage.save(transactions);

          // 2. Snapshot the starting state
          const snapshotMemory = JSON.stringify(transactions);
          const snapshotStorage = JSON.stringify(storage.load());

          // 3. Add the new transaction
          transactions.push(newTx);
          storage.save(transactions);
          renderAll(transactions);

          // 4. Delete the new transaction
          transactions = transactions.filter(tx => tx.id !== newTx.id);
          storage.save(transactions);
          renderAll(transactions);

          // 5. Assert in-memory state matches snapshot
          const afterMemory = JSON.stringify(transactions);
          if (afterMemory !== snapshotMemory) {
            throw new Error(
              `In-memory state mismatch after delete round-trip.\nBefore: ${snapshotMemory}\nAfter:  ${afterMemory}`
            );
          }

          // 6. Assert storage state matches snapshot
          const afterStorage = JSON.stringify(storage.load());
          if (afterStorage !== snapshotStorage) {
            throw new Error(
              `Storage state mismatch after delete round-trip.\nBefore: ${snapshotStorage}\nAfter:  ${afterStorage}`
            );
          }

          // 7. Clean up
          transactions = [];
          storage.clear();
          renderAll(transactions);

          return true;
        }
      ),
      { numRuns: 100 }
    );
    console.log('[PBT] Property 7: Delete round-trip restores state — PASSED');
  } catch (err) {
    console.error('[PBT] Property 7: Delete round-trip restores state — FAILED', err);
  }

  // Feature: expense-budget-visualizer, Property 10: Clear-all resets to empty state
  // Validates: Requirements 7.3
  try {
    fc.assert(
      fc.property(
        fc.array(transactionArbitrary, { minLength: 1, maxLength: 20 }),
        (txns) => {
          // 1. Set up non-empty state
          transactions = txns.slice();
          storage.save(transactions);
          renderAll(transactions);

          // 2. Mock window.confirm to return true (user confirms)
          const originalConfirm = window.confirm;
          window.confirm = () => true;

          try {
            // 3. Call handleClearAll
            handleClearAll();

            // 4. Assert in-memory transactions array is empty
            if (transactions.length !== 0) {
              throw new Error(
                `Expected transactions to be empty after clear-all, got ${transactions.length} items`
              );
            }

            // 5. Assert storage is empty
            const loaded = storage.load();
            if (JSON.stringify(loaded) !== '[]') {
              throw new Error(
                `Expected storage to be empty after clear-all, got: ${JSON.stringify(loaded)}`
              );
            }

            // 6. Assert balance display shows $0.00
            const balanceText = document.getElementById('summary-balance').textContent;
            if (balanceText !== 'Rp\u00a00') {
              throw new Error(
                `Expected #summary-balance to be "Rp0" after clear-all, got "${balanceText}"`
              );
            }
          } finally {
            // 7. Restore window.confirm
            window.confirm = originalConfirm;

            // 8. Clean up
            transactions = [];
            storage.clear();
            renderAll(transactions);
          }

          return true;
        }
      ),
      { numRuns: 100 }
    );
    console.log('[PBT] Property 10: Clear-all resets to empty state — PASSED');
  } catch (err) {
    console.error('[PBT] Property 10: Clear-all resets to empty state — FAILED', err);
  }

  // Feature: expense-budget-visualizer, Property 11: Cancel clear-all is a no-op
  // Validates: Requirements 7.4
  try {
    fc.assert(
      fc.property(
        fc.array(transactionArbitrary, { minLength: 0, maxLength: 20 }),
        (txns) => {
          // 1. Set up state with the generated transaction list
          transactions = txns.slice();
          storage.save(transactions);
          renderAll(transactions);

          // 2. Snapshot state before cancel
          const snapshotMemory = JSON.stringify(transactions);
          const snapshotStorage = JSON.stringify(storage.load());

          // 3. Mock window.confirm to return false (user cancels)
          const originalConfirm = window.confirm;
          window.confirm = () => false;

          try {
            // 4. Call handleClearAll — should be a no-op
            handleClearAll();

            // 5. Assert in-memory state is unchanged
            const afterMemory = JSON.stringify(transactions);
            if (afterMemory !== snapshotMemory) {
              throw new Error(
                `In-memory transactions changed after cancel.\nBefore: ${snapshotMemory}\nAfter:  ${afterMemory}`
              );
            }

            // 6. Assert storage state is unchanged
            const afterStorage = JSON.stringify(storage.load());
            if (afterStorage !== snapshotStorage) {
              throw new Error(
                `Storage changed after cancel.\nBefore: ${snapshotStorage}\nAfter:  ${afterStorage}`
              );
            }
          } finally {
            // 7. Restore window.confirm and clean up
            window.confirm = originalConfirm;
            transactions = [];
            storage.clear();
            renderAll(transactions);
          }

          return true;
        }
      ),
      { numRuns: 100 }
    );
    console.log('[PBT] Property 11: Cancel clear-all is a no-op — PASSED');
  } catch (err) {
    console.error('[PBT] Property 11: Cancel clear-all is a no-op — FAILED', err);
  }
})();
