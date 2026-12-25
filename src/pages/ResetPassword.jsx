import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { KeyRound } from "lucide-react";
import GlassCard from "../components/GlassCard";
import { PasswordChecklist, PasswordInput } from "../components/PasswordPolicy";
import { resetPassword } from "../services/authApi";
import { assessPassword } from "../utils/passwordPolicy";

export default function ResetPassword() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";
  const [form, setForm] = useState({ password: "", confirmPassword: "" });
  const [touched, setTouched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const assessment = assessPassword(form.password, form.confirmPassword);

  const update = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    setTouched(true);
    setError("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setTouched(true);
    if (!token) {
      setError("This reset link is missing or invalid.");
      return;
    }
    if (!assessment.valid) {
      setError(assessment.errors.join(" "));
      return;
    }

    setLoading(true);
    try {
      await resetPassword({ token, ...form });
      navigate("/login", { state: { message: "Password reset successfully. Please log in." } });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <GlassCard className="p-8" hover={false}>
      <div className="mb-6 grid size-12 place-items-center rounded-2xl bg-fuchsia-400/10 text-fuchsia-200">
        <KeyRound size={22} />
      </div>
      <h2 className="text-3xl font-bold">Create a new password</h2>
      <p className="mt-2 text-sm text-slate-400">Choose a strong password for your SocialGen AI account.</p>
      <form className="mt-8 space-y-4" onSubmit={handleSubmit}>
        <PasswordInput id="reset-password" label="New password" value={form.password} onChange={(value) => update("password", value)} autoComplete="new-password" />
        <PasswordInput id="reset-confirm-password" label="Confirm password" value={form.confirmPassword} onChange={(value) => update("confirmPassword", value)} autoComplete="new-password" />
        <PasswordChecklist password={form.password} confirmPassword={form.confirmPassword} touched={touched} />
        {error && <p className="rounded-2xl border border-rose-300/20 bg-rose-400/10 p-3 text-sm text-rose-100">{error}</p>}
        <button className="btn-primary w-full" type="submit" disabled={loading || !assessment.valid || !token}>
          {loading ? "Resetting..." : "Reset Password"}
        </button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-400">
        Remembered it? <Link to="/login" className="font-semibold text-fuchsia-300">Back to login</Link>
      </p>
    </GlassCard>
  );
}
