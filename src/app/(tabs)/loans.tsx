/**
 * Loans tab — outstanding lent and borrowed amounts.
 */
import React from 'react';
import { View, Text, FlatList, StyleSheet, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useLoans } from '@/context/LoansContext';
import { LoanCard } from '@/components/LoanCard';
import { FAB } from '@/components/FAB';
import { EmptyState } from '@/components/EmptyState';
import { Colors, Spacing, FontSize, FontWeight, BorderRadius } from '@/constants/theme';
import { formatCurrency, getOpenLoanTotals } from '@/utils/helpers';
import type { Loan } from '@/types';

export default function LoansScreen() {
  const router = useRouter();
  const { state } = useLoans();

  if (state.isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  const loans = [...state.loans].sort((a, b) => {
    if (a.settled !== b.settled) return a.settled ? 1 : -1;
    return b.createdAt.localeCompare(a.createdAt);
  });
  const totals = getOpenLoanTotals(state.loans);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Loans</Text>
        <Text style={styles.headerSubtitle}>Money lent and borrowed</Text>
      </View>

      {loans.length === 0 ? (
        <EmptyState
          icon="🤝"
          title="No loans yet"
          subtitle={'Tap the + button to track money\nyou lent or borrowed'}
        />
      ) : (
        <FlatList
          data={loans}
          keyExtractor={(item) => item.id}
          renderItem={({ item }: { item: Loan }) => (
            <LoanCard loan={item} onPress={() => router.push(`/loan/${item.id}`)} />
          )}
          ListHeaderComponent={
            <View style={styles.summary}>
              {totals.length === 0 ? (
                <Text style={styles.nothingOutstanding}>Nothing outstanding</Text>
              ) : (
                totals.map((total) => (
                  <View key={total.currency} style={styles.summaryCard}>
                    <Text style={styles.currencyLabel}>{total.currency}</Text>
                    <View style={styles.summaryRow}>
                      <View style={styles.summaryStat}>
                        <Text style={styles.summaryLabel}>Owed to you</Text>
                        <Text style={[styles.summaryValue, { color: Colors.positive }]}>
                          {formatCurrency(total.lent, total.currency)}
                        </Text>
                      </View>
                      <View style={[styles.summaryStat, styles.summaryStatRight]}>
                        <Text style={styles.summaryLabel}>You owe</Text>
                        <Text style={[styles.summaryValue, { color: Colors.negative }]}>
                          {formatCurrency(total.borrowed, total.currency)}
                        </Text>
                      </View>
                    </View>
                  </View>
                ))
              )}
            </View>
          }
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      )}

      <FAB onPress={() => router.push('/loan/create')} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background,
  },
  header: {
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.md,
  },
  headerTitle: {
    fontSize: FontSize.xxxl,
    fontWeight: FontWeight.heavy,
    color: Colors.textPrimary,
    letterSpacing: -0.5,
  },
  headerSubtitle: {
    fontSize: FontSize.md,
    color: Colors.textTertiary,
    marginTop: 4,
  },
  listContent: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: 200,
  },
  summary: {
    marginBottom: Spacing.lg,
    gap: Spacing.sm,
  },
  summaryCard: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
  },
  currencyLabel: {
    fontSize: FontSize.xs,
    fontWeight: FontWeight.medium,
    color: Colors.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: Spacing.sm,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  summaryStat: {
    gap: 2,
  },
  summaryStatRight: {
    alignItems: 'flex-end',
  },
  summaryLabel: {
    fontSize: FontSize.xs,
    color: Colors.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  summaryValue: {
    fontSize: FontSize.md,
    fontWeight: FontWeight.semibold,
  },
  nothingOutstanding: {
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
    marginBottom: Spacing.sm,
  },
});
