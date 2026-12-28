import dbConnect from "../../../../lib/db";
import activityLogsHandler from "../../../../pages/api/webhook/widget-config/[id]/activity-logs";
import notesHandler from "../../../../pages/api/webhook/widget-config/[id]/notes";
import statsHandler from "../../../../pages/api/webhook/widget-config/[id]/stats";

jest.mock("../../../../lib/db", () => ({ __esModule: true, default: jest.fn() }));

const routes = [
  { name: "activity-logs", handler: activityLogsHandler, method: "GET" },
  { name: "stats", handler: statsHandler, method: "GET" },
  { name: "notes", handler: notesHandler, method: "POST" },
];

describe.each(routes)("Access to widget-config/[id]/$name", ({ handler, method }) => {
  const initialEnv = process.env;

  const call = async (overrides: object = {}) => {
    const res: any = {};
    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn().mockReturnValue(res);
    const req = {
      method,
      headers: { "webhook-secret": "expected", "x-forwarded-for": "1.1.1.1" },
      query: { id: "b".repeat(24) },
      body: { email: "editor@refugies.info", note: "Note" },
      socket: {},
      ...overrides,
    };
    await handler(req as any, res);
    return res.status.mock.calls[0]?.[0];
  };

  beforeEach(() => {
    (dbConnect as jest.Mock).mockClear();
    process.env = {
      ...initialEnv,
      WEBHOOK_SECRET: "expected",
      ALLOWED_WEBHOOK_IPS: "1.1.1.1",
    };
  });

  afterEach(() => {
    expect(dbConnect).not.toHaveBeenCalled();
    process.env = initialEnv;
  });

  it("refuses a missing or wrong secret", async () => {
    expect(await call({ headers: {} })).toBe(401);
    expect(await call({ headers: { "webhook-secret": "mistaken" } })).toBe(401);
  });

  it("refuses an unknown IP", async () => {
    const headers = { "webhook-secret": "expected", "x-forwarded-for": "2.2.2.2" };
    expect(await call({ headers })).toBe(403);
  });

  it("refuses to update or delete", async () => {
    expect(await call({ method: "PATCH" })).toBe(405);
    expect(await call({ method: "DELETE" })).toBe(405);
  });
});
