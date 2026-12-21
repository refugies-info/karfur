import { cdnCacheTags, DispositifOrigin, DispositifStatus } from "@refugies-info/api-types";
import { type Langue, purgeCdn } from "@refugies-info/mongo";
import logger from "~/logger";
import { getCountDispositifs } from "../dispositif/dispositif.repository";
import { getActiveLanguagesFromDB, updateLanguageAvancementInDB } from "./langues.repository";

export const updateLanguagesAvancement = async () => {
  logger.info("[updateLanguagesAvancement] received a call");

  // Only RI contents are offered to translators (RCO ones are not), and a missing origin means RI.
  const translatableContents = {
    status: DispositifStatus.ACTIVE,
    origin: { $in: [DispositifOrigin.RI, null] },
  };

  try {
    const activeLanguages = await getActiveLanguagesFromDB();
    const nbActivesContents = await getCountDispositifs(translatableContents);
    await Promise.all(
      activeLanguages.map(async (langue: Langue) => {
        const nbPublishedTrad = await getCountDispositifs({
          ...translatableContents,
          [`translations.${langue.i18nCode}`]: { $exists: true },
        });

        logger.info("[updateLanguagesAvancement] before update avancement", {
          language: langue.i18nCode,
          nbActivesContents,
          nbPublishedTrad,
        });

        const tradRatio = nbPublishedTrad / nbActivesContents;

        await updateLanguageAvancementInDB(langue._id, tradRatio);
      }),
    );
    logger.info("[updateLanguagesAvancement] successfully updated avancement");
    await purgeCdn({ cacheTags: [cdnCacheTags.languages] });
  } catch (e) {
    logger.error("[updateLanguagesAvancement] error", e);
  }
  return;
};

/*
AGGREGATION MONGO

[
  {
    $facet:
      /**
       * outputFieldN: The first output field.
       * stageN: The first aggregation stage.
       * /
      {
        actives: [
          {
            $match: {
              status: "Actif",
            },
          },
          {
            $count: "count",
          },
        ],
        activesAndTranslated: [
          {
            $match: {
              "translations.fa": {
                $exists: true,
              },
            },
          },
          {
            $count: "count",
          },
        ],
      },
  },
  {
    $addFields:
      /**
       * newField: The new field name.
       * expression: The new field expression.
       * /
      {
        total: {
          $arrayElemAt: ["$actives", 0],
        },
        totalTranslated: {
          $arrayElemAt: [
            "$activesAndTranslated",
            0,
          ],
        },
      },
  },
  {
    $addFields:
      /**
       * newField: The new field name.
       * expression: The new field expression.
       * /
      {
        avancement: {
          $divide: [
            "$total.count",
            "$totalTranslated.count",
          ],
        },
      },
  },
]

*/
