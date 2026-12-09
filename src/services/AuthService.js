/**
 * AuthService — Client-side authentication and session management.
 *
 * Connects to the Express backend (/api/auth/*) and syncs user credentials,
 * verification state, gender personalization, and avatar configuration.
 */

import VoiceTransformationService, { VOICE_TYPES } from './VoiceTransformationService';
import { getDefaultAvatarConfig } from './AvatarService';

const STORAGE_KEY_TOKEN = 'salat_auth_token';
const STORAGE_KEY_USER = 'salat_auth_user';

function getStoredToken() {
  try {
    return localStorage.getItem(STORAGE_KEY_TOKEN);
  } catch {
    return null;
  }
}

function getStoredUser() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_USER);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function setSession(user, token) {
  try {
    if (token) localStorage.setItem(STORAGE_KEY_TOKEN, token);
    if (user) {
      // Ensure user has avatarConfig
      if (!user.avatarConfig) {
        user.avatarConfig = getDefaultAvatarConfig(user.gender);
      }
      localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(user));

      // Automatically sync student reciter voice based on gender
      const preferredVoice = user.gender === 'female' ? VOICE_TYPES.SISTER : VOICE_TYPES.BROTHER;
      VoiceTransformationService.setStudentVoice(preferredVoice);
    }
    window.dispatchEvent(new CustomEvent('auth-state-change', { detail: { user, token } }));
    window.dispatchEvent(new Event('progress-update'));
  } catch (e) {
    console.warn('[AuthService] Failed to set session:', e);
  }
}

function clearSession() {
  try {
    localStorage.removeItem(STORAGE_KEY_TOKEN);
    localStorage.removeItem(STORAGE_KEY_USER);
    window.dispatchEvent(new CustomEvent('auth-state-change', { detail: { user: null, token: null } }));
    window.dispatchEvent(new Event('progress-update'));
  } catch (e) {
    console.warn('[AuthService] Failed to clear session:', e);
  }
}

export const AuthService = {
  getToken: getStoredToken,
  getCurrentUser: getStoredUser,
  isAuthenticated: () => !!getStoredToken() && !!getStoredUser(),
  isSuperAdmin: () => getStoredUser()?.role === 'superadmin',
  isVerified: () => {
    const u = getStoredUser();
    return !!u && !!u.isVerified;
  },

  // 1. REGISTER
  register: async ({ name, email, password, gender }) => {
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password, gender })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Registration failed.');
      }

      setSession(data.user, data.token);
      return data;
    } catch (err) {
      console.error('[AuthService] Register error:', err);
      throw err;
    }
  },

  // 2. LOGIN
  login: async ({ email, password }) => {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Login failed.');
      }

      setSession(data.user, data.token);
      return data;
    } catch (err) {
      console.error('[AuthService] Login error:', err);
      throw err;
    }
  },

  // 3. VERIFY EMAIL
  verifyEmail: async (email, code) => {
    try {
      const res = await fetch('/api/auth/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, code })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Verification failed.');
      }

      const current = getStoredUser() || {};
      const updated = { ...current, ...data.user, isVerified: true };
      setSession(updated, getStoredToken());
      return data;
    } catch (err) {
      console.error('[AuthService] Verify error:', err);
      throw err;
    }
  },

  // 4. RESEND VERIFICATION CODE
  resendVerification: async (email) => {
    try {
      const res = await fetch('/api/auth/resend-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to resend verification code.');
      }
      return data;
    } catch (err) {
      console.error('[AuthService] Resend error:', err);
      throw err;
    }
  },

  // 5. FORGOT PASSWORD
  forgotPassword: async (email) => {
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to send password reset code.');
      }
      return data;
    } catch (err) {
      console.error('[AuthService] Forgot password error:', err);
      throw err;
    }
  },

  // 6. RESET PASSWORD
  resetPassword: async ({ email, code, newPassword }) => {
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, code, newPassword })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Password reset failed.');
      }

      setSession(data.user, data.token);
      return data;
    } catch (err) {
      console.error('[AuthService] Reset password error:', err);
      throw err;
    }
  },

  // 7. SYNC CURRENT USER FROM SERVER (ME)
  refreshUser: async () => {
    const token = getStoredToken();
    if (!token) return null;

    try {
      const res = await fetch('/api/auth/me', {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok && data.user) {
        setSession(data.user, token);
        return data.user;
      }
      clearSession();
      return null;
    } catch (err) {
      console.warn('[AuthService] Refresh user error:', err);
      return getStoredUser();
    }
  },

  // 8. UPDATE PROFILE (Name, Gender, AvatarConfig, ReciterVoice)
  updateProfile: async (updates) => {
    const token = getStoredToken();
    const current = getStoredUser();

    // Optimistically update local user
    const updated = { ...current, ...updates };
    setSession(updated, token);

    if (token) {
      try {
        await fetch('/api/auth/update-profile', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify(updates)
        });
      } catch (err) {
        console.warn('[AuthService] Cloud update profile sync failed:', err);
      }
    }

    return updated;
  },

  // 9. LOGOUT
  logout: async () => {
    const token = getStoredToken();
    if (token) {
      try {
        await fetch('/api/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` }
        });
      } catch (err) {
        console.warn('[AuthService] Server logout notification failed:', err);
      }
    }
    clearSession();
  }
};

export default AuthService;
