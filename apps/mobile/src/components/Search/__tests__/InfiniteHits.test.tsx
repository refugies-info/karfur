import { useInfiniteHits, useInstantSearch } from "react-instantsearch-core";
import { wrapWithProvidersAndRender } from "../../../jest/wrapWithProvidersAndRender";
import InfiniteHits from "../InfiniteHits";

jest.mock("../../../hooks/useTranslationWithRTL", () => ({
  useTranslationWithRTL: jest.fn().mockReturnValue({
    isRTL: false,
    t: jest.fn().mockImplementation((key) => key),
  }),
}));

jest.mock("react-instantsearch-core", () => ({
  useInfiniteHits: jest.fn(),
  useInstantSearch: jest.fn(),
}));

const showMore = jest.fn();
const hiddenHit = { objectID: "hidden-by-profile", typeContenu: "dispositif" };

const renderHits = ({ hits = [] as object[], isLastPage = true, status = "idle" }) => {
  (useInfiniteHits as jest.Mock).mockReturnValue({ hits, isLastPage, showMore });
  (useInstantSearch as jest.Mock).mockReturnValue({ status });
  return wrapWithProvidersAndRender({
    Component: InfiniteHits,
    compProps: { navigation: {}, selectedLanguage: "fr", nbContents: {} },
  });
};

describe("InfiniteHits without any visible hit", () => {
  beforeEach(() => jest.clearAllMocks());

  it.each(["loading", "stalled"])("shows a loader while the search is %s", (status) => {
    const screen = renderHits({ status });
    expect(screen.getByTestId("search-loader")).toBeTruthy();
    expect(screen.queryByText("search_screen.no_result")).toBeNull();
  });

  it("loads the next page while the profile hides all the loaded hits", () => {
    const screen = renderHits({ hits: [hiddenHit], isLastPage: false });
    expect(screen.getByTestId("search-loader")).toBeTruthy();
    expect(showMore).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["every page is hidden by the profile", [hiddenHit]],
    ["the search has no hit at all", []],
  ])("shows the empty message when %s", (_, hits) => {
    const screen = renderHits({ hits });
    expect(screen.getByText("search_screen.no_result")).toBeTruthy();
    expect(screen.getByText("search_screen.try_new_search")).toBeTruthy();
    expect(showMore).not.toHaveBeenCalled();
  });

  it("does not retry for ever after an error", () => {
    const screen = renderHits({ hits: [hiddenHit], isLastPage: false, status: "error" });
    expect(screen.queryByTestId("search-loader")).toBeNull();
    expect(showMore).not.toHaveBeenCalled();
  });
});
