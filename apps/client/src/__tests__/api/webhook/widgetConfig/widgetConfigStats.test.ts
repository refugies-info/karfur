import { WidgetEventModel } from "@refugies-info/mongo";
import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose, { type Connection } from "mongoose";
import * as webhookUtils from "../../../../lib/webhookUtils";
import statsHandler from "../../../../pages/api/webhook/widget-config/[id]/stats";

jest.mock("../../../../lib/webhookUtils");

const widgetConfigId = "b".repeat(24);
const publicId = "p1";

const mockResponse = () => {
  const res: any = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
};

describe("GET /api/webhook/widget-config/[id]/stats on MongoDB", () => {
  let mongod: MongoMemoryServer;
  let connection: Connection;

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    connection = await mongoose.createConnection(mongod.getUri()).asPromise();
  }, 60000); // leaves time to download the MongoDB binary on a fresh CI runner

  afterAll(async () => {
    await connection.close();
    await mongod.stop();
  });

  it("sums counters per type and per filter, ignoring other widgets", async () => {
    const WidgetEvent = connection.model("WidgetEvent", WidgetEventModel.schema);
    await WidgetEvent.insertMany([
      { publicId, day: "2026-12-01", type: "view", value: "home", count: 10 },
      { publicId, day: "2026-12-02", type: "view", value: "home", count: 2 },
      { publicId, day: "2026-12-01", type: "filterApply", value: "theme:work", count: 3 },
      { publicId, day: "2026-12-01", type: "filterApply", value: "theme:housing", count: 1 },
      { publicId, day: "2026-12-01", type: "filterApply", value: "location:Gironde", count: 4 },
      { publicId: "other", day: "2026-12-01", type: "view", value: "home", count: 99 },
    ]);
    const WidgetConfig = {
      findById: () => ({
        select: () => ({ lean: async () => ({ publicId, status: "active" }) }),
      }),
    };
    (webhookUtils.authorizeWebhookRequest as jest.Mock).mockReturnValue(true);
    (webhookUtils.getWebhookModels as jest.Mock).mockResolvedValue({ WidgetConfig, WidgetEvent });
    const res = mockResponse();

    await statsHandler({ method: "GET", headers: {}, query: { id: widgetConfigId } } as any, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      view: 12,
      "filterApply:theme": 4,
      "filterApply:location": 4,
    });
  });
});
