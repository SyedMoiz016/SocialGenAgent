import { Camera, CheckCircle2, Crown, ShieldCheck, Star, WalletCards, X } from "lucide-react";
import { useRef, useState } from "react";
import GlassCard from "../components/GlassCard";
import PageHeader from "../components/PageHeader";
import { PasswordChecklist, PasswordInput } from "../components/PasswordPolicy";
import { assessPassword } from "../utils/passwordPolicy";
import { changePassword, getStoredUser, updateUserProfile } from "../services/authApi";

// const plans = [
//   { name: "Free", price: "$0", period: "forever", features: ["10 AI generations", "Basic content history", "Single user workspace"] },
//   { name: "Monthly", price: "$9", period: "per month", featured: true, features: ["Unlimited AI generations", "MongoDB saved history", "Multi-platform content"] },
//   { name: "Yearly", price: "$79", period: "per year", features: ["Everything in Monthly", "Priority feature access", "Best value for FYP demos"] },
// ];

export default function Profile() {
  const fileInputRef = useRef(null);
  const user = getStoredUser();
  const [profile, setProfile] = useState({
    fullName: user?.fullName || "",
    email: user?.email || "",
    organization: user?.organization || "",
    role: user?.role || "Admin",
    profileImage: user?.profileImage || "",
  });
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [plansOpen, setPlansOpen] = useState(false);
  const [passwordForm, setPasswordForm] = useState({ currentPassword: "", password: "", confirmPassword: "" });
  const [passwordTouched, setPasswordTouched] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const avatarLetter = (profile.fullName || "U").charAt(0).toUpperCase();
  const passwordAssessment = assessPassword(passwordForm.password, passwordForm.confirmPassword, [profile.fullName, profile.email]);

  const updateName = (value) => {
    setProfile((current) => ({ ...current, fullName: value }));
    setSaved(false);
    setError("");
  };

  const handleImage = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("Please select a valid image file.");
      return;
    }

    if (file.size > 750 * 1024) {
      setError("Profile picture must be under 750 KB.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setProfile((current) => ({ ...current, profileImage: reader.result }));
      setSaved(false);
      setError("");
    };
    reader.readAsDataURL(file);
  };

  const saveProfile = async () => {
    setSaving(true);
    setSaved(false);
    setError("");

    try {
      const payload = await updateUserProfile({
        fullName: profile.fullName,
        profileImage: profile.profileImage,
      });
      setProfile((current) => ({ ...current, ...payload.user }));
      setSaved(true);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  };

  const updatePassword = (key, value) => {
    setPasswordForm((current) => ({ ...current, [key]: value }));
    setPasswordTouched(true);
    setPasswordMessage("");
    setPasswordError("");
  };

  const savePassword = async (event) => {
    event.preventDefault();
    setPasswordTouched(true);
    setPasswordMessage("");
    setPasswordError("");

    if (!passwordForm.currentPassword) {
      setPasswordError("Enter your current password.");
      return;
    }

    if (!passwordAssessment.valid) {
      setPasswordError(passwordAssessment.errors.join(" "));
      return;
    }

    setPasswordSaving(true);
    try {
      const payload = await changePassword(passwordForm);
      setPasswordMessage(payload.message || "Password changed successfully.");
      setPasswordForm({ currentPassword: "", password: "", confirmPassword: "" });
      setPasswordTouched(false);
    } catch (requestError) {
      setPasswordError(requestError.message);
    } finally {
      setPasswordSaving(false);
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="User Profile"
        title="Profile and Subscription"
        description="Manage your display name, profile picture, subscription status, and account security."
      />
      <section className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
        <GlassCard className="p-6" hover={false}>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="group relative grid size-24 shrink-0 place-items-center overflow-hidden rounded-full bg-accent-gradient text-3xl font-bold text-white shadow-glow"
              style={{ width: 96, height: 96, minWidth: 96, minHeight: 96, borderRadius: "9999px" }}
              aria-label="Upload profile picture"
            >
              {profile.profileImage ? <img src={profile.profileImage} alt="Profile" className="h-full w-full rounded-full object-cover" /> : avatarLetter}
              <span className="absolute inset-0 grid place-items-center bg-slate-950/55 opacity-0 transition group-hover:opacity-100">
                <Camera size={22} />
              </span>
            </button>
            <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleImage} />
            <div>
              <h2 className="text-xl font-bold text-white">{profile.fullName || "Your Profile"}</h2>
              <p className="text-sm text-slate-400">{profile.email || "No email saved"}</p>
              <button className="mt-3 btn-secondary px-3 py-2" onClick={() => fileInputRef.current?.click()}>
                <Camera size={16} /> Change Photo
              </button>
            </div>
          </div>
          <div className="mt-6 space-y-4">
            <input className="field" value={profile.fullName} placeholder="Full name" onChange={(event) => updateName(event.target.value)} />
            <input className="field cursor-not-allowed opacity-70" value={profile.email} placeholder="Email address" disabled />
            <input className="field cursor-not-allowed opacity-70" value={profile.organization} placeholder="Project or organization name" disabled />
            <input className="field cursor-not-allowed opacity-70" value={profile.role} placeholder="Role" disabled />
            {error && <p className="rounded-2xl border border-rose-300/20 bg-rose-400/10 p-3 text-sm text-rose-100">{error}</p>}
            {saved && <p className="text-sm font-semibold text-emerald-300">Profile saved to MongoDB.</p>}
            <button className="btn-primary w-full" onClick={saveProfile} disabled={saving}>
              {saving ? "Saving..." : "Update Profile"}
            </button>
          </div>
        </GlassCard>

        <div className="grid gap-6 md:grid-cols-2">
          <SettingsCard
            icon={WalletCards}
            title="Subscription Status"
            text="Academic Premium plan active for FYP evaluation."
            action="View Plans"
            onClick={() => setPlansOpen(true)}
          />
          <SettingsCard icon={ShieldCheck} title="Security Settings" text="JWT authentication is enabled for this account." action="Review Security" />
          <GlassCard className="p-5 md:col-span-2" hover={false}>
            <div className="mb-5 flex items-start gap-4">
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-fuchsia-400/10 text-fuchsia-200">
                <ShieldCheck size={22} />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-white">Change Password</h2>
                <p className="mt-1 text-sm leading-6 text-slate-400">Use a strong password to protect your SocialGen AI workspace.</p>
              </div>
            </div>
            <form className="grid gap-4 lg:grid-cols-2" onSubmit={savePassword}>
              <div className="lg:col-span-2">
                <PasswordInput
                  id="current-password"
                  label="Current password"
                  value={passwordForm.currentPassword}
                  onChange={(value) => updatePassword("currentPassword", value)}
                  autoComplete="current-password"
                />
              </div>
              <PasswordInput
                id="new-password"
                label="New password"
                value={passwordForm.password}
                onChange={(value) => updatePassword("password", value)}
                autoComplete="new-password"
              />
              <PasswordInput
                id="confirm-new-password"
                label="Confirm new password"
                value={passwordForm.confirmPassword}
                onChange={(value) => updatePassword("confirmPassword", value)}
                autoComplete="new-password"
              />
              <div className="lg:col-span-2">
                <PasswordChecklist
                  password={passwordForm.password}
                  confirmPassword={passwordForm.confirmPassword}
                  userInputs={[profile.fullName, profile.email]}
                  touched={passwordTouched}
                />
              </div>
              {passwordError && <p className="lg:col-span-2 rounded-2xl border border-rose-300/20 bg-rose-400/10 p-3 text-sm text-rose-100">{passwordError}</p>}
              {passwordMessage && <p className="lg:col-span-2 text-sm font-semibold text-emerald-300">{passwordMessage}</p>}
              <button className="btn-primary lg:col-span-2" type="submit" disabled={passwordSaving || !passwordForm.currentPassword || !passwordAssessment.valid}>
                {passwordSaving ? "Updating..." : "Update Password"}
              </button>
            </form>
          </GlassCard>
          <GlassCard className="p-5 md:col-span-2" hover={false}>
            <div className="flex items-start gap-4">
              <div className="grid h-12 w-12 place-items-center rounded-2xl bg-fuchsia-400/10 text-fuchsia-200">
                <Crown size={22} />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-white">Current Plan</h2>
                <p className="mt-2 text-sm leading-6 text-slate-400">
                  Academic Pro includes AI content generation, multi-platform output, MongoDB saved history, and JWT-secured access.
                </p>
              </div>
            </div>
          </GlassCard>
        </div>
      </section>
      {plansOpen && <PlansModal onClose={() => setPlansOpen(false)} />}
    </>
  );
}

function SettingsCard({ icon: Icon, title, text, action, onClick }) {
  return (
    <GlassCard className="p-5">
      <div className="mb-4 grid h-11 w-11 place-items-center rounded-2xl bg-white/[0.07] text-fuchsia-200">
        <Icon size={21} />
      </div>
      <h2 className="text-lg font-semibold text-white">{title}</h2>
      <p className="mt-2 min-h-12 text-sm leading-6 text-slate-400">{text}</p>
      <button className="btn-secondary mt-5 w-full" onClick={onClick}>{action}</button>
    </GlassCard>
  );
}

function PlansModal({ onClose }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/75 px-4 py-6 backdrop-blur-sm">
      <div className="glass-card max-h-[90vh] w-full max-w-5xl overflow-y-auto p-5">
        <div className="mb-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-fuchsia-300">Subscription Plans</p>
            <h2 className="mt-2 text-2xl font-bold text-white">Choose Your Plan</h2>
            <p className="mt-1 text-sm text-slate-400">Select Free, Monthly, or Yearly access for SocialGen AI.</p>
          </div>
          <button className="btn-secondary px-3" onClick={onClose} aria-label="Close plans">
            <X size={18} />
          </button>
        </div>
        <div className="grid gap-4 lg:grid-cols-3">
          {plans.map((plan) => (
            <div
              key={plan.name}
              className={`flex min-h-72 flex-col rounded-2xl border p-5 ${
                plan.featured
                  ? "border-fuchsia-300/40 bg-fuchsia-400/10 shadow-glow"
                  : "border-white/10 bg-white/[0.04]"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-xl font-bold text-white">{plan.name}</h3>
                  <p className="mt-2 text-4xl font-extrabold text-fuchsia-200">{plan.price}</p>
                  <p className="mt-1 text-sm text-slate-400">{plan.period}</p>
                </div>
                {plan.featured && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-fuchsia-300/20 bg-fuchsia-400/10 px-3 py-1 text-xs font-semibold text-fuchsia-100">
                    <Star size={13} /> Popular
                  </span>
                )}
              </div>
              <div className="mt-5 space-y-3">
                {plan.features.map((feature) => (
                  <p key={feature} className="flex items-center gap-2 text-sm text-slate-300">
                    <CheckCircle2 size={16} className="text-emerald-300" /> {feature}
                  </p>
                ))}
              </div>
              <button className={plan.featured ? "btn-primary mt-auto w-full" : "btn-secondary mt-auto w-full"}>
                {plan.featured ? "Current Plan" : "Select Plan"}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
