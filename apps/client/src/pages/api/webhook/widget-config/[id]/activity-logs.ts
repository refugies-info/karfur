import type { NextApiRequest, NextApiResponse } from "next";
import { ObjectIdSchema } from "~/lib/webhookSchemas";
import {
  authorizeWebhookRequest,
  getWebhookModels,
  standardErrorResponse,
} from "~/lib/webhookUtils";
import { buildInactiveEntries, type WidgetActivityEntry } from "~/lib/widgetActivityLogs";

const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  if (!authorizeWebhookRequest(req, res, ["GET"])) return;

  const payloadId = ObjectIdSchema.safeParse(req.query.id);
  if (!payloadId.success) {
    return res.status(400).json({ message: "Identifiant invalide" });
  }

  try {
    const { WidgetConfig, WidgetActivityLog } = await getWebhookModels();
    const widgetConfig = await WidgetConfig.findById(payloadId.data)
      .select("status lastTrafficAt")
      .lean();

    if (!widgetConfig || widgetConfig.status === "deleted") {
      return res.status(404).json({ message: "Configuration de widget introuvable" });
    }

    const logs = await WidgetActivityLog.find({ widgetId: widgetConfig._id })
      .select("action authorEmail payload createdAt")
      .lean<WidgetActivityEntry[]>();

    const entries = [
      ...logs,
      ...buildInactiveEntries(logs, widgetConfig.lastTrafficAt, new Date()),
    ].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    return res.status(200).json(entries);
  } catch (error: unknown) {
    return standardErrorResponse(res, error);
  }
};

export default handler;
