import { AnnotationsOverlay, useWindowSize } from "@refugies-info/ui";
import { androidStoreLink, iosStoreLink } from "data/storeLinks";
import { useTranslation } from "next-i18next";
import { useMemo } from "react";
import { assetsOnServer } from "~/assets/assetsOnServer";
import application from "~/assets/homepage/application.png";
import Image from "~/components/UI/Image";
import { useLocale } from "~/hooks";
import MobileAppSmsForm from "./MobileAppSmsForm";

const MobileApp = () => {
  const { t } = useTranslation();
  const locale = useLocale();

  const { isMobile } = useWindowSize();

  const appStoreBadge =
    assetsOnServer.storeBadges.appStore[locale] || assetsOnServer.storeBadges.appStore.en;
  const playStoreBadge =
    assetsOnServer.storeBadges.playStore[locale] || assetsOnServer.storeBadges.playStore.en;

  const storeLinks = useMemo(
    () => (
      <p className="mb-0 flex w-full max-w-lg justify-center gap-4 xl:justify-start xl:pl-4">
        <a
          href={iosStoreLink}
          rel="noopener noreferrer"
          target="_blank"
          className="relative h-10 w-32"
        >
          <Image
            src={appStoreBadge}
            alt={t("MobileApp.appStoreBadge", "Télécharger dans l'App Store")}
            fill
            className="object-contain"
          />
        </a>
        <a
          href={androidStoreLink}
          rel="noopener noreferrer"
          target="_blank"
          className="relative h-10 w-34"
        >
          <Image
            src={playStoreBadge}
            fill
            className="object-contain"
            alt={t("MobileApp.playStoreBadge", "Disponible sur Google Play")}
          />
        </a>
      </p>
    ),
    [appStoreBadge, playStoreBadge, t],
  );

  return (
    <section
      id="application"
      className="container flex flex-col gap-10 py-10 md:grid md:grid-cols-2 lg:py-20 2xl:gap-20"
      role="region"
      aria-label={t("MobileApp.sectionLabel", "Section application mobile")}
    >
      <div className="flex h-full flex-col items-center justify-center gap-10">
        <AnnotationsOverlay
          className="block aspect-[712/580] w-full max-w-lg md:aspect-[933/760]"
          annotations={[
            { text: t("MobileApp.AnnotationsShare", "Partage"), className: "top-[4%] left-[66%]" },
            {
              text: t("MobileApp.AnnotationsLangchange", "Changement de langue"),
              className: "top-[25%] left-[72%] max-w-[5em]",
            },
            {
              text: isMobile
                ? t("MobileApp.AnnotationsEasyfrench", "Français facile")
                : t("MobileApp.AnnotationsLangsimple", "Langage clair"),
              className: "top-[53%] left-[79%] ",
            },
            {
              text: isMobile
                ? t("MobileApp.AnnotationsListen", "Écoute")
                : t("MobileApp.AnnotationsVocalize", "Vocalisation des contenus"),
              className: "bottom-[8%] left-[65%] ",
            },
          ]}
        >
          <Image src={application} fill className="object-contain" alt="" />
        </AnnotationsOverlay>
        <p className="sr-only">
          {t(
            "MobileApp.description",
            "Téléchargez l'application mobile pour accéder à toutes les fonctionnalités de partage, de changement de langue, de langage clair et de vocalisation centralisées dans une seule application.",
          )}
        </p>

        {storeLinks}
      </div>
      <div className="">
        <div className="mb-6 flex items-center gap-6">
          <Image src="/images/logo-vef.svg" width={72} height={72} alt="" />
          <p className="m-0 flex flex-col gap-2 font-medium">
            <span
              aria-label={t("MobileApp.rankingLabel", "Note : 5 sur 5")}
              role="img"
              className="inline-flex gap-3"
            >
              {Array.from({ length: 5 }).map((_, index) => (
                <i
                  key={index}
                  aria-hidden="true"
                  className="fr-icon-star-fill h-4 w-4 text-artwork-minor-blue-france"
                />
              ))}
            </span>
            {t("MobileApp.rankingText", "Top 3 des applications publiques")}
          </p>
        </div>
        <h2>
          {t(
            isMobile ? "MobileApp.titleMobile" : "MobileApp.titleDesktop",
            isMobile
              ? "Télécharge l’application !"
              : "Envoyez un lien de téléchargement de l’application à vos bénéficiaires !",
          )}
        </h2>
        <p className="mb-10">
          {t(
            isMobile ? "MobileApp.subtitleMobile" : "MobileApp.subtitleDesktop",
            isMobile
              ? "Gratuite, traduite en 7 langues, facile à utiliser... L’application {{siteName}} vous aide à construire votre vie en France !"
              : "Gratuite, l’application a été conçue avec et pour les personnes étrangères. Elles pourront y trouver de l’information simplifiée, fiable, traduite en 7 langues et écoutable.",
          )}
        </p>
        {!isMobile && <MobileAppSmsForm />}
        {isMobile && (
          <div className="mt-10">
            <h2 className="text-lg">
              {t(
                "MobileApp.titleDesktop",
                "Envoyez un lien de téléchargement de l’application à vos bénéficiaires !",
              )}
            </h2>
            <MobileAppSmsForm />
          </div>
        )}
      </div>
    </section>
  );
};

export default MobileApp;
