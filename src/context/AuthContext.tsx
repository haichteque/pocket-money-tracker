/**
 * React Context for Firebase email/password authentication.
 * Login is optional — the app works fully offline without it.
 */
import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  type User,
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  sendPasswordResetEmail,
} from 'firebase/auth';
import { auth } from '@/utils/firebase';

const NOT_CONFIGURED_MESSAGE =
  'Cloud backup isn\'t set up yet. See FIREBASE_SETUP.md to enable it.';

function mapAuthError(code: string): string {
  switch (code) {
    case 'auth/invalid-email':
      return 'That email address looks invalid.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Incorrect email or password.';
    case 'auth/email-already-in-use':
      return 'An account with that email already exists.';
    case 'auth/weak-password':
      return 'Password should be at least 6 characters.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Try again later.';
    default:
      return 'Something went wrong. Please try again.';
  }
}

interface AuthContextValue {
  user: User | null;
  isAuthLoading: boolean;
  authError: string | null;
  isSubmitting: boolean;
  signUp: (email: string, password: string) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signOutUser: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!auth) {
      setIsAuthLoading(false);
      return;
    }
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setIsAuthLoading(false);
    });
    return unsubscribe;
  }, []);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const signUp = useCallback(async (email: string, password: string) => {
    if (!auth) {
      setAuthError(NOT_CONFIGURED_MESSAGE);
      return;
    }
    setAuthError(null);
    setIsSubmitting(true);
    try {
      await createUserWithEmailAndPassword(auth, email, password);
    } catch (error: any) {
      setAuthError(mapAuthError(error?.code));
    } finally {
      setIsSubmitting(false);
    }
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    if (!auth) {
      setAuthError(NOT_CONFIGURED_MESSAGE);
      return;
    }
    setAuthError(null);
    setIsSubmitting(true);
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (error: any) {
      setAuthError(mapAuthError(error?.code));
    } finally {
      setIsSubmitting(false);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    if (!auth) return;
    setAuthError(null);
    try {
      await firebaseSignOut(auth);
    } catch (error: any) {
      setAuthError(mapAuthError(error?.code));
    }
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    if (!auth) {
      setAuthError(NOT_CONFIGURED_MESSAGE);
      throw new Error(NOT_CONFIGURED_MESSAGE);
    }
    setAuthError(null);
    setIsSubmitting(true);
    try {
      await sendPasswordResetEmail(auth, email);
    } catch (error: any) {
      setAuthError(mapAuthError(error?.code));
      throw error;
    } finally {
      setIsSubmitting(false);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthLoading,
        authError,
        isSubmitting,
        signUp,
        signIn,
        signOutUser,
        resetPassword,
        clearAuthError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
