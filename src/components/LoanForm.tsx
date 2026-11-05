/**
 * Shared form for creating and editing a loan.
 */
import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  Pressable,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  Colors,
  Spacing,
  FontSize,
  FontWeight,
  BorderRadius,
  CURRENCIES,
} from '@/constants/theme';
import type { LoanDirection } from '@/types';
import { formatCurrency, MONEY_EPSILON } from '@/utils/helpers';

export interface LoanFormValues {
  person: string;
  amount: number;
  currency: string;
  direction: LoanDirection;
  note: string;
}

interface LoanFormProps {
  headerTitle: string;
  submitLabel: string;
  initialPerson?: string;
  initialAmount?: string;
  initialCurrency?: string;
  initialDirection?: LoanDirection;
  initialNote?: string;
  minAmount?: number;
  onSubmit: (values: LoanFormValues) => void;
}

export function LoanForm({
  headerTitle,
  submitLabel,
  initialPerson = '',
  initialAmount = '',
  initialCurrency = 'PKR',
  initialDirection = 'lent',
  initialNote = '',
  minAmount = 0,
  onSubmit,
}: LoanFormProps) {
  const router = useRouter();
  const [person, setPerson] = useState(initialPerson);
  const [amount, setAmount] = useState(initialAmount);
  const [currency, setCurrency] = useState(initialCurrency);
  const [direction, setDirection] = useState<LoanDirection>(initialDirection);
  const [note, setNote] = useState(initialNote);
  const [showCurrencyPicker, setShowCurrencyPicker] = useState(false);

  const selectedCurrency = CURRENCIES.find((item) => item.code === currency);
  const amountNum = parseFloat(amount);
  const meetsMinimum =
    !isNaN(amountNum) &&
    amountNum > 0 &&
    (minAmount > 0 ? amountNum + MONEY_EPSILON >= minAmount : true);
  const isValid = person.trim().length > 0 && meetsMinimum;

  const handleSubmit = () => {
    if (!isValid) return;
    onSubmit({
      person: person.trim(),
      amount: amountNum,
      currency,
      direction,
      note: note.trim(),
    });
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.backButton}>
            <Text style={styles.backText}>Cancel</Text>
          </Pressable>
          <Text style={styles.headerTitle}>{headerTitle}</Text>
          <Pressable
            onPress={handleSubmit}
            disabled={!isValid}
            style={[styles.submitButton, !isValid && styles.submitButtonDisabled]}
          >
            <Text style={[styles.submitText, !isValid && styles.submitTextDisabled]}>
              {submitLabel}
            </Text>
          </Pressable>
        </View>

        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Person</Text>
            <TextInput
              style={styles.input}
              value={person}
              onChangeText={setPerson}
              placeholder="Who is this with?"
              placeholderTextColor={Colors.textTertiary}
              autoFocus
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Direction</Text>
            <View style={styles.segment}>
              <Pressable
                style={[styles.segmentItem, direction === 'lent' && styles.segmentItemActive]}
                onPress={() => setDirection('lent')}
              >
                <Text style={[styles.segmentText, direction === 'lent' && styles.segmentTextActive]}>
                  I lent
                </Text>
              </Pressable>
              <Pressable
                style={[styles.segmentItem, direction === 'borrowed' && styles.segmentItemActive]}
                onPress={() => setDirection('borrowed')}
              >
                <Text
                  style={[styles.segmentText, direction === 'borrowed' && styles.segmentTextActive]}
                >
                  I borrowed
                </Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Original Amount</Text>
            <View style={styles.budgetRow}>
              <Pressable
                style={styles.currencySelector}
                onPress={() => setShowCurrencyPicker(!showCurrencyPicker)}
              >
                <Text style={styles.currencySymbol}>{selectedCurrency?.symbol}</Text>
                <Text style={styles.currencyCode}>{currency}</Text>
                <Text style={styles.chevron}>▼</Text>
              </Pressable>
              <TextInput
                style={[styles.input, styles.budgetInput]}
                value={amount}
                onChangeText={(text) => {
                  const cleaned = text.replace(/[^0-9.]/g, '');
                  setAmount(cleaned);
                }}
                placeholder="5000"
                placeholderTextColor={Colors.textTertiary}
                keyboardType="numeric"
              />
            </View>
            {minAmount > 0 && (
              <Text style={styles.hint}>
                Already repaid {formatCurrency(minAmount, currency)}. The original amount has to
                stay at least that high.
              </Text>
            )}
          </View>

          {showCurrencyPicker && (
            <View style={styles.currencyList}>
              {CURRENCIES.map((cur) => (
                <Pressable
                  key={cur.code}
                  style={[styles.currencyItem, currency === cur.code && styles.currencyItemActive]}
                  onPress={() => {
                    setCurrency(cur.code);
                    setShowCurrencyPicker(false);
                  }}
                >
                  <Text
                    style={[
                      styles.currencyItemSymbol,
                      currency === cur.code && styles.currencyItemTextActive,
                    ]}
                  >
                    {cur.symbol}
                  </Text>
                  <View style={styles.currencyItemInfo}>
                    <Text
                      style={[
                        styles.currencyItemCode,
                        currency === cur.code && styles.currencyItemTextActive,
                      ]}
                    >
                      {cur.code}
                    </Text>
                    <Text style={styles.currencyItemName}>{cur.name}</Text>
                  </View>
                  {currency === cur.code && <Text style={styles.checkmark}>✓</Text>}
                </Pressable>
              ))}
            </View>
          )}

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Note</Text>
            <TextInput
              style={[styles.input, styles.noteInput]}
              value={note}
              onChangeText={setNote}
              placeholder="Optional"
              placeholderTextColor={Colors.textTertiary}
              multiline
            />
          </View>
        </ScrollView>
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  backButton: {
    paddingVertical: Spacing.xs,
    paddingRight: Spacing.md,
    minWidth: 64,
  },
  backText: {
    fontSize: FontSize.md,
    color: Colors.textSecondary,
  },
  headerTitle: {
    fontSize: FontSize.lg,
    fontWeight: FontWeight.semibold,
    color: Colors.textPrimary,
  },
  submitButton: {
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.sm,
    minWidth: 64,
    alignItems: 'center',
  },
  submitButtonDisabled: {
    backgroundColor: Colors.surfaceElevated,
  },
  submitText: {
    fontSize: FontSize.md,
    fontWeight: FontWeight.semibold,
    color: Colors.white,
  },
  submitTextDisabled: {
    color: Colors.textTertiary,
  },
  scrollContent: {
    padding: Spacing.xl,
    paddingBottom: Spacing.huge,
  },
  inputGroup: {
    marginBottom: Spacing.xxl,
  },
  label: {
    fontSize: FontSize.xs,
    fontWeight: FontWeight.medium,
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: Spacing.sm,
  },
  input: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.lg,
    fontSize: FontSize.lg,
    color: Colors.textPrimary,
  },
  noteInput: {
    minHeight: 96,
    textAlignVertical: 'top',
  },
  hint: {
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
    marginTop: Spacing.sm,
    lineHeight: 20,
  },
  segment: {
    flexDirection: 'row',
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.xs,
    gap: Spacing.xs,
  },
  segmentItem: {
    flex: 1,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.sm,
    alignItems: 'center',
  },
  segmentItemActive: {
    backgroundColor: Colors.primary,
  },
  segmentText: {
    fontSize: FontSize.md,
    fontWeight: FontWeight.medium,
    color: Colors.textSecondary,
  },
  segmentTextActive: {
    color: Colors.white,
  },
  budgetRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  currencySelector: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  currencySymbol: {
    fontSize: FontSize.lg,
    fontWeight: FontWeight.semibold,
    color: Colors.primary,
  },
  currencyCode: {
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
  },
  chevron: {
    fontSize: FontSize.xs,
    color: Colors.textTertiary,
    marginLeft: 2,
  },
  budgetInput: {
    flex: 1,
  },
  currencyList: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.xxl,
    overflow: 'hidden',
  },
  currencyItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  currencyItemActive: {
    backgroundColor: Colors.surfaceElevated,
  },
  currencyItemSymbol: {
    fontSize: FontSize.lg,
    fontWeight: FontWeight.semibold,
    color: Colors.textSecondary,
    width: 36,
  },
  currencyItemInfo: {
    flex: 1,
    marginLeft: Spacing.sm,
  },
  currencyItemCode: {
    fontSize: FontSize.md,
    fontWeight: FontWeight.medium,
    color: Colors.textPrimary,
  },
  currencyItemName: {
    fontSize: FontSize.xs,
    color: Colors.textTertiary,
  },
  currencyItemTextActive: {
    color: Colors.primary,
  },
  checkmark: {
    fontSize: FontSize.lg,
    color: Colors.primary,
    fontWeight: FontWeight.bold,
  },
});
