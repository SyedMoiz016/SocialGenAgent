import { motion } from "framer-motion";

export default function AIGenerationLoader() {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-fuchsia-300/20 bg-fuchsia-400/10 p-4 text-sm text-fuchsia-100">
      <motion.span
        className="h-3 w-3 rounded-full bg-fuchsia-300"
        animate={{ scale: [1, 1.5, 1], opacity: [0.6, 1, 0.6] }}
        transition={{ duration: 1, repeat: Infinity }}
      />
      AI agent is drafting, scoring, and refining marketing content...
    </div>
  );
}
