import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { LogIn } from "lucide-react";
import GlassCard from "../components/GlassCard";
import { loginUser } from "../services/authApi";

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: location.state?.email || "", password: "" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError("");

    try {
      const payload = await loginUser(form);
      if (payload.requiresTwoFactor && payload.challengeId) {
        navigate(`/verify-2fa?challengeId=${encodeURIComponent(payload.challengeId)}`, {
          state: {
            email: payload.email,
            expiresAt: payload.expiresAt,
            resendAvailableAt: payload.resendAvailableAt,
          },
        });
        return;
      }
      navigate("/social-agent");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <GlassCard className="p-8" hover={false}>
      <h2 className="text-3xl font-bold">Welcome back</h2>
      <p className="mt-2 text-sm text-slate-400">Sign in to manage campaigns, content, and AI analytics.</p>
      <form className="mt-8 space-y-4" onSubmit={handleSubmit}>
        {location.state?.message && (
          <div className="rounded-2xl border border-emerald-300/20 bg-emerald-400/10 p-3 text-sm text-emerald-200">
            {location.state.message}
          </div>
        )}
        <input className="field" type="email" placeholder="Email address" value={form.email} onChange={(event) => update("email", event.target.value)} />
        <input className="field" type="password" placeholder="Password" value={form.password} onChange={(event) => update("password", event.target.value)} />
        <div className="flex items-center justify-between text-sm">
          <label className="flex items-center gap-2 text-slate-400">
            <input type="checkbox" className="accent-fuchsia-400" /> Remember me
          </label>
          <Link to="/forgot-password" className="text-fuchsia-300 hover:text-fuchsia-200">Forgot password?</Link>
        </div>
        {error && <div className="rounded-2xl border border-rose-300/20 bg-rose-400/10 p-3 text-sm text-rose-100">{error}</div>}
        <button type="submit" className="btn-primary w-full" disabled={loading}>
          <LogIn size={18} /> {loading ? "Logging in..." : "Login"}
        </button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-400">
        New to SocialGen AI? <Link to="/signup" className="font-semibold text-fuchsia-300">Create account</Link>
      </p>
    </GlassCard>
  );
}
