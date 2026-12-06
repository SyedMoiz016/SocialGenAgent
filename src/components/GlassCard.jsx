import { motion } from "framer-motion";
import { classNames } from "../utils/formatters";

export default function GlassCard({ children, className = "", hover = true }) {
  return (
    <motion.div
      whileHover={hover ? { y: -4 } : undefined}
      transition={{ type: "spring", stiffness: 260, damping: 24 }}
      className={classNames("glass-card", className)}
    >
      {children}
    </motion.div>
  );
}
