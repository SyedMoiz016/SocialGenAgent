import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { UserPlus } from "lucide-react";
import GlassCard from "../components/GlassCard";
import { signupUser } from "../services/authApi";
import { PasswordChecklist, PasswordInput } from "../components/PasswordPolicy";
import { isValidEmail, normalizeEmail } from "../utils/emailValidation";
import { assessPassword } from "../utils/passwordPolicy";

export default function Signup() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ fullName: "", email: "", organization: "", password: "", confirmPassword: "" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [passwordTouched, setPasswordTouched] = useState(false);
  const [emailTouched, setEmailTouched] = useState(false);
  const [checkingEmail, setCheckingEmail] = useState(false);
  const [duplicateEmail, setDuplicateEmail] = useState(false);

  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const passwordAssessment = assessPassword(form.password, form.confirmPassword, [form.fullName, form.email]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setPasswordTouched(true);
    setEmailTouched(true);
    setDuplicateEmail(false);
    const normalizedEmail = normalizeEmail(form.email);
    if (!normalizedEmail) {
      setError("Please enter your email address.");
      return;
    }
    if (!isValidEmail(normalizedEmail)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (!passwordAssessment.valid) {
      setError(passwordAssessment.errors.join(" "));
      return;
    }
    setLoading(true);
    setCheckingEmail(true);
    setError("");

    try {
      const payload = await signupUser({ ...form, email: normalizedEmail });
      navigate(`/verify-email?registrationId=${encodeURIComponent(payload.verificationId)}`, {
        state: {
          email: payload.email,
        },
      });
    } catch (requestError) {
      if (requestError.payload?.verificationId) {
        navigate(`/verify-email?registrationId=${encodeURIComponent(requestError.payload.verificationId)}`, {
          state: { email: requestError.payload.email || normalizedEmail },
        });
        return;
      }
      if (requestError.message.toLowerCase().includes("already exists")) setDuplicateEmail(true);
      setError(requestError.message);
    } finally {
      setLoading(false);
      setCheckingEmail(false);
    }
  };

  return (
    <GlassCard className="p-8" hover={false}>
      <h2 className="text-3xl font-bold">Create workspace</h2>
      <p className="mt-2 text-sm text-slate-400">Set up your AI marketing automation dashboard.</p>
      <form className="mt-8 space-y-4" onSubmit={handleSubmit}>
        <input className="field" placeholder="Full name" value={form.fullName} onChange={(event) => update("fullName", event.target.value)} />
        <input
          className={`field ${emailTouched && form.email && !isValidEmail(form.email) ? "border-rose-300/60" : ""}`}
          type="email"
          placeholder="University email"
          value={form.email}
          aria-invalid={emailTouched && !!form.email && !isValidEmail(form.email)}
          onChange={(event) => { update("email", event.target.value); setDuplicateEmail(false); setError(""); }}
          onBlur={() => setEmailTouched(true)}
        />
        {checkingEmail && <p className="text-xs text-slate-400">Checking email address...</p>}
        {emailTouched && !form.email && <p className="text-xs text-rose-300">Please enter your email address.</p>}
        {emailTouched && form.email && !isValidEmail(form.email) && <p className="text-xs text-rose-300">Please enter a valid email address.</p>}
        <input className="field" placeholder="Project or organization name" value={form.organization} onChange={(event) => update("organization", event.target.value)} />
        <PasswordInput id="signup-password" label="Password" value={form.password} onChange={(value) => { update("password", value); setPasswordTouched(true); }} autoComplete="new-password" />
        <PasswordInput id="signup-confirm-password" label="Confirm password" value={form.confirmPassword} onChange={(value) => { update("confirmPassword", value); setPasswordTouched(true); }} autoComplete="new-password" />
        <PasswordChecklist password={form.password} confirmPassword={form.confirmPassword} userInputs={[form.fullName, form.email]} touched={passwordTouched} />
        {duplicateEmail && (
          <div className="rounded-2xl border border-amber-300/20 bg-amber-400/10 p-3 text-sm text-amber-100">
            <p>{error || "An account with this email address already exists."}</p>
            <div className="mt-3 flex flex-wrap gap-3 font-semibold">
              <Link to="/login" className="text-fuchsia-200 hover:text-white">Log in</Link>
              <Link to="/forgot-password" className="text-fuchsia-200 hover:text-white">Forgot password?</Link>
            </div>
          </div>
        )}
        {error && !duplicateEmail && <div className="rounded-2xl border border-rose-300/20 bg-rose-400/10 p-3 text-sm text-rose-100">{error}</div>}
        <button type="submit" className="btn-primary w-full" disabled={loading || !passwordAssessment.valid || !isValidEmail(form.email)}>
          <UserPlus size={18} /> {loading ? "Sending verification code..." : "Signup"}
        </button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-400">
        Already have an account? <Link to="/login" className="font-semibold text-fuchsia-300">Login</Link>
      </p>
    </GlassCard>
  );
}
