import { Link, Outlet } from "react-router-dom";
import Logo from "../components/Logo";

export default function AuthLayout() {
  return (
    <div className="min-h-screen bg-navy text-white">
      <div className="fixed inset-0 bg-subtle-grid bg-[size:44px_44px] opacity-30" />
      <div className="fixed left-10 top-16 h-80 w-80 rounded-full bg-fuchsia-500/10 blur-3xl" />
      <div className="fixed bottom-0 right-0 h-96 w-96 rounded-full bg-violet-500/10 blur-3xl" />
      <div className="relative z-10 grid min-h-screen lg:grid-cols-[1.05fr_0.95fr]">
        <section className="hidden flex-col justify-between p-10 lg:flex">
          <Link to="/social-agent">
            <Logo />
          </Link>
          <div className="max-w-xl">
            <p className="mb-4 text-sm font-semibold uppercase tracking-[0.24em] text-fuchsia-300">Final Year Project</p>
            <h1 className="text-5xl font-extrabold leading-tight tracking-normal">
              AI-Based Agent for Social Media Marketing Automation
            </h1>
            <p className="mt-6 text-lg leading-8 text-slate-300">
              A premium SaaS interface for content generation, campaign scheduling, influencer recommendations, and performance analytics.
            </p>
          </div>
          <p className="text-sm text-slate-500">SocialGen AI academic demonstration platform</p>
        </section>
        <section className="grid place-items-center px-4 py-10">
          <div className="w-full max-w-md">
            <div className="mb-8 flex justify-center lg:hidden">
              <Logo centered />
            </div>
            <Outlet />
          </div>
        </section>
      </div>
    </div>
  );
}
