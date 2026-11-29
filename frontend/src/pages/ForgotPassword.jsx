import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import client from '../api/client';
import { errorMessage } from '../lib/format';

export default function ForgotPassword() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [resendSeconds, setResendSeconds] = useState(0);

  useEffect(() => {
    if (resendSeconds === 0) return undefined;
    const timer = window.setTimeout(() => {
      setResendSeconds((remaining) => Math.max(remaining - 1, 0));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [resendSeconds]);

  async function sendCode(event) {
    event.preventDefault();
    setPending(true);
    setError('');
    try {
      const { data } = await client.post('/api/auth/forgot-password/', { email });
      setNotice(data.detail);
      setResendSeconds(60);
      setStep(2);
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setPending(false);
    }
  }

  async function resendCode() {
    setPending(true);
    setError('');
    try {
      const { data } = await client.post('/api/auth/forgot-password/', { email });
      setNotice(data.detail);
      setResendSeconds(60);
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setPending(false);
    }
  }

  async function verifyCode(event) {
    event.preventDefault();
    setPending(true);
    setError('');
    try {
      const { data } = await client.post('/api/auth/verify-otp/', { email, otp });
      navigate('/reset-password', { state: { email, resetToken: data.token } });
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="auth-container">
      <div className="auth-card">
        <p className="mb-2 text-sm font-semibold uppercase tracking-widest text-accent">Password recovery · Step {step} of 3</p>
        <h1 className="auth-title">{step === 1 ? 'Reset your password' : 'Verify your email'}</h1>
        <p className="auth-subtitle">
          {step === 1
            ? 'Enter your account email and we’ll send a verification code if it’s registered.'
            : `Enter the 6-digit code sent to ${email}.`}
        </p>
        {error && <div className="alert alert-error" role="alert">{error}</div>}
        {notice && <div className="alert alert-info" role="status">{notice}</div>}
        {step === 1 ? (
          <form onSubmit={sendCode}>
            <div className="form-group">
              <label className="form-label" htmlFor="reset-email">Email address</label>
              <input
                id="reset-email"
                className="form-input"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </div>
            <button className="btn btn-primary w-full" type="submit" disabled={pending}>
              {pending ? 'Sending…' : 'Send code'}
            </button>
          </form>
        ) : (
          <form onSubmit={verifyCode}>
            <div className="form-group">
              <label className="form-label" htmlFor="reset-otp">6-digit code</label>
              <input
                id="reset-otp"
                className="form-input text-center font-mono tracking-[0.4em]"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength="6"
                required
                value={otp}
                onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))}
              />
            </div>
            <button className="btn btn-primary w-full" type="submit" disabled={pending || otp.length !== 6}>
              {pending ? 'Verifying…' : 'Verify'}
            </button>
            <button
              className="mt-4 w-full text-sm font-medium text-accent hover:underline disabled:cursor-not-allowed disabled:text-muted"
              type="button"
              disabled={pending || resendSeconds > 0}
              onClick={resendCode}
            >
              {resendSeconds > 0 ? `Resend code in ${resendSeconds}s` : 'Resend code'}
            </button>
            <button
              className="mt-3 w-full text-sm text-muted hover:text-accent"
              type="button"
              onClick={() => {
                setStep(1);
                setOtp('');
                setNotice('');
                setError('');
                setResendSeconds(0);
              }}
            >
              Use a different email
            </button>
          </form>
        )}
        <p className="mt-5 text-center text-sm"><Link to="/login">Back to sign in</Link></p>
      </div>
    </section>
  );
}
