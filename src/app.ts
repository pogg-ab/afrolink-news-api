import express from "express";
import cors from "cors";
import { optionalAuthenticate, authenticate, authorizeRoles } from "./middlewares/auth";
import { errorHandler } from "./middlewares/errorHandler";
import { signUpHandler, loginHandler } from "./controllers/auth.controller";
import {
  createArticleHandler,
  updateArticleHandler,
  deleteArticleHandler,
  getPublicArticlesHandler,
  getArticleDetailHandler,
  getAuthorArticlesHandler,
} from "./controllers/article.controller";
import { getAuthorDashboardHandler } from "./controllers/analytics.controller";

const app = express();

// Trust proxy to capture correct client IP (important for Docker environments)
app.set("trust proxy", true);

// Standard utility middlewares
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ---- PUBLIC / IDENTITY ROUTES ----
app.post("/signup", signUpHandler);
app.post("/login", loginHandler);

// ---- ARTICLE FEED & RETRIEVAL (Anonymous / Optional Reader ID) ----
app.get("/articles", optionalAuthenticate, getPublicArticlesHandler);
app.get("/articles/:id", optionalAuthenticate, getArticleDetailHandler);

// ---- AUTHOR CONTENT LIFECYCLE (Author-Only Guards) ----
app.post(
  "/articles",
  authenticate,
  authorizeRoles("author"),
  createArticleHandler
);

app.get(
  "/articles/me",
  authenticate,
  authorizeRoles("author"),
  getAuthorArticlesHandler
);

app.put(
  "/articles/:id",
  authenticate,
  authorizeRoles("author"),
  updateArticleHandler
);

app.delete(
  "/articles/:id",
  authenticate,
  authorizeRoles("author"),
  deleteArticleHandler
);

// ---- ANALYTICS & DASHBOARD (Author-Only Guard) ----
app.get(
  "/author/dashboard",
  authenticate,
  authorizeRoles("author"),
  getAuthorDashboardHandler
);

// Health check endpoint
app.get("/health", (_req, res) => {
  res.status(200).json({ status: "healthy", timestamp: new Date().toISOString() });
});

// Centralized error handling interceptor (must be mounted last)
app.use(errorHandler);

export default app;
