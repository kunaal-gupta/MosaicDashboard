
import React, { useEffect, useState } from 'react';
import { User } from '../types';
import radarLogo from '../assets/Radar.png';

interface AdminLoginProps {
  isOpen: boolean;
  onClose: () => void;
  onLogin: (user: User) => void;
  title?: string;
  subtitle?: string;
  variant?: 'full' | 'compact';
  closeLabel?: string;
}
type RegisterForm = {
  email: string;
  fullName: string;
  phoneNumber: string;
  company: string;
  professionalRole: '' | 'Agent' | 'Buyer Client' | 'Property Builder';
  location: string;
  accessRole: '' | 'Agent' | 'Builder/Client';
  profilePhoto: File | null;
};

const initialRegisterForm: RegisterForm = {
  email: '',
  fullName: '',
  phoneNumber: '',
  company: '',
  professionalRole: '',
  location: '',
  accessRole: '',
  profilePhoto: null,
};

export const AdminLogin: React.FC<AdminLoginProps> = ({
  isOpen,
  onClose,
  onLogin,
  title = 'Welcome back',
  subtitle = 'Sign in to access your Radar workspace.',
  variant = 'full',
  closeLabel = 'Browse inventory',
}) => {
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState<'EMAIL' | 'OTP'>('EMAIL');
  const [mode, setMode] = useState<'LOGIN' | 'REGISTER'>('LOGIN');

  const [infoMsg, setInfoMsg] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [resendDelay, setResendDelay] = useState(0);

  const [registerForm, setRegisterForm] =
    useState<RegisterForm>(initialRegisterForm);

    const [loading, setLoading] = useState(false);
    const [resendDelay, setResendDelay] = useState(0);

    useEffect(() => {
      if (resendDelay <= 0) return;
      const timer = window.setTimeout(() => setResendDelay((seconds) => seconds - 1), 1000);
      return () => window.clearTimeout(timer);
    }, [resendDelay]);

    const timer = window.setTimeout(() => {
      setResendDelay((seconds) => seconds - 1);
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [resendDelay]);

  // =========================================================
  // REQUEST OTP
  // =========================================================
  const requestOTP = async () => {
    if (loading) return;

    setLoading(true);
    setError('');
    setInfoMsg('');

        setInfoMsg('Login code sent. It usually arrives within 30 seconds. Check spam or resend if it does not.');
        setStep('OTP');
        setOtp('');
        setResendDelay(30);
      } catch {
        setError('Something went wrong. Please try again.');
      } finally {
        setLoading(false);
      }

      setInfoMsg(
        'Login code sent. It usually arrives within 30 seconds.'
      );

      setStep('OTP');
      setOtp('');
      setResendDelay(30);
    } catch {
      setError('Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // =========================================================
  // VERIFY OTP
  // =========================================================
  const verifyOTP = async () => {
    if (loading) return;

    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/auth/verify-otp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email,
          otp,
        }),
      });

      if (!res.ok) {
        setError('Invalid or expired verification code.');
        return;
      }

      const data = await res.json();

      localStorage.setItem('mozaic_token', data.token);

      onLogin(data.user);
    } catch {
      setError('Unable to verify the code. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // =========================================================
  // REGISTRATION
  // =========================================================
  const submitRegistration = async () => {
    if (loading) return;

    setLoading(true);
    setError('');
    setInfoMsg('');

    try {
      const formData = new FormData();

      formData.append('email', registerForm.email);
      formData.append('fullName', registerForm.fullName);
      formData.append('phoneNumber', registerForm.phoneNumber);
      formData.append('company', registerForm.company);
      formData.append(
        'professionalRole',
        registerForm.professionalRole
      );
      formData.append('location', registerForm.location);
      formData.append('accessRole', registerForm.accessRole);

      if (registerForm.profilePhoto) {
        formData.append(
          'profilePhoto',
          registerForm.profilePhoto
        );
      }

      const res = await fetch('/api/auth/register', {
        method: 'POST',
        body: formData,
      });

      const payload = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(
          payload?.error || 'Unable to submit registration'
        );
      }

      setRegisterForm(initialRegisterForm);

      setInfoMsg(
        'Your profile has been created and is awaiting administrator approval. Please check your email for confirmation.'
      );

      setMode('LOGIN');
      setStep('EMAIL');
    } catch (err: any) {
      setError(
        err.message || 'Unable to submit registration'
      );
    } finally {
      setLoading(false);
    }
  };

  const updateRegisterField = <
    K extends keyof RegisterForm
  >(
    key: K,
    value: RegisterForm[K]
  ) => {
    setRegisterForm((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  if (!isOpen) return null;

  // =========================================================
  // LAYOUT
  // =========================================================
  const isCompact = variant === 'compact';

  const rootClass = isCompact
    ? `
        fixed inset-0 z-[5000]
        flex items-start justify-center
        overflow-y-auto
        bg-slate-950/75
        px-4 py-8 pt-20
        backdrop-blur-xl
      `
    : `
        fixed inset-0 z-[5000]
        flex overflow-hidden
        bg-slate-950
      `;

  const shellClass = isCompact
    ? `
        relative w-full
        ${
          mode === 'REGISTER'
            ? 'max-w-2xl'
            : 'max-w-lg'
        }
        overflow-hidden
        rounded-[28px]
        border border-white/[0.08]
        bg-white
        shadow-[0_30px_100px_rgba(0,0,0,0.55)]
      `
    : `
        flex h-full w-full
        flex-col lg:flex-row
      `;

  const formPanelClass = isCompact
    ? `
        relative
        flex w-full
        flex-col items-center justify-center
        overflow-y-auto
        bg-slate-800
        p-6 sm:p-10
      `
    : `
        relative
        flex w-full
        flex-col items-center justify-center
        overflow-y-auto
        bg-slate-900
        px-6 py-16
        sm:px-10
        lg:w-[46%]
        xl:px-16
      `;

  return (
    <div className={rootClass}>
      <div className={shellClass}>

        {/* =====================================================
            LEFT BRAND PANEL
        ====================================================== */}
        {!isCompact && (
          <div
            className="
              relative hidden overflow-hidden
              bg-slate-950
              lg:flex lg:w-[54%]
              lg:flex-col
              lg:items-center
              lg:justify-center
            "
          >
            {/* Background effects */}
            <div className="pointer-events-none absolute inset-0">
              <div
                className="
                  absolute -left-40 -top-40
                  h-[600px] w-[600px]
                  rounded-full
                  bg-emerald-500/[0.08]
                  blur-[150px]
                "
              />

              <div
                className="
                  absolute -bottom-52 -right-32
                  h-[600px] w-[600px]
                  rounded-full
                  bg-cyan-500/[0.05]
                  blur-[160px]
                "
              />

              <div
                className="absolute inset-0 opacity-[0.035]"
                style={{
                  backgroundImage:
                    'radial-gradient(circle, rgba(255,255,255,0.9) 1px, transparent 1px)',
                  backgroundSize: '32px 32px',
                }}
              />

              <div
                className="
                  absolute right-0 top-0
                  h-full w-px
                  bg-gradient-to-b
                  from-transparent
                  via-white/10
                  to-transparent
                "
              />
            </div>

            {/* Logo */}
            <div
              className="
                relative z-10
                flex w-full max-w-[680px]
                flex-col items-center
                px-12 text-center
              "
            >
              <img
                src={radarLogo}
                alt="Radar"
                className="
                  w-full max-w-[540px]
                  select-none
                  object-contain
                  drop-shadow-[0_25px_60px_rgba(0,0,0,0.35)]
                "
              />

              <div
                className="
                  mt-10
                  flex items-center gap-3
                  text-sm text-slate-500
                "
              >
                <span className="h-px w-10 bg-slate-700" />

                <span>
                  Property intelligence, simplified.
                </span>

                <span className="h-px w-10 bg-slate-700" />
              </div>
            </div>

            <div
              className="
                absolute bottom-8 left-10
                text-xs font-medium
                text-slate-600
              "
            >
              Mozaic Realty Group
            </div>
          </div>
        )}

        {/* =====================================================
            RIGHT PANEL
        ====================================================== */}
        <div className={formPanelClass}>

          {/* Browse inventory */}
          <button
            type="button"
            onClick={onClose}
            className="
              absolute right-5 top-5 z-20
              inline-flex items-center gap-2
              rounded-xl
              border border-white/[0.08]
              bg-white/[0.04]
              px-4 py-2.5
              text-xs font-semibold
              text-slate-400
              transition-all duration-200
              hover:border-white/[0.14]
              hover:bg-white/[0.08]
              hover:text-white
              sm:right-7 sm:top-7
            "
          >
            {closeLabel}

            <svg
              className="h-3.5 w-3.5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
            >
              <path
                d="M5 12h14M13 6l6 6-6 6"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>

          {/* ===================================================
              LOGIN
          ==================================================== */}
          {mode === 'LOGIN' ? (
            <div
              className="
                w-full max-w-[430px]
                animate-slide-up
              "
            >
              {/* Status */}
              <div
                className="
                  mb-8
                  inline-flex items-center gap-2
                  rounded-full
                  border border-emerald-400/15
                  bg-emerald-400/[0.07]
                  px-3 py-1.5
                "
              >
                <span className="relative flex h-1.5 w-1.5">
                  <span
                    className="
                      absolute inline-flex
                      h-full w-full
                      animate-ping
                      rounded-full
                      bg-emerald-400
                      opacity-50
                    "
                  />

                  <span
                    className="
                      relative inline-flex
                      h-1.5 w-1.5
                      rounded-full
                      bg-emerald-400
                    "
                  />
                </span>

                <span
                  className="
                    text-[11px]
                    font-semibold
                    tracking-wide
                    text-emerald-300
                  "
                >
                  Secure access
                </span>
              </div>

              {/* Heading */}
              <div className="mb-9">
                <h1
                  className="
                    text-[32px]
                    font-semibold
                    tracking-[-0.035em]
                    text-white
                    sm:text-[36px]
                  "
                >
                  {step === 'EMAIL'
                    ? title
                    : 'Check your inbox'}
                </h1>

                <p
                  className="
                    mt-3 max-w-sm
                    text-sm leading-6
                    text-slate-400
                  "
                >
                  {step === 'EMAIL' ? (
                    subtitle
                  ) : (
                    <>
                      Enter the 6-digit verification code
                      sent to{' '}
                      <span className="font-medium text-slate-200">
                        {email}
                      </span>
                      .
                    </>
                  )}
                </p>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();

                  step === 'EMAIL'
                    ? requestOTP()
                    : verifyOTP();
                }}
                className="space-y-5"
              >
                {/* =============================================
                    EMAIL
                ============================================== */}
                {step === 'EMAIL' && (
                  <div>
                    <label
                      htmlFor="login-email"
                      className="
                        mb-2 block
                        text-[13px]
                        font-medium
                        text-slate-300
                      "
                    >
                      Email address
                    </label>

                    <div className="group relative">
                      <div
                        className="
                          pointer-events-none
                          absolute inset-y-0 left-0
                          flex items-center
                          pl-4
                          text-slate-500
                          transition-colors
                          group-focus-within:text-emerald-400
                        "
                      >
                        <svg
                          className="h-[18px] w-[18px]"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth="1.8"
                            d="M3 6.75A2.25 2.25 0 015.25 4.5h13.5A2.25 2.25 0 0121 6.75v10.5a2.25 2.25 0 01-2.25 2.25H5.25A2.25 2.25 0 013 17.25V6.75zm.75-.75L12 12l8.25-6"
                          />
                        </svg>
                      </div>

                      <input
                        id="login-email"
                        type="email"
                        value={email}
                        onChange={(e) =>
                          setEmail(e.target.value)
                        }
                        placeholder="name@company.ca"
                        required
                        autoFocus
                        autoComplete="email"
                        className="
                          h-[54px] w-full
                          rounded-xl
                          border border-white/[0.09]
                          bg-white/[0.045]
                          pl-12 pr-4
                          text-[15px]
                          font-medium
                          text-white
                          outline-none
                          transition-all duration-200
                          placeholder:text-slate-600
                          hover:border-white/[0.15]
                          focus:border-emerald-400/50
                          focus:bg-white/[0.06]
                          focus:ring-4
                          focus:ring-emerald-400/[0.07]
                        "
                      />
                    </div>
                  </div>
                )}

                {/* =============================================
                    OTP
                ============================================== */}
                {step === 'OTP' && (
                  <>
                    {/* Current Email */}
                    <div
                      className="
                        flex items-center justify-between
                        rounded-xl
                        border border-white/[0.07]
                        bg-white/[0.025]
                        px-4 py-3
                      "
                    >
                      <div className="min-w-0">
                        <p
                          className="
                            text-[10px]
                            font-semibold
                            uppercase
                            tracking-[0.14em]
                            text-slate-500
                          "
                        >
                          Signing in as
                        </p>

                        <p
                          className="
                            mt-1 truncate
                            text-sm
                            font-medium
                            text-slate-300
                          "
                        >
                          {email}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setStep('EMAIL');
                          setOtp('');
                          setInfoMsg('');
                          setError('');
                        }}
                        className="
                          ml-4
                          text-xs
                          font-semibold
                          text-emerald-400
                          transition
                          hover:text-emerald-300
                        "
                      >
                        Change
                      </button>
                    </div>

                    <div>
                      <label
                        htmlFor="login-otp"
                        className="
                          mb-2 block
                          text-[13px]
                          font-medium
                          text-slate-300
                        "
                      >
                        Verification code
                      </label>

                      <input
                        id="login-otp"
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                        value={otp}
                        onChange={(e) =>
                          setOtp(
                            e.target.value.replace(
                              /\D/g,
                              ''
                            )
                          )
                        }
                        placeholder="000000"
                        required
                        autoFocus
                        className="
                          h-[60px] w-full
                          rounded-xl
                          border border-white/[0.09]
                          bg-white/[0.045]
                          px-5
                          text-center
                          text-xl
                          font-semibold
                          tracking-[0.45em]
                          text-white
                          outline-none
                          transition-all duration-200
                          placeholder:text-slate-700
                          hover:border-white/[0.15]
                          focus:border-emerald-400/50
                          focus:bg-white/[0.06]
                          focus:ring-4
                          focus:ring-emerald-400/[0.07]
                        "
                      />
                    </div>
                  </>
                )}

                {/* =============================================
                    SUCCESS / INFO MESSAGE
                ============================================== */}
                {infoMsg && step === 'EMAIL' && (
                  <div
                    className="
                      flex gap-3
                      rounded-xl
                      border border-emerald-400/10
                      bg-emerald-400/[0.055]
                      px-4 py-3
                    "
                  >
                    <svg
                      className="
                        mt-0.5 h-4 w-4
                        shrink-0
                        text-emerald-400
                      "
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                    >
                      <circle
                        cx="12"
                        cy="12"
                        r="9"
                        strokeWidth="2"
                      />

                      <path
                        d="M8.5 12l2.2 2.2 4.8-5"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>

                    <p
                      className="
                        text-xs leading-5
                        text-slate-300
                      "
                    >
                      {infoMsg}
                    </p>
                  </div>
                )}

                {/* =============================================
                    ERROR
                ============================================== */}
                {error && (
                  <div
                    className="
                      flex gap-3
                      rounded-xl
                      border border-red-400/15
                      bg-red-400/[0.06]
                      px-4 py-3
                    "
                  >
                    <svg
                      className="
                        mt-0.5 h-4 w-4
                        shrink-0
                        text-red-400
                      "
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                    >
                      <circle
                        cx="12"
                        cy="12"
                        r="9"
                        strokeWidth="2"
                      />

                <button disabled={loading} className="w-full bg-white text-slate-950 py-4 rounded-2xl font-black text-sm uppercase tracking-widest hover:bg-slate-100 transition-all disabled:opacity-50">
                  {loading ? 'Please wait…' : step === 'EMAIL' ? 'Send Login Code' : 'Verify & Sign In'}
                </button>
                {step === 'OTP' && (
                  <button
                    type="button"
                    onClick={requestOTP}
                    disabled={loading || resendDelay > 0}
                    className="w-full text-xs font-bold text-slate-300 transition hover:text-white disabled:cursor-not-allowed disabled:text-slate-600"
                  >
                    {resendDelay > 0 ? `Resend code in ${resendDelay}s` : 'Resend login code'}
                  </button>
                )}
              </form>

                {/* =============================================
                    PRIMARY BUTTON
                ============================================== */}
                <button
                  type="submit"
                  disabled={loading}
                  className="
                    group
                    flex h-[54px] w-full
                    items-center justify-center gap-2
                    rounded-xl
                    bg-emerald-400
                    px-5
                    text-sm
                    font-semibold
                    text-slate-950
                    shadow-[0_10px_30px_rgba(52,211,153,0.12)]
                    transition-all duration-200
                    hover:bg-emerald-300
                    hover:shadow-[0_12px_35px_rgba(52,211,153,0.18)]
                    active:scale-[0.99]
                    disabled:cursor-not-allowed
                    disabled:opacity-50
                  "
                >
                  {loading ? (
                    <>
                      <svg
                        className="h-4 w-4 animate-spin"
                        viewBox="0 0 24 24"
                        fill="none"
                      >
                        <circle
                          className="opacity-25"
                          cx="12"
                          cy="12"
                          r="9"
                          stroke="currentColor"
                          strokeWidth="3"
                        />

                        <path
                          className="opacity-75"
                          fill="currentColor"
                          d="M21 12a9 9 0 00-9-9v3a6 6 0 016 6h3z"
                        />
                      </svg>

                      Please wait…
                    </>
                  ) : (
                    <>
                      {step === 'EMAIL'
                        ? 'Continue with email'
                        : 'Verify & sign in'}

                      <svg
                        className="
                          h-4 w-4
                          transition-transform
                          group-hover:translate-x-0.5
                        "
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                      >
                        <path
                          d="M5 12h14M13 6l6 6-6 6"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </>
                  )}
                </button>

                {/* =============================================
                    RESEND
                ============================================== */}
                {step === 'OTP' && (
                  <div className="text-center">
                    <span className="text-xs text-slate-500">
                      Didn't receive the code?{' '}
                    </span>

                    <button
                      type="button"
                      onClick={requestOTP}
                      disabled={
                        loading || resendDelay > 0
                      }
                      className="
                        text-xs
                        font-semibold
                        text-slate-300
                        transition
                        hover:text-white
                        disabled:cursor-not-allowed
                        disabled:text-slate-600
                      "
                    >
                      {resendDelay > 0
                        ? `Resend in ${resendDelay}s`
                        : 'Resend code'}
                    </button>
                  </div>
                )}
              </form>

              {/* ===============================================
                  REGISTER CTA
              ================================================ */}
              {step === 'EMAIL' && (
                <div
                  className="
                    mt-10
                    border-t
                    border-white/[0.07]
                    pt-7
                    text-center
                  "
                >
                  <p className="text-sm text-slate-500">
                    New to Radar?{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setMode('REGISTER');
                        setError('');
                        setInfoMsg('');
                      }}
                      className="
                        font-semibold
                        text-slate-200
                        transition
                        hover:text-emerald-300
                      "
                    >
                      Request access
                    </button>
                  </p>

                  <p
                    className="
                      mt-2
                      text-[11px]
                      leading-5
                      text-slate-600
                    "
                  >
                    Access is provided to approved users and
                    partners.
                  </p>
                </div>
              )}
            </div>
          ) : (
            /* =================================================
               REGISTRATION
            ================================================== */
            <div
              className="
                w-full max-w-[640px]
                animate-slide-up
                py-8
              "
            >
              {/* Back button */}
              <button
                type="button"
                onClick={() => {
                  setMode('LOGIN');
                  setError('');
                  setInfoMsg('');
                }}
                className="
                  mb-8
                  inline-flex items-center gap-2
                  text-sm
                  font-medium
                  text-slate-400
                  transition
                  hover:text-white
                "
              >
                <svg
                  className="h-4 w-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                >
                  <path
                    d="M19 12H5M11 6l-6 6 6 6"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>

                Back to sign in
              </button>

              {/* Registration Heading */}
              <div className="mb-8">
                <div
                  className="
                    mb-4
                    inline-flex items-center gap-2
                    rounded-full
                    border border-emerald-400/15
                    bg-emerald-400/[0.07]
                    px-3 py-1.5
                  "
                >
                  <span
                    className="
                      h-1.5 w-1.5
                      rounded-full
                      bg-emerald-400
                    "
                  />

                  <span
                    className="
                      text-[11px]
                      font-semibold
                      tracking-wide
                      text-emerald-300
                    "
                  >
                    New profile
                  </span>
                </div>

                <h2
                  className="
                    text-[32px]
                    font-semibold
                    tracking-[-0.035em]
                    text-white
                  "
                >
                  Request Radar access
                </h2>

                <p
                  className="
                    mt-3 max-w-lg
                    text-sm
                    leading-6
                    text-slate-400
                  "
                >
                  Create your profile and submit an access
                  request. Your account will become available
                  after administrator approval.
                </p>
              </div>

              {/* Registration form */}
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  submitRegistration();
                }}
                className="
                  grid grid-cols-1 gap-4
                  md:grid-cols-2
                "
              >
                <Input
                  label="Email *"
                  type="email"
                  value={registerForm.email}
                  onChange={(value) =>
                    updateRegisterField(
                      'email',
                      value
                    )
                  }
                />

                <Input
                  label="Full Name *"
                  value={registerForm.fullName}
                  onChange={(value) =>
                    updateRegisterField(
                      'fullName',
                      value
                    )
                  }
                />

                <Input
                  label="Phone Number *"
                  type="tel"
                  value={registerForm.phoneNumber}
                  onChange={(value) =>
                    updateRegisterField(
                      'phoneNumber',
                      value
                        .replace(/\D/g, '')
                        .slice(0, 10)
                    )
                  }
                />

                <Input
                  label="Company *"
                  value={registerForm.company}
                  onChange={(value) =>
                    updateRegisterField(
                      'company',
                      value
                    )
                  }
                />

                <Select
                  label="Professional Role *"
                  value={registerForm.professionalRole}
                  onChange={(value) =>
                    updateRegisterField(
                      'professionalRole',
                      value as RegisterForm['professionalRole']
                    )
                  }
                  options={[
                    ['Agent', 'Agent'],
                    ['Buyer Client', 'Buyer Client'],
                    [
                      'Property Builder',
                      'Property Builder',
                    ],
                  ]}
                />

                <Select
                  label="Access Role *"
                  value={registerForm.accessRole}
                  onChange={(value) =>
                    updateRegisterField(
                      'accessRole',
                      value as RegisterForm['accessRole']
                    )
                  }
                  options={[
                    ['Agent', 'Agent'],
                    ['Builder/Client', 'Buyer Client'],
                  ]}
                />

                <Input
                  label="Location"
                  value={registerForm.location}
                  onChange={(value) =>
                    updateRegisterField(
                      'location',
                      value
                    )
                  }
                />

                {/* Profile Photo */}
                <div>
                  <label
                    className="
                      mb-2 block
                      text-[13px]
                      font-medium
                      text-slate-300
                    "
                  >
                    Profile photo
                  </label>

                  <input
                    type="file"
                    accept="image/*"
                    onChange={(event) =>
                      updateRegisterField(
                        'profilePhoto',
                        event.target.files?.[0] ??
                          null
                      )
                    }
                    className="
                      block h-[54px] w-full
                      cursor-pointer
                      rounded-xl
                      border border-white/[0.09]
                      bg-white/[0.045]
                      px-3 py-2.5
                      text-sm
                      text-slate-400
                      transition
                      file:mr-3
                      file:rounded-lg
                      file:border-0
                      file:bg-white/10
                      file:px-3
                      file:py-1.5
                      file:text-xs
                      file:font-semibold
                      file:text-slate-200
                      hover:border-white/[0.15]
                    "
                  />
                </div>

                {/* Registration error */}
                {error && (
                  <div
                    className="
                      md:col-span-2
                      flex gap-3
                      rounded-xl
                      border border-red-400/15
                      bg-red-400/[0.06]
                      px-4 py-3
                    "
                  >
                    <svg
                      className="
                        mt-0.5 h-4 w-4
                        shrink-0
                        text-red-400
                      "
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                    >
                      <circle
                        cx="12"
                        cy="12"
                        r="9"
                        strokeWidth="2"
                      />

                      <path
                        d="M12 8v5M12 16h.01"
                        strokeWidth="2"
                        strokeLinecap="round"
                      />
                    </svg>

                    <p
                      className="
                        text-xs
                        font-medium
                        text-red-300
                      "
                    >
                      {error}
                    </p>
                  </div>
                )}

                {/* Submit Registration */}
                <button
                  type="submit"
                  disabled={loading}
                  className="
                    md:col-span-2
                    mt-2
                    flex h-[54px] w-full
                    items-center justify-center
                    gap-2
                    rounded-xl
                    bg-emerald-400
                    text-sm
                    font-semibold
                    text-slate-950
                    shadow-[0_10px_30px_rgba(52,211,153,0.12)]
                    transition-all duration-200
                    hover:bg-emerald-300
                    hover:shadow-[0_12px_35px_rgba(52,211,153,0.18)]
                    active:scale-[0.99]
                    disabled:cursor-not-allowed
                    disabled:opacity-50
                  "
                >
                  {loading ? (
                    <>
                      <svg
                        className="h-4 w-4 animate-spin"
                        viewBox="0 0 24 24"
                        fill="none"
                      >
                        <circle
                          className="opacity-25"
                          cx="12"
                          cy="12"
                          r="9"
                          stroke="currentColor"
                          strokeWidth="3"
                        />

                        <path
                          className="opacity-75"
                          fill="currentColor"
                          d="M21 12a9 9 0 00-9-9v3a6 6 0 016 6h3z"
                        />
                      </svg>

                      Submitting…
                    </>
                  ) : (
                    <>
                      Create profile & request access

                      <svg
                        className="h-4 w-4"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                      >
                        <path
                          d="M5 12h14M13 6l6 6-6 6"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </>
                  )}
                </button>

                <p
                  className="
                    md:col-span-2
                    mt-1
                    text-center
                    text-[11px]
                    leading-5
                    text-slate-600
                  "
                >
                  Your profile will be reviewed before access
                  to Radar is enabled.
                </p>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
const Input = ({ label, value, onChange, type = 'text' }: { label: string; value: string; onChange: (value: string) => void; type?: string }) => (
  <div className="space-y-2">
    <label className="block text-[11px] font-black text-slate-400 uppercase tracking-widest ml-1">{label}</label>
    <input
      type={type}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      required={label.includes('*')}
      minLength={label.includes('Phone') ? 10 : undefined}
      maxLength={label.includes('Phone') ? 10 : undefined}
      pattern={label.includes('Phone') ? '[0-9]{10}' : undefined}
        onInvalid={(e) => {
    if (label.includes('Phone')) {
      e.currentTarget.setCustomValidity('Please enter a 10 digit phone number');
    }
  }}
  onInput={(e) => {
    e.currentTarget.setCustomValidity('');
  }}
      className="w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-sm font-bold text-white outline-none transition focus:border-white/30 focus:ring-4 focus:ring-white/5"
    />
  </div>
);

const Select = ({
  label,
  value,
  onChange,
  options
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: [string, string][];
}) => (
  <div className="space-y-2">
    <label className="block text-[11px] font-black text-slate-400 uppercase tracking-widest ml-1">
      {label}
    </label>

    <select
      value={value || ''}
      onChange={(event) => onChange(event.target.value)}
      required={label.includes('*')}
      className={`w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-sm font-bold outline-none transition focus:border-white/30 focus:ring-4 focus:ring-white/5 ${
        value ? 'text-white' : 'text-slate-500'
      }`}
    >
      <option value="" disabled>
        {label.includes('Professional')
          ? 'Choose Professional Role'
          : 'Choose Access Role'}
      </option>

      {options.map(([valueOption, labelOption]) => (
        <option
          key={valueOption}
          value={valueOption}
          className="bg-slate-900 text-white"
        >
          {labelOption}
        </option>
      ))}
    </select>
  </div>
);
