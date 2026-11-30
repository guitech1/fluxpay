import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import rateLimit from "express-rate-limit";
import { env } from "./config/env.js";
import { errorHandler, notFoundHandler } from "./middleware/error.js";
import { apiLogger } from "./middleware/api-log.js";
import { maintenanceGuard } from "./middleware/maintenance.js";
import { getMongoStatus } from "./config/mongo.js";

import paymentsRouter from "./routes/payments.js";
import customersRouter from "./routes/customers.js";
import checkoutRouter from "./routes/checkout.js";
import balanceRouter from "./routes/balance.js";
import webhooksRouter from "./routes/webhooks.js";
import dashboardRouter from "./routes/dashboard.js";
import adminRouter from "./routes/admin.js";
import withdrawalsDashboardRouter from "./routes/withdrawals-dashboard.js";
import withdrawalsAdminRouter from "./routes/withdrawals-admin.js";
import adminBalanceReleaseRouter from "./routes/admin-balance-release.js";
import kycDashboardRouter from "./routes/kyc-dashboard.js";
import adminKycRouter from "./routes/admin-kyc.js";
import supportDashboardRouter from "./routes/support-dashboard.js";
import supportAdminRouter from "./routes/support-admin.js";
import fluxpayCardDashboardRouter from "./routes/fluxpay-card-dashboard.js";
import fluxpayCardAdminRouter from "./routes/fluxpay-card-admin.js";
import paymentLinksDashboardRouter from "./routes/payment-links-dashboard.js";
import scoreDashboardRouter from "./routes/score-dashboard.js";
import rankingPublicRouter from "./routes/ranking-public.js";
import rankingAdminRouter from "./routes/ranking-admin.js";
import profileDashboardRouter from "./routes/profile-dashboard.js";
import profilePublicRouter from "./routes/profile-public.js";
import pushDashboardRouter from "./routes/push-dashboard.js";
import digitalAccountDashboardRouter from "./routes/digital-account-dashboard.js";
import nexusCardDashboardRouter from "./routes/nexus-card-dashboard.js";
import adminWithdrawalApprovalRouter from "./routes/admin-withdrawal-approval.js";
import cpfLookupDashboardRouter from "./routes/cpf-lookup-dashboard.js";
import smokeSubaccountsDashboardRouter from "./routes/smoke-subaccounts-dashboard.js";
import adminMedRouter from "./routes/admin-med.js";

const app = express();

app.set("trust proxy", 1);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
  })
);

const allowedOrigins = new Set<string>([
  env.FRONTEND_URL,
  "http://localhost:3000",
  "https://usefluxpay.com",
  "https://www.usefluxpay.com",
  "https://fluxpay-sohn.netlify.app",
]);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      if (allowedOrigins.has(origin)) return callback(null, true);
      if (/^https:\/\/[a-z0-9-]+--fluxpay-sohn\.netlify\.app$/i.test(origin)) {
        return callback(null, true);
      }
      if (/^https:\/\/[a-z0-9-]+\.usefluxpay\.com$/i.test(origin)) {
        return callback(null, true);
      }
      callback(null, false);
    },
    credentials: true,
  })
);

const limiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  max: env.RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) =>
    req.path === "/health" ||
    req.path.startsWith("/v1/webhooks/nexuspag") ||
    req.path.startsWith("/v1/webhooks/provider"),
  keyGenerator: (req) => {
    const netlifyIp = req.headers["x-nf-client-connection-ip"];
    if (typeof netlifyIp === "string" && netlifyIp) return netlifyIp;
    const forwarded = req.headers["x-forwarded-for"];
    if (typeof forwarded === "string" && forwarded) return forwarded.split(",")[0].trim();
    return req.ip ?? "unknown";
  },
  message: {
    error: {
      type: "rate_limit_error",
      message: "Muitas requisicoes em pouco tempo. Aguarde alguns segundos e tente novamente.",
    },
  },
});
app.use(limiter);

app.use(morgan(env.NODE_ENV === "production" ? "combined" : "dev"));

app.use(
  express.json({
    limit: "1mb",
    verify: (req, _res, buf) => {
      (req as any).rawBody = buf.toString("utf8");
    },
  })
);

function mongoStoreLabel(mongo: ReturnType<typeof getMongoStatus>): string {
  if (!mongo.configured) return "supabase_fallback";
  if (mongo.ready) return "mongodb";
  if (mongo.connectionFailed) return "mongodb_unavailable";
  return "mongodb_configured";
}

app.get("/health", (_req, res) => {
  const mongo = getMongoStatus();
  const label = mongoStoreLabel(mongo);
  res.json({
    status: "ok",
    service: "fluxpay-api",
    version: "0.6.4-med",
    stores: {
      financial: "supabase",
      ranking_participants: label,
      org_scores: label === "supabase_fallback" ? "none" : label,
      public_profiles: label,
      mongo: {
        configured: mongo.configured,
        ready: mongo.ready,
        database: mongo.configured ? mongo.database : null,
      },
    },
  });
});

app.use(maintenanceGuard);

app.use("/v1", apiLogger);

app.use("/v1/payments", paymentsRouter);
app.use("/v1/customers", customersRouter);
app.use("/v1/checkout", checkoutRouter);
app.use("/v1/balance", balanceRouter);
app.use("/v1/webhooks", webhooksRouter);

app.use("/v1", rankingPublicRouter);
app.use("/v1", profilePublicRouter);

app.use("/dashboard-api", dashboardRouter);
app.use("/dashboard-api/withdrawals", withdrawalsDashboardRouter);
app.use("/dashboard-api/kyc", kycDashboardRouter);
app.use("/dashboard-api/support", supportDashboardRouter);
app.use("/dashboard-api/fluxpay-card", fluxpayCardDashboardRouter);
app.use("/dashboard-api/digital-account", digitalAccountDashboardRouter);
app.use("/dashboard-api/nexus-card", nexusCardDashboardRouter);
app.use("/dashboard-api/cpf", cpfLookupDashboardRouter);
app.use("/dashboard-api", paymentLinksDashboardRouter);
app.use("/dashboard-api", scoreDashboardRouter);
app.use("/dashboard-api", profileDashboardRouter);
app.use("/dashboard-api/push", pushDashboardRouter);
/** Subcontas exclusivas SmokePay */
app.use("/dashboard-api", smokeSubaccountsDashboardRouter);

app.use("/admin-api", adminRouter);
app.use("/admin-api", adminBalanceReleaseRouter);
app.use("/admin-api", adminKycRouter);
app.use("/admin-api/withdrawals", withdrawalsAdminRouter);
app.use("/admin-api", supportAdminRouter);
app.use("/admin-api/fluxpay-card", fluxpayCardAdminRouter);
app.use("/admin-api", rankingAdminRouter);
app.use("/admin-api", adminWithdrawalApprovalRouter);
app.use("/admin-api", adminMedRouter);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
