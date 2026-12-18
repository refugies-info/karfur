import { ServiceUnavailableError } from "~/errors";
import { updateNbVuesOrFavoritesOnContent } from "~/workflows";
import { getTts } from "~/workflows/tts/getTts";
import { DispositifController } from "../dispositifController";
import { TtsController } from "../ttsController";

jest.mock("../../logger");
jest.mock("~/workflows", () => ({
  ...jest.requireActual("~/workflows"),
  updateNbVuesOrFavoritesOnContent: jest.fn(),
}));
jest.mock("~/workflows/tts/getTts", () => ({ getTts: jest.fn() }));

const dispositifId = "6569af9815c38bd134125ff3";

describe("DEGRADED_MODE", () => {
  afterEach(() => {
    delete process.env.DEGRADED_MODE;
    jest.clearAllMocks();
  });

  it("acknowledges views without writing them", async () => {
    process.env.DEGRADED_MODE = "true";
    const controller = new DispositifController();

    await controller.addViewOrFavorite(dispositifId, { types: [] });

    expect(controller.getStatus()).toBe(204);
    expect(updateNbVuesOrFavoritesOnContent).not.toHaveBeenCalled();
  });

  it("refuses text-to-speech", async () => {
    process.env.DEGRADED_MODE = "true";

    await expect(new TtsController().post({} as never)).rejects.toThrow(ServiceUnavailableError);
    expect(getTts).not.toHaveBeenCalled();
  });

  it("writes views when off", async () => {
    await new DispositifController().addViewOrFavorite(dispositifId, { types: [] });

    expect(updateNbVuesOrFavoritesOnContent).toHaveBeenCalled();
  });
});
