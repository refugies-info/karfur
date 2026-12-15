import type {
  GetActiveStructuresResponse,
  GetAllStructuresResponse,
  GetStructureResponse,
  GetStructureStatisticsRequest,
  GetStructureStatisticsResponse,
  PatchStructureRequest,
  PatchStructureRolesRequest,
  PostStructureRequest,
} from "@refugies-info/api-types";
import { cdnCacheTags } from "@refugies-info/api-types";
import { purgeCdn } from "@refugies-info/mongo";
import type { Request as ExRequest } from "express";
import {
  Body,
  Controller,
  Get,
  Patch,
  Path,
  Post,
  Queries,
  Query,
  Request,
  Route,
  Security,
} from "tsoa";
import { thenPurgeCdn } from "~/libs/cdnCache";
import { validateId } from "~/libs/validateId";
import type { IRequest, Response, ResponseWithData } from "~/types/interface";
import { createStructure } from "~/workflows/structure/createStructure";
import { getActiveStructures } from "~/workflows/structure/getActiveStructures";
import { getAllStructures } from "~/workflows/structure/getAllStructures";
import { getStatistics } from "~/workflows/structure/getStatistics";
import { getStructureById } from "~/workflows/structure/getStructureById";
import { modifyUserMembershipInStructure } from "~/workflows/structure/modifyUserRoleInStructure";
import { updateStructure } from "~/workflows/structure/updateStructure";

@Route("structures")
export class StructureController extends Controller {
  @Security({
    jwt: ["admin"],
    fromSite: [],
  })
  @Post("/")
  public async createStructure(
    @Body() body: PostStructureRequest,
    @Request() request: IRequest,
  ): Response {
    return createStructure(body, request.userId);
  }

  @Security({
    jwt: [],
  })
  @Get("/all")
  public async getAll(): ResponseWithData<GetAllStructuresResponse[]> {
    return getAllStructures();
  }

  @Get("/getActiveStructures")
  public async getStructures(): ResponseWithData<GetActiveStructuresResponse[]> {
    return getActiveStructures();
  }

  @Get("/statistics")
  public async getStructuresStatistics(
    @Queries() query: GetStructureStatisticsRequest,
  ): ResponseWithData<GetStructureStatisticsResponse> {
    return getStatistics(query);
  }

  @Security({
    jwt: ["optional"],
  })
  @Get("{id}")
  public async getStructure(
    @Path() id: string,
    @Query() locale: string,
    @Request() request: ExRequest,
  ): ResponseWithData<GetStructureResponse> {
    validateId(id, "structure");
    return getStructureById(id, locale, request.user);
  }

  @Security({
    jwt: [],
    fromSite: [],
  })
  @Patch("{id}")
  public async updateStructure(
    @Path() id: string,
    @Body() body: PatchStructureRequest,
    @Request() request: ExRequest,
  ): Response {
    validateId(id, "structure");
    return thenPurgeCdn(updateStructure(id, body, request.user), () =>
      purgeCdn({ cacheTags: [cdnCacheTags.structure(id), cdnCacheTags.contentLists] }),
    );
  }

  @Security({
    jwt: [],
    fromSite: [],
  })
  @Patch("{id}/members")
  public async updateMembers(
    @Path() id: string,
    @Body() body: PatchStructureRolesRequest,
    @Request() request: ExRequest,
  ): Response {
    validateId(id, "structure");
    return modifyUserMembershipInStructure(id, body, request.user);
  }
}
