import { ArrowLeft, LockKeyhole, ShieldCheck, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import GlassCard from "../components/GlassCard";
import PageHeader from "../components/PageHeader";
import { PasswordChecklist, PasswordInput } from "../components/PasswordPolicy";
import {
  changePassword,
  clearAuthSession,
  getStoredUser,
  getTwoFactorStatus,
  resendTwoFactorCode,
  startTwoFactorAction,
  verifyTwoFactorCode,
} from "../services/authApi";
import { assessPassword } from "../utils/passwordPolicy";

const emptyPasswordForm = { currentPassword: "", password: "", confirmPassword: "" };

export default function ReviewSecurity() {
  const navigate = useNavigate();
  const user = getStoredUser();
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [passwordForm, setPasswordForm] = useState(emptyPasswordForm);
  const [passwordTouched, setPasswordTouched] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [twoFactor, setTwoFactor] = useState({ enabled: false, email: "", loading: true });
  const [twoFactorPasswordModalOpen, setTwoFactorPasswordModalOpen] = useState(false);
  const [twoFactorPassword, setTwoFactorPassword] = useState("");
  const [twoFactorSaving, setTwoFactorSaving] = useState(false);
  const [twoFactorError, setTwoFactorError] = useState("");
  const [twoFactorMessage, setTwoFactorMessage] = useState("");
  const [otpModal, setOtpModal] = useState(null);
  const passwordAssessment = assessPassword(passwordForm.password, passwordForm.confirmPassword, [user?.fullName, user?.email]);

  useEffect(() => {
    let active = true;
    getTwoFactorStatus()
      .then((payload) => {
        if (active) setTwoFactor({ enabled: Boolean(payload.twoFactorEnabled), email: payload.email, loading: false });
      })
      .catch((requestError) => {
        if (active) {
          setTwoFactorError(requestError.message);
          setTwoFactor((current) => ({ ...current, loading: false }));
        }
      });
    return () => { active = false; };
  }, []);

  const updatePassword = (key, value) => {
    setPasswordForm((current) => ({ ...current, [key]: value }));
    setPasswordTouched(true);
    setPasswordError("");
  };

  const closePasswordModal = () => {
    if (passwordSaving) return;
    setPasswordModalOpen(false);
    setPasswordForm(emptyPasswordForm);
    setPasswordTouched(false);
    setPasswordError("");
  };

  const savePassword = async (event) => {
    event.preventDefault();
    setPasswordTouched(true);
    setPasswordError("");

    if (!passwordForm.currentPassword) {
      setPasswordError("Enter your current password.");
      return;
    }
    if (!passwordAssessment.valid) {
      setPasswordError(passwordAssessment.errors.join(" "));
      return;
    }
    if (passwordForm.password === passwordForm.currentPassword) {
      setPasswordError("New password must be different from the current password.");
      return;
    }

    setPasswordSaving(true);
    try {
      const payload = await changePassword(passwordForm);
      if (payload.requiresTwoFactor && payload.challengeId) {
        setPasswordModalOpen(false);
        setOtpModal({
          challengeId: payload.challengeId,
          purpose: "change_password",
          email: payload.email,
          expiresAt: payload.expiresAt,
          resendAvailableAt: payload.resendAvailableAt,
        });
        return;
      }

      clearAuthSession();
      navigate("/login", { replace: true, state: { message: payload.message || "Password changed successfully. Please log in again." } });
    } catch (requestError) {
      setPasswordError(requestError.message);
    } finally {
      setPasswordSaving(false);
    }
  };

  const openTwoFactorPasswordModal = () => {
    setTwoFactorPassword("");
    setTwoFactorError("");
    setTwoFactorMessage("");
    setTwoFactorPasswordModalOpen(true);
  };

  const beginTwoFactorAction = async (event) => {
    event.preventDefault();
    const action = twoFactor.enabled ? "disable" : "enable";
    if (!twoFactorPassword) {
      setTwoFactorError("Enter your current password to continue.");
      return;
    }

    setTwoFactorSaving(true);
    setTwoFactorError("");
    try {
      const payload = await startTwoFactorAction(action, twoFactorPassword);
      setTwoFactorPasswordModalOpen(false);
      setTwoFactorPassword("");
      setOtpModal({
        challengeId: payload.challengeId,
        purpose: action === "enable" ? "enable_2fa" : "disable_2fa",
        email: payload.email,
        expiresAt: payload.expiresAt,
        resendAvailableAt: payload.resendAvailableAt,
      });
    } catch (requestError) {
      setTwoFactorError(requestError.message);
    } finally {
      setTwoFactorSaving(false);
    }
  };

  const handleSecurityOtpVerified = async (payload) => {
    if (otpModal?.purpose === "change_password") {
      setOtpModal(null);
      clearAuthSession();
      navigate("/login", { replace: true, state: { message: payload.message || "Password changed successfully. Please log in again." } });
      return;
    }

    setTwoFactor({ enabled: Boolean(payload.twoFactorEnabled), email: twoFactor.email, loading: false });
    setTwoFactorError("");
    setTwoFactorMessage(payload.message || "Two-step verification updated successfully.");
    setOtpModal(null);
  };

  return (
    <>
      <div className="mb-6">
        <button type="button" className="btn-secondary px-3 py-2" onClick={() => navigate("/profile")}>
          <ArrowLeft size={16} /> Back to Profile
        </button>
      </div>
      <PageHeader
        eyebrow="Account Security"
        title="Review Security"
        description="Manage your password and two-step verification to keep your account secure."
      />

      <section className="grid gap-6 lg:grid-cols-2">
        <GlassCard className="p-6" hover={false}>
          <div className="grid h-12 w-12 place-items-center rounded-2xl bg-fuchsia-400/10 text-fuchsia-200">
            <LockKeyhole size={23} />
          </div>
          <h2 className="mt-5 text-xl font-semibold text-white">Change Password</h2>
          <p className="mt-2 min-h-12 text-sm leading-6 text-slate-400">Update your password to keep your account secure.</p>
          <button type="button" className="btn-primary mt-6 w-full" onClick={() => { setPasswordError(""); setPasswordModalOpen(true); }}>
            Change Password
          </button>
        </GlassCard>

        <GlassCard className="p-6" hover={false}>
          <div className="flex items-start justify-between gap-4">
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-fuchsia-400/10 text-fuchsia-200">
              <ShieldCheck size={23} />
            </div>
            <span className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${twoFactor.enabled ? "border-emerald-300/30 bg-emerald-400/10 text-emerald-200" : "border-slate-400/20 bg-slate-400/10 text-slate-300"}`}>
              {twoFactor.loading ? "Checking..." : twoFactor.enabled ? "Enabled" : "Disabled"}
            </span>
          </div>
          <h2 className="mt-5 text-xl font-semibold text-white">Two-Step Verification</h2>
          <p className="mt-2 min-h-12 text-sm leading-6 text-slate-400">Add an extra layer of security by receiving a verification code whenever you sign in.</p>
          <button
            type="button"
            role="switch"
            aria-checked={twoFactor.enabled}
            className={`mt-6 inline-flex w-full items-center justify-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold transition ${twoFactor.enabled ? "bg-emerald-400/15 text-emerald-200 ring-1 ring-emerald-300/30" : "bg-accent-gradient text-white shadow-glow"}`}
            onClick={openTwoFactorPasswordModal}
            disabled={twoFactor.loading || twoFactorSaving}
          >
            <span className={`relative h-5 w-9 rounded-full transition ${twoFactor.enabled ? "bg-emerald-300/50" : "bg-white/25"}`}>
              <span className={`absolute top-0.5 size-4 rounded-full bg-white transition ${twoFactor.enabled ? "left-4" : "left-0.5"}`} />
            </span>
            {twoFactor.enabled ? "Disable 2FA" : "Enable 2FA"}
          </button>
          {twoFactorMessage && <p className="mt-4 text-sm font-semibold text-emerald-300">{twoFactorMessage}</p>}
          {twoFactorError && <p className="mt-4 rounded-2xl border border-rose-300/20 bg-rose-400/10 p-3 text-sm text-rose-100">{twoFactorError}</p>}
        </GlassCard>
      </section>

      {passwordModalOpen && (
        <ChangePasswordModal
          form={passwordForm}
          assessment={passwordAssessment}
          touched={passwordTouched}
          error={passwordError}
          saving={passwordSaving}
          onChange={updatePassword}
          onSubmit={savePassword}
          onClose={closePasswordModal}
        />
      )}
      {twoFactorPasswordModalOpen && (
        <CurrentPasswordModal
          action={twoFactor.enabled ? "disable" : "enable"}
          value={twoFactorPassword}
          error={twoFactorError}
          saving={twoFactorSaving}
          onChange={(value) => { setTwoFactorPassword(value); setTwoFactorError(""); }}
          onSubmit={beginTwoFactorAction}
          onClose={() => { if (!twoFactorSaving) setTwoFactorPasswordModalOpen(false); }}
        />
      )}
      {otpModal && <SecurityOtpModal challenge={otpModal} onClose={() => setOtpModal(null)} onVerified={handleSecurityOtpVerified} />}
    </>
  );
}

function ChangePasswordModal({ form, assessment, touched, error, saving, onChange, onSubmit, onClose }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/75 px-4 py-6 backdrop-blur-sm">
      <div className="glass-card max-h-[92vh] w-full max-w-2xl overflow-y-auto p-6 sm:p-8">
        <ModalHeading icon={LockKeyhole} title="Change Password" onClose={onClose} />
        <form className="mt-6 grid gap-4 sm:grid-cols-2" onSubmit={onSubmit}>
          <div className="sm:col-span-2">
            <PasswordInput id="security-current-password" label="Current Password" value={form.currentPassword} onChange={(value) => onChange("currentPassword", value)} autoComplete="current-password" />
          </div>
          <PasswordInput id="security-new-password" label="New Password" value={form.password} onChange={(value) => onChange("password", value)} autoComplete="new-password" />
          <PasswordInput id="security-confirm-password" label="Confirm New Password" value={form.confirmPassword} onChange={(value) => onChange("confirmPassword", value)} autoComplete="new-password" />
          <div className="sm:col-span-2">
            <PasswordChecklist password={form.password} confirmPassword={form.confirmPassword} userInputs={[]} touched={touched} />
          </div>
          {error && <p className="sm:col-span-2 rounded-2xl border border-rose-300/20 bg-rose-400/10 p-3 text-sm text-rose-100">{error}</p>}
          <div className="flex flex-col gap-3 sm:col-span-2 sm:flex-row">
            <button type="button" className="btn-secondary sm:flex-1" onClick={onClose} disabled={saving}>Cancel</button>
            <button type="submit" className="btn-primary sm:flex-1" disabled={saving || !form.currentPassword || !assessment.valid}>
              {saving ? "Updating..." : "Update Password"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function CurrentPasswordModal({ action, value, error, saving, onChange, onSubmit, onClose }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/75 px-4 py-6 backdrop-blur-sm">
      <div className="glass-card w-full max-w-md p-6 sm:p-8">
        <ModalHeading icon={ShieldCheck} title={`${action === "enable" ? "Enable" : "Disable"} Two-Step Verification`} onClose={onClose} />
        <p className="mt-4 text-sm leading-6 text-slate-400">Confirm your current password first. We will then send a six-digit code to your registered email.</p>
        <form className="mt-6 space-y-5" onSubmit={onSubmit}>
          <PasswordInput id="two-factor-current-password" label="Current Password" value={value} onChange={onChange} autoComplete="current-password" />
          {error && <p className="rounded-2xl border border-rose-300/20 bg-rose-400/10 p-3 text-sm text-rose-100">{error}</p>}
          <div className="flex flex-col gap-3 sm:flex-row">
            <button type="button" className="btn-secondary sm:flex-1" onClick={onClose} disabled={saving}>Cancel</button>
            <button type="submit" className="btn-primary sm:flex-1" disabled={saving || !value}>{saving ? "Sending code..." : "Continue"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function ModalHeading({ icon: Icon, title, onClose }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="flex items-center gap-3">
        <div className="grid h-11 w-11 place-items-center rounded-2xl bg-fuchsia-400/10 text-fuchsia-200"><Icon size={21} /></div>
        <h2 className="text-2xl font-bold text-white">{title}</h2>
      </div>
      <button type="button" className="btn-secondary px-3" onClick={onClose} aria-label="Close modal"><X size={18} /></button>
    </div>
  );
}

function SecurityOtpModal({ challenge, onClose, onVerified }) {
  const [digits, setDigits] = useState(["", "", "", "", "", ""]);
  const [expiresAt, setExpiresAt] = useState(challenge.expiresAt);
  const [resendAvailableAt, setResendAvailableAt] = useState(challenge.resendAvailableAt);
  const [clock, setClock] = useState(Date.now());
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const inputRefs = useRef([]);
  const otp = digits.join("");
  const secondsLeft = useMemo(() => Math.max(0, Math.ceil((new Date(expiresAt).getTime() - clock) / 1000)), [expiresAt, clock]);
  const resendSeconds = useMemo(() => Math.max(0, Math.ceil((new Date(resendAvailableAt).getTime() - clock) / 1000)), [resendAvailableAt, clock]);

  useEffect(() => {
    const interval = window.setInterval(() => setClock(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, []);

  const focusInput = (index) => inputRefs.current[index]?.focus();
  const setDigit = (index, value) => {
    const nextValue = value.replace(/\D/g, "").slice(-1);
    setDigits((current) => current.map((digit, position) => (position === index ? nextValue : digit)));
    if (nextValue && index < 5) focusInput(index + 1);
  };
  const handlePaste = (event) => {
    event.preventDefault();
    const pasted = event.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;
    setDigits(pasted.padEnd(6, " ").split("").map((digit) => (digit === " " ? "" : digit)));
    focusInput(Math.min(pasted.length, 5));
  };
  const handleVerify = async (event) => {
    event.preventDefault();
    setError("");
    if (otp.length !== 6) return setError("Enter the complete six-digit verification code.");
    if (secondsLeft <= 0) return setError("This verification code has expired. Request a new code.");
    setLoading(true);
    try {
      const payload = await verifyTwoFactorCode(challenge.challengeId, otp);
      await onVerified(payload);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  };
  const handleResend = async () => {
    if (resendSeconds > 0 || resending) return;
    setError("");
    setMessage("");
    setResending(true);
    try {
      const payload = await resendTwoFactorCode(challenge.challengeId);
      setExpiresAt(payload.expiresAt);
      setResendAvailableAt(payload.resendAvailableAt);
      setDigits(["", "", "", "", "", ""]);
      setMessage("Verification email request accepted. Please check your inbox.");
      focusInput(0);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/75 px-4 py-6 backdrop-blur-sm">
      <div className="glass-card w-full max-w-md p-6 sm:p-8">
        <ModalHeading icon={ShieldCheck} title="Verify Security Action" onClose={onClose} />
        <p className="mt-4 text-sm leading-6 text-slate-400">Enter the six-digit code sent to <strong className="text-slate-200">{challenge.email || "your registered email"}</strong>.</p>
        <form className="mt-6 space-y-5" onSubmit={handleVerify}>
          <div className="flex justify-center gap-2" onPaste={handlePaste}>
            {digits.map((digit, index) => (
              <input
                key={index}
                ref={(element) => { inputRefs.current[index] = element; }}
                className="field h-12 w-10 p-0 text-center text-lg font-bold"
                value={digit}
                maxLength={1}
                inputMode="numeric"
                autoComplete="one-time-code"
                aria-label={`Security verification digit ${index + 1}`}
                onChange={(event) => setDigit(index, event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Backspace" && !digits[index] && index > 0) focusInput(index - 1);
                  if (event.key === "ArrowLeft" && index > 0) focusInput(index - 1);
                  if (event.key === "ArrowRight" && index < 5) focusInput(index + 1);
                }}
              />
            ))}
          </div>
          <div className="flex justify-between text-xs text-slate-400">
            <span>Expires in <strong className={secondsLeft < 60 ? "text-rose-300" : "text-slate-200"}>{formatSecurityTime(secondsLeft)}</strong></span>
            <span>Resend in <strong className="text-slate-200">{formatSecurityTime(resendSeconds)}</strong></span>
          </div>
          {error && <p className="rounded-2xl border border-rose-300/20 bg-rose-400/10 p-3 text-sm text-rose-100">{error}</p>}
          {message && <p className="rounded-2xl border border-emerald-300/20 bg-emerald-400/10 p-3 text-sm text-emerald-200">{message}</p>}
          <button className="btn-primary w-full" type="submit" disabled={loading || otp.length !== 6}>{loading ? "Verifying..." : "Verify Code"}</button>
          <button className="btn-secondary w-full" type="button" onClick={handleResend} disabled={resending || resendSeconds > 0}>
            {resending ? "Sending..." : resendSeconds > 0 ? `Resend Code in ${resendSeconds}s` : "Resend Code"}
          </button>
        </form>
      </div>
    </div>
  );
}

function formatSecurityTime(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}
