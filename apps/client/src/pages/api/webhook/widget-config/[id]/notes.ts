import type { NextApiRequest, NextApiResponse } from "next";
import { ObjectIdSchema } from "~/lib/webhookSchemas";
import {
  authorizeWebhookRequest,
  formatZodErrors,
  getAuthorizedWebhookUser,
  getWebhookModels,
  standardErrorResponse,
} from "~/lib/webhookUtils";
import { WidgetNoteSchema } from "~/lib/widgetConfigWebhookSchema";

const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  if (!authorizeWebhookRequest(req, res, ["POST"])) return;

  const payloadId = ObjectIdSchema.safeParse(req.query.id);
  if (!payloadId.success) {
    return res.status(400).json({ message: "Identifiant invalide" });
  }

  const payload = WidgetNoteSchema.safeParse(req.body);
  if (!payload.success) {
    return res
      .status(400)
      .json({ message: "Données invalides", errors: formatZodErrors(payload.error) });
  }
  const { email, note } = payload.data;

  try {
    const { User, WidgetConfig, WidgetActivityLog } = await getWebhookModels();
    const user = await getAuthorizedWebhookUser(res, User, email, "update");
    if (!user) return;

    const widgetConfig = await WidgetConfig.findById(payloadId.data).select("status").lean();
    if (!widgetConfig || widgetConfig.status === "deleted") {
      return res.status(404).json({ message: "Configuration de widget introuvable" });
    }

    const created = await WidgetActivityLog.create({
      widgetId: widgetConfig._id,
      action: "note",
      authorEmail: email,
      payload: { note },
      createdAt: new Date(),
    });

    return res.status(201).json({ message: "Note publiée avec succès", id: created._id });
  } catch (error: unknown) {
    return standardErrorResponse(res, error);
  }
};

export default handler;
