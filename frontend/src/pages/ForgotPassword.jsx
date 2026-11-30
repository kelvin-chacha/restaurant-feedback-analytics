import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import client from '../api/client';
import Alert from '../components/Alert';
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
        <h1 className="auth-title text-center">Forgot Password</h1>
        {error && <Alert tone="error">{error}</Alert>}
        {notice && <Alert tone="success">{notice}</Alert>}
        {step === 1 ? (
          <form onSubmit={sendCode}>
            <div className="form-group">
              <label className="form-label" htmlFor="reset-email">Email</label>
              <div className="input-with-icon">
                <svg className="input-icon" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></svg>
                <input id="reset-email" className="form-input" type="email" required autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} />
              </div>
            </div>
            <button className="btn btn-primary full-width" type="submit" disabled={pending}>
              {pending ? 'Sending…' : 'Send code'}
            </button>
          </form>
        ) : (
          <form onSubmit={verifyCode}>
            <div className="form-group">
              <label className="form-label" htmlFor="reset-otp">6-digit code</label>
              <input
                id="reset-otp"
                className="form-input otp-input"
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
            <button className="btn btn-primary full-width" type="submit" disabled={pending || otp.length !== 6}>
              {pending ? 'Verifying…' : 'Verify'}
            </button>
            <button
              className="auth-secondary-action"
              type="button"
              disabled={pending || resendSeconds > 0}
              onClick={resendCode}
            >
              {resendSeconds > 0 ? `Resend code in ${resendSeconds}s` : 'Resend code'}
            </button>
            <button
              className="auth-secondary-action auth-secondary-action-muted"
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
        <p className="auth-back-link"><Link to="/login">Back to sign in</Link></p>
      </div>
    </section>
  );
}
