/**
 * Loan card for the loans list.
 */
import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Colors, Spacing, FontSize, FontWeight, BorderRadius, Shadow } from '@/constants/theme';
import type { Loan } from '@/types';
import { formatCurrency, formatDate, getLoanRemaining } from '@/utils/helpers';

interface LoanCardProps {
  loan: Loan;
  onPress: () => void;
}

export function LoanCard({ loan, onPress }: LoanCardProps) {
  const remaining = Math.max(0, getLoanRemaining(loan));
  const directionLabel = loan.direction === 'lent' ? 'Lent' : 'Borrowed';

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        loan.settled && styles.cardSettled,
        pressed && styles.cardPressed,
      ]}
    >
      <View style={styles.titleRow}>
        <Text style={styles.person} numberOfLines={1}>
          {loan.person}
        </Text>
        <View style={[styles.directionPill, loan.direction === 'borrowed' && styles.directionBorrowed]}>
          <Text style={styles.directionText}>{directionLabel}</Text>
        </View>
      </View>

      <Text style={styles.date}>{formatDate(loan.createdAt)}</Text>

      <View style={styles.footer}>
        <View>
          <Text style={styles.statLabel}>Remaining</Text>
          <Text style={styles.statValue}>{formatCurrency(remaining, loan.currency)}</Text>
        </View>
        {loan.settled && <Text style={styles.settledLabel}>Settled</Text>}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadow.sm,
  },
  cardSettled: {
    opacity: 0.55,
  },
  cardPressed: {
    backgroundColor: Colors.surfaceElevated,
    transform: [{ scale: 0.98 }],
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  person: {
    flex: 1,
    fontSize: FontSize.lg,
    fontWeight: FontWeight.semibold,
    color: Colors.textPrimary,
  },
  directionPill: {
    backgroundColor: Colors.surfaceHighlight,
    borderRadius: BorderRadius.round,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
  },
  directionBorrowed: {
    backgroundColor: Colors.surfaceElevated,
  },
  directionText: {
    fontSize: FontSize.xs,
    fontWeight: FontWeight.medium,
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  date: {
    fontSize: FontSize.xs,
    color: Colors.textTertiary,
    marginTop: 4,
    marginBottom: Spacing.md,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  statLabel: {
    fontSize: FontSize.xs,
    color: Colors.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  statValue: {
    fontSize: FontSize.md,
    fontWeight: FontWeight.semibold,
    color: Colors.textPrimary,
  },
  settledLabel: {
    fontSize: FontSize.sm,
    fontWeight: FontWeight.semibold,
    color: Colors.positive,
  },
});
