import { CalendarDays, CheckCircle2, Clock } from "lucide-react";
import GlassCard from "../components/GlassCard";
import PageHeader from "../components/PageHeader";
import { scheduledPosts } from "../services/mockApi";

const days = Array.from({ length: 35 }, (_, index) => index + 1);

export default function Scheduler() {
  return (
    <>
      <PageHeader
        eyebrow="Content Scheduler"
        title="Calendar and Auto Publishing"
        description="Plan upcoming posts, review publishing queues, and monitor automated scheduling status."
        action={<button className="btn-primary"><CalendarDays size={18} /> New Schedule</button>}
      />
      <section className="grid gap-6 xl:grid-cols-[1.25fr_0.75fr]">
        <GlassCard className="p-5" hover={false}>
          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-lg font-semibold">Calendar View</h2>
            <span className="text-sm text-slate-400">May 2026</span>
          </div>
          <div className="grid grid-cols-7 gap-2 text-center text-xs text-slate-500">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => <span key={day}>{day}</span>)}
          </div>
          <div className="mt-3 grid grid-cols-7 gap-2">
            {days.map((day) => (
              <button key={day} className={`aspect-square rounded-2xl border text-sm transition ${[5, 12, 18, 24, 31].includes(day) ? "border-fuchsia-300/40 bg-fuchsia-400/15 text-white" : "border-white/10 bg-white/[0.04] text-slate-400 hover:bg-white/[0.08]"}`}>
                {day <= 31 ? day : ""}
              </button>
            ))}
          </div>
        </GlassCard>
        <div className="space-y-6">
          <GlassCard className="p-5" hover={false}>
            <h2 className="mb-4 text-lg font-semibold">Scheduled Posts</h2>
            <div className="space-y-3">
              {scheduledPosts.map((post) => (
                <div key={post.title} className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-white">{post.title}</p>
                      <p className="mt-1 flex items-center gap-2 text-sm text-slate-400"><Clock size={15} /> {post.date}</p>
                    </div>
                    <span className="rounded-full bg-white/[0.07] px-3 py-1 text-xs text-slate-300">{post.status}</span>
                  </div>
                </div>
              ))}
            </div>
          </GlassCard>
          <GlassCard className="p-5">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="text-emerald-300" />
              <div>
                <p className="font-semibold text-white">Auto Publishing Status</p>
                <p className="text-sm text-slate-400">Connected and ready for approved upcoming posts.</p>
              </div>
            </div>
          </GlassCard>
        </div>
      </section>
    </>
  );
}
