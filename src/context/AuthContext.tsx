import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut as firebaseSignOut, User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import { emailToAssignmentId, sanitizeText } from '../lib/utils';
import { FIELD_LIMITS, UserAccount, UserRole } from '../types/bimbel';

interface AuthContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  userProfile: UserAccount | null;
  loadingProfile: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserAccount | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const syncUserProfile = useCallback(async (user: User): Promise<UserAccount | null> => {
    const emailLower = (user.email || '').trim().toLowerCase();
    const userPath = `users/${user.uid}`;

    try {
      const userRef = doc(db, 'users', user.uid);
      const userSnap = await getDoc(userRef);

      if (userSnap.exists()) {
        const existingData = userSnap.data() as UserAccount;

        // Ensure bootstrapped admin has admins/{uid} marker
        if (
          emailLower === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase() &&
          user.emailVerified
        ) {
          const adminRef = doc(db, 'admins', user.uid);
          const adminSnap = await getDoc(adminRef);
          if (!adminSnap.exists()) {
            await setDoc(adminRef, {
              uid: user.uid,
              email: emailLower,
              displayName: existingData.displayName || user.displayName || 'Admin Bimbel',
              createdAt: serverTimestamp(),
            });
          }
        }
        return existingData;
      }

      // First-time login: determine initial role securely
      let initialRole: UserRole = 'parent';
      let prefillName = sanitizeText(user.displayName || emailLower.split('@')[0] || 'Pengguna', FIELD_LIMITS.displayName);
      let prefillWhatsapp = '';

      if (emailLower === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase() && user.emailVerified) {
        initialRole = 'admin';
      } else if (emailLower && user.emailVerified) {
        try {
          const assignId = emailToAssignmentId(emailLower);
          const assignSnap = await getDoc(doc(db, 'roleAssignments', assignId));
          if (assignSnap.exists()) {
            const assignData = assignSnap.data();
            if (
              assignData.role === 'admin' ||
              assignData.role === 'tutor' ||
              assignData.role === 'parent'
            ) {
              initialRole = assignData.role;
              if (assignData.name) prefillName = sanitizeText(assignData.name, FIELD_LIMITS.displayName);
              if (assignData.whatsapp) prefillWhatsapp = assignData.whatsapp;
            }
          }
        } catch {
          // If no assignment exists or not accessible, keep safe default 'parent'
        }
      }

      if (initialRole === 'admin') {
        await setDoc(doc(db, 'admins', user.uid), {
          uid: user.uid,
          email: emailLower,
          displayName: prefillName,
          createdAt: serverTimestamp(),
        });
      }

      const newProfilePayload = {
        uid: user.uid,
        email: emailLower,
        displayName: prefillName,
        role: initialRole,
        whatsapp: prefillWhatsapp,
        address: '',
        occupation: '',
        notes: '',
        tutorId: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      await setDoc(userRef, newProfilePayload);
      const createdSnap = await getDoc(userRef);
      return createdSnap.exists() ? (createdSnap.data() as UserAccount) : null;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, userPath);
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!firebaseUser) return;
    setLoadingProfile(true);
    try {
      const profile = await syncUserProfile(firebaseUser);
      setUserProfile(profile);
    } finally {
      setLoadingProfile(false);
    }
  }, [firebaseUser, syncUserProfile]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthError(null);
      if (!user) {
        setUserProfile(null);
        setLoadingProfile(false);
        setAuthReady(true);
        return;
      }

      setLoadingProfile(true);
      try {
        const profile = await syncUserProfile(user);
        setUserProfile(profile);
      } catch (err) {
        setAuthError(
          err instanceof Error ? err.message : 'Gagal memuat profil pengguna.'
        );
      } finally {
        setLoadingProfile(false);
        setAuthReady(true);
      }
    });
    return unsubscribe;
  }, [syncUserProfile]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal login dengan Google.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError('Login Google gagal atau diblokir browser. Pastikan pop-up diizinkan.');
      }
    }
  }, []);

  const signOut = useCallback(async () => {
    await firebaseSignOut(auth);
    setUserProfile(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        authReady,
        firebaseUser,
        userProfile,
        loadingProfile,
        authError,
        signInWithGoogle,
        signOut,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
