# Requirements Document

## Introduction

The Expense & Budget Visualizer is a mobile-friendly, client-side web application that helps users track their daily spending. It displays a running balance, a history of transactions, and a visual chart breaking down spending by category. All data is persisted in the browser's Local Storage — no backend or account required.

## Glossary

- **App**: The Expense & Budget Visualizer web application.
- **Transaction**: A single financial entry with an amount, category, description, and date.
- **Balance**: The net total calculated from all recorded transactions (income minus expenses).
- **Category**: A user-selected label that classifies a transaction (e.g., Food, Transport, Entertainment).
- **Transaction_List**: The chronological log of all recorded transactions displayed in the UI.
- **Chart**: The visual representation of spending broken down by category.
- **Local_Storage**: The browser's built-in client-side key-value storage API.

---

## Requirements

### Requirement 1: Add a Transaction

**User Story:** As a user, I want to add a new transaction with an amount, category, description, and date, so that I can record my daily spending or income.

#### Acceptance Criteria

1. THE App SHALL provide a form with fields for amount, type (income or expense), category, description, and date.
2. WHEN the user submits the form with all required fields filled, THE App SHALL add the transaction to the Transaction_List and update the Balance.
3. IF the user submits the form with any required field empty, THEN THE App SHALL display an inline validation message identifying the missing field.
4. IF the user enters a non-numeric or zero value in the amount field, THEN THE App SHALL display a validation message requiring a positive numeric amount.
5. WHEN a transaction is successfully added, THE App SHALL clear the form fields and return them to their default state.

---

### Requirement 2: Display Balance Summary

**User Story:** As a user, I want to see my current total balance, total income, and total expenses at a glance, so that I can understand my financial position quickly.

#### Acceptance Criteria

1. THE App SHALL display the current Balance, total income, and total expenses as summary values at the top of the page.
2. WHEN a transaction is added or deleted, THE App SHALL recalculate and re-render the Balance, total income, and total expenses immediately.
3. WHILE the Transaction_List is empty, THE App SHALL display a Balance of 0 and zero values for income and expenses.

---

### Requirement 3: View Transaction History

**User Story:** As a user, I want to see a list of all my past transactions, so that I can review what I have spent or earned.

#### Acceptance Criteria

1. THE App SHALL render all transactions in the Transaction_List in reverse-chronological order (most recent first).
2. WHEN a transaction is added, THE App SHALL prepend it to the Transaction_List display without requiring a page reload.
3. WHILE the Transaction_List is empty, THE App SHALL display a message indicating no transactions have been recorded.
4. THE App SHALL display each transaction's description, category, amount, type (income or expense), and date.

---

### Requirement 4: Delete a Transaction

**User Story:** As a user, I want to delete a transaction, so that I can correct mistakes or remove outdated entries.

#### Acceptance Criteria

1. THE App SHALL display a delete control for each transaction in the Transaction_List.
2. WHEN the user activates the delete control for a transaction, THE App SHALL remove that transaction from the Transaction_List and update the Balance.
3. WHEN a transaction is deleted, THE App SHALL persist the updated Transaction_List to Local_Storage.

---

### Requirement 5: Spending by Category Chart

**User Story:** As a user, I want to see a visual chart of my spending broken down by category, so that I can identify where most of my money goes.

#### Acceptance Criteria

1. THE App SHALL render a Chart that visualises total expense amounts grouped by category.
2. WHEN a transaction is added or deleted, THE App SHALL update the Chart to reflect the current category totals.
3. WHILE there are no expense transactions, THE App SHALL display a placeholder message in the Chart area indicating no expense data is available.
4. THE Chart SHALL display each category's label and its corresponding percentage or amount.

---

### Requirement 6: Persist Data Across Sessions

**User Story:** As a user, I want my transactions to be saved automatically, so that my data is still available when I reopen the app.

#### Acceptance Criteria

1. WHEN a transaction is added, THE App SHALL save the updated Transaction_List to Local_Storage immediately.
2. WHEN the App is loaded, THE App SHALL read all transactions from Local_Storage and restore the Transaction_List, Balance, and Chart.
3. IF Local_Storage contains no saved data, THEN THE App SHALL initialise with an empty Transaction_List and a Balance of zero.
4. IF Local_Storage data cannot be parsed, THEN THE App SHALL initialise with an empty Transaction_List and log a descriptive error to the browser console.

---

### Requirement 7: Clear All Data

**User Story:** As a user, I want to clear all my transaction data, so that I can start fresh without manually deleting each entry.

#### Acceptance Criteria

1. THE App SHALL provide a control to clear all transactions.
2. WHEN the user activates the clear-all control, THE App SHALL display a confirmation prompt before deleting any data.
3. WHEN the user confirms the clear-all action, THE App SHALL remove all transactions from the Transaction_List, reset the Balance to zero, clear the Chart, and delete the saved data from Local_Storage.
4. IF the user cancels the confirmation prompt, THEN THE App SHALL take no action and leave all data unchanged.

---

### Requirement 8: Mobile-Friendly Layout

**User Story:** As a user, I want the app to work well on my phone, so that I can log expenses on the go.

#### Acceptance Criteria

1. THE App SHALL use a responsive layout that adapts to screen widths from 320px to 1440px without horizontal scrolling.
2. THE App SHALL render all interactive controls at a minimum touch-target size of 44×44 CSS pixels.
3. THE App SHALL use a readable font size of at least 16px for body text and form inputs to prevent automatic zoom on mobile browsers.
