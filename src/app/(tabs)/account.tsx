/**
 * Account tab — optional email/password login and cloud backup status.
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
import { Colors, Spacing, FontSize, FontWeight, BorderRadius } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useSyncStatus } from '@/utils/syncStatus';

type Mode = 'signin' | 'signup';

export default function AccountScreen() {
  const { user, isAuthLoading, authError, isSubmitting, signIn, signUp, signOutUser, resetPassword, clearAuthError } =
    useAuth();
  const syncStatus = useSyncStatus();
  const [mode, setMode] = useState<Mode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetSent, setResetSent] = useState(false);

  const isEmailValid = email.includes('@') && email.trim().length > 3;
  const isPasswordValid = password.length >= 6;
  const isValid = isEmailValid && isPasswordValid;

  const handleSubmit = () => {
    if (!isValid || isSubmitting) return;
    if (mode === 'signin') {
      signIn(email.trim(), password);
    } else {
      signUp(email.trim(), password);
    }
  };

  const handleForgotPassword = async () => {
    if (!isEmailValid) return;
    setResetSent(false);
    try {
      await resetPassword(email.trim());
      setResetSent(true);
    } catch {
      // authError already set by resetPassword
    }
  };

  if (isAuthLoading) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <View style={styles.centered}>
          <Text style={styles.loadingText}>Loading…</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (user) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <Text style={styles.title}>Account</Text>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Signed in as</Text>
            <Text style={styles.emailText}>{user.email}</Text>
          </View>
          {syncStatus.state === 'error' ? (
            <Text style={styles.errorText}>{syncStatus.error}</Text>
          ) : (
            <Text style={styles.statusText}>
              {syncStatus.state === 'synced' ? '☁ Synced with the cloud' : '☁ Connecting…'}
            </Text>
          )}
          <Pressable style={styles.logoutButton} onPress={signOutUser}>
            <Text style={styles.logoutText}>Log Out</Text>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.title}>Account</Text>
          <Text style={styles.subtitle}>
            Sign in to back up your entries and loans to the cloud and sync them across devices.
          </Text>

          <View style={styles.inputGroup}>
            <View style={styles.segment}>
              <Pressable
                style={[styles.segmentItem, mode === 'signin' && styles.segmentItemActive]}
                onPress={() => setMode('signin')}
              >
                <Text style={[styles.segmentText, mode === 'signin' && styles.segmentTextActive]}>
                  Sign In
                </Text>
              </Pressable>
              <Pressable
                style={[styles.segmentItem, mode === 'signup' && styles.segmentItemActive]}
                onPress={() => setMode('signup')}
              >
                <Text style={[styles.segmentText, mode === 'signup' && styles.segmentTextActive]}>
                  Create Account
                </Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Email</Text>
            <TextInput
              style={styles.input}
              value={email}
              onChangeText={(text) => {
                setEmail(text);
                setResetSent(false);
                clearAuthError();
              }}
              placeholder="you@example.com"
              placeholderTextColor={Colors.textTertiary}
              autoCapitalize="none"
              keyboardType="email-address"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Password</Text>
            <TextInput
              style={styles.input}
              value={password}
              onChangeText={(text) => {
                setPassword(text);
                clearAuthError();
              }}
              placeholder="At least 6 characters"
              placeholderTextColor={Colors.textTertiary}
              secureTextEntry
            />
          </View>

          {authError && <Text style={styles.errorText}>{authError}</Text>}
          {resetSent && (
            <Text style={styles.successText}>Password reset email sent.</Text>
          )}

          <Pressable
            onPress={handleSubmit}
            disabled={!isValid || isSubmitting}
            style={[styles.submitButton, (!isValid || isSubmitting) && styles.submitButtonDisabled]}
          >
            <Text style={[styles.submitText, (!isValid || isSubmitting) && styles.submitTextDisabled]}>
              {mode === 'signin' ? 'Sign In' : 'Create Account'}
            </Text>
          </Pressable>

          <Pressable onPress={handleForgotPassword} style={styles.forgotPasswordButton}>
            <Text style={styles.forgotPasswordText}>Forgot password?</Text>
          </Pressable>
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
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    fontSize: FontSize.md,
    color: Colors.textSecondary,
  },
  scrollContent: {
    padding: Spacing.xl,
    paddingBottom: Spacing.huge,
  },
  title: {
    fontSize: FontSize.xxl,
    fontWeight: FontWeight.bold,
    color: Colors.textPrimary,
    marginBottom: Spacing.sm,
  },
  subtitle: {
    fontSize: FontSize.md,
    color: Colors.textSecondary,
    lineHeight: 20,
    marginBottom: Spacing.xxl,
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
  emailText: {
    fontSize: FontSize.lg,
    color: Colors.textPrimary,
  },
  statusText: {
    fontSize: FontSize.md,
    color: Colors.positive,
    marginBottom: Spacing.xxl,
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
  errorText: {
    fontSize: FontSize.sm,
    color: Colors.negative,
    marginBottom: Spacing.lg,
  },
  successText: {
    fontSize: FontSize.sm,
    color: Colors.positive,
    marginBottom: Spacing.lg,
  },
  submitButton: {
    backgroundColor: Colors.primary,
    paddingVertical: Spacing.lg,
    borderRadius: BorderRadius.md,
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
  forgotPasswordButton: {
    marginTop: Spacing.lg,
    alignItems: 'center',
  },
  forgotPasswordText: {
    fontSize: FontSize.sm,
    color: Colors.primary,
  },
  logoutButton: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.negative,
    paddingVertical: Spacing.lg,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
  },
  logoutText: {
    fontSize: FontSize.md,
    fontWeight: FontWeight.semibold,
    color: Colors.negative,
  },
});
