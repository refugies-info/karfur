import {
  ContentType,
  type CreateDispositifRequest,
  type Id,
  type Languages,
  StructureStatus,
  type UpdateDispositifRequest,
} from "@refugies-info/api-types";
import type { TranslationContent } from "@refugies-info/mongo";
import {
  type DemarcheContent,
  type Dispositif,
  type DispositifContent,
  DispositifDraftModel,
  type DispositifId,
  DispositifModel,
  DispositifStatus,
  type InfoSections,
  LogModel,
  ObjectId,
  type Structure,
  type Traductions,
  TraductionsModel,
  TraductionsStatus,
  TraductionsType,
  type User,
  type UserId,
} from "@refugies-info/mongo";
import type { Error } from "airtable";
import { cloneDeep, isEmpty, omit, set, unset } from "lodash";
import { type ProjectionType, Schema } from "mongoose";
import { getAirtableContentTable } from "~/connectors/airtable/airtable";
import { sendSlackNotif } from "~/connectors/slack/sendSlackNotif";
import { checkUserIsAuthorizedToDeleteDispositif } from "~/libs/checkAuthorizations";
import logger from "~/logger";
import { pictureToImageSchema } from "~/mappers/image-mapper";
import {
  getAvailableLanguages,
  getDispositifSecondaryThemes,
  getDispositifTheme,
  getDispositifTranslation,
} from "~/modules/dispositif/dispositif.business";
import {
  sendMailWhenDispositifPublished,
  sendMailWhenDispositifPublishedAfterUpdate,
} from "~/modules/mail/sendMailWhenDispositifPublished";
// import { sendDispositifNotifications } from "~/modules/notifications/notifications.service";
import { takeSnapshot } from "~/modules/snapshots/snapshots.service";
import {
  computeTraductionFinished,
  diffTraductions,
  removeOrphanSteps,
} from "~/modules/traductions/traductions.business";
import { updateLanguagesAvancement } from "../langues/langues.service";
import { createStructureInDB } from "../structure/structure.repository";
import { addToReview, removeTraductionsSections } from "../traductions/traductions.repository";
import { addStructureForUsersInDB, getUserByIdWithStructures } from "../users/users.repository";
import {
  deleteDraftDispositif,
  getDispositifById,
  getDispositifByIdWithMainSponsor,
  getDraftDispositifById,
  updateDispositifInDB,
} from "./dispositif.repository";
import { log } from "./log";

const url = process.env.FRONT_SITE_URL;

interface DispositifToExport {
  fields: {
    "Titre informatif": string;
    "Lien RI": string;
    "Type de contenus": string;
    "date création": string; // ISO 8601 formatted date
    "Thème principal": string;
    "Thème secondaire 1": string;
    "Thème secondaire 2": string;
  };
}

export const addDispositifToAirtable = (dispositif: Dispositif) => {
  const theme = getDispositifTheme(dispositif);
  const secondaryThemes = getDispositifSecondaryThemes(dispositif);

  const frTranslation = getDispositifTranslation(dispositif, "fr");
  const content: DispositifToExport = {
    fields: {
      "Titre informatif": frTranslation?.content.titreInformatif || "",
      "Lien RI": `${url}/fr/${dispositif.typeContenu}/${dispositif._id.toString()}`,
      "Type de contenus":
        dispositif.typeContenu.charAt(0).toUpperCase() + dispositif.typeContenu.slice(1),
      "date création": dispositif.created_at?.toISOString() || "",
      "Thème principal": theme.short["fr"] || "",
      "Thème secondaire 1": secondaryThemes?.length > 0 ? secondaryThemes[0].short["fr"] || "" : "",
      "Thème secondaire 2": secondaryThemes.length > 1 ? secondaryThemes[1].short["fr"] || "" : "",
    },
  };
  return getAirtableContentTable("Suivi des publications").create(
    [content],
    { typecast: true },
    (error: Error) => {
      if (error) {
        logger.error("[addDispositifToAirtable] error while adding dispositif to airtable", {
          error,
        });
        return;
      }
      logger.info("[addDispositifToAirtable] dispositif successfully added");
    },
  );
};

export enum NotifType {
  PUBLISHED = "PUBLISHED",
  DELETED = "DELETED",
  UPDATED = "UPDATED",
  TO_VALIDATE = "TO_VALIDATE",
  VALIDATED_AND_PUBLISHED = "VALIDATED_AND_PUBLISHED",
  METADATAS_PUBLISHED = "METADATAS_PUBLISHED",
}
export const notifyChange = async (
  notifType: NotifType,
  dispositifId: Id,
  userId: Id,
  /** libellés des metadatas modifiées, cités dans la notif METADATAS_PUBLISHED */
  changedMetadatas: string[] = [],
) => {
  try {
    const dispositif = await getDispositifById(
      dispositifId.toString(),
      { translations: 1, typeContenu: 1, theme: 1, secondaryThemes: 1 },
      "theme secondaryThemes",
    );
    const user = await getUserByIdWithStructures(userId, {
      username: 1,
      structures: 1,
    });
    if (!dispositif) {
      logger.error("[notifyChange] dispositif not found", { dispositifId });
      return null;
    }
    const theme = (getDispositifTheme(dispositif)?.name?.fr || "").toLowerCase();
    const frTranslation = getDispositifTranslation(dispositif, "fr");
    const titreInformatif = (frTranslation?.content.titreInformatif || "").trim();
    const titreMarque = (frTranslation?.content.titreMarque || "").trim();
    const contentTitle =
      dispositif.typeContenu === ContentType.DISPOSITIF && titreMarque
        ? `${titreMarque} - ${titreInformatif}`
        : titreInformatif;
    const structure = user.structures[0]?.nom
      ? ` de la structure _${user.structures[0]?.nom}_`
      : "";
    const type = dispositif.typeContenu === ContentType.DEMARCHE ? "démarche" : "dispositif";

    let title = "";
    let text = "";
    switch (notifType) {
      case NotifType.PUBLISHED:
        title = ":new: Fiche publiée !";
        text = `La fiche ${type} *${contentTitle}* a été publiée sur le thème [${theme}]. À valoriser ?`;
        break;
      case NotifType.DELETED:
        title = ":x: Fiche supprimée !";
        text = `La fiche ${type} *${contentTitle}* a été supprimée par _${user.username}_${structure}. À vérifier ?`;
        break;
      case NotifType.UPDATED:
        title = ":writing_hand: Fiche en cours de mise à jour";
        text = `La fiche ${type} *${contentTitle}* a été modifiée par _${user.username}_${structure}. À vérifier ?`;
        break;
      case NotifType.TO_VALIDATE:
        title = "Fiche mise à jour à valider :eyes::exclamation:";
        text = `Le brouillon de travail de la fiche ${type} *${contentTitle}* a été envoyé pour validation par _${user.username}_${structure} --> *À valider dans le BO.*`;
        break;
      case NotifType.VALIDATED_AND_PUBLISHED:
        title = ":white_check_mark: Fiche validée et publiée";
        text = `Les modifications de la fiche ${type} *${contentTitle}* ont été validées et publiées. À valoriser ?`;
        break;
      case NotifType.METADATAS_PUBLISHED: {
        const changedFields = changedMetadatas.length
          ? ` Champs modifiés : ${changedMetadatas.join(", ")}.`
          : "";
        title = ":paperclip: Métadonnées modifiées et publiées";
        text = `Les métadonnées de la fiche ${type} *${contentTitle}* ont été modifiées puis publiées par _${user.username}_${structure}.${changedFields}`;
        break;
      }
    }
    return sendSlackNotif(title, text, `${url}/fr/${dispositif.typeContenu}/${dispositifId}`);
  } catch (e) {
    logger.error("[notifyChange] error", e);
  }
  return null;
};

export const deleteLineBreaks = (htmlContent: string | undefined) => {
  if (!htmlContent) return "";
  const regexp = /<p dir=(\\|)"(ltr|rtl)(\\|)"><br><\/p>|(<p><br><\/p>)/g;
  return htmlContent.replace(regexp, "");
};

export const deleteLineBreaksInInfosections = (
  sections: InfoSections | undefined,
): InfoSections => {
  const newSections: InfoSections = {};
  if (!sections) return newSections;
  for (const [key, section] of Object.entries(sections)) {
    newSections[key] = {
      title: section.title,
      text: deleteLineBreaks(section.text),
    };
  }
  return newSections;
};

const deleteLineBreaksInDispositif = async (dispositif: Dispositif) => {
  const frTranslation = getDispositifTranslation(dispositif, "fr");
  if (!frTranslation) return;
  const newDispositif = cloneDeep(dispositif.translations);
  set(newDispositif, "fr.content.what", deleteLineBreaks(frTranslation.content.what));
  set(
    newDispositif,
    "fr.content.how",
    deleteLineBreaksInInfosections(newDispositif.fr.content.how),
  );

  if (dispositif.typeContenu === ContentType.DISPOSITIF) {
    set(
      newDispositif,
      "fr.content.why",
      deleteLineBreaksInInfosections((newDispositif.fr.content as DispositifContent).why),
    );
  } else {
    set(
      newDispositif,
      "fr.content.next",
      deleteLineBreaksInInfosections((newDispositif.fr.content as DemarcheContent).next),
    );
  }
  await updateDispositifInDB(dispositif._id, { translations: newDispositif });
};

const rebuildTranslations = async (
  dispositif: Dispositif,
  translationContent: TranslationContent,
  keepTranslations: boolean,
): Promise<Dispositif["translations"]> => {
  const translations = dispositif.translations;
  const frTranslation = getDispositifTranslation(dispositif, "fr");
  /**
   * Calcul des changements qui doivent être revus en traduction
   */
  const traductionDiff = diffTraductions(frTranslation, translationContent);
  logger.info("[updateDispositif] traduction changes ", traductionDiff);

  const newTranslations = cloneDeep(translations);
  Object.keys(newTranslations)
    .filter((locale) => locale !== "fr")
    .forEach((locale) => {
      newTranslations[locale] = removeOrphanSteps(newTranslations[locale], translationContent);
    });

  const updatedDispositif = {
    _id: dispositif._id,
    translations: { ...newTranslations, fr: translationContent },
  } as unknown as Dispositif;

  /**
   * On retire les sections supprimées de la nouvelle traduction
   * de l'ensemble des traductions existantes validées.
   *
   * Supprimer aussi dans les traductions proposées + update avancement
   *
   * Pas de nouvelle traduction nécessaire si uniquement des suppressions.
   */
  if (!isEmpty(traductionDiff.removed)) {
    getAvailableLanguages(dispositif).forEach((locale) => {
      traductionDiff.removed.forEach((section) => {
        unset(newTranslations, `${locale}.${section}`);
      });
    });
    translationContent.created_at = new Date();
    await removeTraductionsSections(dispositif._id, traductionDiff.removed, updatedDispositif);
  }

  if (!keepTranslations) {
    const toReview: string[] = [];

    /**
     * Dans ce cas on pourrait choisir en fonction des sections
     * et des modifications faites si l'on garde ou pas les traductions actives
     */
    if (!isEmpty(traductionDiff.modified)) {
      // TODO implémenter les règles d'exceptions ici :
      // - bloc callout <-> important = pas de review
      // - lien qui change = pas de review

      toReview.push(...traductionDiff.modified);
    }

    /**
     * Dans ce cas, on doit obligatoirement repasser par la phase de traduction
     * avec toReview qui est égal aux sections ajoutées
     */
    if (!isEmpty(traductionDiff.added)) {
      toReview.push(...traductionDiff.added);
    }
    logger.info("[updateDispositif] traduction to review ", toReview);

    /**
     * Supprimer les traductions hors fr dans le dispositif
     * +
     * Créer des traductions "validation" avec la section toReview correctement renseignée
     * +
     * Mettre à jour les traductions "validation" existantes si la fiche modifiée à nouveau
     */
    if (!isEmpty(toReview)) {
      // Invalidation des traductions
      const translationsReviews = Object.entries(newTranslations)
        .filter(([locale]) => locale !== "fr")
        .map(([locale, value]) => {
          const translation: Partial<Traductions> = {
            dispositifId: dispositif._id,
            language: locale as Languages,
            translated: omit(value, ["created_at"]) as any,
            timeSpent: 0,
            type: TraductionsType.VALIDATION,
            toReview: toReview,
            toReviewCache: toReview,
            userId: value.validatorId,
          };
          translation.finished = computeTraductionFinished(
            updatedDispositif,
            translation as Traductions,
          );
          return translation as Traductions;
        });
      logger.info("translationsReviews", translationsReviews);

      translationContent.created_at = new Date();

      await TraductionsModel.insertMany(translationsReviews).then((result) => {
        logger.info(
          `[updateDispositif] ${translationsReviews.length} traductions created for review `,
          result,
        );
      });

      // Mise à jour des validations existantes avec le toReview si ce n'est pas la première modification
      await addToReview(dispositif._id, toReview, updatedDispositif).then((result) => {
        logger.info("[updateDispositif] existing validations updated ", result);
      });

      // Retourne les traductions avec uniquement le français à jour, pour faire sauter les autres langues
      return { fr: translationContent };
    }
  }

  return { ...newTranslations, fr: translationContent };
};

/**
 * Overwrite dispositif _id_ with content of draft available and content of _newDispositif_
 * @param id
 * @param newDispositif
 * @param keepTranslations
 * @returns updatedDispositif
 */
export const saveAndOverwriteDraft = async (
  id: DispositifId,
  newDispositif: Partial<Dispositif>,
  keepTranslations?: boolean,
): Promise<{
  updatedDispositif: Dispositif;
  draftVersionStatus: DispositifStatus.DRAFT | DispositifStatus.UPDATE_TO_VALIDATE | null;
}> => {
  const dispositifToSave = cloneDeep(newDispositif);
  const oldDispositif = await getDispositifById(id, {
    hasDraftVersion: 1,
    status: 1,
    translations: 1,
  });

  let draftDispositif = null;
  if (oldDispositif.hasDraftVersion) {
    draftDispositif = await getDraftDispositifById(id, {
      status: 1,
      creatorId: 1,
      theme: 1,
      secondaryThemes: 1,
      map: 1,
      sponsors: 1,
      mainSponsor: 1,
      translations: 1,
      typeContenu: 1,
      metadatas: 1,
      hasDraftVersion: 1,
      lastModificationDate: 1,
      lastModificationAuthor: 1,
      needs: 1,
      publishedAt: 1,
      administrationLogo: 1,
    });
  }

  if (draftDispositif) {
    const draftFr = getDispositifTranslation(draftDispositif, "fr");
    const newTranslations = await rebuildTranslations(
      oldDispositif,
      draftFr,
      keepTranslations || false,
    );
    dispositifToSave.translations = newTranslations;
    dispositifToSave.mainSponsor = draftDispositif.mainSponsor;
    dispositifToSave.theme = draftDispositif.theme;
    dispositifToSave.secondaryThemes = draftDispositif.secondaryThemes;
    dispositifToSave.metadatas = draftDispositif.metadatas;
    dispositifToSave.map = draftDispositif.map;
    dispositifToSave.sponsors = draftDispositif.sponsors;
    dispositifToSave.lastModificationDate = draftDispositif.lastModificationDate;
    dispositifToSave.lastModificationAuthor = draftDispositif.lastModificationAuthor;
    dispositifToSave.needs = draftDispositif.needs;
    dispositifToSave.nbMots = draftDispositif.nbMots;
    dispositifToSave.administrationLogo = draftDispositif.administrationLogo;
  }

  const updatedDispositif = await updateDispositifInDB(id, {
    ...dispositifToSave,
    hasDraftVersion: false,
  });
  if (draftDispositif) await deleteDraftDispositif(id);

  if (
    updatedDispositif.typeContenu === ContentType.DISPOSITIF &&
    oldDispositif.status === DispositifStatus.WAITING_ADMIN &&
    updatedDispositif.status === DispositifStatus.ACTIVE
  ) {
    await takeSnapshot(updatedDispositif, "after", oldDispositif.status, updatedDispositif.status);
  }

  let draftVersionStatus: DispositifStatus.DRAFT | DispositifStatus.UPDATE_TO_VALIDATE | null =
    null;
  if (draftDispositif) {
    draftVersionStatus =
      draftDispositif.status === DispositifStatus.UPDATE_TO_VALIDATE
        ? DispositifStatus.UPDATE_TO_VALIDATE
        : DispositifStatus.DRAFT;
  }

  return { updatedDispositif, draftVersionStatus };
};

export const publishDispositif = async (
  dispositifId: DispositifId,
  userId: UserId,
  keepTranslations?: boolean,
  /**
   * Renseigné quand la republication vient d'un membre de la structure dont les
   * modifications ne touchent aucun texte traduisible (metadatas, carte,
   * besoins, thèmes...) : la fiche est publiée sans validation admin.
   */
  publicationWithoutValidation?: { changedMetadatas: string[] },
) => {
  const oldDispositif = await getDispositifById(dispositifId, {
    status: 1,
    creatorId: 1,
    theme: 1,
    mainSponsor: 1,
    translations: 1,
    typeContenu: 1,
    metadatas: 1,
    hasDraftVersion: 1,
    publishedAt: 1,
  });

  const newDispositif: Partial<Dispositif> = {
    status: DispositifStatus.ACTIVE,
  };

  // set published date only at 1rst publication
  if (!oldDispositif.publishedAt) {
    newDispositif.publishedAt = new Date();
    newDispositif.publishedAtAuthor = new ObjectId(userId);
  }
  const { updatedDispositif, draftVersionStatus } = await saveAndOverwriteDraft(
    dispositifId,
    newDispositif,
    keepTranslations,
  );

  try {
    await deleteLineBreaksInDispositif(updatedDispositif);
  } catch (error) {
    logger.error("[publishDispositif] error while deleting line breaks", {
      error: error.message,
    });
  }

  try {
    await updateLanguagesAvancement();
  } catch (error) {
    logger.error("[publishDispositif] error while updating languages avancement", {
      error: error.message,
    });
  }

  // only if first publication
  if (draftVersionStatus === null) {
    try {
      await Promise.all([
        notifyChange(NotifType.PUBLISHED, dispositifId, userId),
        // Automatic push disabled: too many notifications, admins push manually from the back-office.
        // sendDispositifNotifications(dispositifId, "fr"),
      ]);
    } catch (error) {
      logger.error("[publishDispositif] error while sending notifications", error);
    }

    try {
      await sendMailWhenDispositifPublished(updatedDispositif);
    } catch (error) {
      logger.error("[publishDispositif] error while sending email", {
        error: error.message,
      });
    }

    try {
      addDispositifToAirtable(updatedDispositif);
    } catch (error) {
      logger.error("[publishDispositif] error while adding to airtable", {
        error: error.message,
      });
    }
  } else {
    // not first publication
    try {
      if (
        draftVersionStatus === DispositifStatus.UPDATE_TO_VALIDATE ||
        draftVersionStatus === DispositifStatus.DRAFT
      ) {
        await Promise.all([
          notifyChange(
            publicationWithoutValidation
              ? NotifType.METADATAS_PUBLISHED
              : NotifType.VALIDATED_AND_PUBLISHED,
            dispositifId,
            userId,
            publicationWithoutValidation?.changedMetadatas,
          ),
          sendMailWhenDispositifPublishedAfterUpdate(updatedDispositif),
        ]);
      }
    } catch (error) {
      logger.error("[publishDispositif] error while sending notifications", error);
    }
  }
};

export const deleteDispositifInDb = async (id: string, user: User) => {
  const neededFields: ProjectionType<Dispositif> = {
    creatorId: 1,
    mainSponsor: 1,
    status: 1,
    typeContenu: 1,
    contenu: 1,
    translations: 1,
    metadatas: 1,
  };

  const dispositif = await getDispositifByIdWithMainSponsor(id, neededFields);
  checkUserIsAuthorizedToDeleteDispositif(dispositif, user);

  const notifyChangeIf = async (id: string, user: User, oldDispositif: Dispositif) => {
    // notify only if non-admin and active or waiting, or admin and active
    if (
      (!user.isAdmin() &&
        [DispositifStatus.ACTIVE, DispositifStatus.WAITING_ADMIN].includes(oldDispositif.status)) ||
      (user.isAdmin() && oldDispositif.status === DispositifStatus.ACTIVE)
    ) {
      await notifyChange(NotifType.DELETED, id, user._id);
    }
  };
  await notifyChangeIf(id, user, dispositif);
  await updateDispositifInDB(id, {
    status: DispositifStatus.DELETED,
    deletionDate: new Date(),
    hasDraftVersion: false,
  });
  if (dispositif.status === DispositifStatus.ACTIVE) await updateLanguagesAvancement();
};

export const buildNewDispositif = async (
  formContent: UpdateDispositifRequest | CreateDispositifRequest,
  userId: string,
): Promise<Partial<Dispositif>> => {
  const editedDispositif: Partial<Dispositif> = {};
  if (formContent.mainSponsor === null) {
    editedDispositif.mainSponsor = null;
  } else if (formContent.mainSponsor) {
    if (typeof formContent.mainSponsor === "string") {
      // existing structure
      editedDispositif.mainSponsor = new ObjectId(formContent.mainSponsor);
    } else {
      // create structure
      const structureToSave: Partial<Structure> = {
        status: StructureStatus.WAITING,
        picture: formContent.mainSponsor.logo,
        nom: formContent.mainSponsor.name,
        link: formContent.mainSponsor.link,
        createur: new ObjectId(userId),
        // Automatically set the fiche author as first "responsable" so the
        // structure is never left without a member (otherwise publishing the
        // fiche fails and the email has to be added manually in the backoffice)
        membres: [{ userId: new ObjectId(userId), added_at: new Date() }],
      };
      const newStructure = await createStructureInDB(structureToSave);
      editedDispositif.mainSponsor = newStructure._id;
      await addStructureForUsersInDB([new ObjectId(userId)], newStructure._id);
      await log(newStructure._id, userId);
    }
  }
  if (formContent.theme) editedDispositif.theme = new ObjectId(formContent.theme);
  if (formContent.secondaryThemes)
    editedDispositif.secondaryThemes = formContent.secondaryThemes.map((t) => new ObjectId(t));
  if (formContent.metadatas) editedDispositif.metadatas = formContent.metadatas;
  if (formContent.map !== undefined) editedDispositif.map = formContent.map;
  if (formContent.sponsors) {
    editedDispositif.sponsors = formContent.sponsors.map((s) => {
      if (typeof s === "string") return new ObjectId(s);
      return {
        name: s.name,
        link: s.link,
        logo: s.logo?.secure_url, // Sponsor.logo expects string
      };
    });
  }
  if (formContent.administration)
    editedDispositif.administrationLogo = pictureToImageSchema(formContent.administration.logo);

  // Handle origin field for device origin metadata
  if ("origin" in formContent && formContent.origin) {
    editedDispositif.origin = formContent.origin;
  }

  return editedDispositif;
};

const isAccordionOk = (content: InfoSections | undefined, max: number): boolean => {
  if (!content) return false;
  return (
    Object.keys(content).length >= max && !Object.values(content).find((c) => !c.title || !c.text)
  );
};

const isMetadataOk = (content: unknown): boolean => {
  return !!content || content === null; // ok if filled or null
};

/** Returns the list of required fields that are missing/incomplete for publication. */
export const getMissingDispositifFields = (dispositif: Dispositif): string[] => {
  const frTranslation = getDispositifTranslation(dispositif, "fr");
  if (!frTranslation) return ["translation.fr"];
  const content = frTranslation.content;
  const isDemarche = dispositif.typeContenu === ContentType.DEMARCHE;
  const isDispositif = dispositif.typeContenu === ContentType.DISPOSITIF;
  const checks: [string, boolean][] = [
    ["titreInformatif", !!content.titreInformatif],
    ["what", !!content.what],
    [
      isDispositif ? "why" : "how",
      isDispositif
        ? isAccordionOk((content as DispositifContent).why, 3)
        : isAccordionOk((content as DemarcheContent).how, 1),
    ],
    [
      isDispositif ? "how" : "next",
      isDispositif
        ? isAccordionOk((content as DispositifContent).how, 1)
        : isAccordionOk((content as DemarcheContent).next, 1),
    ],
    ["abstract", !!content.abstract],
    ["theme", !!dispositif.theme],
    ["mainSponsor", !!dispositif.mainSponsor],
    ["metadatas.publicStatus", isMetadataOk(dispositif.metadatas?.publicStatus)],
    ["metadatas.age", isMetadataOk(dispositif.metadatas?.age)],
    ["metadatas.frenchLevel", isMetadataOk(dispositif.metadatas?.frenchLevel)],
    ["metadatas.public", isMetadataOk(dispositif.metadatas?.public)],
    ["metadatas.price", isMetadataOk(dispositif.metadatas?.price)],
    ["metadatas.commitment", isDemarche || isMetadataOk(dispositif.metadatas?.commitment)],
    ["metadatas.frequency", isDemarche || isMetadataOk(dispositif.metadatas?.frequency)],
    ["metadatas.timeSlots", isDemarche || isMetadataOk(dispositif.metadatas?.timeSlots)],
    ["metadatas.conditions", isMetadataOk(dispositif.metadatas?.conditions)],
    ["metadatas.location", isDemarche || isMetadataOk(dispositif.metadatas?.location)],
  ];
  return checks.filter(([, ok]) => !ok).map(([key]) => key);
};

export const isDispositifComplete = (dispositif: Dispositif) =>
  getMissingDispositifFields(dispositif).length === 0;
