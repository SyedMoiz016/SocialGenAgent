import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, ShieldCheck } from "lucide-react";
import GlassCard from "../components/GlassCard";
import { getTwoFactorLoginStatus, resendTwoFactorLogin, verifyTwoFactorLogin } from "../services/authApi";

function formatTime(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

export default function VerifyTwoFactor() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const challengeId = searchParams.get("challengeId") || "";
  const [email, setEmail] = useState(location.state?.email || "your email address");
  const [expiresAt, setExpiresAt] = useState(location.state?.expiresAt || "");
  const [resendAvailableAt, setResendAvailableAt] = useState(location.state?.resendAvailableAt || "");
  const [digits, setDigits] = useState(["", "", "", "", "", ""]);
  const [clock, setClock] = useState(Date.now());
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [verified, setVerified] = useState(false);
  const inputRefs = useRef([]);

  const secondsLeft = useMemo(() => expiresAt ? Math.max(0, Math.ceil((new Date(expiresAt).getTime() - clock) / 1000)) : 0, [expiresAt, clock]);
  const resendSeconds = useMemo(() => resendAvailableAt ? Math.max(0, Math.ceil((new Date(resendAvailableAt).getTime() - clock) / 1000)) : 0, [resendAvailableAt, clock]);
  const otp = digits.join("");

  useEffect(() => {
    const interval = window.setInterval(() => setClock(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!challengeId) return undefined;
    let active = true;
    getTwoFactorLoginStatus(challengeId)
      .then((payload) => {
        if (!active) return;
        setEmail(payload.email);
        setExpiresAt(payload.expiresAt);
        setResendAvailableAt(payload.resendAvailableAt);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      });
    return () => { active = false; };
  }, [challengeId]);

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

  const handleKeyDown = (index, event) => {
    if (event.key === "Backspace" && !digits[index] && index > 0) focusInput(index - 1);
    if (event.key === "ArrowLeft" && index > 0) focusInput(index - 1);
    if (event.key === "ArrowRight" && index < 5) focusInput(index + 1);
  };

  const handleVerify = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");
    if (!challengeId) {
      setError("This two-step verification request is missing. Please log in again.");
      return;
    }
    if (otp.length !== 6) {
      setError("Enter the complete six-digit verification code.");
      return;
    }
    if (secondsLeft <= 0) {
      setError("This verification code has expired. Request a new code.");
      return;
    }

    setLoading(true);
    try {
      await verifyTwoFactorLogin(challengeId, otp);
      setVerified(true);
      setMessage("Two-step verification successful.");
      window.setTimeout(() => navigate("/social-agent", { replace: true }), 700);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (!challengeId || resendSeconds > 0 || resending) return;
    setError("");
    setMessage("");
    setResending(true);
    try {
      const payload = await resendTwoFactorLogin(challengeId);
      setEmail(payload.email || email);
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
    <GlassCard className="p-8" hover={false}>
      <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-fuchsia-400/10 text-fuchsia-200">
        {verified ? <CheckCircle2 size={28} className="text-emerald-300" /> : <ShieldCheck size={28} />}
      </div>
      <h2 className="mt-6 text-center text-3xl font-bold">Two-Step Verification</h2>
      <p className="mt-3 text-center text-sm leading-6 text-slate-400">
        Enter the six-digit code sent to <strong className="text-slate-200">{email}</strong> to finish signing in.
      </p>
      <form className="mt-8 space-y-5" onSubmit={handleVerify}>
        <div className="flex justify-center gap-2 sm:gap-3" onPaste={handlePaste}>
          {digits.map((digit, index) => (
            <input
              key={index}
              ref={(element) => { inputRefs.current[index] = element; }}
              className="field h-14 w-11 p-0 text-center text-xl font-bold sm:w-12"
              value={digit}
              maxLength={1}
              inputMode="numeric"
              autoComplete="one-time-code"
              aria-label={`Two-step verification digit ${index + 1}`}
              onChange={(event) => setDigit(index, event.target.value)}
              onKeyDown={(event) => handleKeyDown(index, event)}
              disabled={verified}
            />
          ))}
        </div>
        <div className="flex items-center justify-between gap-3 text-xs text-slate-400">
          <span>Code expires in <strong className={secondsLeft < 60 ? "text-rose-300" : "text-slate-200"}>{formatTime(secondsLeft)}</strong></span>
          <span>Resend in <strong className="text-slate-200">{formatTime(resendSeconds)}</strong></span>
        </div>
        {error && <p className="rounded-2xl border border-rose-300/20 bg-rose-400/10 p-3 text-sm text-rose-100">{error}</p>}
        {message && <p className="rounded-2xl border border-emerald-300/20 bg-emerald-400/10 p-3 text-sm text-emerald-200">{message}</p>}
        <button className="btn-primary w-full" type="submit" disabled={loading || verified || otp.length !== 6}>
          {loading ? "Verifying..." : verified ? "Verified" : "Verify and Continue"}
        </button>
        <button className="btn-secondary w-full" type="button" onClick={handleResend} disabled={resending || resendSeconds > 0 || verified}>
          {resending ? "Sending..." : resendSeconds > 0 ? `Resend Code in ${resendSeconds}s` : "Resend Code"}
        </button>
      </form>
      <Link to="/login" className="mt-6 flex items-center justify-center gap-2 text-sm font-semibold text-fuchsia-300 hover:text-fuchsia-200">
        <ArrowLeft size={16} /> Back to login
      </Link>
    </GlassCard>
  );
}
