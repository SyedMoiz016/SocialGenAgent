import { Filter, Search, Users } from "lucide-react";
import GlassCard from "../components/GlassCard";
import PageHeader from "../components/PageHeader";
import { influencers } from "../services/mockApi";

export default function Influencers() {
  return (
    <>
      <PageHeader
        eyebrow="Recommendations"
        title="Influencer Recommendation"
        description="Discover potential collaborators using category relevance, audience size, engagement rate, and AI match score."
      />
      <GlassCard className="mb-6 p-4" hover={false}>
        <div className="grid gap-3 lg:grid-cols-[1fr_180px_180px_180px]">
          <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-slate-950/30 px-4">
            <Search size={18} className="text-slate-500" />
            <input className="h-12 w-full bg-transparent text-sm outline-none placeholder:text-slate-500" placeholder="Influencer search" />
          </div>
          <select className="field"><option>Category Filter</option><option>Technology</option><option>Business</option><option>Education</option></select>
          <select className="field"><option>Audience Size</option><option>50K - 100K</option><option>100K - 250K</option><option>250K+</option></select>
          <select className="field"><option>Engagement Rate</option><option>5%+</option><option>7%+</option><option>9%+</option></select>
        </div>
      </GlassCard>
      <section className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
        {influencers.map((person) => (
          <GlassCard key={person.name} className="p-5">
            <div className="mb-5 flex items-center justify-between">
              <div className="grid h-12 w-12 place-items-center rounded-2xl bg-accent-gradient">
                <Users size={21} />
              </div>
              <span className="rounded-full border border-emerald-300/20 bg-emerald-400/10 px-3 py-1 text-xs text-emerald-200">{person.match}% match</span>
            </div>
            <h2 className="text-xl font-bold text-white">{person.name}</h2>
            <p className="mt-1 text-sm text-slate-400">{person.category}</p>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <Stat label="Audience" value={person.audience} />
              <Stat label="Engagement" value={person.engagement} />
            </div>
            <button className="btn-secondary mt-5 w-full"><Filter size={16} /> View Recommendation</button>
          </GlassCard>
        ))}
      </section>
    </>
  );
}

function Stat({ label, value }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="mt-1 font-bold text-white">{value}</p>
    </div>
  );
}
