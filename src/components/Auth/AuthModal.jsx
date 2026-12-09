import React, { useState, useEffect } from 'react';
import AuthService from '../../services/AuthService';
import Avatar from '../Avatar/Avatar';
import { getDefaultAvatarConfig } from '../../services/AvatarService';
import './AuthModal.css';

const AuthModal = ({ isOpen: propIsOpen, initialView = 'login', onClose }) => {
  const [isOpen, setIsOpen] = useState(propIsOpen || false);
  const [currentView, setCurrentView] = useState(initialView); // 'login' | 'signup' | 'verify' | 'forgot' | 'reset'

  // Form fields
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [gender, setGender] = useState('male'); // 'male' | 'female'
  const [verificationCode, setVerificationCode] = useState('');
  const [resetCode, setResetCode] = useState('');

  // UI state
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [devCodeHint, setDevCodeHint] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);

  // Sync propIsOpen
  useEffect(() => {
    if (propIsOpen !== undefined) {
      setIsOpen(propIsOpen);
    }
  }, [propIsOpen]);

  // Global open event listener
  useEffect(() => {
    const handler = (e) => {
      setIsOpen(true);
      if (e.detail?.initialView) {
        setCurrentView(e.detail.initialView);
      }
      setErrorMsg('');
      setSuccessMsg('');
    };
    window.addEventListener('open-auth-modal', handler);
    return () => window.removeEventListener('open-auth-modal', handler);
  }, []);

  // Cooldown timer
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => setResendCooldown(c => c - 1), 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const handleClose = () => {
    setIsOpen(false);
    setErrorMsg('');
    setSuccessMsg('');
    setDevCodeHint('');
    if (onClose) onClose();
  };

  // ── 1. HANDLE SIGN UP ──────────────────────────────────────────────
  const handleRegister = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!name.trim()) return setErrorMsg('Please enter your full name.');
    if (!email.trim()) return setErrorMsg('Please enter a valid email address.');
    if (password.length < 6) return setErrorMsg('Password must be at least 6 characters.');

    setIsLoading(true);
    try {
      const res = await AuthService.register({
        name: name.trim(),
        email: email.trim(),
        password,
        gender
      });

      setSuccessMsg(res.message || "Account created! Please verify your email.");
      if (res.verificationCode) {
        setDevCodeHint(res.verificationCode);
      }
      setCurrentView('verify');
    } catch (err) {
      setErrorMsg(err.message || 'Registration failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  // ── 2. HANDLE LOGIN ────────────────────────────────────────────────
  const handleLogin = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!email.trim() || !password) {
      return setErrorMsg('Please enter your email and password.');
    }

    setIsLoading(true);
    try {
      const res = await AuthService.login({ email: email.trim(), password });
      window.dispatchEvent(new CustomEvent('toast-notification', {
        detail: { message: `Welcome back, ${res.user.name}! 💚`, type: 'success' }
      }));
      handleClose();
    } catch (err) {
      setErrorMsg(err.message || 'Invalid email or password.');
    } finally {
      setIsLoading(false);
    }
  };

  // ── 3. HANDLE VERIFY EMAIL ─────────────────────────────────────────
  const handleVerify = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!verificationCode.trim()) {
      return setErrorMsg('Please enter the 6-digit verification code.');
    }

    setIsLoading(true);
    try {
      const res = await AuthService.verifyEmail(email.trim(), verificationCode.trim());
      window.dispatchEvent(new CustomEvent('toast-notification', {
        detail: { message: res.message || 'Email verified successfully!', type: 'success' }
      }));
      handleClose();
    } catch (err) {
      setErrorMsg(err.message || 'Verification failed. Please check the code.');
    } finally {
      setIsLoading(false);
    }
  };

  // ── 4. RESEND VERIFICATION CODE ────────────────────────────────────
  const handleResendCode = async () => {
    if (resendCooldown > 0) return;
    setErrorMsg('');
    setSuccessMsg('');

    try {
      const res = await AuthService.resendVerification(email.trim());
      setSuccessMsg(res.message);
      if (res.verificationCode) setDevCodeHint(res.verificationCode);
      setResendCooldown(60);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to resend code.');
    }
  };

  // ── 5. HANDLE FORGOT PASSWORD ──────────────────────────────────────
  const handleForgotPassword = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!email.trim()) return setErrorMsg('Please enter your registered email address.');

    setIsLoading(true);
    try {
      const res = await AuthService.forgotPassword(email.trim());
      setSuccessMsg(res.message);
      if (res.resetCode) setDevCodeHint(res.resetCode);
      setCurrentView('reset');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to process request.');
    } finally {
      setIsLoading(false);
    }
  };

  // ── 6. HANDLE RESET PASSWORD ───────────────────────────────────────
  const handleResetPassword = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!resetCode.trim()) return setErrorMsg('Please enter the 6-digit reset code.');
    if (password.length < 6) return setErrorMsg('New password must be at least 6 characters.');
    if (password !== confirmPassword) return setErrorMsg('Passwords do not match.');

    setIsLoading(true);
    try {
      const res = await AuthService.resetPassword({
        email: email.trim(),
        code: resetCode.trim(),
        newPassword: password
      });
      window.dispatchEvent(new CustomEvent('toast-notification', {
        detail: { message: res.message || 'Password reset successfully!', type: 'success' }
      }));
      handleClose();
    } catch (err) {
      setErrorMsg(err.message || 'Password reset failed.');
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="auth-modal-backdrop" onClick={handleClose}>
      <div className="auth-modal-card" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="auth-modal-header">
          <div className="brand-logo-row">
            <span className="app-symbol">🌙</span>
            <span className="brand-title">Salat Journey Account</span>
          </div>
          <button className="auth-close-btn" onClick={handleClose} title="Close">✕</button>
        </div>

        {/* Alerts */}
        {errorMsg && (
          <div className="auth-alert error">
            <span className="material-symbols-outlined">error</span>
            <span>{errorMsg}</span>
          </div>
        )}
        {successMsg && (
          <div className="auth-alert success">
            <span className="material-symbols-outlined">check_circle</span>
            <span>{successMsg}</span>
          </div>
        )}

        {/* Offline dev code hint */}
        {devCodeHint && (
          <div className="auth-code-hint">
            <span>🔑 Verification / Reset Code: <strong>{devCodeHint}</strong></span>
          </div>
        )}

        {/* ── VIEW 1: SIGN IN (LOGIN) ─────────────────────────────────── */}
        {currentView === 'login' && (
          <form className="auth-form" onSubmit={handleLogin}>
            <div className="form-header-text">
              <h2>Welcome Back</h2>
              <p>Sign in to sync your Hasanat, streaks, and customized reciter audio.</p>
            </div>

            <div className="input-group">
              <label>Email Address</label>
              <input
                type="email"
                placeholder="name@example.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
                autoComplete="email"
              />
            </div>

            <div className="input-group">
              <div className="label-with-link">
                <label>Password</label>
                <button
                  type="button"
                  className="link-btn"
                  onClick={() => {
                    setErrorMsg('');
                    setSuccessMsg('');
                    setCurrentView('forgot');
                  }}
                >
                  Forgot password?
                </button>
              </div>
              <input
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
                autoComplete="current-password"
              />
            </div>

            <button type="submit" className="auth-submit-btn" disabled={isLoading}>
              {isLoading ? 'Signing In...' : 'Sign In'}
            </button>

            <div className="switch-view-footer">
              <span>Don't have an account?</span>
              <button
                type="button"
                className="link-btn bold"
                onClick={() => {
                  setErrorMsg('');
                  setSuccessMsg('');
                  setCurrentView('signup');
                }}
              >
                Create Account
              </button>
            </div>
          </form>
        )}

        {/* ── VIEW 2: SIGN UP (REGISTRATION WITH GENDER) ─────────────── */}
        {currentView === 'signup' && (
          <form className="auth-form" onSubmit={handleRegister}>
            <div className="form-header-text">
              <h2>Create Student Account</h2>
              <p>Choose your avatar style and recitation voice.</p>
            </div>

            {/* Gender Selection with Live Avatar Preview */}
            <div className="gender-selector-section">
              <label className="section-label">Select Your Identity:</label>
              <div className="gender-cards-row">
                <div
                  className={`gender-choice-card ${gender === 'male' ? 'active' : ''}`}
                  onClick={() => setGender('male')}
                >
                  <div className="avatar-preview-wrap">
                    <Avatar config={getDefaultAvatarConfig('male')} size={52} />
                  </div>
                  <div className="card-info">
                    <strong>🧔 Brother</strong>
                    <span>Male avatars & brother voice</span>
                  </div>
                </div>

                <div
                  className={`gender-choice-card ${gender === 'female' ? 'active' : ''}`}
                  onClick={() => setGender('female')}
                >
                  <div className="avatar-preview-wrap">
                    <Avatar config={getDefaultAvatarConfig('female')} size={52} />
                  </div>
                  <div className="card-info">
                    <strong>🧕 Sister</strong>
                    <span>Female avatars & sister voice</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="input-group">
              <label>Full Name</label>
              <input
                type="text"
                placeholder="e.g. Ali Reza or Fatima Zahra"
                value={name}
                onChange={e => setName(e.target.value)}
                required
                autoComplete="name"
              />
            </div>

            <div className="input-group">
              <label>Email Address</label>
              <input
                type="email"
                placeholder="name@example.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
                autoComplete="email"
              />
            </div>

            <div className="input-group">
              <label>Create Password (min. 6 characters)</label>
              <input
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
                autoComplete="new-password"
                minLength={6}
              />
            </div>

            <button type="submit" className="auth-submit-btn" disabled={isLoading}>
              {isLoading ? 'Creating Account...' : 'Create Account'}
            </button>

            <div className="switch-view-footer">
              <span>Already have an account?</span>
              <button
                type="button"
                className="link-btn bold"
                onClick={() => {
                  setErrorMsg('');
                  setSuccessMsg('');
                  setCurrentView('login');
                }}
              >
                Sign In
              </button>
            </div>
          </form>
        )}

        {/* ── VIEW 3: VERIFY EMAIL ────────────────────────────────────── */}
        {currentView === 'verify' && (
          <form className="auth-form" onSubmit={handleVerify}>
            <div className="form-header-text">
              <h2>Verify Your Email</h2>
              <p>We sent a 6-digit verification code to <strong>{email}</strong>.</p>
            </div>

            <div className="input-group">
              <label>6-Digit Verification Code</label>
              <input
                type="text"
                className="code-input"
                placeholder="123456"
                maxLength={6}
                value={verificationCode}
                onChange={e => setVerificationCode(e.target.value.replace(/\D/g, ''))}
                autoFocus
                required
              />
            </div>

            <button type="submit" className="auth-submit-btn" disabled={isLoading}>
              {isLoading ? 'Verifying...' : 'Verify Email'}
            </button>

            <div className="resend-row">
              <button
                type="button"
                className="link-btn"
                onClick={handleResendCode}
                disabled={resendCooldown > 0}
              >
                {resendCooldown > 0 ? `Resend code in ${resendCooldown}s` : 'Resend Verification Code'}
              </button>
            </div>
          </form>
        )}

        {/* ── VIEW 4: FORGOT PASSWORD ─────────────────────────────────── */}
        {currentView === 'forgot' && (
          <form className="auth-form" onSubmit={handleForgotPassword}>
            <div className="form-header-text">
              <h2>Reset Password</h2>
              <p>Enter your email and we'll send a 6-digit password reset code.</p>
            </div>

            <div className="input-group">
              <label>Email Address</label>
              <input
                type="email"
                placeholder="name@example.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
                autoComplete="email"
                autoFocus
              />
            </div>

            <button type="submit" className="auth-submit-btn" disabled={isLoading}>
              {isLoading ? 'Sending...' : 'Send Reset Code'}
            </button>

            <div className="switch-view-footer">
              <button
                type="button"
                className="link-btn"
                onClick={() => {
                  setErrorMsg('');
                  setSuccessMsg('');
                  setCurrentView('login');
                }}
              >
                ← Back to Sign In
              </button>
            </div>
          </form>
        )}

        {/* ── VIEW 5: RESET PASSWORD ──────────────────────────────────── */}
        {currentView === 'reset' && (
          <form className="auth-form" onSubmit={handleResetPassword}>
            <div className="form-header-text">
              <h2>Set New Password</h2>
              <p>Enter the 6-digit code sent to your email and your new password.</p>
            </div>

            <div className="input-group">
              <label>6-Digit Reset Code</label>
              <input
                type="text"
                className="code-input"
                placeholder="123456"
                maxLength={6}
                value={resetCode}
                onChange={e => setResetCode(e.target.value.replace(/\D/g, ''))}
                required
                autoFocus
              />
            </div>

            <div className="input-group">
              <label>New Password (min. 6 characters)</label>
              <input
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
                minLength={6}
              />
            </div>

            <div className="input-group">
              <label>Confirm New Password</label>
              <input
                type="password"
                placeholder="••••••••"
                value={confirmPassword}
                onChange={e => setConfirmPassword(e.target.value)}
                required
                minLength={6}
              />
            </div>

            <button type="submit" className="auth-submit-btn" disabled={isLoading}>
              {isLoading ? 'Updating...' : 'Reset Password & Sign In'}
            </button>

            <div className="switch-view-footer">
              <button
                type="button"
                className="link-btn"
                onClick={() => {
                  setErrorMsg('');
                  setSuccessMsg('');
                  setCurrentView('login');
                }}
              >
                ← Back to Sign In
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default AuthModal;
