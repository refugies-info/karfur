import { zodSchema } from "@zodyac/zod-mongoose";
import { type Document, type Model, model, models, type Types } from "mongoose";
import { z } from "zod/v3";

/**
 * Anonymous daily usage counter of a widget, written only by the widget service
 * (`$inc` upsert on publicId + day + type + value). No visitor data is stored.
 */
const WidgetEventZodSchema = z.object({
  publicId: z.string(),
  /** UTC day, `YYYY-MM-DD` */
  day: z.string(),
  /** Event name, e.g. `view`, `contentClick`, `filterApply`, `search`, `pageChange` */
  type: z.string(),
  /** e.g. `list`, a content id, `departments:Paris`, a keyword, a page number; `""` when none */
  value: z.string(),
  count: z.number().int().min(0),
});

export type WidgetEvent = z.infer<typeof WidgetEventZodSchema> & Document<Types.ObjectId>;

const WidgetEventMongooseSchema = zodSchema(WidgetEventZodSchema);
WidgetEventMongooseSchema.set("collection", "widget_events");
// One counter per widget, day, event and value: concurrent upserts of the widget rely on it
WidgetEventMongooseSchema.index({ publicId: 1, day: 1, type: 1, value: 1 }, { unique: true });

export const WidgetEventModel = (models.WidgetEvent ||
  model("WidgetEvent", WidgetEventMongooseSchema)) as Model<WidgetEvent>;
