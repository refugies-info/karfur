import { DispositifOrigin, RoleName } from "@refugies-info/api-types";
import { useTranslation } from "next-i18next";
import { useContext, useMemo, useRef } from "react";
import { useSelector } from "react-redux";
import LinkedThemes from "~/components/Pages/dispositif/LinkedThemes";
import SectionButtons from "~/components/Pages/dispositif/SectionButtons";
import SourceCard from "~/components/Pages/dispositif/SourceCard";
import {
  getCarifOrefCenterByLocation,
  getCarifOrefCenterByOriginId,
} from "~/data/carifOrefCenters";
import { selectedDispositifSelector } from "~/services/SelectedDispositif/selectedDispositif.selector";
import PageContext from "~/utils/pageContext";
import ContributorCard from "./ContributorCard";

/**
 * List of contributors of the dispositif
 */
const Contributors = () => {
  const { t } = useTranslation();
  const dispositif = useSelector(selectedDispositifSelector);
  const pageContext = useContext(PageContext);
  const themesRef = useRef<HTMLDivElement>(null);
  const isImported = !!dispositif?.origin && dispositif.origin !== DispositifOrigin.RI;
  const carifOrefCenter = useMemo(
    () =>
      dispositif?.origin === DispositifOrigin.RCO
        ? (getCarifOrefCenterByOriginId(dispositif.originId) ??
          getCarifOrefCenterByLocation(dispositif.metadatas?.location))
        : undefined,
    [dispositif?.origin, dispositif?.originId, dispositif?.metadatas?.location],
  );
  const participants = useMemo(() => {
    return (dispositif?.participants || []).sort((a, b) => {
      if (a.roles?.includes(RoleName.ADMIN)) return -1;
      if (b.roles?.includes(RoleName.ADMIN)) return 1;
      return 0;
    });
  }, [dispositif?.participants]);

  return (
    <div className="lg:bg-alt-blue-france lg:shadow-ri flex w-full flex-col p-4 lg:p-14 print:hidden">
      <div className="mb-10 max-sm:mt-10">
        {pageContext.mode === "view" && dispositif?.theme && (
          <SectionButtons
            id="themes"
            className="mb-4 lg:hidden"
            content={() => themesRef.current?.innerText || ""}
          />
        )}
        <div ref={themesRef}>
          <LinkedThemes />
        </div>
      </div>

      {isImported && dispositif?.origin && (
        <SourceCard
          origin={dispositif.origin}
          sourceName={carifOrefCenter?.name}
          logoUrl={carifOrefCenter?.logoUrl}
        />
      )}

      {!isImported && (
        <>
          <h2
            className="text-title-grey mb-6 text-[2rem] leading-[2.5rem] font-bold md:mb-8"
            id="contributors"
          >
            {t("Dispositif.contributors", { count: participants.length })}
          </h2>
          <ul
            className="grid list-none grid-cols-2 gap-4 p-0 md:grid-cols-3"
            aria-labelledby="contributors"
          >
            {participants.map((user, i) => (
              <li key={i}>
                <ContributorCard user={user} />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
};

export default Contributors;
