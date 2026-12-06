import { useEffect, useState } from "react";
import { AreaPanel, BarPanel } from "../components/ChartPanel";
import GlassCard from "../components/GlassCard";
import PageHeader from "../components/PageHeader";
import { getAnalyticsOverview } from "../services/analyticsApi";

const emptyData = { performanceData: [], aiUsage: [], contentPerformance: [], campaigns: [] };

export default function Analytics() {
  const [data, setData] = useState(emptyData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const nextData = await getAnalyticsOverview();
        if (active) {
          setData(nextData);
          setError("");
        }
      } catch (requestError) {
        if (active) setError(requestError.message);
      } finally {
        if (active) setLoading(false);
      }
    };

    load();
    const interval = window.setInterval(load, 15000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, []);

  return (
    <>
      <PageHeader eyebrow="Analytics" title="Performance Intelligence" description="Track engagement, reach, impressions, campaign progress, content performance, and AI-generated output statistics from your workspace data." />
      {error && <p className="mb-4 rounded-xl border border-rose-300/20 bg-rose-400/10 px-4 py-3 text-sm text-rose-200">{error}</p>}
      <div className="mb-4 flex items-center gap-2 text-xs text-slate-500"><span className="h-2 w-2 rounded-full bg-emerald-300" /> Live analytics refresh every 15 seconds</div>
      <section className="grid gap-6 xl:grid-cols-3"><div className="xl:col-span-2"><AreaPanel title="Engagement Graph" data={data.performanceData} dataKey="engagement" color="#EC4899" /></div><BarPanel title="AI Generated Content Statistics" data={data.aiUsage} /></section>
      <section className="mt-6 grid gap-6 xl:grid-cols-2"><AreaPanel title="Reach Graph" data={data.performanceData} dataKey="reach" color="#8B5CF6" /><AreaPanel title="Impression Graph" data={data.performanceData} dataKey="impressions" color="#22D3EE" /></section>
      <section className="mt-6 grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <GlassCard className="p-5" hover={false}>
          <h2 className="mb-4 text-lg font-semibold">Campaign Performance</h2>
          {loading && data.campaigns.length === 0 ? <p className="text-sm text-slate-400">Loading campaign performance...</p> : <div className="space-y-4">{data.campaigns.length === 0 ? <p className="text-sm text-slate-400">Create a campaign to start tracking performance.</p> : data.campaigns.map((campaign) => <div key={campaign._id} className="rounded-2xl border border-white/10 bg-white/[0.04] p-4"><div className="flex justify-between gap-3 text-sm"><span className="font-semibold text-white">{campaign.name}</span><span className="text-fuchsia-200">{campaign.progress}%</span></div><p className="mt-1 text-xs text-slate-500">{campaign.status} · {campaign.audience || "Audience not set"}</p><div className="mt-3 h-2 rounded-full bg-slate-800"><div className="h-2 rounded-full bg-accent-gradient" style={{ width: `${campaign.progress}%` }} /></div></div>)}</div>}
        </GlassCard>
        <BarPanel title="Content Performance" data={data.contentPerformance} />
      </section>
    </>
  );
}
