import { serverSideTranslations } from "next-i18next/serverSideTranslations";
import { useSelector } from "react-redux";
import { END } from "redux-saga";
import Dispositif from "~/components/Content/Dispositif";
import { ServiceUnavailable } from "~/components/Pages/ServiceUnavailable";
import { setServiceUnavailable } from "~/lib/degradedMode";
import { setPublicCacheHeaders, useDispositifView } from "~/lib/dispositifPage";
import { getLanguageFromLocale } from "~/lib/getLanguageFromLocale";
import { wrapper } from "~/services/configureStore";
import { LoadingStatusKey } from "~/services/LoadingStatus/loadingStatus.actions";
import { hasErroredSelector } from "~/services/LoadingStatus/loadingStatus.selectors";
import { fetchNeedsActionCreator } from "~/services/Needs/needs.actions";
import { fetchSelectedDispositifActionCreator } from "~/services/SelectedDispositif/selectedDispositif.actions";
import { selectedDispositifSelector } from "~/services/SelectedDispositif/selectedDispositif.selector";
import { fetchThemesActionCreator } from "~/services/Themes/themes.actions";
import { fetchUserActionCreator } from "~/services/User/user.actions";
import PageContext from "~/utils/pageContext";

interface Props {
  history: string[];
  serviceUnavailable?: boolean;
}

const DispositifPage = (props: Props) => {
  useDispositifView(useSelector(selectedDispositifSelector));

  if (props.serviceUnavailable) return <ServiceUnavailable />;

  return (
    <PageContext.Provider value={{ mode: "view" }}>
      <Dispositif />
    </PageContext.Provider>
  );
};

export const getServerSideProps = wrapper.getServerSideProps(
  (store) =>
    async ({ req, res, query, locale }) => {
      if (query.id) {
        const action = fetchSelectedDispositifActionCreator({
          selectedDispositifId: query.id as string,
          locale: locale || "fr",
          token: req.cookies.authorization,
        });
        store.dispatch(action);
        store.dispatch(fetchThemesActionCreator());
        store.dispatch(fetchNeedsActionCreator());
        store.dispatch(fetchUserActionCreator({ token: req.cookies.authorization }));
        store.dispatch(END);
        await store.sagaTask?.toPromise();
      }

      if (hasErroredSelector(LoadingStatusKey.FETCH_SELECTED_DISPOSITIF)(store.getState())) {
        setServiceUnavailable(res);
        return {
          props: {
            serviceUnavailable: true,
            ...(await serverSideTranslations(getLanguageFromLocale(locale), ["common"])),
          },
        };
      }

      // 404
      const dispositif = store.getState().selectedDispositif;
      if (!dispositif || dispositif.typeContenu !== "dispositif") {
        return { notFound: true };
      }

      setPublicCacheHeaders(req, res, dispositif);

      // 200
      return {
        props: {
          ...(await serverSideTranslations(getLanguageFromLocale(locale), ["common"])),
        },
      };
    },
);

export default DispositifPage;
