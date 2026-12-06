import { Link } from "react-router-dom";
import { MailCheck } from "lucide-react";
import GlassCard from "../components/GlassCard";

export default function ForgotPassword() {
  return (
    <GlassCard className="p-8" hover={false}>
      <h2 className="text-3xl font-bold">Reset password</h2>
      <p className="mt-2 text-sm text-slate-400">Enter your email to receive a secure reset link.</p>
      <form className="mt-8 space-y-4">
        <input className="field" type="email" placeholder="Email address" />
        <button className="btn-primary w-full" type="button">
          <MailCheck size={18} /> Send Reset Link
        </button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-400">
        Remembered it? <Link to="/login" className="font-semibold text-fuchsia-300">Back to login</Link>
      </p>
    </GlassCard>
  );
}
