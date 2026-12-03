import type { UpdateIndexResponse } from "@refugies-info/api-types";
import { Controller, Post, Route, Security } from "tsoa";

import type { ResponseWithData } from "~/types/interface";
import { updateIndex } from "~/workflows/search/updateIndex";

@Route("search")
export class SearchController extends Controller {
  @Security({
    fromCron: [],
  })
  @Post("/update-index")
  public async updateSearchIndex(): ResponseWithData<UpdateIndexResponse> {
    return updateIndex();
  }
}
