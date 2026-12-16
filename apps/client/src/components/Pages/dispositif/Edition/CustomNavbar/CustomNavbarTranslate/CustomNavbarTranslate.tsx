import { Tooltip } from "@codegouvfr/react-dsfr/Tooltip";
import type {
  ContentType,
  GetTraductionsForReview,
  Languages,
  TranslationContent,
} from "@refugies-info/api-types";
import { useRouter } from "next/router";
import { useTranslation } from "next-i18next";
import type React from "react";
import { useCallback, useContext, useMemo } from "react";
import { useAsyncFn, useToggle } from "react-use";
import Button from "~/components/UI/Button";
import Camembert from "~/components/UI/Camembert";
import EVAIcon from "~/components/UI/EVAIcon/EVAIcon";
import { SITE_NAME } from "~/constants/site";
import { useUser } from "~/hooks";
import type { Progress } from "~/hooks/dispositif";
import { cls } from "~/lib/classname";
import { Event } from "~/lib/tracking";
import API from "~/utils/API";
import PageContext from "~/utils/pageContext";
import styles from "../CustomNavbar.module.scss";
import SaveErrorModal from "../SaveErrorModal";
import StepBar from "../StepBar";
import PublishModal from "./PublishModal";
import QuitModal from "./QuitModal";
import useAutosave from "./useAutosave";

interface Props {
  typeContenu: ContentType;
  defaultTranslation?: TranslationContent;
  locale?: Languages;
  progress?: Progress;
  translators?: GetTraductionsForReview["author"][];
}

const defaultProgress: Progress = {
  isComplete: false,
  hasNoTraduction: false,
  totalSteps: 6,
  doneSteps: 0,
  missingSteps: [],
  pendingSteps: [],
  reviewSteps: [],
  totalWords: 1,
  doneWords: 1,
  myDoneWords: 1,
};

const CustomNavbarTranslate = (props: Props) => {
  const { t } = useTranslation();
  const { locale } = props;
  const progress = props.progress || defaultProgress;
  const { user } = useUser();
  const router = useRouter();
  const { showMissingSteps, setShowMissingSteps } = useContext(PageContext);

  // Save
  const { isSaving, hasError, errorDetails, dismissError } = useAutosave();
  const saveText = useMemo(() => {
    if (isSaving) return "Sauvegarde en cours...";
    if (hasError) return "Erreur lors de la sauvegarde !";
    return "Sauvegardé il y a quelques secondes";
  }, [isSaving, hasError]);

  // Quit
  const [showQuitModal, toggleQuitModal] = useToggle(false);
  const quit = useCallback(() => router.push("/backend/user-translation"), [router]);
  const handleQuit = useCallback(() => {
    if (user.expertTrad && !progress.isComplete) {
      quit();
    } else {
      toggleQuitModal(true);
    }
  }, [quit, toggleQuitModal, user, progress.isComplete]);

  // Publish
  const [showPublishModal, togglePublishModal] = useToggle(false);
  // useAsyncFn resolves with the error instead of rejecting, hence the explicit `true`
  const [{ loading, error: publishError }, handlePublish] = useAsyncFn(async () => {
    const id = router.query.id as string;
    if (!id || !progress.isComplete || !locale) return false;
    await API.publishTraduction({ dispositifId: id, language: locale });
    return true;
  }, [router.query.id, progress.isComplete, locale]);

  const publishErrorContent = useMemo(() => {
    if (!publishError) return undefined;
    const code = (publishError as any)?.response?.data?.code;
    if (code === "ALREADY_PUBLISHED") {
      return {
        title: "Cette traduction est déjà en ligne",
        description:
          "Elle a bien été publiée. Modifiez une section si vous souhaitez la republier.",
      };
    }
    return {
      title: "La publication n'a pas pu aboutir",
      description: `Votre traduction est bien enregistrée, mais elle n'a pas été publiée. Signalez-le à l'équipe ${SITE_NAME} en précisant le nom de la fiche et la langue.`,
    };
  }, [publishError, t]);

  return (
    <div className={styles.container}>
      <div className={cls("fr-container", styles.inner)}>
        <div className={styles.steps}>
          <StepBar
            total={progress.totalSteps}
            progress={progress.doneSteps}
            text={`${progress.doneSteps} / ${progress.totalSteps}`}
          />
          <Tooltip kind="hover" title="Voir les étapes restantes">
            <Button
              priority={showMissingSteps ? "primary" : "secondary"}
              id="missing-steps-btn"
              evaIcon={showMissingSteps ? "eye-off-outline" : "eye-outline"}
              className={cls("ms-4", styles.btn)}
              onClick={(e: React.MouseEvent) => {
                e.preventDefault();
                setShowMissingSteps?.(!showMissingSteps);
                Event("DISPO_TRAD", "click show missing steps", "Navbar");
              }}
            />
          </Tooltip>

          <div className={styles.progress}>
            <Camembert progress={progress.doneWords / progress.totalWords} />
            <p>{`${progress.doneWords}/${progress.totalWords} mots ${user.expertTrad ? "validés" : "traduits"}`}</p>
          </div>
        </div>
        <div>
          <Tooltip kind="hover" title="Toutes les modifications sont sauvegardées automatiquement">
            <span id="save-status" className={styles.save}>
              <EVAIcon
                name={isSaving ? "sync-outline" : "save"}
                size={16}
                fill={styles.darkBackgroundElevationContrast}
                className="me-2"
              />
              <span>{saveText}</span>
            </span>
          </Tooltip>
          {user.expertTrad ? (
            <>
              <Button
                priority="secondary"
                evaIcon="log-out-outline"
                iconPosition="right"
                onClick={(e: any) => {
                  e.preventDefault();
                  handleQuit();
                  Event("DISPO_TRAD", "click finish later", "Navbar");
                }}
                className="me-4"
              >
                Finir plus tard
              </Button>
              <Button
                evaIcon={progress.isComplete ? "checkmark-circle-2" : undefined}
                iconPosition="right"
                disabled={progress.hasNoTraduction}
                onClick={(e: any) => {
                  e.preventDefault();
                  togglePublishModal();
                }}
              >
                {progress.hasNoTraduction ? "Déjà publié" : "Publier"}
              </Button>
            </>
          ) : (
            <Button
              evaIcon="log-out-outline"
              iconPosition="right"
              onClick={(e: any) => {
                e.preventDefault();
                handleQuit();
                Event("DISPO_TRAD", "click save and quit", "Navbar");
              }}
            >
              Sauvegarder et quitter
            </Button>
          )}
        </div>
      </div>

      <QuitModal
        show={showQuitModal}
        toggle={toggleQuitModal}
        onQuit={quit}
        onPublish={() => {
          toggleQuitModal(false);
          togglePublishModal(true);
        }}
        pendingSteps={progress.pendingSteps}
        isComplete={progress.isComplete}
        hasNoTraduction={progress.hasNoTraduction}
        progress={progress.doneSteps}
        locale={locale}
        nbWords={progress.myDoneWords}
      />
      <PublishModal
        show={showPublishModal}
        toggle={togglePublishModal}
        onQuit={quit}
        onPublish={handlePublish}
        isPublishing={loading}
        publishError={publishErrorContent}
        missingSteps={progress.missingSteps}
        pendingSteps={progress.pendingSteps}
        reviewSteps={progress.reviewSteps}
        isComplete={progress.isComplete}
        progress={progress.doneSteps}
        locale={locale}
        nbWords={progress.totalWords}
        translators={props.translators}
      />
      <SaveErrorModal show={hasError} errorDetails={errorDetails} toggle={dismissError} />
    </div>
  );
};

export default CustomNavbarTranslate;
