# Implementation Plan: Expense & Budget Visualizer

## Overview

Implement a single-page client-side web app using plain HTML, CSS, and Vanilla JavaScript. The app is delivered as `index.html` + `css/styles.css` + `js/app.js` with no build step or backend.

## Tasks

- [x] 1. Create project structure and static HTML
  - Create `index.html` with all required sections: `#summary`, `#transaction-form` (amount, type, category, description, date fields with `.error-msg` spans), `#transaction-list`, `#chart-canvas`, and `#clear-all-btn`
  - Create empty `css/styles.css` and `js/app.js` files and link them in `index.html`
  - _Requirements: 1.1, 2.1, 3.3, 4.1, 5.3, 7.1_

- [x] 2. Implement Storage layer in `js/app.js`
  - [x] 2.1 Implement `storage.load()`, `storage.save(txns)`, and `storage.clear()` using `localStorage` key `"expense_visualizer_transactions"`
    - Handle JSON parse failure: catch error, log descriptive message to console, return `[]`
    - Handle `setItem` quota errors: catch and log to console
    - _Requirements: 6.1, 6.2, 6.3, 6.4_
  - [x] 2.2 Write property test for storage serialization round-trip
    - **Property 9: Storage serialization round-trip**
    - **Validates: Requirements 6.1, 6.2**

- [x] 3. Implement core data logic and summary computation in `js/app.js`
  - [x] 3.1 Define the `transactions` in-memory array and implement `computeSummary(txns)` returning `{ balance, income, expenses }`
    - Use `crypto.randomUUID()` for IDs with `Date.now() + Math.random()` fallback
    - _Requirements: 2.1, 2.2, 2.3_
  - [x] 3.2 Write property test for balance calculation correctness
    - **Property 1: Balance calculation correctness**
    - **Validates: Requirements 1.2, 2.1, 2.2, 2.3**

- [x] 4. Implement View layer render functions in `js/app.js`
  - [x] 4.1 Implement `renderSummary(txns)` — updates `#summary` with balance, total income, total expenses
    - Show zero values when list is empty
    - _Requirements: 2.1, 2.2, 2.3_
  - [x] 4.2 Implement `renderList(txns)` — rebuilds `#transaction-list` `<ul>` in reverse-chronological order
    - Each item shows description, category, amount, type, date, and a delete button
    - Show "No transactions yet" message when list is empty
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 4.1_
  - [x] 4.3 Write property test for transaction list reverse-chronological ordering
    - **Property 5: Transaction list reverse-chronological ordering**
    - **Validates: Requirements 3.1, 3.2**
  - [x] 4.4 Write property test for transaction list rendering completeness
    - **Property 6: Transaction list rendering completeness**
    - **Validates: Requirements 3.4, 4.1**
  - [x] 4.5 Implement `renderChart(txns)` — draws doughnut chart on `#chart-canvas` using Canvas 2D API
    - Group expense transactions by category, compute totals and percentages, draw arcs and labels
    - Show placeholder text when no expense transactions exist
    - _Requirements: 5.1, 5.2, 5.3, 5.4_
  - [x] 4.6 Write property test for chart data correctness
    - **Property 8: Chart data correctness**
    - **Validates: Requirements 5.1, 5.2, 5.4**
  - [x] 4.7 Implement `renderAll(txns)` — calls `renderSummary`, `renderList`, and `renderChart`
    - _Requirements: 2.2, 5.2_

- [x] 5. Implement Controller layer and form validation in `js/app.js`
  - [x] 5.1 Implement `init()` on `DOMContentLoaded` — load from storage, populate `transactions`, call `renderAll`
    - _Requirements: 6.2, 6.3, 6.4_
  - [x] 5.2 Implement `handleAdd(e)` for form `submit` event
    - Validate all required fields (amount, type, category, description, date); show inline `.error-msg` per field on failure
    - Reject non-numeric, zero, or negative amounts with a validation message
    - On success: create Transaction object, push to `transactions`, call `storage.save`, call `renderAll`, reset form
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5_
  - [x] 5.3 Write property test for invalid amount rejection
    - **Property 2: Invalid amount rejection**
    - **Validates: Requirements 1.4**
  - [x] 5.4 Write property test for missing field validation
    - **Property 3: Missing field validation**
    - **Validates: Requirements 1.3**
  - [x] 5.5 Write property test for form reset after successful submission
    - **Property 4: Form reset after successful submission**
    - **Validates: Requirements 1.5**
  - [x] 5.6 Implement `handleDelete(e)` for delete button clicks on `#transaction-list`
    - Remove matching transaction by id, call `storage.save`, call `renderAll`
    - _Requirements: 4.2, 4.3_
  - [x] 5.7 Write property test for delete round-trip restores state
    - **Property 7: Delete round-trip restores state**
    - **Validates: Requirements 4.2, 4.3**
  - [x] 5.8 Implement `handleClearAll()` for `#clear-all-btn` click
    - Show confirmation prompt before any action; on confirm: clear `transactions`, call `storage.clear`, call `renderAll`; on cancel: do nothing
    - _Requirements: 7.1, 7.2, 7.3, 7.4_
  - [x] 5.9 Write property test for clear-all resets to empty state
    - **Property 10: Clear-all resets to empty state**
    - **Validates: Requirements 7.3**
  - [x] 5.10 Write property test for cancel clear-all is a no-op
    - **Property 11: Cancel clear-all is a no-op**
    - **Validates: Requirements 7.4**

- [x] 6. Checkpoint — Ensure core logic is wired and working
  - Ensure all tests pass, ask the user if questions arise.

- [x] 7. Style the app in `css/styles.css`
  - Implement responsive layout adapting from 320px to 1440px with no horizontal scrolling
  - Set minimum touch-target size of 44×44 CSS pixels for all interactive controls
  - Set body text and form inputs to at least 16px font size
  - Apply clean visual hierarchy: summary bar at top, form, transaction list, chart
  - _Requirements: 8.1, 8.2, 8.3_

- [x] 8. Final checkpoint — Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP
- Property tests use [fast-check](https://github.com/dubzzz/fast-check) with a minimum of 100 iterations each
- Each property test must include the tag comment: `// Feature: expense-budget-visualizer, Property {N}: {property_text}`
- All code lives in exactly three files: `index.html`, `css/styles.css`, `js/app.js`
