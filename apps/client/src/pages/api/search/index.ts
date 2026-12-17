import type { NextApiRequest, NextApiResponse } from "next";
import dbConnect from "~/lib/db";
import { isDegradedMode, setServiceUnavailable } from "~/lib/degradedMode";
import {
  buildQueryParams,
  computeSearchResults,
  DEFAULT_SEARCH_LIMIT,
  MAX_SEARCH_LIMIT,
  parsePaginationParam,
  type SearchResponse,
} from "~/lib/search-helpers";

const handler = async (
  req: NextApiRequest,
  res: NextApiResponse<SearchResponse | { message: string }>,
) => {
  if (req.method !== "GET") {
    return res.status(405).json({ message: "Method Not Allowed" });
  }
  if (isDegradedMode()) {
    setServiceUnavailable(res);
    return res.json({ message: "Service overloaded, try again later" });
  }

  try {
    const conn = await dbConnect();
    const queryParams = buildQueryParams(req.query);
    const { type, sort, locale } = req.query;
    const page = parsePaginationParam(req.query.page, 1);
    const limit = parsePaginationParam(req.query.limit, DEFAULT_SEARCH_LIMIT, MAX_SEARCH_LIMIT);

    const response = await computeSearchResults(conn, queryParams, {
      page,
      limit,
      locale: typeof locale === "string" ? locale : "fr",
      type: typeof type === "string" ? type : undefined,
      sort: typeof sort === "string" ? sort : undefined,
    });

    res.status(200).json(response);
  } catch (error: any) {
    res.status(500).json({ message: error.message || "Internal Server Error" });
  }
};

export default handler;
