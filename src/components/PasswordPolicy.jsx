import { CheckCircle2, Eye, EyeOff, XCircle } from "lucide-react";
import { useState } from "react";
import { assessPassword, PASSWORD_MAX_LENGTH } from "../utils/passwordPolicy";

const requirementLabels = [
  ["minLength", "Minimum 8 characters"],
  ["maxLength", "Maximum 128 characters"],
  ["uppercase", "At least one uppercase letter"],
  ["special", "At least one special character (_ ! ? @ $)"],
  ["matches", "Passwords match"],
];

const strengthStyles = [
  "bg-rose-400",
  "bg-rose-400",
  "bg-orange-400",
  "bg-emerald-400",
  "bg-green-700",
];

export function PasswordInput({ label, value, onChange, autoComplete, id }) {
  const [visible, setVisible] = useState(false);
  return (
    <label className="block text-sm text-slate-300" htmlFor={id}>
      {label}
      <span className="relative mt-2 block">
        <input
          id={id}
          className="field w-full pr-12"
          type={visible ? "text" : "password"}
          value={value}
          maxLength={PASSWORD_MAX_LENGTH}
          autoComplete={autoComplete}
          onChange={(event) => onChange(event.target.value)}
          required
        />
        <button
          type="button"
          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 transition hover:text-white"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? "Hide password" : "Show password"}
        >
          {visible ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </span>
    </label>
  );
}

export function PasswordChecklist({ password, confirmPassword, userInputs = [], touched = false }) {
  const assessment = assessPassword(password, confirmPassword, userInputs);
  const statusClass = (passed) => {
    if (!touched) return "text-slate-500";
    return passed ? "text-emerald-300" : "text-rose-300";
  };

  return (
    <div className="space-y-3 rounded-xl border border-white/10 bg-slate-950/30 p-3 transition-all">
      <div className="flex items-center justify-between gap-3 text-xs font-semibold text-slate-400">
        <span>Password strength</span>
        <span className={touched ? statusClass(assessment.score >= 2) : "text-slate-500"}>{touched ? assessment.label : "Not assessed"}</span>
      </div>
      <div className="flex gap-1.5" aria-label={`Password strength: ${assessment.label}`}>
        {[0, 1, 2, 3].map((segment) => (
          <span key={segment} className={`h-1.5 flex-1 rounded-full transition-colors ${touched && segment <= Math.max(assessment.score - 1, -1) ? strengthStyles[assessment.score] : "bg-slate-700"}`} />
        ))}
      </div>
      <div className="space-y-1.5">
        {requirementLabels.map(([key, label]) => {
          const passed = assessment.checks[key];
          return (
            <p key={key} className={`flex items-center gap-2 text-xs transition-colors ${statusClass(passed)}`}>
              {touched && passed ? <CheckCircle2 size={15} /> : touched ? <XCircle size={15} /> : <span className="h-3.5 w-3.5 rounded-full border border-current" />}
              {label}
            </p>
          );
        })}
      </div>
    </div>
  );
}
