import { describe, it, expect } from "vitest";
import { toLocationKey } from "@/lib/locations/normalize";

describe("toLocationKey", () => {
  it("produces basic case", () => {
    expect(toLocationKey("Srinagar", "IN")).toBe("srinagar-in");
  });

  it("handles accented characters", () => {
    expect(toLocationKey("Kraków", "PL")).toBe("krakow-pl");
  });

  it("handles multi-word names", () => {
    expect(toLocationKey("New York", "US")).toBe("new-york-us");
  });

  it("handles mixed case input", () => {
    expect(toLocationKey("TOKYO", "JP")).toBe("tokyo-jp");
  });

  it("handles names with special characters", () => {
    expect(toLocationKey("São Paulo", "BR")).toBe("sao-paulo-br");
  });

  it("normalizes multiple spaces to single hyphen", () => {
    expect(toLocationKey("Las  Vegas", "US")).toBe("las-vegas-us");
  });

  it("handles leading/trailing spaces", () => {
    expect(toLocationKey("  London  ", "GB")).toBe("london-gb");
  });

  it("uses the geocoding id when the name has no Latin characters", () => {
    expect(toLocationKey("東京", "JP", 42)).toBe("loc-42-jp");
  });

  it("falls back to a stable placeholder when no id is available", () => {
    expect(toLocationKey("東京", "JP")).toBe("unknown-jp");
  });
});
