import type { MigrationInterface } from "mongo-migrate-ts";
import type { AnyBulkWriteOperation, Db } from "mongodb";

const log = (message: string) => console.log(`[Migration1793000000000] ${message}`);

/**
 * Migration: start the activity journal (widget_activity_logs) of the existing widgets with what
 * widget_config still knows: the creation, the start of the current activity period and the
 * current deactivation. The authors are unknown.
 *
 * The upserts skip what the widget service or the webhooks may already have logged, so it can be
 * run again. No down: the entries cannot be told apart from the logged ones.
 */
export class BackfillWidgetActivityLogs1793000000000 implements MigrationInterface {
  public async up(db: Db): Promise<void | never> {
    const widgets = await db
      .collection("widget_config")
      .find({ status: { $ne: "deleted" } })
      .toArray();

    const operations = widgets.flatMap((widget): AnyBulkWriteOperation[] => {
      const { _id: widgetId, createdAt, statusUpdatedAt, status, internalTitle } = widget;
      const activeSinceAt = widget.activeSinceAt ?? widget.lastTrafficAt;
      // A widget created inactive was never disabled by anyone
      const wasDisabled = status === "inactive" && statusUpdatedAt > createdAt;

      return [
        {
          updateOne: {
            filter: { widgetId, action: "creation" },
            update: { $setOnInsert: { payload: { title: internalTitle }, createdAt } },
            upsert: true,
          },
        },
        ...(activeSinceAt
          ? [
              {
                updateOne: {
                  filter: { widgetId, action: "traffic_detected", createdAt: activeSinceAt },
                  update: { $setOnInsert: { payload: {} } },
                  upsert: true,
                },
              },
            ]
          : []),
        ...(wasDisabled
          ? [
              {
                updateOne: {
                  filter: { widgetId, action: "disabled", createdAt: statusUpdatedAt },
                  update: { $setOnInsert: { payload: {} } },
                  upsert: true,
                },
              },
            ]
          : []),
      ];
    });

    if (operations.length === 0) return log("No widget, nothing to backfill");
    const { upsertedCount } = await db.collection("widget_activity_logs").bulkWrite(operations);
    log(`Added ${upsertedCount} log(s) for ${widgets.length} widget(s)`);
  }

  public async down(): Promise<void | never> {
    log("Nothing to revert");
  }
}
