import "./instrument";

import * as Sentry from "@sentry/node";
import { config } from "dotenv";

config();

import { initCache } from "@refugies-info/mongo";
import cloudinary from "cloudinary";
import compression from "compression";
import cors from "cors";
import express from "express";
import formData from "express-form-data";
import mongoose from "mongoose";
import { ServiceUnavailableError, serverErrorHandler } from "~/errors";
import { isDegradedMode, OVERLOADED_ERROR_CODE } from "~/libs/degradedMode";
import logger from "~/logger";
import { RegisterRoutes } from "../dist/routes";

const { NODE_ENV, CLOUD_NAME, API_KEY, API_SECRET, MONGODB_URI } = process.env;

logger.info(NODE_ENV + " environment");

//@ts-expect-error type error for cloudinary config
cloudinary.config({
  cloud_name: CLOUD_NAME,
  api_key: API_KEY,
  api_secret: API_SECRET,
});

const app = express();
// Database
mongoose.set("debug", process.env.NODE_ENV !== "production");
mongoose.set("strictQuery", true);
const db_path = MONGODB_URI;

const connectWithRetry = async (): Promise<void> => {
  return (
    mongoose
      // Instances × pool size must stay under the Atlas per-node connection limit.
      .connect(db_path, { maxPoolSize: Number(process.env.MONGODB_MAX_POOL_SIZE) || 20 })
      .then(async () => {
        logger.info("[mongoose] Connected to mongoDB");
        await initCache(process.env.REDIS_URI);
        logger.info("[cache] Speedgoose cache layer initialized");
      })
      .catch((e) => {
        logger.error("[mongoose] Error while DB connecting. Retrying in 5 seconds...", {
          message: e.message,
          error: e,
        });
        // Retry after 5 seconds
        return new Promise((resolve) => setTimeout(() => resolve(connectWithRetry()), 5000));
      })
  );
};

//Body Parser
app.use(compression());
app.use(express.json({ limit: "50mb" }));
app.use(
  express.urlencoded({
    limit: "50mb",
    extended: true,
  }),
);
app.use(formData.parse());
// Lets browsers reuse a preflight for a day instead of sending one per request.
app.use(cors({ maxAge: 86400 }));

//Définition des CORS
app.use((_, res, next) => {
  res.setHeader("Access-Control-Allow-Headers", "X-Requested-With,content-type");
  res.setHeader(
    "Access-Control-Allow-Origin",
    "*", // process.env.FRONT_SITE_URL
  );
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS, PUT, PATCH, DELETE");
  res.setHeader("Access-Control-Allow-Credentials", "true");
  next();
});

// Account sign-up, login and management are closed while the database is struggling.
app.use("/user", (_req, _res, next) => {
  if (!isDegradedMode()) return next();
  next(new ServiceUnavailableError("Service overloaded, try again later", OVERLOADED_ERROR_CODE));
});

// Setup routes
RegisterRoutes(app);
app.enable("strict routing");

Sentry.setupExpressErrorHandler(app);

app.use(serverErrorHandler);

app.get("*", (_req, res) => {
  res.status(404).json({ message: "Not found" });
});

// Start server only after DB and cache are ready
const startServer = async () => {
  try {
    await connectWithRetry();
    const port = process.env.PORT || 8080;
    app.listen(port, () => logger.info(`Listening on port ${port}`));
  } catch (e) {
    logger.error("[server] Failed to start", { error: e });
    process.exit(1);
  }
};

startServer();
