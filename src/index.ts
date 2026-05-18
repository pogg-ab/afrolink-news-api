import dotenv from "dotenv";
// Load environment variables before importing dependent services
dotenv.config();

import app from "./app";

const PORT = parseInt(process.env.PORT || "3000", 10);

const server = app.listen(PORT, "0.0.0.0", () => {
  console.log(`[Server] Afrolink News API server running on port ${PORT}`);
  console.log(`[Server] Health check: http://localhost:${PORT}/health`);
});

// Support graceful process termination
process.on("SIGTERM", () => {
  console.log("[Server] SIGTERM received. Shutting down server gracefully...");
  server.close(() => {
    console.log("[Server] Express server closed.");
    process.exit(0);
  });
});
