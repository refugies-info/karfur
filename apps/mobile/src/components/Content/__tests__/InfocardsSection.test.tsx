import { selectedContent } from "~/jest/__fixtures__/selectedContent";
import { wrapWithProvidersAndRender } from "~/jest/wrapWithProvidersAndRender";
import { InfocardsSection } from "../InfocardsSection";

const renderWithPublicStatus = (publicStatus: typeof selectedContent.metadatas.publicStatus) =>
  wrapWithProvidersAndRender({
    Component: InfocardsSection,
    compProps: {
      content: { ...selectedContent, metadatas: { ...selectedContent.metadatas, publicStatus } },
      color: "#000",
    },
  });

describe("InfocardsSection publicStatus", () => {
  it.each([[null], [[]]])("hides the status line when publicStatus is %p", (publicStatus) => {
    const { queryByText } = renderWithPublicStatus(publicStatus);
    expect(queryByText(/status_french|Citoyens français/)).toBeNull();
    expect(queryByText(/Infocards\.publicStatus|^Public$/)).toBeNull();
  });

  it("shows the status line when publicStatus is filled", () => {
    const { queryByText } = renderWithPublicStatus(["refugie"]);
    expect(queryByText(/Infocards\.publicStatus|^Public$/)).not.toBeNull();
  });
});
