/**
 * React Context for loans and repayments.
 * Stored separately from budget entries.
 */
import React, { createContext, useContext, useEffect, useReducer, useCallback } from 'react';
import type { Loan, LoanDirection, Repayment } from '@/types';
import { loadLoans, saveLoans, loadLoanTombstones, saveLoanTombstones } from '@/utils/storage';
import { withTombstone, type Collection, type Tombstone } from '@/utils/syncMerge';
import { generateId, getLoanRemaining, getRepaidAmount, isClearedBalance, MONEY_EPSILON } from '@/utils/helpers';
import { useCloudSync } from '@/hooks/useCloudSync';

interface LoansState {
  loans: Loan[];
  /** Deletion markers, kept so deletions can sync to other devices. */
  tombstones: Tombstone[];
  isLoading: boolean;
}

const initialState: LoansState = {
  loans: [],
  tombstones: [],
  isLoading: true,
};

type Action =
  | { type: 'SET_LOANS'; payload: Collection<Loan> }
  | { type: 'ADD_LOAN'; payload: Loan }
  | { type: 'UPDATE_LOAN'; payload: Loan }
  | { type: 'DELETE_LOAN'; payload: string }
  | { type: 'ADD_REPAYMENT'; payload: { loanId: string; repayment: Repayment } }
  | { type: 'DELETE_REPAYMENT'; payload: { loanId: string; repaymentId: string } }
  | { type: 'SET_LOADING'; payload: boolean };

function loansReducer(state: LoansState, action: Action): LoansState {
  switch (action.type) {
    case 'SET_LOANS':
      return {
        ...state,
        loans: action.payload.items,
        tombstones: action.payload.tombstones,
        isLoading: false,
      };
    case 'ADD_LOAN':
      return { ...state, loans: [action.payload, ...state.loans] };
    case 'UPDATE_LOAN':
      return {
        ...state,
        loans: state.loans.map((loan) => {
          if (loan.id !== action.payload.id) return loan;
          const repaid = getRepaidAmount(action.payload.repayments);
          if (action.payload.amount + MONEY_EPSILON < repaid) return loan;
          const remaining = action.payload.amount - repaid;
          return {
            ...action.payload,
            settled: isClearedBalance(remaining) ? true : action.payload.settled,
            updatedAt: new Date().toISOString(),
          };
        }),
      };
    case 'DELETE_LOAN':
      return {
        ...state,
        loans: state.loans.filter((loan) => loan.id !== action.payload),
        tombstones: withTombstone(state.tombstones, action.payload, new Date().toISOString()),
      };
    case 'ADD_REPAYMENT':
      return {
        ...state,
        loans: state.loans.map((loan) => {
          if (loan.id !== action.payload.loanId) return loan;
          const remaining = getLoanRemaining(loan);
          const amount = action.payload.repayment.amount;
          if (amount <= 0 || amount > remaining + MONEY_EPSILON) return loan;
          const nextRemaining = remaining - amount;
          return {
            ...loan,
            repayments: [...loan.repayments, action.payload.repayment],
            settled: isClearedBalance(nextRemaining) ? true : loan.settled,
            updatedAt: new Date().toISOString(),
          };
        }),
      };
    case 'DELETE_REPAYMENT':
      return {
        ...state,
        loans: state.loans.map((loan) =>
          loan.id === action.payload.loanId
            ? {
                ...loan,
                repayments: loan.repayments.filter(
                  (repayment) => repayment.id !== action.payload.repaymentId
                ),
                updatedAt: new Date().toISOString(),
              }
            : loan
        ),
      };
    case 'SET_LOADING':
      return { ...state, isLoading: action.payload };
    default:
      return state;
  }
}

interface LoansContextValue {
  state: LoansState;
  addLoan: (
    person: string,
    amount: number,
    currency: string,
    direction: LoanDirection,
    note: string
  ) => Loan;
  updateLoan: (loan: Loan) => void;
  deleteLoan: (id: string) => void;
  addRepayment: (loanId: string, amount: number, note: string) => void;
  deleteRepayment: (loanId: string, repaymentId: string) => void;
  getLoan: (id: string) => Loan | undefined;
}

const LoansContext = createContext<LoansContextValue | null>(null);

export function LoansProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(loansReducer, initialState);

  useEffect(() => {
    (async () => {
      const [loans, tombstones] = await Promise.all([loadLoans(), loadLoanTombstones()]);
      dispatch({ type: 'SET_LOANS', payload: { items: loans, tombstones } });
    })();
  }, []);

  useEffect(() => {
    if (!state.isLoading) {
      saveLoans(state.loans);
      saveLoanTombstones(state.tombstones);
    }
  }, [state.loans, state.tombstones, state.isLoading]);

  // Two-way cloud sync while signed in (deletions included).
  const onMerged = useCallback(
    (merged: Collection<Loan>) => dispatch({ type: 'SET_LOANS', payload: merged }),
    []
  );
  useCloudSync({
    name: 'loans',
    items: state.loans,
    tombstones: state.tombstones,
    isLoading: state.isLoading,
    onMerged,
  });

  const addLoan = useCallback(
    (
      person: string,
      amount: number,
      currency: string,
      direction: LoanDirection,
      note: string
    ): Loan => {
      const now = new Date().toISOString();
      const loan: Loan = {
        id: generateId(),
        person,
        amount,
        currency,
        direction,
        note,
        settled: false,
        createdAt: now,
        updatedAt: now,
        repayments: [],
      };
      dispatch({ type: 'ADD_LOAN', payload: loan });
      return loan;
    },
    []
  );

  const updateLoan = useCallback((loan: Loan) => {
    dispatch({ type: 'UPDATE_LOAN', payload: loan });
  }, []);

  const deleteLoan = useCallback((id: string) => {
    dispatch({ type: 'DELETE_LOAN', payload: id });
  }, []);

  const addRepayment = useCallback((loanId: string, amount: number, note: string) => {
    const repayment: Repayment = {
      id: generateId(),
      amount,
      note,
      createdAt: new Date().toISOString(),
    };
    dispatch({ type: 'ADD_REPAYMENT', payload: { loanId, repayment } });
  }, []);

  const deleteRepayment = useCallback((loanId: string, repaymentId: string) => {
    dispatch({ type: 'DELETE_REPAYMENT', payload: { loanId, repaymentId } });
  }, []);

  const getLoan = useCallback(
    (id: string): Loan | undefined => {
      return state.loans.find((loan) => loan.id === id);
    },
    [state.loans]
  );

  return (
    <LoansContext.Provider
      value={{
        state,
        addLoan,
        updateLoan,
        deleteLoan,
        addRepayment,
        deleteRepayment,
        getLoan,
      }}
    >
      {children}
    </LoansContext.Provider>
  );
}

export function useLoans(): LoansContextValue {
  const context = useContext(LoansContext);
  if (!context) {
    throw new Error('useLoans must be used within a LoansProvider');
  }
  return context;
}
