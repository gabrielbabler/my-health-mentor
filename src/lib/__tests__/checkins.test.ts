import { describe, expect, it } from "vitest";
import { computeWeightTrends } from "../services/checkins";

describe("computeWeightTrends", () => {
  it("handles empty history", () => {
    expect(computeWeightTrends([])).toEqual({
      latestWeightKg: null,
      previousDeltaKg: null,
      fourWeekAvgKg: null,
      baselineDeltaKg: null,
    });
  });

  it("computes latest, weekly delta, 4-week average, and baseline delta", () => {
    const trends = computeWeightTrends([
      { fastingWeightKg: 80.0 },
      { fastingWeightKg: 80.6 },
      { fastingWeightKg: 81.0 },
      { fastingWeightKg: 81.6 },
      { fastingWeightKg: 82.5 },
    ]);

    expect(trends).toEqual({
      latestWeightKg: 80.0,
      previousDeltaKg: -0.6,
      fourWeekAvgKg: 80.8,
      baselineDeltaKg: -2.5,
    });
  });
});
