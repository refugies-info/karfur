import { cdnCacheTags, DispositifStatus } from "@refugies-info/api-types";
import { purgeCdn } from "./cdnPurge";
import { DispositifModel } from "./schemas/Dispositif";
import { LangueModel } from "./schemas/Langue";

/**
 * Recomputes each language's share of active contents that are translated.
 * Shared by the server and the client webhooks, which publish translations without going through the server.
 * Never throws: callers have already saved their change and should not fail because of it.
 */
export const updateLanguagesAvancement = async (): Promise<void> => {
  try {
    const activeLanguages = await LangueModel.find({ avancement: { $gt: 0 } }, { i18nCode: 1 });
    const nbActiveContents = await DispositifModel.countDocuments({
      status: DispositifStatus.ACTIVE,
    });

    await Promise.all(
      activeLanguages.map(async (langue) => {
        const nbTranslatedContents = await DispositifModel.countDocuments({
          status: DispositifStatus.ACTIVE,
          [`translations.${langue.i18nCode}`]: { $exists: true },
        });
        await LangueModel.findByIdAndUpdate(langue._id, {
          avancementTrad: nbTranslatedContents / nbActiveContents,
        });
      }),
    );
    await purgeCdn({ cacheTags: [cdnCacheTags.languages] });
  } catch (error) {
    console.error("[updateLanguagesAvancement]", { error: String(error) });
  }
};
