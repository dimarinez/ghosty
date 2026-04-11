import { useState } from 'react';
import { motion } from 'framer-motion';
import { sendOtp, verifyOtp } from '../lib/auth';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Step = 'enter_email' | 'enter_code';

export function LoginScreen() {
  const [step, setStep] = useState<Step>('enter_email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSendCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!EMAIL_RE.test(trimmed)) {
      setError('Please enter a valid email address');
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await sendOtp(trimmed);
      setEmail(trimmed);
      setStep('enter_code');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = code.replace(/\s+/g, '');
    if (!/^\d{8}$/.test(cleanCode)) {
      setError('Enter the 8-digit code from your email');
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await verifyOtp(email, cleanCode);
      // Auth state change listener in App.tsx handles the rest.
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleResend = async () => {
    setError(null);
    setBusy(true);
    try {
      await sendOtp(email);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleUseDifferentEmail = () => {
    setStep('enter_email');
    setCode('');
    setError(null);
  };

  return (
    <motion.div
      className="start-screen"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
    >
      <motion.div
        className="logo"
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ type: 'spring', delay: 0.1 }}
      >
        <img src="/ghosty-logo.png" alt="Ghosty" />
      </motion.div>

      <motion.h1
        className="title"
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.2 }}
      >
        GHOSTY
      </motion.h1>

      {step === 'enter_email' ? (
        <>
          <motion.p
            className="subtitle"
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.3 }}
          >
            Enter your email to play. We'll send you a code.
          </motion.p>

          <motion.form
            className="email-form"
            onSubmit={handleSendCode}
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.4 }}
          >
            <input
              type="email"
              className="email-input"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (error) setError(null);
              }}
              autoComplete="email"
              autoFocus
              required
              disabled={busy}
            />
            {error && <p className="email-error">{error}</p>}
            <motion.button
              type="submit"
              className="start-btn"
              disabled={busy}
              whileHover={{ scale: busy ? 1 : 1.05 }}
              whileTap={{ scale: busy ? 1 : 0.95 }}
            >
              {busy ? 'Sending…' : 'Send Code'}
            </motion.button>
          </motion.form>
        </>
      ) : (
        <>
          <motion.p
            className="subtitle"
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
          >
            We sent a code to <strong>{email}</strong>.
          </motion.p>

          <motion.form
            className="email-form"
            onSubmit={handleVerifyCode}
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.1 }}
          >
            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              className="email-input otp-input"
              placeholder="12345678"
              value={code}
              onChange={(e) => {
                setCode(e.target.value);
                if (error) setError(null);
              }}
              maxLength={8}
              autoFocus
              required
              disabled={busy}
            />
            {error && <p className="email-error">{error}</p>}
            <motion.button
              type="submit"
              className="start-btn"
              disabled={busy}
              whileHover={{ scale: busy ? 1 : 1.05 }}
              whileTap={{ scale: busy ? 1 : 0.95 }}
            >
              {busy ? 'Verifying…' : 'Verify'}
            </motion.button>

            <div className="auth-actions">
              <button
                type="button"
                className="link-btn"
                onClick={handleResend}
                disabled={busy}
              >
                Resend code
              </button>
              <span className="dot-sep">·</span>
              <button
                type="button"
                className="link-btn"
                onClick={handleUseDifferentEmail}
                disabled={busy}
              >
                Use a different email
              </button>
            </div>
          </motion.form>
        </>
      )}
    </motion.div>
  );
}
