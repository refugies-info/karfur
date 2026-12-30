import { getServerSideProps } from "../../../../pages/dispositif/preview";

jest.mock("../../../../components/Content/Dispositif", () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock("next-i18next/serverSideTranslations", () => ({
  serverSideTranslations: jest.fn().mockResolvedValue({}),
}));
jest.mock("../../../../services/configureStore", () => ({
  wrapper: {
    getServerSideProps: (callback: any) =>
      callback({
        dispatch: jest.fn(),
        getState: () => ({}),
        sagaTask: { toPromise: async () => {} },
      }),
  },
}));

describe("Preview page access", () => {
  const initialEnv = process.env;

  const open = async (secret: string) => {
    const body = new URLSearchParams({
      json: JSON.stringify({ dispositif: { translations: {} } }),
      "webhook-secret": secret,
    });
    const req = Object.assign([body.toString()], { method: "POST", headers: {} });
    return getServerSideProps({ req, locale: "fr" } as any);
  };

  beforeEach(() => {
    jest.spyOn(console, "log").mockImplementation(() => {});
    process.env = { ...initialEnv, WEBHOOK_SECRET: "webhook", PREVIEW_SECRET: "preview" };
  });

  afterEach(() => {
    process.env = initialEnv;
  });

  it("only accepts the preview secret", async () => {
    expect(await open("preview")).toHaveProperty("props");
    expect(await open("webhook")).toEqual({ notFound: true });
  });

  it("uses the webhook secret until the preview one is configured", async () => {
    delete process.env.PREVIEW_SECRET;
    expect(await open("webhook")).toHaveProperty("props");
  });
});
