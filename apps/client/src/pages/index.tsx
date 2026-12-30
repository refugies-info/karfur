import {
  ContentType,
  type GetStatisticsResponse,
  type GetStructureStatisticsResponse,
  type SimpleDispositif,
  type TranslationStatisticsResponse,
} from "@refugies-info/api-types";
import { Carrousel, isInBrowser, useWindowSize } from "@refugies-info/ui";
import { logger } from "logger";
import Link from "next/link";
import { useTranslation } from "next-i18next";
import { serverSideTranslations } from "next-i18next/serverSideTranslations";
import { useEffect } from "react";
import { useDispatch } from "react-redux";
import { END } from "redux-saga";
import { getPath } from "routes";
import {
  FreeResources,
  Hero,
  MobileApp,
  WhyAccordions,
} from "~/components/Pages/homepage/Sections";
import Newsletter from "~/components/Pages/homepage/Sections/Newsletter";
import StructuresLogos from "~/components/Pages/homepage/Sections/StructuresLogos";
import WorkTogether from "~/components/Pages/staticPages/common/WorkTogether";
import SEO from "~/components/Seo";
import DispositifCard from "~/components/UI/DispositifCard";
import { LEARN_FRENCH_THEME_ID } from "~/data/learnFrench";
import { useLocale, useRTL } from "~/hooks";
import { isBuildPhase, isDegradedMode } from "~/lib/degradedMode";
import { getLanguageFromLocale } from "~/lib/getLanguageFromLocale";
import { Event } from "~/lib/tracking";
import commonStyles from "~/scss/components/staticPages.module.scss";
import { wrapper } from "~/services/configureStore";
import { LoadingStatusKey } from "~/services/LoadingStatus/loadingStatus.actions";
import { hasErroredSelector } from "~/services/LoadingStatus/loadingStatus.selectors";
import { toggleNewsletterModalAction } from "~/services/Miscellaneous/miscellaneous.actions";
import { fetchNeedsActionCreator } from "~/services/Needs/needs.actions";
import { fetchThemesActionCreator } from "~/services/Themes/themes.actions";
import API from "~/utils/API";

export interface Props {
  contentStatistics: GetStatisticsResponse;
  structuresStatistics: GetStructureStatisticsResponse;
  translationStatistics: TranslationStatisticsResponse;
  demarches: SimpleDispositif[];
  dispositifs: SimpleDispositif[];
  frenchCourses: SimpleDispositif[];
}

const Homepage = (props: Props) => {
  const dispatch = useDispatch();
  const { t } = useTranslation();
  const { isMobile } = useWindowSize();
  const isRTL = useRTL();
  const locale = useLocale();

  useEffect(() => {
    dispatch(fetchNeedsActionCreator());
  }, [dispatch]);

  useEffect(() => {
    if (isInBrowser() && new URLSearchParams(window.location.search).get("newsletter") === "") {
      dispatch(toggleNewsletterModalAction(true));
      Event("NEWSLETTER", "open modal", "url param");
    }
  }, [dispatch]);

  return (
    <div className={commonStyles.main}>
      <div hidden aria-hidden="true">
        <Link href="/sitemap" prefetch={false}>
          <span>sitemap</span>
        </Link>
      </div>
      <SEO
        title={
          isMobile
            ? t(
                "Homepage.titleMobile",
                "L'information <br/> pour les personnes étrangères en France",
              ).replace("<br/>", "")
            : t(
                "Homepage.titleDesktop",
                "Le service public d’information pour les personnes étrangères",
              )
        }
        description={
          isMobile
            ? t(
                "Homepage.subtitleMobile",
                "Des informations claires et traduites pour construire votre vie en France",
              )
            : `${t("Homepage.subtitle1", "Des ressources claires, fiables et traduites")} ${t("Homepage.subtitle2", "pour accompagner les personnes étrangères en France")}`
        }
      />

      <Hero targetArrow="themes" />

      <StructuresLogos />

      <Carrousel
        className="mb-20"
        dir={isRTL ? "rtl" : "ltr"}
        texts={{
          title: t("Homepage.infoTypeDemarche", "{{count}} démarches administratives expliquées", {
            count: props.contentStatistics.nbDemarches || 0,
          }),
          seeMore: t("Homepage.demarcheSeeAll", "Voir toutes les démarches"),
          prev: t("ui.carrouselPrev", "Faire défiler à gauche", {
            type: "demarche",
          }),
          next: t("ui.carrouselNext", "Faire défiler à droite", {
            type: "demarche",
          }),
          countSeparator: t("ui.countSeparator", "sur"),
        }}
        seeMoreUrl={getPath("/recherche", locale, "?search=&sort=default&type=demarche")}
      >
        {props.demarches.map((demarche, index) => (
          <DispositifCard key={index} dispositif={demarche} />
        ))}
      </Carrousel>

      <Carrousel
        className="mb-20"
        dir={isRTL ? "rtl" : "ltr"}
        texts={{
          title: t(
            "Homepage.infoTypeFrenchCourses",
            "{{count}} cours de français dans toute la France",
            { count: props.contentStatistics.nbFrenchCourses || 0 },
          ),
          seeMore: t("Homepage.frenchCoursesSeeAll", "Voir tous les cours"),
          prev: t("ui.carrouselPrev", "Faire défiler à gauche"),
          next: t("ui.carrouselNext", "Faire défiler à droite"),
          countSeparator: t("ui.countSeparator", "sur"),
        }}
        seeMoreUrl={getPath("/trouver-cours-francais", locale)}
      >
        {props.frenchCourses.map((course, index) => (
          <DispositifCard key={index} dispositif={course} />
        ))}
      </Carrousel>

      <Carrousel
        className="mb-20"
        dir={isRTL ? "rtl" : "ltr"}
        texts={{
          title: t("Homepage.infoTypeDispositif", "{{count}} dispositifs dans toute la France", {
            count: props.contentStatistics.nbDispositifs || 0,
          }),
          seeMore: t("Homepage.dispositifSeeAll", "Voir tous les dispositifs"),
          prev: t("ui.carrouselPrev", "Faire défiler à gauche"),
          next: t("ui.carrouselNext", "Faire défiler à droite"),
          countSeparator: t("ui.countSeparator", "sur"),
        }}
        seeMoreUrl={getPath("/recherche", locale, "?search=&sort=default&type=dispositif")}
      >
        {props.dispositifs.map((dispositif, index) => (
          <DispositifCard key={index} dispositif={dispositif} />
        ))}
      </Carrousel>

      <FreeResources />

      <WhyAccordions nbDemarches={props.contentStatistics.nbDemarches || 0} />

      <MobileApp />

      <Newsletter />

      <WorkTogether />
    </div>
  );
};

export const getStaticProps = wrapper.getStaticProps((store) => async ({ locale }) => {
  // Throwing during a regeneration keeps the last good page. A build must not fail
  // because the API is down, so it renders the empty page and retries soon after.
  const failOutsideBuild = (error: unknown) => {
    if (!isBuildPhase()) throw error;
  };
  if (isDegradedMode()) failOutsideBuild(new Error("[index] degraded mode, page not regenerated"));

  const action = fetchThemesActionCreator();
  store.dispatch(action);
  store.dispatch(END);
  await store.sagaTask?.toPromise();

  let translationStatistics: TranslationStatisticsResponse = {};
  let contentStatistics: GetStatisticsResponse = {};
  let structuresStatistics: GetStructureStatisticsResponse = {};
  let demarches: SimpleDispositif[] = [];
  let dispositifs: SimpleDispositif[] = [];
  let frenchCourses: SimpleDispositif[] = [];

  let failed = hasErroredSelector(LoadingStatusKey.FETCH_THEMES)(store.getState());
  try {
    contentStatistics = await API.getDispositifsStatistics({
      facets: [
        "nbMercis",
        "nbVues",
        "nbVuesMobile",
        "nbDispositifs",
        "nbDemarches",
        "nbUpdatedRecently",
        "nbFrenchCourses",
      ],
    });
    structuresStatistics = await API.getStructuresStatistics({
      facets: ["nbStructures", "nbCDA"],
    });
    translationStatistics = await API.getTranslationStatistics({
      facets: ["nbTranslators"],
    });

    demarches = await API.getDispositifs({
      type: ContentType.DEMARCHE,
      limit: 15,
      sort: "nbVues",
      locale: locale || "fr",
    });
    dispositifs = await API.getDispositifs({
      type: ContentType.DISPOSITIF,
      limit: 15,
      sort: "nbVues",
      locale: locale || "fr",
    });
    frenchCourses = await API.getDispositifs({
      themeId: LEARN_FRENCH_THEME_ID,
      limit: 15,
      sort: "nbVues",
      locale: locale || "fr",
    });
  } catch (e) {
    logger.error("[index] build page", e);
    failed = true;
  }
  if (failed) failOutsideBuild(new Error("[index] API unavailable, last good page kept"));

  return {
    props: {
      ...(await serverSideTranslations(getLanguageFromLocale(locale), ["common"])),
      contentStatistics,
      structuresStatistics,
      translationStatistics,
      demarches,
      dispositifs,
      frenchCourses,
    },
    revalidate: failed ? 60 : 60 * 10,
  };
});

export default Homepage;
