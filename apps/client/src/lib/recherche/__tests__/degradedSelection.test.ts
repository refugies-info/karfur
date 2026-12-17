import { ContentType } from "@refugies-info/api-types";
import { ANEF_SECURITY_CODE_DEMARCHE_ID } from "components/Pages/dispositif/AnefSecurityCodeAlert/AnefSecurityCodeAlert";
import API from "utils/API";
import { getDegradedSelection, SELECTION_PAGE_SIZE } from "../degradedSelection";

jest.mock("utils/API", () => ({ __esModule: true, default: { getDispositifs: jest.fn() } }));

const dispositifs = Array.from({ length: 30 }, (_, i) => ({ _id: `id${i}` }));

describe("getDegradedSelection", () => {
  it("puts pinned contents first, paginates, and queries the list once", async () => {
    (API.getDispositifs as jest.Mock).mockResolvedValue([
      ...dispositifs,
      { _id: ANEF_SECURITY_CODE_DEMARCHE_ID },
    ]);

    const first = await getDegradedSelection(ContentType.DEMARCHE, "fr", 1);
    expect(first.results[0]._id).toBe(ANEF_SECURITY_CODE_DEMARCHE_ID);
    expect(first.results).toHaveLength(SELECTION_PAGE_SIZE);
    expect(first.pageCount).toBe(2);

    const last = await getDegradedSelection(ContentType.DEMARCHE, "fr", 99);
    expect(last.page).toBe(2);
    expect(last.results).toHaveLength(31 - SELECTION_PAGE_SIZE);
    expect(API.getDispositifs).toHaveBeenCalledTimes(1);
  });

  it("queries again after a failure", async () => {
    (API.getDispositifs as jest.Mock).mockRejectedValueOnce(new Error("down"));
    await expect(getDegradedSelection(ContentType.DISPOSITIF, "fr", 1)).rejects.toThrow("down");

    (API.getDispositifs as jest.Mock).mockResolvedValueOnce(dispositifs);
    await expect(getDegradedSelection(ContentType.DISPOSITIF, "fr", 1)).resolves.toMatchObject({
      page: 1,
    });
  });
});
