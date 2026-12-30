export const WIDGET_CONFIG_EDITABLE_STATUSES = ["active", "inactive"] as const;
export const WIDGET_CONFIG_STATUSES = [...WIDGET_CONFIG_EDITABLE_STATUSES, "deleted"] as const;
export type WidgetConfigStatus = (typeof WIDGET_CONFIG_STATUSES)[number];

export const WIDGET_CONFIG_TYPES = ["list", "thumbnail"] as const;

export const WIDGET_CONFIG_CONTENT_TYPES = ["dispositif", "demarche", "online"] as const;
export type WidgetConfigContentType = (typeof WIDGET_CONFIG_CONTENT_TYPES)[number];

export const WIDGET_CONFIG_PAGE_SIZES = [4, 8, 12] as const;
export type WidgetConfigPageSize = (typeof WIDGET_CONFIG_PAGE_SIZES)[number];

export const WIDGET_CONFIG_SORT_OPTIONS = ["date", "views", "theme", "location"] as const;
export type WidgetConfigSortOption = (typeof WIDGET_CONFIG_SORT_OPTIONS)[number];

export const WIDGET_CONFIG_FILTER_BAR_OPTIONS = [
  "keyword",
  "location",
  "theme",
  "public",
  "status",
  "frenchLevel",
  "age",
  "language",
] as const;
export type WidgetConfigFilterBarOption = (typeof WIDGET_CONFIG_FILTER_BAR_OPTIONS)[number];

export const WIDGET_CONFIG_MAX_MANUAL_DISPOSITIFS = 100;

// Must match `USAGE_EVENTS` in the widget repository
export const WIDGET_EVENT_TYPES = [
  "view",
  "contentClick",
  "filterApply",
  "search",
  "pageChange",
  "thumbnailLanguage",
] as const;
export type WidgetEventType = (typeof WIDGET_EVENT_TYPES)[number];

// "traffic_detected" must match the action written by the widget repository
export const WIDGET_ACTIVITY_ACTIONS = [
  "creation",
  "disabled",
  "reactivated",
  "traffic_detected",
  "note",
] as const;
export type WidgetActivityAction = (typeof WIDGET_ACTIVITY_ACTIONS)[number];
