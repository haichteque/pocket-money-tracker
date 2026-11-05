/**
 * Edit Loan — modal for person, amount, direction, currency, and note.
 */
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { LoanForm } from '@/components/LoanForm';
import { useLoans } from '@/context/LoansContext';
import { Colors, Spacing, FontSize, FontWeight, BorderRadius } from '@/constants/theme';
import { getRepaidAmount, isClearedBalance } from '@/utils/helpers';

export default function EditLoanScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { getLoan, updateLoan } = useLoans();
  const loan = getLoan(id ?? '');

  if (!loan) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>Loan not found</Text>
          <Pressable onPress={() => router.back()} style={styles.errorButton}>
            <Text style={styles.errorButtonText}>Go Back</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const repaid = getRepaidAmount(loan.repayments);

  return (
    <LoanForm
      headerTitle="Edit Loan"
      submitLabel="Save"
      initialPerson={loan.person}
      initialAmount={String(loan.amount)}
      initialCurrency={loan.currency}
      initialDirection={loan.direction}
      initialNote={loan.note}
      minAmount={repaid}
      onSubmit={(values) => {
        const remaining = values.amount - repaid;
        updateLoan({
          ...loan,
          person: values.person,
          amount: values.amount,
          currency: values.currency,
          direction: values.direction,
          note: values.note,
          settled: isClearedBalance(remaining) ? true : loan.settled,
        });
        router.back();
      }}
    />
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    fontSize: FontSize.lg,
    color: Colors.textSecondary,
    marginBottom: Spacing.lg,
  },
  errorButton: {
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.xxl,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.sm,
  },
  errorButtonText: {
    color: Colors.white,
    fontWeight: FontWeight.semibold,
  },
});
