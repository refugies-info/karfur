import { RoleName } from "@refugies-info/api-types";
import {
  DispositifModel,
  LogModel,
  NeedModel,
  RoleModel,
  StructureModel,
  ThemeModel,
  UserModel,
  WidgetActivityLogModel,
  WidgetConfigModel,
  WidgetEventModel,
} from "@refugies-info/mongo";
import crypto from "crypto";
import type mongoose from "mongoose";
import type { NextApiRequest, NextApiResponse } from "next";
import type { ZodError } from "zod/v3";
import dbConnect from "./db";
import type { WebhookMetadatas, WebhookSession } from "./webhookSchemas";

export const validateWebhookSecret = (req: NextApiRequest) => {
  const secret = req.headers["webhook-secret"];
  const expectedSecret = process.env.WEBHOOK_SECRET;

  if (!secret || !expectedSecret || typeof secret !== "string") {
    return false;
  }

  const secretBuffer = Buffer.from(secret);
  const expectedBuffer = Buffer.from(expectedSecret);

  if (
    secretBuffer.length !== expectedBuffer.length ||
    !crypto.timingSafeEqual(secretBuffer, expectedBuffer)
  ) {
    return false;
  }

  return true;
};

export const validateSourceIP = (req: NextApiRequest) => {
  const allowedIps = process.env.ALLOWED_WEBHOOK_IPS;
  if (!allowedIps) return true; // Skip if not configured (local dev)

  const xForwardedFor = req.headers["x-forwarded-for"];

  let ip: string | undefined;
  if (typeof xForwardedFor === "string") {
    // On GCP/Vercel, the last IP is the one added by the trusted proxy
    const ips = xForwardedFor.split(",").map((i) => i.trim());
    ip = ips[ips.length - 1];
  } else {
    ip = req.socket.remoteAddress;
  }

  if (!ip) return false;

  const allowedList = allowedIps.split(",").map((i) => i.trim());
  return allowedList.includes(ip);
};

export const getWebhookModels = async () => {
  await dbConnect();

  // Shared models from @refugies-info/mongo are registered by dbConnect().
  // Using canonical models ensures Mongoose middleware hooks fire correctly
  // (required for speedgoose auto-cleaner cache invalidation).
  return {
    User: UserModel,
    Role: RoleModel,
    Dispositif: DispositifModel,
    Theme: ThemeModel,
    Need: NeedModel,
    Log: LogModel,
    Structure: StructureModel,
    WidgetConfig: WidgetConfigModel,
    WidgetEvent: WidgetEventModel,
    WidgetActivityLog: WidgetActivityLogModel,
  };
};

type WebhookAction = "create" | "update" | "translation" | "archive" | "delete";

const REQUIRED_ROLES_LABEL_BY_ACTION: Record<WebhookAction, string> = {
  create: "Admin ou Contrib",
  update: "Admin ou Contrib",
  archive: "Admin ou Contrib",
  delete: "Admin ou Contrib",
  translation: "Admin, Contrib, Trad ou ExpertTrad",
};

export const checkWebhookPermissions = (user: any, action: WebhookAction) => {
  if (!user || !user.roles) {
    return false;
  }

  const userRoles = user.roles.map((r: any) => {
    if (typeof r === "object" && r.nom) return r.nom;
    if (typeof r === "string") return r; // Fallback if roles are strings
    return ""; // Unknown structure
  });

  // ADMIN and CONTRIB have full access
  if (userRoles.includes(RoleName.ADMIN) || userRoles.includes(RoleName.CONTRIB)) {
    return true;
  }

  // EXPERT_TRAD and TRAD can only update translations
  if (
    action === "translation" &&
    (userRoles.includes(RoleName.TRAD) || userRoles.includes(RoleName.EXPERT_TRAD))
  ) {
    return true;
  }

  return false;
};

export const authorizeWebhookRequest = (
  req: NextApiRequest,
  res: NextApiResponse,
  allowedMethods: string[],
): boolean => {
  if (!req.method || !allowedMethods.includes(req.method)) {
    res.status(405).json({ message: "Méthode non autorisée" });
    return false;
  }

  if (!validateWebhookSecret(req)) {
    res.status(401).json({ message: "Accès refusé : Secret invalide ou manquant" });
    return false;
  }

  if (!validateSourceIP(req)) {
    res.status(403).json({ message: "Accès refusé : IP non autorisée" });
    return false;
  }

  return true;
};

export const getThemeIdsByNames = async (Theme: mongoose.Model<any>, names: string[]) => {
  if (!names || names.length === 0) return [];
  const themes = await Theme.find({
    "name.fr": { $in: names },
  })
    .collation({ locale: "fr", strength: 2 })
    .select("_id name.fr");

  // Map to maintain order from input names if possible, or just return found ones
  // It's better to map them back to ensure we match the right IDs
  const themeMap = themes.reduce(
    (acc, t) => {
      acc[t.name.fr.toLowerCase()] = t._id;
      return acc;
    },
    {} as Record<string, any>,
  );

  return names.map((name) => themeMap[name.toLowerCase()]).filter((id) => !!id);
};

export const getWebhookUser = async (User: mongoose.Model<any>, email: string) => {
  const user = await User.findOne({ email: { $eq: email } });
  if (!user) {
    return null;
  }

  // Manually fetch roles (populate is unreliable in webhook context)
  if (user.roles && user.roles.length > 0) {
    const populatedRoles = await RoleModel.find({ _id: { $in: user.roles } });
    user.roles = populatedRoles;
  }

  return user;
};

export const getAuthorizedWebhookUser = async (
  res: NextApiResponse,
  User: mongoose.Model<any>,
  email: string,
  action: WebhookAction,
) => {
  const user = await getWebhookUser(User, email);

  if (!user) {
    res.status(404).json({ message: "Utilisateur non trouvé pour cet email" });
    return null;
  }

  if (!checkWebhookPermissions(user, action)) {
    res.status(403).json({
      message: `Accès refusé. Rôle requis pour cette action (${action}) : ${REQUIRED_ROLES_LABEL_BY_ACTION[action]}`,
    });
    return null;
  }

  return user;
};

export const formatZodErrors = (error: ZodError) =>
  error.issues.map((issue) => ({
    key: issue.path.join("."),
    message: issue.message,
  }));

export const standardErrorResponse = (res: NextApiResponse, error: unknown) => {
  console.error("[Webhook] Error:", error);
  const errorMessage = error instanceof Error ? error.message : "An unknown error occurred";
  return res.status(500).json({ message: "Internal Server Error", error: errorMessage });
};

/**
 * Convertit les dates ISO en objets Date MongoDB pour les métadonnées
 * Gère spécialement les sessions avec leurs dates multiples
 */
export const convertMetadatasDates = (
  metadatas: WebhookMetadatas | undefined,
):
  | (WebhookMetadatas & {
      sessions?: (Omit<
        WebhookSession,
        "startDate" | "endDate" | "registrationStartDate" | "registrationEndDate"
      > & {
        startDate: Date;
        endDate: Date;
        registrationStartDate?: Date;
        registrationEndDate?: Date;
      })[];
    })
  | undefined => {
  if (!metadatas) return undefined;

  const converted = { ...metadatas };

  // Conversion des sessions
  if (converted.sessions && converted.sessions.items && Array.isArray(converted.sessions.items)) {
    converted.sessions = {
      ...converted.sessions,
      items: converted.sessions.items.map((session: WebhookSession, index: number) => {
        try {
          return {
            ...session,
            startDate: new Date(session.startDate),
            endDate: new Date(session.endDate),
            registrationStartDate: session.registrationStartDate
              ? new Date(session.registrationStartDate)
              : undefined,
            registrationEndDate: session.registrationEndDate
              ? new Date(session.registrationEndDate)
              : undefined,
          };
        } catch (err) {
          throw new Error(
            `Erreur de conversion des dates pour la session #${index + 1}: ${(err as Error).message}`,
          );
        }
      }),
    } as any; // sessions.items contiennent maintenant des Date, pas des strings
  }

  return converted as any;
};
