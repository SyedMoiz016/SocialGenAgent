import { Link } from "react-router-dom";
import { useState } from "react";
import { MailCheck } from "lucide-react";
import GlassCard from "../components/GlassCard";
import { requestPasswordReset } from "../services/authApi";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setMessage("");
    setError("");
    try {
      const payload = await requestPasswordReset(email);
      setMessage(payload.message || "If an account exists for that email, reset instructions will be sent.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <GlassCard className="p-8" hover={false}>
      <h2 className="text-3xl font-bold">Reset password</h2>
      <p className="mt-2 text-sm text-slate-400">Enter your email to receive a secure reset link.</p>
      <form className="mt-8 space-y-4" onSubmit={handleSubmit}>
        <input className="field" type="email" placeholder="Email address" value={email} onChange={(event) => setEmail(event.target.value)} required />
        {error && <p className="rounded-2xl border border-rose-300/20 bg-rose-400/10 p-3 text-sm text-rose-100">{error}</p>}
        {message && <p className="rounded-2xl border border-emerald-300/20 bg-emerald-400/10 p-3 text-sm text-emerald-200">{message}</p>}
        <button className="btn-primary w-full" type="submit" disabled={loading}>
          <MailCheck size={18} /> {loading ? "Sending..." : "Send Reset Link"}
        </button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-400">
        Remembered it? <Link to="/login" className="font-semibold text-fuchsia-300">Back to login</Link>
      </p>
    </GlassCard>
  );
}
