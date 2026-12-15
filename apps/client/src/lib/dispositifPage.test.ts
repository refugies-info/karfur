import type { IncomingMessage, ServerResponse } from "node:http";
import { DispositifStatus, type GetDispositifResponse } from "@refugies-info/api-types";
import { setPublicCacheHeaders } from "./dispositifPage";

jest.mock("../utils/API", () => ({ __esModule: true, default: {} }));

const dispositif = {
  _id: "64b000000000000000000001",
  status: DispositifStatus.ACTIVE,
  mainSponsor: { _id: "64b000000000000000000002", nom: "Sponsor" },
  sponsors: [{ _id: "64b000000000000000000002", nom: "Sponsor" }],
} as unknown as GetDispositifResponse;

const render = (cookies: Record<string, string>, content = dispositif) => {
  const headers: Record<string, string> = {};
  const res = { setHeader: (name: string, value: string) => (headers[name] = value) };
  const req = { cookies } as unknown as IncomingMessage & { cookies: Record<string, string> };
  setPublicCacheHeaders(req, res as unknown as ServerResponse, content);
  return headers;
};

describe("setPublicCacheHeaders", () => {
  it("lets the CDN keep the page of an anonymous visitor, tagged with what it renders", () => {
    expect(render({})).toEqual({
      "Cache-Control": "public, max-age=0, s-maxage=31536000",
      "Cache-Tag":
        "content-64b000000000000000000001,themes-needs,structure-64b000000000000000000002",
    });
  });

  it("tags sponsors that come back as a bare structure id", () => {
    expect(
      render({}, {
        ...dispositif,
        sponsors: ["64b000000000000000000003"],
      } as unknown as GetDispositifResponse)["Cache-Tag"],
    ).toBe(
      "content-64b000000000000000000001,themes-needs,structure-64b000000000000000000002,structure-64b000000000000000000003",
    );
  });

  it("never caches the page of a logged-in visitor", () => {
    expect(render({ authorization: "token" })).toEqual({});
  });

  it("never caches a content that is not published", () => {
    expect(render({}, { ...dispositif, status: DispositifStatus.DRAFT })).toEqual({});
  });
});
