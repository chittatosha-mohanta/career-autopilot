import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";

import profileHandler from "./api/student-profile.mjs";
import process from "node:process";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  for (const key of ["MONGODB_URI", "MONGODB_DB", "VITE_FIREBASE_PROJECT_ID"]) {
    if (env[key]) process.env[key] = env[key];
  }
  return {
  plugins: [react(), tailwind(), { name: "student-profile-api", configureServer(server) { server.middlewares.use("/api/student-profile", profileHandler); } }],
  server: { proxy: { "/api": { target: "http://127.0.0.1:8000", rewrite: path => path.slice(4) } } }
  };
});
