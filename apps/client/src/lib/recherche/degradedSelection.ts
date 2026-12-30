import type { ContentType, SimpleDispositif } from "@refugies-info/api-types";
import {
  ANEF_SECURITY_CODE_DEMARCHE_ID,
  ANEF_SECURITY_CODE_DEMARCHE_IDS,
} from "~/components/Pages/dispositif/AnefSecurityCodeAlert/AnefSecurityCodeAlert";
import API from "~/utils/API";

export const SELECTION_PAGE_SIZE = 24;
const PINNED_IDS = [ANEF_SECURITY_CODE_DEMARCHE_ID, ...ANEF_SECURITY_CODE_DEMARCHE_IDS];

const lists = new Map<string, Promise<SimpleDispositif[]>>();

// The public list is cached by the CDN and kept per instance, so browsing never queries the database.
const getList = (type: ContentType | undefined, locale: string) => {
  const key = `${type}-${locale}`;
  let list = lists.get(key);
  if (!list) {
    list = API.getDispositifs({ type, locale, sort: "nbVues" }).then((dispositifs) => [
      ...PINNED_IDS.flatMap((id) => dispositifs.filter((d) => d._id.toString() === id)),
      ...dispositifs.filter((d) => !PINNED_IDS.includes(d._id.toString())),
    ]);
    list.catch(() => lists.delete(key));
    lists.set(key, list);
  }
  return list;
};

export const getDegradedSelection = async (
  type: ContentType | undefined,
  locale: string,
  requestedPage: number,
) => {
  const list = await getList(type, locale);
  const pageCount = Math.max(1, Math.ceil(list.length / SELECTION_PAGE_SIZE));
  const page = Math.min(Math.max(1, requestedPage || 1), pageCount);
  return {
    results: list.slice((page - 1) * SELECTION_PAGE_SIZE, page * SELECTION_PAGE_SIZE),
    page,
    pageCount,
  };
};
