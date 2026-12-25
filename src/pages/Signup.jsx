import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { UserPlus } from "lucide-react";
import GlassCard from "../components/GlassCard";
import { signupUser } from "../services/authApi";
import { PasswordChecklist, PasswordInput } from "../components/PasswordPolicy";
import { assessPassword } from "../utils/passwordPolicy";

export default function Signup() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ fullName: "", email: "", organization: "", password: "", confirmPassword: "" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [passwordTouched, setPasswordTouched] = useState(false);

  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const passwordAssessment = assessPassword(form.password, form.confirmPassword, [form.fullName, form.email]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setPasswordTouched(true);
    if (!passwordAssessment.valid) {
      setError(passwordAssessment.errors.join(" "));
      return;
    }
    setLoading(true);
    setError("");

    try {
      await signupUser(form);
      navigate("/login", {
        state: {
          email: form.email,
          message: "Account created successfully. Please login to continue.",
        },
      });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <GlassCard className="p-8" hover={false}>
      <h2 className="text-3xl font-bold">Create workspace</h2>
      <p className="mt-2 text-sm text-slate-400">Set up your AI marketing automation dashboard.</p>
      <form className="mt-8 space-y-4" onSubmit={handleSubmit}>
        <input className="field" placeholder="Full name" value={form.fullName} onChange={(event) => update("fullName", event.target.value)} />
        <input className="field" type="email" placeholder="University email" value={form.email} onChange={(event) => update("email", event.target.value)} />
        <input className="field" placeholder="Project or organization name" value={form.organization} onChange={(event) => update("organization", event.target.value)} />
        <PasswordInput id="signup-password" label="Password" value={form.password} onChange={(value) => { update("password", value); setPasswordTouched(true); }} autoComplete="new-password" />
        <PasswordInput id="signup-confirm-password" label="Confirm password" value={form.confirmPassword} onChange={(value) => { update("confirmPassword", value); setPasswordTouched(true); }} autoComplete="new-password" />
        <PasswordChecklist password={form.password} confirmPassword={form.confirmPassword} userInputs={[form.fullName, form.email]} touched={passwordTouched} />
        {error && <div className="rounded-2xl border border-rose-300/20 bg-rose-400/10 p-3 text-sm text-rose-100">{error}</div>}
        <button type="submit" className="btn-primary w-full" disabled={loading || !passwordAssessment.valid}>
          <UserPlus size={18} /> {loading ? "Creating..." : "Signup"}
        </button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-400">
        Already have an account? <Link to="/login" className="font-semibold text-fuchsia-300">Login</Link>
      </p>
    </GlassCard>
  );
}
