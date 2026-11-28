/**
 * React Context for loans and repayments.
 * Stored separately from budget entries.
 */
import React, { createContext, useContext, useEffect, useReducer, useCallback, useRef } from 'react';
import type { Loan, LoanDirection, Repayment } from '@/types';
import { loadLoans, saveLoans } from '@/utils/storage';
import { generateId, getLoanRemaining, getRepaidAmount, isClearedBalance, MONEY_EPSILON } from '@/utils/helpers';
import { useAuth } from '@/context/AuthContext';
import { fetchUserBackup, pushUserBackup, mergeById } from '@/utils/sync';

interface LoansState {
  loans: Loan[];
  isLoading: boolean;
}

const initialState: LoansState = {
  loans: [],
  isLoading: true,
};

type Action =
  | { type: 'SET_LOANS'; payload: Loan[] }
  | { type: 'ADD_LOAN'; payload: Loan }
  | { type: 'UPDATE_LOAN'; payload: Loan }
  | { type: 'DELETE_LOAN'; payload: string }
  | { type: 'ADD_REPAYMENT'; payload: { loanId: string; repayment: Repayment } }
  | { type: 'DELETE_REPAYMENT'; payload: { loanId: string; repaymentId: string } }
  | { type: 'SET_LOADING'; payload: boolean };

function loansReducer(state: LoansState, action: Action): LoansState {
  switch (action.type) {
    case 'SET_LOANS':
      return { ...state, loans: action.payload, isLoading: false };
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
  const { user } = useAuth();
  const prevUidRef = useRef<string | null>(null);

  useEffect(() => {
    (async () => {
      const loans = await loadLoans();
      dispatch({ type: 'SET_LOANS', payload: loans });
    })();
  }, []);

  useEffect(() => {
    if (!state.isLoading) {
      saveLoans(state.loans);
      if (user) {
        pushUserBackup(user.uid, { loans: state.loans });
      }
    }
  }, [state.loans, state.isLoading, user]);

  // On login (null -> non-null transition), merge in the cloud backup once
  // local storage has finished loading.
  useEffect(() => {
    const uid = user?.uid ?? null;
    const prevUid = prevUidRef.current;
    prevUidRef.current = uid;

    if (!prevUid && uid && !state.isLoading) {
      (async () => {
        const backup = await fetchUserBackup(uid);
        if (backup && backup.loans) {
          const merged = mergeById(state.loans, backup.loans);
          dispatch({ type: 'SET_LOANS', payload: merged });
        } else {
          pushUserBackup(uid, { loans: state.loans });
        }
      })();
    }
  }, [user, state.isLoading, state.loans]);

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
