import { expect, test } from "vitest";
import { dicts, dirOf } from "@/lib/i18n";

test("both languages have the same non-empty keys", () => {
  expect(Object.keys(dicts.en)).toEqual(Object.keys(dicts.ar));
  for (const d of Object.values(dicts)) for (const v of Object.values(d)) expect(v).toBeTruthy();
});
test("direction", () => { expect(dirOf("ar")).toBe("rtl"); expect(dirOf("en")).toBe("ltr"); });
