import { describe, expect, it } from "vitest";
import { serializeJsonLd } from "../schema";

describe("serializeJsonLd", () => {
  it("escapes script-closing characters without changing JSON data", () => {
    const name = "Meal </script><script>alert(1)</script>";
    const serialized = serializeJsonLd({ name });

    expect(serialized).not.toContain("</script");
    expect(JSON.parse(serialized)).toEqual({ name });
  });
});
