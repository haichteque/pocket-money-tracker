/**
 * TypeScript type definitions for Pocket Money Tracker.
 */

export interface Expense {
  id: string;
  task: string;
  cost: number;
}

export interface Entry {
  id: string;
  title: string;
  budget: number;
  currency: string;
  createdAt: string;
  updatedAt: string;
  expenses: Expense[];
}

export type EntryFormData = {
  title: string;
  budget: string;
  currency: string;
};

export type ExpenseFormData = {
  task: string;
  cost: string;
};

export type LoanDirection = 'lent' | 'borrowed';

export interface Repayment {
  id: string;
  amount: number;
  note: string;
  createdAt: string;
}

export interface Loan {
  id: string;
  person: string;
  amount: number;
  currency: string;
  direction: LoanDirection;
  note: string;
  settled: boolean;
  createdAt: string;
  updatedAt: string;
  repayments: Repayment[];
}
