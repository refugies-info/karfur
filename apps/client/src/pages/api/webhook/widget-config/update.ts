import type { NextApiRequest, NextApiResponse } from "next";
import {
  authorizeWebhookRequest,
  formatZodErrors,
  getAuthorizedWebhookUser,
  getWebhookModels,
  standardErrorResponse,
} from "~/lib/webhookUtils";
import { recordWidgetActivity } from "~/lib/widgetActivityLogs";
import {
  getForeignFields,
  hasSelectedAndExcludedOverlap,
  WidgetConfigUpdateSchema,
} from "~/lib/widgetConfigWebhookSchema";

const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  if (!authorizeWebhookRequest(req, res, ["POST", "PATCH"])) return;

  const payload = WidgetConfigUpdateSchema.safeParse(req.body);
  if (!payload.success) {
    return res
      .status(400)
      .json({ message: "Données invalides", errors: formatZodErrors(payload.error) });
  }
  const { email, widgetConfig } = payload.data;
  const { _id, ...changes } = widgetConfig;

  try {
    const { User, WidgetConfig, WidgetActivityLog } = await getWebhookModels();
    const user = await getAuthorizedWebhookUser(res, User, email, "update");
    if (!user) return;

    const existing = await WidgetConfig.findById(_id).lean();
    if (!existing || existing.status === "deleted") {
      return res.status(404).json({ message: "Configuration de widget introuvable" });
    }

    const foreignFields = getForeignFields(existing.type, Object.keys(changes));
    if (foreignFields.length > 0) {
      return res.status(400).json({
        message: `Champs non modifiables pour un widget de type ${existing.type} : ${foreignFields.join(", ")}`,
      });
    }

    const selectedIds =
      changes.selectedDispositifIds ?? (existing.selectedDispositifIds ?? []).map(String);
    const excludedIds =
      changes.excludedDispositifIds ?? (existing.excludedDispositifIds ?? []).map(String);
    if (hasSelectedAndExcludedOverlap(selectedIds, excludedIds)) {
      return res.status(400).json({
        message: "Une fiche ne peut pas être à la fois ajoutée manuellement et exclue",
      });
    }

    const now = new Date();
    const statusChanged = changes.status !== undefined && changes.status !== existing.status;

    const { matchedCount } = await WidgetConfig.updateOne(
      { _id, status: { $ne: "deleted" } },
      {
        $set: {
          ...changes,
          ...(statusChanged && { statusUpdatedAt: now }),
        },
      },
    );
    if (matchedCount === 0) {
      return res.status(404).json({ message: "Configuration de widget introuvable" });
    }

    if (statusChanged) {
      await recordWidgetActivity(WidgetActivityLog, {
        widgetId: existing._id,
        action: changes.status === "active" ? "reactivated" : "disabled",
        authorEmail: email,
        payload: {},
        createdAt: now,
      });
    }

    return res
      .status(200)
      .json({ message: "Configuration de widget mise à jour avec succès", id: _id });
  } catch (error: unknown) {
    return standardErrorResponse(res, error);
  }
};

export default handler;
