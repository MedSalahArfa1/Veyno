import { describe, expect, it } from "vitest";
import { canDonateTo, COMPATIBLE_DONORS, compatibleDonorTypes, recipientsForDonor } from "@/lib/compatibility";
import { BLOOD_TYPES } from "@/lib/constants";

describe("blood type compatibility (mirror of the backend matrix)", () => {
  it("covers all 8 types", () => {
    expect(Object.keys(COMPATIBLE_DONORS).sort()).toEqual([...BLOOD_TYPES].sort());
  });

  it("O- is the universal donor and AB+ the universal recipient", () => {
    for (const t of BLOOD_TYPES) expect(canDonateTo("O-", t)).toBe(true);
    expect(compatibleDonorTypes("AB+").sort()).toEqual([...BLOOD_TYPES].sort());
  });

  it("rejects incompatible pairs", () => {
    expect(canDonateTo("A+", "O+")).toBe(false);
    expect(canDonateTo("B-", "A-")).toBe(false);
    expect(canDonateTo(null, "A+")).toBe(false);
  });

  it("computes which patients a donor can help", () => {
    expect(recipientsForDonor("O+").sort()).toEqual(["A+", "AB+", "B+", "O+"]);
    expect(recipientsForDonor("AB-").sort()).toEqual(["AB+", "AB-"]);
  });
});
