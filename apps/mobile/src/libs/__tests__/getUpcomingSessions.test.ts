import { getUpcomingSessions } from "../content";

const session = (startDate: string) => ({
  startDate: new Date(startDate),
  endDate: new Date("2027-12-31"),
});

describe("getUpcomingSessions", () => {
  const now = new Date("2026-12-11T15:00:00");

  it("should return nothing when there are no sessions", () => {
    expect(getUpcomingSessions(null, now)).toEqual([]);
    expect(getUpcomingSessions({ items: null }, now)).toEqual([]);
  });

  it("should drop past sessions, keep today's, and sort by start date", () => {
    const sessions = {
      items: [session("2027-03-01"), session("2026-12-10"), session("2026-12-11T08:00:00")],
    };
    expect(getUpcomingSessions(sessions, now).map((s) => s.startDate)).toEqual([
      new Date("2026-12-11T08:00:00"),
      new Date("2027-03-01"),
    ]);
  });

  it("should return nothing when entries and exits are permanent", () => {
    expect(
      getUpcomingSessions({ modalitesEntreesSorties: 1, items: [session("2027-03-01")] }, now),
    ).toEqual([]);
  });
});
