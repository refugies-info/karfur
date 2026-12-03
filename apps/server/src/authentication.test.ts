import { UserStatus } from "@refugies-info/api-types";
import { UserModel } from "@refugies-info/mongo";
import type { Request } from "express";
import jwt from "jwt-simple";
import { expressAuthentication } from "./authentication";

process.env.SECRET = "test-secret";
const USER_ID = "5f2a1b3c4d5e6f7a8b9c0d1e";
const now = () => Math.floor(Date.now() / 1000);

const mockUser = (fields: Record<string, unknown> = {}) =>
  jest.spyOn(UserModel, "findById").mockReturnValue({
    populate: jest.fn().mockResolvedValue({ _id: USER_ID, ...fields }),
  } as any);

const requestWith = (token: string) =>
  ({ headers: { "x-access-token": token } }) as unknown as Request;
const authenticate = (token: string) => expressAuthentication(requestWith(token), "jwt", []);
const sign = (payload: object, secret = process.env.SECRET) => jwt.encode(payload, secret, "HS256");

describe("expressAuthentication jwt", () => {
  afterEach(() => jest.restoreAllMocks());

  it("accepts a token issued by getToken", async () => {
    mockUser();
    const token = new UserModel({ _id: USER_ID, email: "a@b.fr" }).getToken();
    await expect(authenticate(token)).resolves.toMatchObject({ _id: USER_ID });
  });

  it.each([
    ["legacy token without exp", sign({ _id: USER_ID })],
    ["expired token", sign({ _id: USER_ID, exp: now() - 1 })],
    ["token signed with another secret", sign({ _id: USER_ID, exp: now() + 60 }, "other")],
    ["garbage", "not-a-jwt"],
  ])("rejects a %s", async (_, token) => {
    mockUser();
    await expect(authenticate(token)).rejects.toThrow("Invalid token");
  });

  it("rejects a revoked token (tokenVersion bumped)", async () => {
    mockUser({ tokenVersion: 1 });
    await expect(
      authenticate(sign({ _id: USER_ID, tokenVersion: 0, exp: now() + 60 })),
    ).rejects.toThrow("Invalid token");
  });

  it("rejects a deleted account", async () => {
    mockUser({ status: UserStatus.DELETED });
    await expect(authenticate(sign({ _id: USER_ID, exp: now() + 60 }))).rejects.toThrow(
      "Invalid token",
    );
  });

  it("treats an invalid token as anonymous when authentication is optional", async () => {
    mockUser();
    await expect(
      expressAuthentication(requestWith(sign({ _id: USER_ID })), "jwt", ["optional"]),
    ).resolves.toBeNull();
  });
});

describe("expressAuthentication fromCron", () => {
  const cronRequest = (cronToken?: unknown) =>
    ({ body: { query: { cronToken } }, headers: {} }) as unknown as Request;
  const authenticateCron = (cronToken?: unknown) =>
    expressAuthentication(cronRequest(cronToken), "fromCron", []);

  beforeEach(() => {
    process.env.CRON_TOKEN = "expected-cron-token";
  });
  afterEach(() => {
    delete process.env.CRON_TOKEN;
  });

  it("accepts the right token", async () => {
    await expect(authenticateCron("expected-cron-token")).resolves.toBeNull();
  });

  it.each([
    ["a wrong token", "wrong-token"],
    ["a token of another length", "x"],
    ["no token", undefined],
    ["an empty token", ""],
    ["a non-string token", { $ne: "" }],
  ])("rejects %s", async (_, cronToken) => {
    await expect(authenticateCron(cronToken)).rejects.toThrow("Must only run from cron");
  });

  it("rejects every token when CRON_TOKEN is not set", async () => {
    delete process.env.CRON_TOKEN;
    await expect(authenticateCron("anything")).rejects.toThrow("Must only run from cron");
    await expect(authenticateCron(undefined)).rejects.toThrow("Must only run from cron");
  });

  it("rejects a request without body", async () => {
    await expect(
      expressAuthentication({ headers: {} } as unknown as Request, "fromCron", []),
    ).rejects.toThrow("Must only run from cron");
  });
});
