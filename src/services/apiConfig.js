const productionApiUrl = "https://social-gen-agent-dpyr.vercel.app/api";

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.VITE_API_URL
    ? `${import.meta.env.VITE_API_URL.replace(/\/$/, "")}/api`
    : (import.meta.env.PROD ? productionApiUrl : "http://localhost:5000/api"));
