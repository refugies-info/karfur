import Pagination from "@codegouvfr/react-dsfr/Pagination";
import type { SimpleDispositif } from "@refugies-info/api-types";
import { useTranslation } from "next-i18next";
import { Container } from "reactstrap";
import SEO from "~/components/Seo";
import DispositifCard from "~/components/UI/DispositifCard";
import styles from "./SearchResults/SearchResults.module.scss";

interface Props {
  results: SimpleDispositif[];
  page: number;
  pageCount: number;
  getPageHref: (page: number) => string;
}

export const SearchSelection = ({ results, page, pageCount, getPageHref }: Props) => {
  const { t } = useTranslation();

  return (
    <section className={styles.wrapper}>
      <SEO title={t("Recherche.pageTitle", "Recherche")} />
      <Container className={styles.container}>
        <div className="w-full">
          <h1>{t("503.searchTitle", "La recherche est momentanément indisponible.")}</h1>
          <p>{t("503.searchText", "En attendant, voici une sélection de fiches.")}</p>
        </div>
        <div className={styles.results}>
          {results.map((dispositif) => (
            <DispositifCard
              className={styles.dispositifCard}
              key={dispositif._id.toString()}
              dispositif={dispositif}
              targetBlank
            />
          ))}
        </div>
        {pageCount > 1 && (
          <Pagination
            count={pageCount}
            defaultPage={page}
            getPageLinkProps={(pageNumber) => ({ href: getPageHref(pageNumber) })}
          />
        )}
      </Container>
    </section>
  );
};
