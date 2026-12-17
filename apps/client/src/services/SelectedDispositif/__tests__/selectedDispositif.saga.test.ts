import { testSaga } from "redux-saga-test-plan";
import API from "~/utils/API";
import {
  LoadingStatusKey,
  setError,
  startLoading,
} from "../../LoadingStatus/loadingStatus.actions";
import { fetchSelectedDispositifActionCreator } from "../selectedDispositif.actions";
import { fetchSelectedDispositif } from "../selectedDispositif.saga";

jest.mock("logger");

const action = fetchSelectedDispositifActionCreator({ selectedDispositifId: "id", locale: "fr" });

// Shaped like an axios error: `response` is only set when the API answered.
const apiError = (status?: number) =>
  Object.assign(new Error("error"), status ? { response: { status } } : {});

const failWith = (error: Error) =>
  testSaga(fetchSelectedDispositif, action)
    .next()
    .put(startLoading(LoadingStatusKey.FETCH_SELECTED_DISPOSITIF))
    .next()
    .call(API.getDispositif, "id", "fr", { token: undefined })
    .throw(error);

describe("fetchSelectedDispositif", () => {
  it("leaves a missing content without error, so the page answers 404", () => {
    failWith(apiError(404)).isDone();
  });

  it.each([
    ["the API answers 5xx", apiError(502)],
    ["the API is unreachable", apiError()],
  ])("flags an error when %s, so the page answers 503", (_, error) => {
    failWith(error)
      .put(setError(LoadingStatusKey.FETCH_SELECTED_DISPOSITIF, "Error while fetching"))
      .next()
      .isDone();
  });
});
