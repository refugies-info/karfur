import type { SimpleDispositif } from "@refugies-info/api-types";
import { useTranslation } from "next-i18next";
import { serverSideTranslations } from "next-i18next/serverSideTranslations";
import { useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import { END } from "redux-saga";
import type { HowToLearnFrenchCard } from "~/components/Pages/learnFrench";
import {
  CourseResults,
  CourseTab,
  CourseTabs,
  FiltersSidebar,
  FullScreenPanel,
  Hero,
  HowToLearnFrench,
  LocationPanel,
  MobileToolbar,
  SearchBar,
} from "~/components/Pages/learnFrench";
import { Anchor } from "~/components/Pages/staticPages/common/Anchor";
import SEO from "~/components/Seo";
import {
  HOW_TO_LEARN_FRENCH_CARDS_CONFIG,
  LEARN_FRENCH_THEME_ID,
  RESULTS_PER_PAGE,
} from "~/data/learnFrench";
import { useActiveFilters } from "~/hooks/learnFrench/useActiveFilters";
import { useAutoSwitchToOnDemandTab } from "~/hooks/learnFrench/useAutoSwitchToOnDemandTab";
import { useFrenchCourseFilters } from "~/hooks/learnFrench/useFrenchCourseFilters";
import useLocale from "~/hooks/useLocale";
import { usePaginatedResults } from "~/hooks/usePaginatedResults";
import { getLanguageFromLocale } from "~/lib/getLanguageFromLocale";
import { buildNeedLabels } from "~/lib/learnFrench/needLabels";
import { logger } from "~/logger";
import { getPath } from "~/routes";
import { wrapper } from "~/services/configureStore";
import {
  COURSE_SEARCH_CACHE_KEY,
  type CourseSearchParams,
  type CourseSearchResponse,
  fetchCourseSearchPage,
  getSearchedDepartments,
} from "~/services/FrenchCourseSearch/frenchCourseSearch.service";
import { fetchNeedsActionCreator } from "~/services/Needs/needs.actions";
import { needsSelector } from "~/services/Needs/needs.selectors";
import { fetchThemesActionCreator } from "~/services/Themes/themes.actions";
import API from "~/utils/API";
import HeroIllu from "../assets/staticPages/learn-french/hero-illu.svg";

interface Props {
  howToCards: HowToLearnFrenchCard[];
}

const LearnFrench = (props: Props) => {
  const { t } = useTranslation();
  const locale = useLocale();
  const {
    filters,
    setFilters,
    search,
    debouncedSearch,
    setSearch,
    activeTab,
    setActiveTab,
    isReady,
  } = useFrenchCourseFilters();
  const courseSearch = usePaginatedResults<
    CourseSearchParams,
    SimpleDispositif,
    CourseSearchResponse
  >({
    cacheKey: COURSE_SEARCH_CACHE_KEY,
    params: isReady
      ? { filters, search: debouncedSearch, activeTab, locale, limit: RESULTS_PER_PAGE }
      : null,
    fetchPage: fetchCourseSearchPage,
    logLabel: "[trouver-cours-francais]",
  });
  useAutoSwitchToOnDemandTab({
    filters,
    activeTab,
    setActiveTab,
    total: courseSearch.totalResultsCount,
    isSettled: !courseSearch.isLoading,
    hasError: courseSearch.error,
  });
  const searchedDepartments = useMemo(() => getSearchedDepartments(filters), [filters]);
  const [isFiltersPanelOpen, setIsFiltersPanelOpen] = useState(false);
  const [isLocationPanelOpen, setIsLocationPanelOpen] = useState(false);

  const allNeeds = useSelector(needsSelector);
  const categoryOptions = useMemo(
    () =>
      allNeeds
        .filter((need) => String(need.theme._id) === LEARN_FRENCH_THEME_ID)
        .sort((a, b) => (a.position ?? 0) - (b.position ?? 0)),
    [allNeeds],
  );
  const needLabels = useMemo(
    () => buildNeedLabels(categoryOptions, locale),
    [categoryOptions, locale],
  );

  const { badges, filterGroupCount } = useActiveFilters({
    filters,
    onFiltersChange: setFilters,
    needLabels,
    search,
    onSearchChange: setSearch,
  });

  const resetFilters = () =>
    setFilters({
      departments: [],
      cities: [],
      frenchLevel: [],
      categories: [],
      publicFilter: [],
    });

  const [allCourses, setAllCourses] = useState<SimpleDispositif[] | null>(null);
  const [allCoursesPage, setAllCoursesPage] = useState(1);
  useEffect(() => {
    if (!courseSearch.error || allCourses) return;
    // The public list is cached by the CDN, so it stays available when the search is down.
    API.getDispositifs({ themeId: LEARN_FRENCH_THEME_ID, locale, sort: "nbVues" })
      .then(setAllCourses)
      .catch((error) =>
        logger.error("[trouver-cours-francais] fetching all courses failed", { error }),
      );
  }, [courseSearch.error, allCourses, locale]);
  const showAllCourses = courseSearch.error && !!allCourses?.length;

  return (
    <div className="w-full">
      <SEO title={t("LearnFrench.seoTitle", "Trouvez le cours de français adapté !")} />

      <Hero
        title={t("LearnFrench.hero_title")}
        mobileTitle={t("LearnFrench.hero_title_mobile")}
        subtitle={t("LearnFrench.hero_subtitle")}
        mobileSubtitle={t("LearnFrench.hero_subtitle_mobile")}
        searchCtaText={t("LearnFrench.hero_search_cta")}
        searchCtaHref="#find-a-class"
        learnMoreCtaText={t("LearnFrench.hero_learn_more_cta")}
        learnMoreCtaHref="#how-to-learn-french"
        rcoDisclaimer={t("LearnFrench.hero_rco_disclaimer")}
        rcoLinkText={t("LearnFrench.hero_rco_link_text")}
        rcoLinkHref="https://www.intercariforef.org/"
        image={HeroIllu}
      />

      <div className="relative">
        <Anchor id="how-to-learn-french" />
        <HowToLearnFrench cards={props.howToCards} />
      </div>

      <div className="bg-alt-blue-france relative">
        <Anchor id="find-a-class" />
        {showAllCourses && allCourses ? (
          <div className="container py-6">
            <h2>
              {t("503.coursesTitle", "La recherche de cours est momentanément indisponible.")}
            </h2>
            <p>{t("503.coursesText", "En attendant, voici la liste des cours.")}</p>
            <CourseResults
              results={allCourses.slice(0, allCoursesPage * RESULTS_PER_PAGE)}
              total={allCourses.length}
              page={allCoursesPage}
              loading={false}
              loadingMore={false}
              error={false}
              hasMore={allCoursesPage * RESULTS_PER_PAGE < allCourses.length}
              onLoadMore={() => setAllCoursesPage((page) => page + 1)}
              onResetFilters={resetFilters}
              needLabels={needLabels}
              searchedDepartments={[]}
            />
          </div>
        ) : (
          <>
            <SearchBar
              filters={filters}
              onLocationsChange={(departments, cities) =>
                setFilters({ ...filters, departments, cities })
              }
              onOpenLocationPanel={() => setIsLocationPanelOpen(true)}
              search={search}
              onSearchChange={setSearch}
            />
            <div className="container flex flex-col gap-10 py-6 lg:flex-row lg:items-start">
              <aside className="hidden shrink-0 lg:block lg:w-72">
                <FiltersSidebar
                  filters={filters}
                  categoryOptions={categoryOptions}
                  onChange={setFilters}
                  onReset={resetFilters}
                  compactLevelLabels
                />
              </aside>

              <div className="min-w-0 flex-1">
                <CourseTabs activeTab={activeTab} onChange={setActiveTab} />
                <div className="mt-4 lg:hidden">
                  <MobileToolbar
                    total={courseSearch.totalResultsCount}
                    filterGroupCount={filterGroupCount}
                    badges={badges}
                    search={search}
                    onSearchSubmit={setSearch}
                    onOpenFilters={() => setIsFiltersPanelOpen(true)}
                  />
                </div>
                <div className="mt-6">
                  <CourseResults
                    results={courseSearch.results}
                    total={courseSearch.totalResultsCount}
                    page={courseSearch.currentPage}
                    loading={courseSearch.isLoading}
                    loadingMore={courseSearch.isLoadingMore}
                    error={courseSearch.error}
                    hasMore={courseSearch.currentPage < courseSearch.totalPageCount}
                    onLoadMore={courseSearch.loadMore}
                    onResetFilters={resetFilters}
                    onSeeOtherCourses={
                      activeTab === CourseTab.UPCOMING
                        ? () => setActiveTab(CourseTab.ON_DEMAND)
                        : undefined
                    }
                    needLabels={needLabels}
                    searchedDepartments={searchedDepartments}
                  />
                </div>
              </div>
            </div>
          </>
        )}

        <FullScreenPanel
          open={isFiltersPanelOpen}
          title={t("LearnFrench.filters_title", "Filtrer")}
          resultCount={courseSearch.totalResultsCount}
          onClose={() => setIsFiltersPanelOpen(false)}
          onReset={resetFilters}
        >
          <FiltersSidebar
            filters={filters}
            categoryOptions={categoryOptions}
            onChange={setFilters}
            onReset={resetFilters}
            showHeader={false}
            compactLevelLabels
          />
        </FullScreenPanel>
        <LocationPanel
          open={isLocationPanelOpen}
          departments={filters.departments}
          cities={filters.cities}
          resultCount={courseSearch.totalResultsCount}
          onChange={(departments, cities) => setFilters({ ...filters, departments, cities })}
          onClose={() => setIsLocationPanelOpen(false)}
        />
      </div>
    </div>
  );
};

export const getStaticProps = wrapper.getStaticProps((store) => async ({ locale }) => {
  store.dispatch(fetchThemesActionCreator());
  store.dispatch(fetchNeedsActionCreator());
  store.dispatch(END);
  await store.sagaTask?.toPromise();

  const settledCards = await Promise.allSettled(
    HOW_TO_LEARN_FRENCH_CARDS_CONFIG.map(async ({ id, tagKey, icon }) => {
      const dispositif = await API.getDispositif(id, locale || "fr");
      return {
        icon,
        title: dispositif.titreInformatif,
        description: dispositif.abstract,
        tagKey,
        href: `${getPath(
          dispositif.typeContenu === "demarche" ? "/demarche/[id]" : "/dispositif/[id]",
          locale,
        ).replace("[id]", String(dispositif._id))}`,
      };
    }),
  );

  const howToCards: HowToLearnFrenchCard[] = [];
  settledCards.forEach((result, index) => {
    if (result.status === "fulfilled" && result.value.title) {
      howToCards.push(result.value);
    } else if (result.status === "rejected") {
      logger.error("[trouver-cours-francais] fetching card failed", {
        id: HOW_TO_LEARN_FRENCH_CARDS_CONFIG[index].id,
        error: result.reason,
      });
    }
  });

  return {
    props: {
      ...(await serverSideTranslations(getLanguageFromLocale(locale), ["common"])),
      howToCards,
    },
    revalidate: 60 * 10,
  };
});

export default LearnFrench;
