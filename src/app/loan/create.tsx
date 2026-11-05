/**
 * Create Loan — modal for a new lent or borrowed amount.
 */
import { useRouter } from 'expo-router';
import { LoanForm } from '@/components/LoanForm';
import { useLoans } from '@/context/LoansContext';

export default function CreateLoanScreen() {
  const router = useRouter();
  const { addLoan } = useLoans();

  return (
    <LoanForm
      headerTitle="New Loan"
      submitLabel="Create"
      onSubmit={(values) => {
        const loan = addLoan(
          values.person,
          values.amount,
          values.currency,
          values.direction,
          values.note
        );
        router.replace(`/loan/${loan.id}`);
      }}
    />
  );
}
