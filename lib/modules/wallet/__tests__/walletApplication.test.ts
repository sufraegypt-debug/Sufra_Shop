import { describe, it, expect } from "vitest";
import {
  parseEgyptianNationalId,
  computeBalance,
  canDebit,
} from "../walletService";

describe("parseEgyptianNationalId", () => {
  it("parses a valid 2000s national ID into dateOfBirth and governorateCode", () => {
    const result = parseEgyptianNationalId("30205140201234");
    expect(result.valid).toBe(true);
    if (result.valid) {
      expect(result.dateOfBirth.toISOString()).toBe("2002-05-14T00:00:00.000Z");
      expect(result.governorateCode).toBe("02");
    }
  });

  it("strips spaces and dashes before validating", () => {
    const result = parseEgyptianNationalId("295 1123-01-01234");
    expect(result.valid).toBe(true);
    if (result.valid) {
      expect(result.dateOfBirth.toISOString()).toBe("1995-11-23T00:00:00.000Z");
      expect(result.governorateCode).toBe("01");
    }
  });

  it("rejects 13-digit and 15-digit inputs with LENGTH", () => {
    expect(parseEgyptianNationalId("3020514020123")).toEqual({
      valid: false,
      reason: "LENGTH",
    });
    expect(parseEgyptianNationalId("302051402012345")).toEqual({
      valid: false,
      reason: "LENGTH",
    });
  });

  it("rejects leading digit 1 or 4 with CENTURY", () => {
    expect(parseEgyptianNationalId("10205140201234")).toEqual({
      valid: false,
      reason: "CENTURY",
    });
    expect(parseEgyptianNationalId("40205140201234")).toEqual({
      valid: false,
      reason: "CENTURY",
    });
  });

  it("rejects invalid month/day such as 990231 with DATE", () => {
    expect(parseEgyptianNationalId("29999310101234")).toEqual({
      valid: false,
      reason: "DATE",
    });
    expect(parseEgyptianNationalId("30202300101234")).toEqual({
      valid: false,
      reason: "DATE",
    });
  });

  it("rejects invalid governorate code 99 with GOVERNORATE", () => {
    expect(parseEgyptianNationalId("30205149901234")).toEqual({
      valid: false,
      reason: "GOVERNORATE",
    });
  });
});

describe("computeBalance", () => {
  it("returns 0 for an empty transaction list", () => {
    expect(computeBalance([])).toBe(0);
  });

  it("computes COMPLETED credits minus debits and ignores PENDING/FAILED rows", () => {
    const balance = computeBalance([
      { amount: 500, direction: "CREDIT", status: "COMPLETED" },
      { amount: 150.25, direction: "DEBIT", status: "COMPLETED" },
      { amount: 1000, direction: "CREDIT", status: "PENDING" },
      { amount: 200, direction: "CREDIT", status: "FAILED" },
      { amount: 50, direction: "DEBIT", status: "FAILED" },
    ]);
    expect(balance).toBe(349.75);
  });

  it("clamps at 0 when debits exceed credits", () => {
    const balance = computeBalance([
      { amount: 100, direction: "CREDIT", status: "COMPLETED" },
      { amount: 250, direction: "DEBIT", status: "COMPLETED" },
    ]);
    expect(balance).toBe(0);
  });
});

describe("canDebit", () => {
  it("returns true only when balance >= amount and amount > 0", () => {
    expect(canDebit(100, 100)).toBe(true);
    expect(canDebit(100, 50)).toBe(true);
    expect(canDebit(100, 100.01)).toBe(false);
    expect(canDebit(100, 0)).toBe(false);
    expect(canDebit(100, -10)).toBe(false);
  });
});
