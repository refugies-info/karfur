import type { Session } from "@refugies-info/api-types";
import { MetaDataCard, MetaDataItem } from "@refugies-info/ui";
import { useTranslation } from "next-i18next";
import { useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import Badge from "~/components/UI/Badge";
import useLocale from "~/hooks/useLocale";
import { selectedDispositifSelector } from "~/services/SelectedDispositif/selectedDispositif.selector";

const STARTS_SOON_THRESHOLD_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

interface Props {
  className?: string;
}

const CardSessions = ({ className }: Props) => {
  const { t } = useTranslation();
  const dispositif = useSelector(selectedDispositifSelector);
  const sessionsMetadata = dispositif?.metadatas?.sessions;
  const sessions = sessionsMetadata?.items;
  const modalitesEntreesSorties = sessionsMetadata?.modalitesEntreesSorties;

  // Computed after mount: the server-rendered HTML stays in the CDN for days, so "today" must be
  // the visitor's, not the day the page was rendered.
  const [startOfToday, setStartOfToday] = useState<number | null>(null);
  useEffect(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    setStartOfToday(today.getTime());
  }, []);

  const upcomingSessions = useMemo(() => {
    if (startOfToday === null || !sessions || sessions.length === 0) return [];
    return sessions
      .filter((session: Session) => new Date(session.startDate).getTime() >= startOfToday)
      .sort(
        (a: Session, b: Session) =>
          new Date(a.startDate).getTime() - new Date(b.startDate).getTime(),
      );
  }, [sessions, startOfToday]);

  const locale = useLocale();
  const dateFormatter = useMemo(
    () =>
      new Intl.DateTimeFormat(locale, {
        day: "numeric",
        month: "long",
        year: "numeric",
        // fa/ps default to the Solar Hijri calendar and Persian digits
        calendar: "gregory",
        numberingSystem: "latn",
      }),
    [locale],
  );

  const formatNonBreakingDate = (date: Date) => dateFormatter.format(date).replace(/ /g, "\u00a0");

  if (modalitesEntreesSorties === 1) return null;
  if (upcomingSessions.length === 0) return null;

  return (
    <MetaDataCard title={t("Dispositif.sessions")} className={className}>
      {upcomingSessions.map((session: Session, index: number) => {
        const startDate = formatNonBreakingDate(new Date(session.startDate));
        const endDate = formatNonBreakingDate(new Date(session.endDate));
        const startsSoon =
          new Date(session.startDate).getTime() - (startOfToday ?? 0) <= STARTS_SOON_THRESHOLD_MS;

        return (
          <MetaDataItem
            key={session.externalRef || `${session.startDate}-${session.endDate}-${index}`}
            icon="ri-calendar-event-line"
            className="[&_p]:before:!hidden"
          >
            <span className="flex flex-col gap-1">
              <span>{t("Dispositif.sessionDates", { startDate, endDate })}</span>
              {startsSoon && (
                <span>
                  <Badge severity="info" small icon="fr-icon-info-fill">
                    {t("Dispositif.sessionStartsSoon")}
                  </Badge>
                </span>
              )}
            </span>
          </MetaDataItem>
        );
      })}
    </MetaDataCard>
  );
};

export default CardSessions;
