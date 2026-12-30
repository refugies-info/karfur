import type { NextApiRequest, NextApiResponse } from "next";
import { ObjectIdSchema } from "~/lib/webhookSchemas";
import {
  authorizeWebhookRequest,
  getWebhookModels,
  standardErrorResponse,
} from "~/lib/webhookUtils";

// filterApply values are "<filter>:<value>": totals are grouped per filter, not per value
const eventKey = {
  $cond: [
    { $eq: ["$type", "filterApply"] },
    { $concat: ["filterApply:", { $arrayElemAt: [{ $split: ["$value", ":"] }, 0] }] },
    "$type",
  ],
};

const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  if (!authorizeWebhookRequest(req, res, ["GET"])) return;

  const payloadId = ObjectIdSchema.safeParse(req.query.id);
  if (!payloadId.success) {
    return res.status(400).json({ message: "Identifiant invalide" });
  }

  try {
    const { WidgetConfig, WidgetEvent } = await getWebhookModels();
    const widgetConfig = await WidgetConfig.findById(payloadId.data)
      .select("publicId status")
      .lean();

    if (!widgetConfig || widgetConfig.status === "deleted") {
      return res.status(404).json({ message: "Configuration de widget introuvable" });
    }

    const totals: { _id: string; count: number }[] = await WidgetEvent.aggregate([
      { $match: { publicId: widgetConfig.publicId } },
      { $group: { _id: eventKey, count: { $sum: "$count" } } },
    ]);

    return res.status(200).json(Object.fromEntries(totals.map(({ _id, count }) => [_id, count])));
  } catch (error: unknown) {
    return standardErrorResponse(res, error);
  }
};

export default handler;
