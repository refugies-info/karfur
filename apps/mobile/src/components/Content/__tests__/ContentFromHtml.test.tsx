import { wrapWithProvidersAndRender } from "~/jest/wrapWithProvidersAndRender";
import { ContentFromHtml } from "../ContentFromHtml";

const renderHtml = (htmlContent: string) =>
  wrapWithProvidersAndRender({
    Component: ContentFromHtml,
    compProps: { htmlContent, windowWidth: 400 },
  });

describe("ContentFromHtml lists", () => {
  it("shows no bullet for the li that only wraps a nested list", () => {
    const { getAllByText, getByText } = renderHtml(
      '<ul><li value="1"><span>parent</span></li><li value="2"><ul><li value="1"><span>first child</span></li><li value="2"><span>second child</span></li></ul></li></ul>',
    );
    expect(getByText("second child")).toBeTruthy();
    expect(getAllByText("\u25CF")).toHaveLength(3);
  });

  it("keeps the bullet of an li that has its own text before a nested list", () => {
    const { getAllByText } = renderHtml("<ul><li>parent<ul><li>child</li></ul></li></ul>");
    expect(getAllByText("\u25CF")).toHaveLength(2);
  });
});
