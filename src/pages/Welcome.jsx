import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import FloatingWelcomeAgent from "../components/FloatingWelcomeAgent";

export default function Welcome({ destination = "/social-agent", onComplete }) {
  const navigate = useNavigate();
  const finishedRef = useRef(false);
  const finishTimerRef = useRef(null);
  const [exiting, setExiting] = useState(false);

  const finish = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    if (finishTimerRef.current) window.clearTimeout(finishTimerRef.current);
    setExiting(true);
    window.setTimeout(() => {
      try { sessionStorage.setItem("socialgen-welcome-seen", "true"); } catch {}
      onComplete?.();
      navigate(destination, { replace: true });
    }, 650);
  };

  useEffect(() => {
    try { sessionStorage.setItem("socialgen-welcome-seen", "true"); } catch {}
    finishTimerRef.current = window.setTimeout(finish, 2200);
    return () => window.clearTimeout(finishTimerRef.current);
  }, []);

  return (
    <motion.main
      className="welcome-intro welcome-text-only"
      initial={{ opacity: 1 }}
      animate={{ opacity: exiting ? 0 : 1 }}
      transition={{ duration: 0.65, ease: "easeInOut" }}
      aria-label="Welcome to SocialGen AI"
    >
      <motion.div
        className="welcome-title-block"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, ease: "easeOut" }}
      >
        <p>Welcome to</p>
        <h1>SocialGen AI</h1>
      </motion.div>
      <FloatingWelcomeAgent aboveIntro />
    </motion.main>
  );
}
