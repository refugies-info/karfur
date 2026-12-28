import { WIDGET_ACTIVITY_ACTIONS } from "@refugies-info/api-types";
import { zId, zodSchema } from "@zodyac/zod-mongoose";
import { type Document, type Model, model, models, type Types } from "mongoose";
import { z } from "zod/v3";

const WidgetActivityLogZodSchema = z.object({
  widgetId: zId("WidgetConfig"),
  action: z.enum(WIDGET_ACTIVITY_ACTIONS),
  authorEmail: z.string().optional(),
  payload: z.object({
    title: z.string().optional(),
    note: z.string().optional(),
    previousTrafficAt: z.date().optional(),
  }),
  createdAt: z.date(),
});

export type WidgetActivityLog = z.infer<typeof WidgetActivityLogZodSchema> &
  Document<Types.ObjectId>;

const WidgetActivityLogMongooseSchema = zodSchema(WidgetActivityLogZodSchema);
WidgetActivityLogMongooseSchema.set("collection", "widget_activity_logs");
// Keeps the empty payloads, so the field is always there for the readers
WidgetActivityLogMongooseSchema.set("minimize", false);
WidgetActivityLogMongooseSchema.index({ widgetId: 1, createdAt: -1 });

export const WidgetActivityLogModel = (models.WidgetActivityLog ||
  model("WidgetActivityLog", WidgetActivityLogMongooseSchema)) as Model<WidgetActivityLog>;
