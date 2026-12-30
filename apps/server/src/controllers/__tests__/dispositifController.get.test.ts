import { cdnCacheTags } from "@refugies-info/api-types";
import { getDispositifs } from "~/workflows";
import { DispositifController } from "../dispositifController";

jest.mock("../../logger");
jest.mock("~/workflows", () => ({
  ...jest.requireActual("~/workflows"),
  getDispositifs: jest.fn(),
}));

describe("GET /dispositifs", () => {
  it("lets the CDN cache the list, purged with the other content lists", async () => {
    const controller = new DispositifController();

    await controller.get({ locale: "fr" });

    expect(controller.getHeader("Cache-Tag")).toBe(cdnCacheTags.contentLists);
    expect(controller.getHeader("Cache-Control")).toContain("s-maxage");
    expect(getDispositifs).toHaveBeenCalledWith({ locale: "fr" });
  });
});
