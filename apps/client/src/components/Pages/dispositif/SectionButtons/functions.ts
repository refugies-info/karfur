import type { InfoSection } from "@refugies-info/api-types";
import { getReadableText, getSectionReadableText } from "~/lib/getReadableText";

/** A function is called when the reading starts, to read what is displayed then. */
export type ReadableContent = InfoSection | string | (() => string);

export const getPlayIcon = (isPlaying: boolean, isOpen: boolean) => {
  if (!isPlaying && !isOpen) return "ri-play-circle-line";
  return isPlaying ? "ri-pause-circle-fill" : "ri-play-circle-fill";
};

export const getTextToRead = (content: ReadableContent): string => {
  if (typeof content === "function") return content();
  if (typeof content === "string") return getReadableText(content);
  return getSectionReadableText(content);
};
