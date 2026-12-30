import type {
  GetThemeResponse,
  PatchThemeResponse,
  PostThemeResponse,
  ThemeRequest,
} from "@refugies-info/api-types";
import { cdnCacheTags } from "@refugies-info/api-types";
import { purgeCdn } from "@refugies-info/mongo";
import { Body, Controller, Delete, Get, Patch, Path, Post, Route, Security } from "tsoa";
import { allowCdnCache, thenPurgeCdn } from "~/libs/cdnCache";
import { validateId } from "~/libs/validateId";
import type { Response, ResponseWithData } from "~/types/interface";
import { deleteTheme } from "~/workflows/themes/deleteTheme";
import { getThemes } from "~/workflows/themes/getThemes";
import { patchTheme } from "~/workflows/themes/patchTheme";
import { postThemes } from "~/workflows/themes/postThemes";

@Route("themes")
export class ThemeController extends Controller {
  @Get("/")
  public async get(): ResponseWithData<GetThemeResponse[]> {
    allowCdnCache(this, [cdnCacheTags.themesAndNeeds]);
    return getThemes();
  }

  @Security({
    jwt: ["admin"],
    fromSite: [],
  })
  @Post("/")
  public async post(@Body() body: ThemeRequest): ResponseWithData<PostThemeResponse> {
    return thenPurgeCdn(postThemes(body), () =>
      purgeCdn({ cacheTags: [cdnCacheTags.themesAndNeeds, cdnCacheTags.contentLists] }),
    );
  }

  @Security({
    jwt: ["admin"],
    fromSite: [],
  })
  @Patch("{id}")
  public async patch(
    @Path() id: string,
    @Body() body: Partial<ThemeRequest>,
  ): ResponseWithData<PatchThemeResponse> {
    validateId(id, "theme");
    return thenPurgeCdn(patchTheme(id, body), () =>
      purgeCdn({ cacheTags: [cdnCacheTags.themesAndNeeds, cdnCacheTags.contentLists] }),
    );
  }

  @Security({
    jwt: ["admin"],
    fromSite: [],
  })
  @Delete("{id}")
  public async delete(@Path() id: string): Response {
    validateId(id, "theme");
    return thenPurgeCdn(deleteTheme(id), () =>
      purgeCdn({ cacheTags: [cdnCacheTags.themesAndNeeds, cdnCacheTags.contentLists] }),
    );
  }
}
