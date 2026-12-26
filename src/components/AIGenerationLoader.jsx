import { motion } from "framer-motion";

export default function AIGenerationLoader({ generateImage = false }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-fuchsia-300/20 bg-fuchsia-400/10 p-4 text-sm text-fuchsia-100">
      <motion.span
        className="h-3 w-3 rounded-full bg-fuchsia-300"
        animate={{ scale: [1, 1.5, 1], opacity: [0.6, 1, 0.6] }}
        transition={{ duration: 1, repeat: Infinity }}
      />
      {generateImage
        ? "Social Agent is drafting your content and generating your image…"
        : "Social Agent is drafting your content…"}
    </div>
  );
}
