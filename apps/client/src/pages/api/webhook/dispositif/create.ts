import { ContentType, DispositifOrigin, DispositifStatus } from "@refugies-info/api-types";
import { purgeContentFromCdn, updateLanguagesAvancement } from "@refugies-info/mongo";
import type { NextApiRequest, NextApiResponse } from "next";
import { DispositifCreateSchema } from "~/lib/webhookSchemas";
import {
  checkWebhookPermissions,
  convertMetadatasDates,
  formatZodErrors,
  getWebhookModels,
  getWebhookUser,
  standardErrorResponse,
  validateSourceIP,
  validateWebhookSecret,
} from "~/lib/webhookUtils";

const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  if (req.method !== "POST") {
    return res.status(405).json({ message: "Method Not Allowed" });
  }

  if (!validateWebhookSecret(req)) {
    return res.status(401).json({ message: "Accès refusé : Secret invalide ou manquant" });
  }

  if (!validateSourceIP(req)) {
    return res.status(403).json({ message: "Accès refusé : IP non autorisée" });
  }

  // Zod validation and sanitization
  const result = DispositifCreateSchema.safeParse(req.body);
  if (!result.success) {
    const errors = formatZodErrors(result.error);
    return res.status(400).json({
      message: "Invalid payload",
      errors,
    });
  }
  const { email, dispositif } = result.data;

  try {
    const { User, Dispositif } = await getWebhookModels();
    const user = await getWebhookUser(User, email);

    if (!user) {
      return res.status(404).json({ message: "Utilisateur non trouvé pour cet email" });
    }

    if (!checkWebhookPermissions(user, "create")) {
      return res.status(403).json({ message: "Accès refusé. Rôle requis : Admin ou Contrib" });
    }

    // Use theme IDs directly (sent by Luna)
    const themeId = dispositif.theme;
    const secondaryThemeIds = dispositif.secondaryThemes || [];

    const { theme, secondaryThemes, origin_id: originId, ...dispositifData } = dispositif;

    // Convertir les dates ISO en objets Date MongoDB
    let metadatas;
    try {
      metadatas = convertMetadatasDates(dispositif.metadatas);
    } catch (dateError) {
      return res.status(400).json({
        message: "Erreur de format de date dans les métadonnées",
        error: (dateError as Error).message,
      });
    }

    const newDispositif: any = {
      ...dispositifData,
      creatorId: user._id,
      theme: themeId,
      secondaryThemes: secondaryThemeIds,
      status: DispositifStatus.ACTIVE,
      typeContenu: ContentType.DISPOSITIF,
      created_at: new Date(),
      lastModificationDate: new Date(),
      lastModificationAuthor: user._id,
      origin: dispositif.origin || DispositifOrigin.RCO, // Respect payload but default to RCO
      metadatas,
      translations: {
        ...dispositif.translations,
        fr: {
          content: dispositif.translations?.fr?.content || {
            titreInformatif: dispositif.titreInformatif,
            titreMarque: dispositif.titreMarque,
            abstract: dispositif.abstract,
          },
          created_at: new Date(),
          validatorId: user._id,
        },
      },
    };

    if (originId) newDispositif.originId = originId;

    // Ensure titles are also at top level if not already (for some versions of search/UI)
    if (!newDispositif.titreInformatif && dispositif.titreInformatif)
      newDispositif.titreInformatif = dispositif.titreInformatif;
    if (!newDispositif.titreMarque && dispositif.titreMarque)
      newDispositif.titreMarque = dispositif.titreMarque;

    const createdDispositif = await Dispositif.create(newDispositif);
    console.log(`[Webhook] Created Dispositif: ${createdDispositif._id}`, {
      typeContenu: createdDispositif.typeContenu,
      origin: createdDispositif.origin,
      status: createdDispositif.status,
    });

    await purgeContentFromCdn(createdDispositif._id.toString());
    await updateLanguagesAvancement();

    return res.status(201).json({
      message: "Dispositif created successfully",
      id: createdDispositif._id,
    });
  } catch (error: unknown) {
    return standardErrorResponse(res, error);
  }
};

export default handler;
