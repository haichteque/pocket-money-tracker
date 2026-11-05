/**
 * Loan detail — balance, repayments, and settled toggle.
 */
import React, { useState, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  FlatList,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useLoans } from '@/context/LoansContext';
import { RepaymentRow } from '@/components/RepaymentRow';
import {
  Colors,
  Spacing,
  FontSize,
  FontWeight,
  BorderRadius,
  Shadow,
} from '@/constants/theme';
import {
  formatCurrency,
  formatDate,
  getLoanRemaining,
  getRepaidAmount,
  isClearedBalance,
  MONEY_EPSILON,
} from '@/utils/helpers';

export default function LoanDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { getLoan, updateLoan, deleteLoan, addRepayment, deleteRepayment } = useLoans();

  const [amountInput, setAmountInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const amountInputRef = useRef<TextInput>(null);
  const listRef = useRef<FlatList>(null);

  const loan = getLoan(id ?? '');

  const scrollToBottom = useCallback(() => {
    setTimeout(() => {
      listRef.current?.scrollToEnd({ animated: true });
    }, 150);
  }, []);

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
  const remaining = Math.max(0, getLoanRemaining(loan));
  const cleared = isClearedBalance(getLoanRemaining(loan));
  const amount = parseFloat(amountInput);
  const canAdd =
    !isNaN(amount) && amount > 0 && amount <= remaining + MONEY_EPSILON && !cleared;

  const handleAddRepayment = () => {
    if (!canAdd) return;
    addRepayment(loan.id, amount, noteInput.trim());
    setAmountInput('');
    setNoteInput('');
    amountInputRef.current?.focus();
  };

  const handleDeleteLoan = () => {
    Alert.alert(
      'Delete Loan',
      `Are you sure you want to delete the loan with "${loan.person}"? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            deleteLoan(loan.id);
            router.back();
          },
        },
      ]
    );
  };

  const handleToggleSettled = () => {
    updateLoan({ ...loan, settled: !loan.settled });
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.backButton}>
            <Text style={styles.backArrow}>←</Text>
          </Pressable>
          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle} numberOfLines={1}>
              {loan.person}
            </Text>
            <Text style={styles.headerDate}>{formatDate(loan.createdAt)}</Text>
          </View>
          <View style={styles.headerActions}>
            <Pressable
              onPress={() => router.push(`/loan/edit/${loan.id}`)}
              style={styles.headerActionButton}
            >
              <Text style={styles.headerActionText}>Edit</Text>
            </Pressable>
            <Pressable onPress={handleDeleteLoan} style={styles.headerActionButton}>
              <Text style={[styles.headerActionText, { color: Colors.negative }]}>✕</Text>
            </Pressable>
          </View>
        </View>

        <FlatList
          ref={listRef}
          data={loan.repayments}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <RepaymentRow
              repayment={item}
              currency={loan.currency}
              onDelete={(repaymentId) => deleteRepayment(loan.id, repaymentId)}
            />
          )}
          ListHeaderComponent={
            <View style={styles.summary}>
              <View style={styles.summaryTop}>
                <View
                  style={[
                    styles.directionPill,
                    loan.direction === 'borrowed' && styles.directionBorrowed,
                  ]}
                >
                  <Text style={styles.directionText}>
                    {loan.direction === 'lent' ? 'I lent' : 'I borrowed'}
                  </Text>
                </View>
                {loan.settled && <Text style={styles.settledLabel}>Settled</Text>}
              </View>

              <View style={styles.statsRow}>
                <View style={styles.stat}>
                  <Text style={styles.statLabel}>Original</Text>
                  <Text style={styles.statValue}>{formatCurrency(loan.amount, loan.currency)}</Text>
                </View>
                <View style={styles.stat}>
                  <Text style={styles.statLabel}>Repaid</Text>
                  <Text style={styles.statValue}>{formatCurrency(repaid, loan.currency)}</Text>
                </View>
                <View style={[styles.stat, styles.statRight]}>
                  <Text style={styles.statLabel}>Remaining</Text>
                  <Text style={[styles.statValue, { color: Colors.primaryLight }]}>
                    {formatCurrency(remaining, loan.currency)}
                  </Text>
                </View>
              </View>

              {loan.note.length > 0 && <Text style={styles.note}>{loan.note}</Text>}

              {cleared ? (
                <Text style={styles.paidOff}>Paid off</Text>
              ) : (
                <Pressable onPress={handleToggleSettled} style={styles.settleButton}>
                  <Text style={styles.settleButtonText}>
                    {loan.settled ? 'Reopen' : 'Mark settled'}
                  </Text>
                </Pressable>
              )}

              <Text style={styles.sectionTitle}>Repayments</Text>
            </View>
          }
          ListEmptyComponent={
            <View style={styles.emptyRepayments}>
              <Text style={styles.emptyText}>No repayments yet</Text>
            </View>
          }
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        />

        <View style={styles.addContainer}>
          <View style={styles.addInputs}>
            <TextInput
              ref={amountInputRef}
              style={[styles.input, styles.amountInput]}
              value={amountInput}
              onChangeText={(text) => setAmountInput(text.replace(/[^0-9.]/g, ''))}
              placeholder="Amount"
              placeholderTextColor={Colors.textTertiary}
              keyboardType="numeric"
              editable={!cleared}
              returnKeyType="next"
              onFocus={scrollToBottom}
            />
            <TextInput
              style={[styles.input, styles.noteInput]}
              value={noteInput}
              onChangeText={setNoteInput}
              placeholder="Note"
              placeholderTextColor={Colors.textTertiary}
              editable={!cleared}
              returnKeyType="done"
              onFocus={scrollToBottom}
              onSubmitEditing={handleAddRepayment}
            />
            <Pressable
              onPress={handleAddRepayment}
              style={[styles.addButton, !canAdd && styles.addButtonDisabled]}
              disabled={!canAdd}
            >
              <Text style={styles.addButtonText}>+</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  flex: {
    flex: 1,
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  backButton: {
    padding: Spacing.sm,
    marginRight: Spacing.sm,
  },
  backArrow: {
    fontSize: FontSize.xl,
    color: Colors.textPrimary,
  },
  headerCenter: {
    flex: 1,
  },
  headerTitle: {
    fontSize: FontSize.lg,
    fontWeight: FontWeight.semibold,
    color: Colors.textPrimary,
  },
  headerDate: {
    fontSize: FontSize.xs,
    color: Colors.textTertiary,
    marginTop: 2,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  headerActionButton: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
  },
  headerActionText: {
    fontSize: FontSize.md,
    color: Colors.primary,
    fontWeight: FontWeight.medium,
  },
  summary: {
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.md,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  summaryTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.lg,
  },
  directionPill: {
    backgroundColor: Colors.surfaceHighlight,
    borderRadius: BorderRadius.round,
    paddingHorizontal: Spacing.md,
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
  settledLabel: {
    fontSize: FontSize.sm,
    fontWeight: FontWeight.semibold,
    color: Colors.positive,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  stat: {
    flex: 1,
    gap: 2,
  },
  statRight: {
    alignItems: 'flex-end',
  },
  statLabel: {
    fontSize: FontSize.xs,
    color: Colors.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  statValue: {
    fontSize: FontSize.md,
    fontWeight: FontWeight.semibold,
    color: Colors.textPrimary,
  },
  note: {
    marginTop: Spacing.lg,
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
    lineHeight: 20,
  },
  settleButton: {
    alignSelf: 'flex-start',
    marginTop: Spacing.lg,
    backgroundColor: Colors.surfaceHighlight,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.sm,
  },
  settleButtonText: {
    fontSize: FontSize.sm,
    fontWeight: FontWeight.semibold,
    color: Colors.textPrimary,
  },
  paidOff: {
    marginTop: Spacing.lg,
    fontSize: FontSize.sm,
    fontWeight: FontWeight.semibold,
    color: Colors.positive,
  },
  sectionTitle: {
    marginTop: Spacing.xl,
    fontSize: FontSize.xs,
    fontWeight: FontWeight.medium,
    color: Colors.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  listContent: {
    paddingBottom: Spacing.lg,
  },
  emptyRepayments: {
    paddingVertical: Spacing.xxl,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: FontSize.md,
    color: Colors.textTertiary,
  },
  addContainer: {
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    backgroundColor: Colors.surface,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    paddingBottom: Spacing.lg,
  },
  addInputs: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  input: {
    backgroundColor: Colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    fontSize: FontSize.md,
    color: Colors.textPrimary,
  },
  amountInput: {
    flex: 1,
  },
  noteInput: {
    flex: 1.4,
  },
  addButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    ...Shadow.sm,
  },
  addButtonDisabled: {
    backgroundColor: Colors.surfaceHighlight,
  },
  addButtonText: {
    fontSize: FontSize.xxl,
    fontWeight: FontWeight.regular,
    color: Colors.white,
    marginTop: -1,
  },
});
