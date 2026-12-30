import { UserStatus } from "@refugies-info/api-types";
import { type ObjectId, type User, UserModel } from "@refugies-info/mongo";
import crypto from "crypto";
import type { Request } from "express";
import jwt from "jwt-simple";
import { AuthenticationError, UnauthorizedError } from "~/errors";

// type Role = "optional" | "admin" | "expert";

type TokenPayload = { _id?: string; tokenVersion?: number; exp?: number };

const getUserFromToken = async (token: string): Promise<User | null> => {
  let payload: TokenPayload;
  try {
    payload = jwt.decode(token, process.env.SECRET, false, "HS256");
  } catch {
    return null;
  }
  if (!payload?._id || !payload.exp) return null;

  const user = await UserModel.findById(payload._id).populate("roles");
  if (!user || user.status === UserStatus.DELETED) return null;
  if ((payload.tokenVersion ?? 0) !== (user.tokenVersion ?? 0)) return null;
  return user;
};

const isValidCronToken = (token: unknown): boolean => {
  const expected = process.env.CRON_TOKEN;
  if (!expected || typeof token !== "string") return false;
  const received = Buffer.from(token);
  const expectedBuffer = Buffer.from(expected);
  return (
    received.length === expectedBuffer.length && crypto.timingSafeEqual(received, expectedBuffer)
  );
};

export async function expressAuthentication(
  request: Request,
  securityName: string,
  roles?: string[],
): Promise<User | null> {
  const logData = { securityName, roles, userId: null as ObjectId | null };

  if (securityName === "fromSite") {
    const siteSecret = request.headers["site-secret"];
    if (!siteSecret || siteSecret !== process.env.REACT_APP_SITE_SECRET)
      throw new UnauthorizedError("[authentication] Request blocked via API", undefined, logData);
  }

  if (securityName === "fromPostman") {
    const postmanToken = request.headers["postman-secret"];
    if (!postmanToken && postmanToken !== process.env.POSTMAN_SECRET)
      throw new UnauthorizedError(
        "[authentication] Must only run from Postman",
        undefined,
        logData,
      );
  }

  if (securityName === "fromCron") {
    const cronToken = request.body?.query?.cronToken;
    if (!isValidCronToken(cronToken))
      throw new UnauthorizedError("[authentication] Must only run from cron", undefined, logData);
  }

  if (securityName === "jwt") {
    const optionalAuthentication = roles?.includes("optional");
    const token = (request.headers["authorization"] || request.headers["x-access-token"]) as string;

    if (!token) {
      if (optionalAuthentication) return null;
      throw new AuthenticationError("[authentication] No token found", undefined, logData);
    }
    const user = await getUserFromToken(token);
    if (!user) {
      if (optionalAuthentication) return null;
      throw new AuthenticationError("[authentication] Invalid token", undefined, logData);
    }
    request.userId = user._id;
    logData.userId = user._id;

    if (roles.length > 0 && !optionalAuthentication) {
      if (roles?.includes("admin") && !user.isAdmin()) {
        throw new UnauthorizedError("[authentication] Must be admin", undefined, logData);
      }
      if (roles?.includes("expert") && !(user.isExpert() || user.isAdmin())) {
        throw new UnauthorizedError("[authentication] Must be expert", undefined, logData);
      }
    }

    return user;
  }
  return null;
}
