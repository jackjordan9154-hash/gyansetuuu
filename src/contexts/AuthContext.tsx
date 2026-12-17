import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import {
  auth,
  db,
  SUPER_ADMIN_EMAIL,
  serverTimestamp,
  handleFirestoreError,
  OperationType,
  logOutUser,
} from '../lib/firebase.ts';
import type { UserProfile, UserRole } from '../types/index.ts';

interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  isSuperAdmin: boolean;
  preferredLanguage: string;
  setPreferredLanguage: (lang: string) => void;
  refreshProfile: () => Promise<void>;
  saveUserProfile: (data: Omit<UserProfile, 'uid' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateUserProfileFields: (fields: Partial<UserProfile>) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [preferredLanguage, setPreferredLanguageState] = useState<string>(() => {
    try {
      return localStorage.getItem('gyansetu_lang') || 'English';
    } catch {
      return 'English';
    }
  });

  const isSuperAdmin = Boolean(
    firebaseUser?.emailVerified &&
      (firebaseUser.email === SUPER_ADMIN_EMAIL || profile?.role === 'super_admin'),
  );

  const fetchProfile = useCallback(async (user: User | null) => {
    if (!user) {
      setProfile(null);
      return;
    }
    try {
      const snap = await getDoc(doc(db, 'users', user.uid));
      if (snap.exists()) {
        const data = snap.data() as UserProfile;
        setProfile(data);
        if (data.preferredLanguage) {
          setPreferredLanguageState(data.preferredLanguage);
        }
      } else {
        setProfile(null);
      }
    } catch (err) {
      console.error('Failed to load user profile:', err);
      setProfile(null);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      await fetchProfile(user);
      setAuthReady(true);
    });
    return unsub;
  }, [fetchProfile]);

  const setPreferredLanguage = useCallback((lang: string) => {
    setPreferredLanguageState(lang);
    try {
      localStorage.setItem('gyansetu_lang', lang);
    } catch {
      // ignore storage quota
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    await fetchProfile(auth.currentUser);
  }, [fetchProfile]);

  const saveUserProfile = useCallback(
    async (data: Omit<UserProfile, 'uid' | 'createdAt' | 'updatedAt'>) => {
      const user = auth.currentUser;
      if (!user) throw new Error('You must sign in first.');

      const isAdminEmail = user.email === SUPER_ADMIN_EMAIL && user.emailVerified;
      const safeRole: UserRole =
        data.role === 'super_admin' && !isAdminEmail ? 'student' : data.role;
      const safeVerification = isAdminEmail
        ? 'verified'
        : safeRole === 'student' || safeRole === 'parent'
          ? 'verified'
          : 'pending';

      const payload: Record<string, unknown> = {
        uid: user.uid,
        email: (data.email || user.email || '').slice(0, 200),
        fullName: data.fullName.trim().slice(0, 120),
        role: safeRole,
        preferredLanguage: (data.preferredLanguage || 'English').slice(0, 40),
        verificationStatus: safeVerification,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      if (data.classLevel) payload.classLevel = data.classLevel.slice(0, 32);
      if (data.board) payload.board = data.board.slice(0, 40);
      if (data.schoolId) payload.schoolId = data.schoolId.slice(0, 128);
      if (data.schoolName) payload.schoolName = data.schoolName.slice(0, 160);
      if (data.state) payload.state = data.state.slice(0, 80);
      if (data.city) payload.city = data.city.slice(0, 80);
      if (data.subjectsTaught) payload.subjectsTaught = data.subjectsTaught.slice(0, 240);
      if (data.classesTaught) payload.classesTaught = data.classesTaught.slice(0, 120);
      if (typeof data.parentalConsentConfirmed === 'boolean') {
        payload.parentalConsentConfirmed = data.parentalConsentConfirmed;
      }

      try {
        await setDoc(doc(db, 'users', user.uid), payload);
        await fetchProfile(user);
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `users/${user.uid}`);
      }
    },
    [fetchProfile],
  );

  const updateUserProfileFields = useCallback(
    async (fields: Partial<UserProfile>) => {
      const user = auth.currentUser;
      if (!user) throw new Error('You must sign in first.');

      const allowed: Record<string, unknown> = { updatedAt: serverTimestamp() };
      const keys = [
        'fullName', 'classLevel', 'board', 'schoolId', 'schoolName',
        'state', 'city', 'preferredLanguage', 'subjectsTaught', 'classesTaught',
        'parentalConsentConfirmed',
      ] as const;
      for (const key of keys) {
        if (fields[key] !== undefined) {
          allowed[key] = fields[key];
        }
      }

      try {
        await updateDoc(doc(db, 'users', user.uid), allowed);
        await fetchProfile(user);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
      }
    },
    [fetchProfile],
  );

  const signOut = useCallback(async () => {
    await logOutUser();
    setProfile(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        authReady,
        isSuperAdmin,
        preferredLanguage,
        setPreferredLanguage,
        refreshProfile,
        saveUserProfile,
        updateUserProfileFields,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
