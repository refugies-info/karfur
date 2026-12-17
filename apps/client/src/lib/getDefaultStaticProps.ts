import { serverSideTranslations } from "next-i18next/serverSideTranslations";
import { END } from "redux-saga";
import { wrapper } from "~/services/configureStore";
import { fetchThemesActionCreator } from "~/services/Themes/themes.actions";
import { isDegradedMode, setServiceUnavailable } from "./degradedMode";
import { getLanguageFromLocale } from "./getLanguageFromLocale";

export const defaultStaticProps = wrapper.getStaticProps(() => async ({ locale }) => {
  return {
    props: {
      ...(await serverSideTranslations(getLanguageFromLocale(locale), ["common"])),
    },
  };
});

export const defaultStaticPropsWithThemes = wrapper.getStaticProps(
  (store) =>
    async ({ locale }) => {
      const action = fetchThemesActionCreator();
      store.dispatch(action);
      store.dispatch(END);
      await store.sagaTask?.toPromise();

      return {
        props: {
          ...(await serverSideTranslations(getLanguageFromLocale(locale), ["common"])),
        },
        revalidate: 60 * 10, // need to rebuild the page every 10 mins to update themes
      };
    },
);

// For account pages: rendered on each request so the degraded mode switch applies without a rebuild.
export const accountPageServerSideProps = wrapper.getServerSideProps(
  () =>
    async ({ locale, res }) => {
      const serviceUnavailable = isDegradedMode();
      if (serviceUnavailable) setServiceUnavailable(res);
      return {
        props: {
          serviceUnavailable,
          ...(await serverSideTranslations(getLanguageFromLocale(locale), ["common"])),
        },
      };
    },
);
