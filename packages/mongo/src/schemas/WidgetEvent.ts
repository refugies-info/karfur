import { WIDGET_EVENT_TYPES } from "@refugies-info/api-types";
import { zodSchema } from "@zodyac/zod-mongoose";
import { type Document, type Model, model, models, type Types } from "mongoose";
import { z } from "zod/v3";

const WidgetEventZodSchema = z.object({
  publicId: z.string(),
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  type: z.enum(WIDGET_EVENT_TYPES),
  value: z.string(),
  count: z.number().int().min(1),
});

export type WidgetEvent = z.infer<typeof WidgetEventZodSchema> & Document<Types.ObjectId>;

const WidgetEventMongooseSchema = zodSchema(WidgetEventZodSchema);
WidgetEventMongooseSchema.set("collection", "widget_events");
// The widget upserts its counters on these fields
WidgetEventMongooseSchema.index({ publicId: 1, day: 1, type: 1, value: 1 }, { unique: true });

export const WidgetEventModel = (models.WidgetEvent ||
  model("WidgetEvent", WidgetEventMongooseSchema)) as Model<WidgetEvent>;
