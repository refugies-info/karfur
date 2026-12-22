import { ContentType, DispositifOrigin, DispositifStatus } from "@refugies-info/api-types";
import { updateLanguagesAvancement } from "@refugies-info/mongo";
import * as webhookUtils from "../../../../lib/webhookUtils";
import archiveHandler from "../../../../pages/api/webhook/dispositif/archive";
import createHandler from "../../../../pages/api/webhook/dispositif/create";
import translationHandler from "../../../../pages/api/webhook/dispositif/translation";
import updateHandler from "../../../../pages/api/webhook/dispositif/update";
import needsHandler from "../../../../pages/api/webhook/needs";
import themesHandler from "../../../../pages/api/webhook/themes";

jest.mock("../../../../lib/webhookUtils");
jest.mock("@refugies-info/mongo", () => ({
  ...jest.requireActual("@refugies-info/mongo"),
  updateLanguagesAvancement: jest.fn(),
}));

const mockResponse = () => {
  const res: any = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  res._getStatusCode = () => res.status.mock.calls[0][0];
  res._getData = () => JSON.stringify(res.json.mock.calls[0][0]);
  return res;
};

const mockRequest = (overrides = {}) => {
  return {
    method: "POST",
    headers: {},
    body: {},
    ...overrides,
  } as any;
};

describe("Webhook API Endpoints", () => {
  const mockEmail = "test@refugies.info";
  const mockUser = { _id: "user123", email: mockEmail };
  const mockSecret = "correct-secret";

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.WEBHOOK_SECRET = mockSecret;

    // Default mocks
    (webhookUtils.validateWebhookSecret as jest.Mock).mockReturnValue(true);
    (webhookUtils.getWebhookModels as jest.Mock).mockResolvedValue({
      User: { findOne: jest.fn().mockResolvedValue(mockUser) },
      Dispositif: {
        create: jest.fn().mockImplementation((data) => Promise.resolve({ ...data, _id: "newId" })),
        findByIdAndUpdate: jest.fn().mockResolvedValue({ _id: "507f1f77bcf86cd799439011" }),
      },
      Theme: {
        find: jest.fn().mockReturnValue({
          collation: jest.fn().mockReturnThis(),
          sort: jest.fn().mockReturnThis(),
          select: jest.fn().mockResolvedValue([
            { _id: "theme1", name: { fr: "Apprendre le français" } },
            { _id: "theme2", name: { fr: "Santé" } },
          ]),
        }),
      },
      Need: {
        find: jest.fn().mockReturnValue({
          sort: jest.fn().mockReturnThis(),
          select: jest.fn().mockResolvedValue([
            {
              _id: "need1",
              fr: { text: "Je veux apprendre le français" },
              theme: { _id: "theme1" },
            },
            { _id: "need2", fr: { text: "Je cherche un emploi" }, theme: { _id: "theme2" } },
          ]),
        }),
      },
      Log: {
        create: jest.fn().mockResolvedValue({}),
      },
    });
    (webhookUtils.getWebhookUser as jest.Mock).mockResolvedValue({
      ...mockUser,
      roles: [{ nom: "Admin" }],
    });
    // Theme IDs are now passed directly by Luna, no resolution needed
    (webhookUtils.validateSourceIP as jest.Mock).mockReturnValue(true);
    (webhookUtils.convertMetadatasDates as jest.Mock).mockImplementation(
      (metadatas: any) => metadatas,
    );
    // Restoration of the real checkWebhookPermissions function to test it
    const originalUtils = jest.requireActual("../../../../lib/webhookUtils");
    (webhookUtils.checkWebhookPermissions as jest.Mock).mockImplementation(
      originalUtils.checkWebhookPermissions,
    );
  });

  describe("POST /api/webhook/dispositif/create", () => {
    it("should create a new dispositif successfully with origin and theme IDs", async () => {
      const req = mockRequest({
        method: "POST",
        headers: { "webhook-secret": mockSecret },
        body: {
          email: mockEmail,
          dispositif: {
            origin: DispositifOrigin.RI,
            theme: "507f1f77bcf86cd799439011",
            secondaryThemes: ["507f1f77bcf86cd799439012"],
            translations: {
              fr: {
                content: {
                  titreInformatif: "Title",
                  markdown: "MD",
                },
              },
            },
          },
        },
      });
      const res = mockResponse();

      await createHandler(req, res);

      expect(res._getStatusCode()).toBe(201);
      const data = JSON.parse(res._getData());
      expect(data.message).toBe("Dispositif created successfully");
      expect(data.id).toBe("newId");

      // Verify origin and theme IDs were passed to create
      const { Dispositif } = await webhookUtils.getWebhookModels();
      expect(Dispositif.create).toHaveBeenCalledWith(
        expect.objectContaining({
          origin: DispositifOrigin.RI,
          theme: "507f1f77bcf86cd799439011",
          secondaryThemes: ["507f1f77bcf86cd799439012"],
          status: DispositifStatus.ACTIVE,
        }),
      );
    });

    it("should map origin_id from the payload to originId", async () => {
      const req = mockRequest({
        method: "POST",
        headers: { "webhook-secret": mockSecret },
        body: {
          email: mockEmail,
          dispositif: {
            origin: DispositifOrigin.RCO,
            origin_id: "carif-oref--14_SE_0001597187",
            theme: "507f1f77bcf86cd799439011",
            translations: {
              fr: { content: { titreInformatif: "Title", markdown: "MD" } },
            },
          },
        },
      });
      const res = mockResponse();

      await createHandler(req, res);

      expect(res._getStatusCode()).toBe(201);
      const { Dispositif } = await webhookUtils.getWebhookModels();
      expect(Dispositif.create).toHaveBeenCalledWith(
        expect.objectContaining({ originId: "carif-oref--14_SE_0001597187" }),
      );
      expect(Dispositif.create).toHaveBeenCalledWith(
        expect.not.objectContaining({ origin_id: expect.anything() }),
      );
    });

    it("should return 401 if secret is invalid", async () => {
      (webhookUtils.validateWebhookSecret as jest.Mock).mockReturnValue(false);
      const req = mockRequest({ method: "POST" });
      const res = mockResponse();
      await createHandler(req, res);
      expect(res._getStatusCode()).toBe(401);
    });

    it("should return 403 if IP is not allowed", async () => {
      (webhookUtils.validateSourceIP as jest.Mock).mockReturnValue(false);
      const req = mockRequest({ method: "POST" });
      const res = mockResponse();
      await createHandler(req, res);
      expect(res._getStatusCode()).toBe(403);
      expect(JSON.parse(res._getData()).message).toBe("Accès refusé : IP non autorisée");
    });

    it("should return 403 if user has insufficient roles (TRAD trying to create)", async () => {
      (webhookUtils.getWebhookUser as jest.Mock).mockResolvedValue({
        ...mockUser,
        roles: [{ nom: "Trad" }],
      });

      const req = mockRequest({
        method: "POST",
        body: {
          email: mockEmail,
          dispositif: { titreInformatif: "Title", origin: DispositifOrigin.RI },
        },
      });
      const res = mockResponse();
      await createHandler(req, res);
      expect(res._getStatusCode()).toBe(403);
      expect(JSON.parse(res._getData()).message).toBe(
        "Accès refusé. Rôle requis : Admin ou Contrib",
      );
    });

    it("should allow CONTRIB to create", async () => {
      (webhookUtils.getWebhookUser as jest.Mock).mockResolvedValue({
        ...mockUser,
        roles: [{ nom: "Contrib" }],
      });

      const req = mockRequest({
        method: "POST",
        headers: { "webhook-secret": mockSecret },
        body: {
          email: mockEmail,
          dispositif: {
            origin: DispositifOrigin.RI,
            theme: "507f1f77bcf86cd799439011",
            secondaryThemes: ["507f1f77bcf86cd799439012"],
            translations: {
              fr: {
                content: {
                  titreInformatif: "Title",
                  markdown: "MD",
                },
              },
            },
          },
        },
      });
      const res = mockResponse();

      await createHandler(req, res);
      expect(res._getStatusCode()).toBe(201);
    });

    it("should return 400 if payload is invalid (Zod error)", async () => {
      const req = mockRequest({
        method: "POST",
        body: {
          email: "invalid-email",
          dispositif: {},
        },
      });
      const res = mockResponse();
      await createHandler(req, res);
      expect(res._getStatusCode()).toBe(400);
      expect(JSON.parse(res._getData()).message).toBe("Invalid payload");
    });
  });

  describe("POST /api/webhook/dispositif/update", () => {
    it("should update a dispositif successfully with theme IDs", async () => {
      const req = mockRequest({
        method: "POST",
        body: {
          email: mockEmail,
          dispositif: {
            _id: "507f1f77bcf86cd799439011",
            theme: "507f1f77bcf86cd799439011",
            secondaryThemes: ["507f1f77bcf86cd799439012"],
            translations: {
              fr: {
                content: { titreInformatif: "Updated" },
              },
            },
          },
        },
      });
      const res = mockResponse();

      await updateHandler(req, res);

      expect(res._getStatusCode()).toBe(200);
      expect(JSON.parse(res._getData()).message).toBe("Dispositif updated successfully");

      const { Dispositif } = await webhookUtils.getWebhookModels();
      expect(Dispositif.findByIdAndUpdate).toHaveBeenCalledWith(
        "507f1f77bcf86cd799439011",
        expect.objectContaining({
          $set: expect.objectContaining({
            theme: "507f1f77bcf86cd799439011",
            secondaryThemes: ["507f1f77bcf86cd799439012"],
          }),
        }),
      );
    });
  });

  describe("POST /api/webhook/dispositif/update with origin_id", () => {
    it("should map origin_id from the payload to originId", async () => {
      const req = mockRequest({
        method: "POST",
        headers: { "webhook-secret": mockSecret },
        body: {
          email: mockEmail,
          dispositif: {
            _id: "507f1f77bcf86cd799439011",
            origin_id: "carif-oref--07_816811S",
            translations: {
              fr: { content: { titreInformatif: "Updated" } },
            },
          },
        },
      });
      const res = mockResponse();

      await updateHandler(req, res);

      expect(res._getStatusCode()).toBe(200);
      const { Dispositif } = await webhookUtils.getWebhookModels();
      expect(Dispositif.findByIdAndUpdate).toHaveBeenCalledWith(
        "507f1f77bcf86cd799439011",
        expect.objectContaining({
          $set: expect.objectContaining({ originId: "carif-oref--07_816811S" }),
        }),
      );
    });
  });

  describe("POST /api/webhook/dispositif/translation", () => {
    it("should update a translation successfully", async () => {
      const req = mockRequest({
        method: "POST",
        body: {
          email: mockEmail,
          dispositif: {
            _id: "507f1f77bcf86cd799439011",
            translations: {
              uk: {
                content: { titreInformatif: "UK Title" },
              },
            },
          },
        },
      });
      const res = mockResponse();

      await translationHandler(req, res);

      expect(res._getStatusCode()).toBe(200);
      expect(JSON.parse(res._getData()).message).toBe("Translation updated successfully");
      expect(updateLanguagesAvancement).toHaveBeenCalled();
    });

    it("should return 400 if more than one language is provided", async () => {
      const req = mockRequest({
        method: "POST",
        body: {
          email: mockEmail,
          dispositif: {
            _id: "507f1f77bcf86cd799439011",
            translations: {
              uk: { content: {} },
              en: { content: {} },
            },
          },
        },
      });
      const res = mockResponse();

      await translationHandler(req, res);
      expect(res._getStatusCode()).toBe(400);
    });
  });

  describe("POST /api/webhook/dispositif/archive", () => {
    it("should archive a dispositif successfully", async () => {
      const req = mockRequest({
        method: "POST",
        body: {
          email: mockEmail,
          dispositif: {
            _id: "507f1f77bcf86cd799439011",
          },
        },
      });
      const res = mockResponse();

      await archiveHandler(req, res);

      expect(res._getStatusCode()).toBe(200);
      expect(JSON.parse(res._getData()).message).toBe("Dispositif archived successfully");

      const { Dispositif } = await webhookUtils.getWebhookModels();
      expect(Dispositif.findByIdAndUpdate).toHaveBeenCalledWith(
        "507f1f77bcf86cd799439011",
        expect.objectContaining({
          $set: expect.objectContaining({
            status: DispositifStatus.ARCHIVED,
          }),
        }),
      );
    });
  });

  describe("GET /api/webhook/themes", () => {
    it("should return 405 if method is not GET", async () => {
      const req = mockRequest({ method: "POST" });
      const res = mockResponse();
      await themesHandler(req, res);
      expect(res._getStatusCode()).toBe(405);
    });

    it("should return 401 if secret is invalid", async () => {
      (webhookUtils.validateWebhookSecret as jest.Mock).mockReturnValue(false);
      const req = mockRequest({ method: "GET" });
      const res = mockResponse();
      await themesHandler(req, res);
      expect(res._getStatusCode()).toBe(401);
    });

    it("should return 200 with the list of themes in id/name format", async () => {
      const req = mockRequest({ method: "GET" });
      const res = mockResponse();
      await themesHandler(req, res);
      expect(res._getStatusCode()).toBe(200);
      const data = JSON.parse(res._getData());
      expect(data).toEqual([
        { id: "theme1", name: "Apprendre le français" },
        { id: "theme2", name: "Santé" },
      ]);
    });
  });

  describe("GET /api/webhook/needs", () => {
    it("should return 405 if method is not GET", async () => {
      const req = mockRequest({ method: "POST" });
      const res = mockResponse();
      await needsHandler(req, res);
      expect(res._getStatusCode()).toBe(405);
    });

    it("should return 401 if secret is invalid", async () => {
      (webhookUtils.validateWebhookSecret as jest.Mock).mockReturnValue(false);
      const req = mockRequest({ method: "GET" });
      const res = mockResponse();
      await needsHandler(req, res);
      expect(res._getStatusCode()).toBe(401);
    });

    it("should return 200 with the list of needs in id/name/themeId format", async () => {
      const req = mockRequest({ method: "GET" });
      const res = mockResponse();
      await needsHandler(req, res);
      expect(res._getStatusCode()).toBe(200);
      const data = JSON.parse(res._getData());
      expect(data).toEqual([
        { id: "need1", name: "Je veux apprendre le français", themeId: "theme1" },
        { id: "need2", name: "Je cherche un emploi", themeId: "theme2" },
      ]);
    });
  });
});
