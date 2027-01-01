import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithCredential,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import { auth, googleProvider, isAdminUser } from '../firebase';

interface NativeFirebaseAuthPlugin {
  signInWithGoogle: (opts?: { skipNativeAuth?: boolean }) => Promise<{
    credential?: { idToken?: string; accessToken?: string };
  }>;
  signOut?: () => Promise<void>;
}

interface CapacitorGlobal {
  isNativePlatform?: () => boolean;
  Plugins?: {
    FirebaseAuthentication?: NativeFirebaseAuthPlugin;
  };
}

function getCapacitor(): CapacitorGlobal | undefined {
  return (window as { Capacitor?: CapacitorGlobal }).Capacitor;
}

function isNativeCapacitorApp(): boolean {
  const cap = getCapacitor();
  return typeof cap?.isNativePlatform === 'function' && Boolean(cap.isNativePlatform());
}

function getNativeFirebaseAuth(): NativeFirebaseAuthPlugin | undefined {
  return getCapacitor()?.Plugins?.FirebaseAuthentication;
}

const GUEST_SESSION_KEY = 'solo_leveling_guest_session_v1';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  signingIn: boolean;
  authError: string | null;
  authErrorCode: string | null;
  guestMode: boolean;
  isNativeApk: boolean;
  hasNativeGooglePlugin: boolean;
  clearAuthError: () => void;
  continueAsGuest: () => void;
  signInWithGoogle: () => Promise<User | null>;
  signOutUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authErrorCode, setAuthErrorCode] = useState<string | null>(null);
  const [guestMode, setGuestMode] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(GUEST_SESSION_KEY) === '1';
    } catch {
      return false;
    }
  });

  const isNativeApk = isNativeCapacitorApp();
  const hasNativeGooglePlugin = Boolean(getNativeFirebaseAuth()?.signInWithGoogle);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        setGuestMode(false);
        try {
          sessionStorage.removeItem(GUEST_SESSION_KEY);
        } catch {
          // ignore
        }
      }
    });
    return unsubscribe;
  }, []);

  const continueAsGuest = useCallback(() => {
    setGuestMode(true);
    try {
      sessionStorage.setItem(GUEST_SESSION_KEY, '1');
    } catch {
      // ignore
    }
  }, []);

  const signInWithGoogle = useCallback(async (): Promise<User | null> => {
    setAuthError(null);
    setAuthErrorCode(null);
    setSigningIn(true);
    const host = window.location.hostname || 'localhost';

    try {
      // Inside a compiled Android Capacitor APK: use native Google Sign-In bridge so we never hit
      // the external Chrome blank white page / "missing initial state" sessionStorage error.
      if (isNativeCapacitorApp()) {
        const nativeAuth = getNativeFirebaseAuth();
        if (nativeAuth?.signInWithGoogle) {
          const result = await nativeAuth.signInWithGoogle({ skipNativeAuth: false });
          const idToken = result?.credential?.idToken;
          if (!idToken) {
            throw new Error('Native Google Sign-In did not return an ID token. Check SHA-1 & google-services.json.');
          }
          const credential = GoogleAuthProvider.credential(idToken);
          const cred = await signInWithCredential(auth, credential);
          return cred.user;
        }
        setAuthErrorCode('native/plugin-missing');
        setAuthError(
          'This APK build was compiled without google-services.json, so in-app Gmail Sign-In is disabled to prevent the blank browser redirect. Tap "Continue Offline" below, or open the hosted app link in Chrome/Safari to sync Gmail.'
        );
        return null;
      }

      // Standard web, mobile browser, and installed PWA flow
      const cred = await signInWithPopup(auth, googleProvider);
      return cred.user;
    } catch (error) {
      const code = (error as { code?: string })?.code || '';
      const msg = error instanceof Error ? error.message : String(error);
      setAuthErrorCode(code || null);

      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthError(null);
        setAuthErrorCode(null);
      } else if (code === 'auth/popup-blocked') {
        setAuthError('Popup was blocked. Allow popups for this site and try again.');
      } else if (code === 'auth/unauthorized-domain') {
        setAuthError(
          `Domain "${host}" is not yet authorized in Firebase Auth. Add it under Firebase Console → Authentication → Settings → Authorized domains.`
        );
      } else if (code === 'auth/missing-initial-state' || msg.toLowerCase().includes('missing initial state')) {
        setAuthError(
          'Browser storage blocked the sign-in session. Allow popups/cookies or open the app directly in Chrome (not an in-app browser).'
        );
      } else if (code === 'auth/operation-not-supported-in-this-environment') {
        setAuthError(
          'Google Sign-In popup is not supported in this browser/WebView. Open the hosted app link in Chrome or Safari to link Gmail.'
        );
      } else {
        setAuthError(msg || 'Google sign-in failed.');
      }
      return null;
    } finally {
      setSigningIn(false);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    setAuthError(null);
    setAuthErrorCode(null);
    try {
      const nativeAuth = getNativeFirebaseAuth();
      if (isNativeCapacitorApp() && nativeAuth?.signOut) {
        await nativeAuth.signOut();
      }
    } catch {
      // ignore native sign-out error
    }
    await signOut(auth);
  }, []);

  const isAdmin = isAdminUser(user);

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        isAdmin,
        signingIn,
        authError,
        authErrorCode,
        guestMode,
        isNativeApk,
        hasNativeGooglePlugin,
        clearAuthError: () => {
          setAuthError(null);
          setAuthErrorCode(null);
        },
        continueAsGuest,
        signInWithGoogle,
        signOutUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
