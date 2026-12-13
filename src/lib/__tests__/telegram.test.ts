import { describe, expect, it } from "vitest";
import { getTodayDateString } from "../services/daily-logs";
import {
  getMemberLocalClock,
  isTimeWindowDue,
} from "../telegram/scheduler-jobs";

describe("scheduler time helpers", () => {
  it("matches time windows within 5 minutes of target", () => {
    expect(isTimeWindowDue("07:00", "07:00")).toBe(true);
    expect(isTimeWindowDue("07:04", "07:00")).toBe(true);
    expect(isTimeWindowDue("07:05", "07:00")).toBe(false);
    expect(isTimeWindowDue("06:59", "07:00")).toBe(false);
  });

  it("computes local date and clock in America/Sao_Paulo", () => {
    // 2026-12-14 01:30 UTC is 2026-12-13 22:30 in Sao Paulo (-03:00, Sunday)
    const utcDate = new Date("2026-12-14T01:30:00Z");
    const clock = getMemberLocalClock("America/Sao_Paulo", utcDate);

    expect(clock.dateStr).toBe("2026-12-13");
    expect(clock.hhmm).toBe("22:30");
    expect(clock.weekdayNumber).toBe(0);
    expect(getTodayDateString("America/Sao_Paulo", utcDate)).toBe("2026-12-13");
  });
});
