import type {
  GetNeedResponse,
  NeedRequest,
  UpdatePositionsNeedResponse,
  UpdatePositionsRequest,
} from "@refugies-info/api-types";
import { cdnCacheTags } from "@refugies-info/api-types";
import { purgeCdn } from "@refugies-info/mongo";
import type * as express from "express";
import { Body, Controller, Delete, Get, Patch, Path, Post, Request, Route, Security } from "tsoa";
import { allowCdnCache, thenPurgeCdn } from "~/libs/cdnCache";
import { validateId } from "~/libs/validateId";
import type { Response, ResponseWithData } from "~/types/interface";
import {
  addView,
  deleteNeed,
  getNeeds,
  patchNeed,
  postNeeds,
  updatePositions,
} from "~/workflows/needs";

@Route("needs")
export class NeedController extends Controller {
  @Get("/")
  public async get(): ResponseWithData<GetNeedResponse[]> {
    allowCdnCache(this, [cdnCacheTags.themesAndNeeds]);
    return getNeeds();
  }

  @Security({
    jwt: ["admin"],
    fromSite: [],
  })
  @Post("/")
  public async post(@Body() body: NeedRequest): Response {
    return thenPurgeCdn(postNeeds(body), () =>
      purgeCdn({ cacheTags: [cdnCacheTags.themesAndNeeds, cdnCacheTags.contentLists] }),
    );
  }

  @Security({
    jwt: ["admin"],
    fromSite: [],
  })
  @Delete("{id}")
  public async delete(@Path() id: string): Response {
    validateId(id, "need");
    return thenPurgeCdn(deleteNeed(id), () =>
      purgeCdn({ cacheTags: [cdnCacheTags.themesAndNeeds, cdnCacheTags.contentLists] }),
    );
  }

  @Post("{id}/views")
  public async views(@Path() id: string): Response {
    validateId(id, "need");
    return addView(id);
  }

  @Security({
    jwt: ["expert"],
  })
  @Patch("{id}")
  public async patch(
    @Path() id: string,
    @Body() body: Partial<NeedRequest>,
    @Request() request: express.Request,
  ): Response {
    validateId(id, "need");
    return thenPurgeCdn(patchNeed(id, body, request.user), () =>
      purgeCdn({ cacheTags: [cdnCacheTags.themesAndNeeds, cdnCacheTags.contentLists] }),
    );
  }

  @Security({
    jwt: ["admin"],
    fromSite: [],
  })
  @Post("positions")
  public async positions(
    @Body() body: UpdatePositionsRequest,
  ): ResponseWithData<UpdatePositionsNeedResponse[]> {
    return thenPurgeCdn(updatePositions(body), () =>
      purgeCdn({ cacheTags: [cdnCacheTags.themesAndNeeds, cdnCacheTags.contentLists] }),
    );
  }
}
