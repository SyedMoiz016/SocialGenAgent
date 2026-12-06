import { motion } from "framer-motion";
import logo from "../assets/logo.png";
import { classNames } from "../utils/formatters";

export default function Logo({ compact = false, centered = false }) {
  return (
    <div className={classNames("flex min-w-0 items-center gap-3", centered && "justify-center")}>
      <div className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-2xl border border-white/10 bg-white/[0.06] shadow-glow">
        <img src={logo} alt="SocialPulse AI logo" className="h-9 w-9 object-contain" />
      </div>
      <motion.div
        animate={{
          opacity: compact ? 0 : 1,
          width: compact ? 0 : "auto",
          x: compact ? -8 : 0,
        }}
        transition={{ duration: 0.24, ease: "easeOut" }}
        className="overflow-hidden whitespace-nowrap"
      >
        <div className={centered ? "w-auto" : "w-44"}>
          <p className="text-base font-extrabold tracking-normal text-white">SocialGen AI</p>
          <p className="text-xs text-slate-400">Marketing Automation</p>
        </div>
      </motion.div>
    </div>
  );
}
