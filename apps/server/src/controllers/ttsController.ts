import type { TtsRequest } from "@refugies-info/api-types";
import { Body, Controller, Post, Route, Security } from "tsoa";
import { ServiceUnavailableError } from "~/errors";
import { isDegradedMode } from "~/libs/degradedMode";
import { getTts } from "~/workflows/tts/getTts";

@Route("tts")
export class TtsController extends Controller {
  @Security({
    fromSite: [],
  })
  @Post("/")
  public async post(@Body() body: TtsRequest) {
    if (isDegradedMode())
      throw new ServiceUnavailableError("Text-to-speech disabled in degraded mode");
    return getTts(body);
  }
}
