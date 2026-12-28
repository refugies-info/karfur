import type { WidgetActivityAction } from "@refugies-info/api-types";
import type { WidgetActivityLog } from "@refugies-info/mongo";
import type { Model } from "mongoose";

// Must match INACTIVITY_DELAY_MS in the widget repository
const INACTIVITY_DELAY_MS = 3 * 24 * 60 * 60 * 1000;

export interface WidgetActivityEntry {
  _id: unknown;
  action: WidgetActivityAction | "inactive";
  authorEmail?: string;
  payload: { title?: string; note?: string; previousTrafficAt?: Date };
  createdAt: Date;
}

/**
 * Nothing runs when a widget becomes inactive: these entries are deduced from the traffic gaps.
 * A widget disabled at that moment does not become inactive.
 */
export const buildInactiveEntries = (
  logs: WidgetActivityEntry[],
  lastTrafficAt: Date | undefined,
  now: Date,
): WidgetActivityEntry[] => {
  const gaps = logs.flatMap(({ action, payload, createdAt }) =>
    action === "traffic_detected" && payload.previousTrafficAt
      ? [{ start: payload.previousTrafficAt, end: createdAt }]
      : [],
  );
  if (lastTrafficAt) gaps.push({ start: lastTrafficAt, end: now });

  const isDisabledAt = (date: Date) =>
    logs
      .filter(
        ({ action, createdAt }) =>
          (action === "disabled" || action === "reactivated") && createdAt <= date,
      )
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0]?.action === "disabled";

  return gaps.flatMap(({ start, end }) => {
    const inactiveAt = new Date(start.getTime() + INACTIVITY_DELAY_MS);
    if (inactiveAt > end || isDisabledAt(inactiveAt)) return [];
    return [
      {
        _id: `inactive-${inactiveAt.toISOString()}`,
        action: "inactive" as const,
        payload: { previousTrafficAt: start },
        createdAt: inactiveAt,
      },
    ];
  });
};

/** The widget is already saved: a failure must not make the editor retry the whole request. */
export const recordWidgetActivity = async (
  WidgetActivityLogModel: Model<WidgetActivityLog>,
  log: Pick<WidgetActivityEntry, "action" | "authorEmail" | "payload" | "createdAt"> & {
    widgetId: unknown;
  },
) => {
  try {
    await WidgetActivityLogModel.create(log);
  } catch (error: unknown) {
    console.error("[recordWidgetActivity] Error:", error);
  }
};
