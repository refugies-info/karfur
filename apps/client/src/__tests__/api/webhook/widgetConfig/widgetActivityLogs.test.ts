import { WidgetActivityLogModel, WidgetConfigModel } from "@refugies-info/mongo";
import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose, { type Connection, Types } from "mongoose";
import { BackfillWidgetActivityLogs1793000000000 } from "../../../../../../../migrations/1793000000000_BackfillWidgetActivityLogs";
import * as webhookUtils from "../../../../lib/webhookUtils";
import { buildInactiveEntries, type WidgetActivityEntry } from "../../../../lib/widgetActivityLogs";
import activityLogsHandler from "../../../../pages/api/webhook/widget-config/[id]/activity-logs";
import notesHandler from "../../../../pages/api/webhook/widget-config/[id]/notes";

jest.mock("../../../../lib/webhookUtils");

const day = (value: number) => new Date(Date.UTC(2026, 9, value, 12));

const entry = (
  action: WidgetActivityEntry["action"],
  createdAt: Date,
  payload: WidgetActivityEntry["payload"] = {},
): WidgetActivityEntry => ({ _id: `${action}-${createdAt.getTime()}`, action, payload, createdAt });

describe("buildInactiveEntries", () => {
  const inactiveDates = (logs: WidgetActivityEntry[], lastTrafficAt: Date | undefined, now: Date) =>
    buildInactiveEntries(logs, lastTrafficAt, now).map(({ createdAt }) => createdAt);

  it("returns nothing without traffic, or before 3 days without traffic", () => {
    expect(inactiveDates([], undefined, day(20))).toEqual([]);
    expect(inactiveDates([], day(1), new Date(day(4).getTime() - 1))).toEqual([]);
  });

  it("dates the current inactivity 3 days after the last traffic", () => {
    expect(buildInactiveEntries([], day(1), day(4))).toEqual([
      expect.objectContaining({ createdAt: day(4), payload: { previousTrafficAt: day(1) } }),
    ]);
  });

  it("finds the past inactivities from the returns of the traffic", () => {
    const logs = [entry("traffic_detected", day(10), { previousTrafficAt: day(2) })];
    expect(inactiveDates(logs, day(10), day(11))).toEqual([day(5)]);
  });

  it("ignores a widget disabled at that moment", () => {
    expect(inactiveDates([entry("disabled", day(2))], day(1), day(20))).toEqual([]);
    expect(
      inactiveDates([entry("reactivated", day(10)), entry("disabled", day(2))], day(1), day(20)),
    ).toEqual([]);
  });

  it("keeps a widget disabled after it, or reactivated before it", () => {
    expect(inactiveDates([entry("disabled", day(6))], day(1), day(20))).toEqual([day(4)]);
    expect(
      inactiveDates([entry("disabled", day(2)), entry("reactivated", day(3))], day(1), day(20)),
    ).toEqual([day(4)]);
  });
});

describe("Widget activity journal on MongoDB", () => {
  let mongod: MongoMemoryServer;
  let connection: Connection;
  let models: any;

  const mockResponse = () => {
    const res: any = {};
    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn().mockReturnValue(res);
    return res;
  };
  const readJournal = async (id: Types.ObjectId) => {
    const res = mockResponse();
    await activityLogsHandler({ method: "GET", query: { id: String(id) } } as any, res);
    expect(res.status).toHaveBeenCalledWith(200);
    return res.json.mock.calls[0][0] as WidgetActivityEntry[];
  };
  const publishNote = async (id: Types.ObjectId, note: string) => {
    const res = mockResponse();
    const body = { email: "editor@refugies.info", note };
    await notesHandler({ method: "POST", query: { id: String(id) }, body } as any, res);
    return res.status.mock.calls[0]?.[0];
  };
  const insertWidget = async (fields: object) => {
    const _id = new Types.ObjectId();
    await connection.collection("widget_config").insertOne({
      _id,
      publicId: String(_id),
      internalTitle: "Widget",
      status: "active",
      createdAt: day(1),
      statusUpdatedAt: day(1),
      ...fields,
    });
    return _id;
  };

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    connection = await mongoose.createConnection(mongod.getUri()).asPromise();
    models = {
      User: {},
      WidgetConfig: connection.model("WidgetConfig", WidgetConfigModel.schema),
      WidgetActivityLog: connection.model("WidgetActivityLog", WidgetActivityLogModel.schema),
    };
  }, 60000); // leaves time to download the MongoDB binary on a fresh CI runner

  beforeEach(async () => {
    (webhookUtils.authorizeWebhookRequest as jest.Mock).mockReturnValue(true);
    (webhookUtils.getAuthorizedWebhookUser as jest.Mock).mockResolvedValue({ _id: "u1" });
    (webhookUtils.formatZodErrors as jest.Mock).mockReturnValue([]);
    (webhookUtils.getWebhookModels as jest.Mock).mockResolvedValue(models);
    await connection.collection("widget_config").deleteMany({});
    await connection.collection("widget_activity_logs").deleteMany({});
  });

  afterAll(async () => {
    await connection.close();
    await mongod.stop();
  });

  it("publishes a note, shown first in the journal of its widget only", async () => {
    const id = await insertWidget({ lastTrafficAt: day(2) });
    const other = await insertWidget({});

    expect(await publishNote(id, "  Bonjour ")).toBe(201);

    const journal = await readJournal(id);
    expect(journal.map(({ action }) => action)).toEqual(["note", "inactive"]);
    expect(journal[0]).toMatchObject({
      authorEmail: "editor@refugies.info",
      payload: { note: "Bonjour" },
    });
    expect(await readJournal(other)).toEqual([]);
  });

  it("rejects an empty note, a deleted widget and an unauthorized user", async () => {
    const id = await insertWidget({});
    expect(await publishNote(id, "  ")).toBe(400);
    expect(await publishNote(await insertWidget({ status: "deleted" }), "Note")).toBe(404);
    (webhookUtils.getAuthorizedWebhookUser as jest.Mock).mockResolvedValue(null);
    await publishNote(id, "Note");
    expect(await connection.collection("widget_activity_logs").countDocuments()).toBe(0);
  });

  it("backfills the existing widgets once, without repeating the logged entries", async () => {
    jest.spyOn(console, "log").mockImplementation(() => {});
    const active = await insertWidget({ activeSinceAt: day(3), lastTrafficAt: new Date() });
    const disabled = await insertWidget({ status: "inactive", statusUpdatedAt: day(5) });
    const createdInactive = await insertWidget({ status: "inactive" });
    await insertWidget({ status: "deleted" });
    await connection.collection("widget_activity_logs").insertOne({
      widgetId: active,
      action: "traffic_detected",
      payload: {},
      createdAt: day(3),
    });

    const migration = new BackfillWidgetActivityLogs1793000000000();
    await migration.up(connection.db as any);
    await migration.up(connection.db as any);

    const actions = async (id: Types.ObjectId) =>
      (await readJournal(id)).map(({ action, createdAt }) => [action, createdAt]);
    expect(await actions(active)).toEqual([
      ["traffic_detected", day(3)],
      ["creation", day(1)],
    ]);
    expect(await actions(disabled)).toEqual([
      ["disabled", day(5)],
      ["creation", day(1)],
    ]);
    expect(await actions(createdInactive)).toEqual([["creation", day(1)]]);
    expect(await connection.collection("widget_activity_logs").countDocuments()).toBe(5);
  });
});
