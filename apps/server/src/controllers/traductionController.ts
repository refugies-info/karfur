import type {
  DeleteTranslationsRequest,
  GetDefaultTraductionResponse,
  GetProgressionRequest,
  GetProgressionResponse,
  GetTraductionsForReviewResponse,
  Languages,
  PublishTranslationRequest,
  SaveTranslationRequest,
  SaveTranslationResponse,
  SendFeedbackRequest,
  TranslateRequest,
  TranslationStatisticsRequest,
  TranslationStatisticsResponse,
} from "@refugies-info/api-types";
import { purgeContentFromCdn } from "@refugies-info/mongo";
import {
  Body,
  Controller,
  Delete,
  Get,
  Post,
  Queries,
  Query,
  Request,
  Route,
  Security,
} from "tsoa";
import { thenPurgeCdn } from "~/libs/cdnCache";
import logger from "~/logger";
import type { IRequest, Response, ResponseWithData } from "~/types/interface";
import {
  deleteTranslations,
  getDefaultTraduction,
  getProgression,
  getTraductionsForReview,
  getTranslationStatistics,
  publishTranslation,
  saveTranslation,
  sendFeedback,
  translate,
} from "~/workflows";

@Route("traduction")
export class TranslationController extends Controller {
  @Post("/")
  @Security("jwt")
  public saveTranslation(
    @Body() body: SaveTranslationRequest,
    @Request() request: IRequest,
  ): ResponseWithData<SaveTranslationResponse> {
    return saveTranslation(body, request.user).then((translation) => ({
      text: "success",
      data: {
        translation: {
          ...translation,
          dispositifId: translation.dispositifId.toString(),
          userId: translation.userId.toString(),
        },
      },
    })) as any;
  }

  /**
   * Get the default FR translation for a Dispositif
   *
   * Used by translation page
   */
  @Get("/")
  @Security("jwt")
  public getDefaultTraduction(
    @Query() dispositif: string,
  ): ResponseWithData<GetDefaultTraductionResponse> {
    return getDefaultTraduction(dispositif).then((translation) => ({
      text: "success",
      data: { translation },
    })) as any;
  }

  @Delete("/")
  @Security({ jwt: ["admin"] })
  public deleteTraductions(@Queries() queries: DeleteTranslationsRequest): Response {
    return deleteTranslations(queries.dispositifId, queries.locale).then(() => ({
      text: "success",
    }));
  }

  @Get("/for_review")
  @Security("jwt")
  public getTraductionsForReview(
    @Query() dispositif: string,
    @Query() language: string,
    @Request() request: IRequest,
  ): ResponseWithData<GetTraductionsForReviewResponse> {
    return getTraductionsForReview(dispositif, language as Languages, request.user).then(
      (traductions) => ({
        text: "success",
        data: traductions,
      }),
    );
  }

  /**
   * Get an automatic translation proposal
   */
  @Security({
    jwt: [], // ["trad", "tradExpert"],
    fromSite: [],
  })
  @Post("/translate")
  public translate(@Body() body: TranslateRequest): ResponseWithData<string> {
    return translate(body.q, body.language).then((translation) => ({
      text: "success",
      data: translation,
    }));
  }

  @Security("jwt")
  @Get("/get_progression")
  public getProgression(
    @Request() req: IRequest,
    @Queries() queries?: GetProgressionRequest,
  ): ResponseWithData<GetProgressionResponse> {
    logger.info("[get_progression] received");
    return getProgression((queries.userId || req.user._id).toString(), !!queries.onlyTotal).then(
      (progression) => ({
        text: "success",
        data: progression,
      }),
    );
  }

  @Get("/statistics")
  public getStatistics(
    @Queries() queries: TranslationStatisticsRequest,
  ): ResponseWithData<TranslationStatisticsResponse> {
    return getTranslationStatistics(queries).then((statistics) => ({
      text: "success",
      data: statistics,
    }));
  }

  @Post("/publish")
  @Security({
    jwt: ["expert"],
    fromSite: [],
  })
  public publishTranslation(
    @Body() body: PublishTranslationRequest,
    @Request() request: IRequest,
  ): Response {
    return thenPurgeCdn(publishTranslation(body, request.user), () =>
      purgeContentFromCdn(body.dispositifId),
    ).then(() => ({ text: "success" }));
  }

  @Post("/feedback")
  @Security({
    jwt: ["expert"],
    fromSite: [],
  })
  public sendFeedback(@Body() body: SendFeedbackRequest, @Request() request: IRequest): Response {
    return sendFeedback(body, request.user).then(() => ({ text: "success" }));
  }
}
