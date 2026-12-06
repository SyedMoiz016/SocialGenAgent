import { ArrowUpRight } from "lucide-react";
import GlassCard from "./GlassCard";

export default function MetricCard({ label, value, change, icon: Icon, trend = "up" }) {
  return (
    <GlassCard className="p-5">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-slate-400">{label}</p>
          <p className="mt-3 text-3xl font-bold text-white">{value}</p>
        </div>
        <div className="grid h-11 w-11 place-items-center rounded-xl bg-white/[0.07] text-fuchsia-200">
          <Icon size={21} />
        </div>
      </div>
      <div className={`mt-5 flex items-center gap-2 text-sm font-semibold ${trend === "down" ? "text-rose-300" : "text-emerald-300"}`}>
        <ArrowUpRight size={16} className={trend === "down" ? "rotate-90" : ""} />
        <span>{change === "Live" ? "Live from workspace" : `${change} this month`}</span>
      </div>
    </GlassCard>
  );
}
