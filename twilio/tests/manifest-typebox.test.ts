import { describe, expect, test } from "bun:test";
import { Type } from "typebox";
import { Value } from "typebox/value";
import { manifest } from "../src/manifest";

describe("manifest schemas", () => {
  test("package settings are a typebox 1.x object schema", () => {
    expect(Type.IsObject(manifest.settings)).toBe(true);
  });

  test("every tool input is a typebox 1.x object or union schema", () => {
    for (const [name, tool] of Object.entries(manifest.tools ?? {})) {
      expect({
        tool: name,
        recognised: Type.IsObject(tool.input) || Type.IsUnion(tool.input),
      }).toEqual({ tool: name, recognised: true });
    }
  });

  test("implementation settings are typebox 1.x object schemas", () => {
    for (const implementation of manifest.implements ?? []) {
      expect({
        contract: implementation.contract,
        recognised: Type.IsObject(implementation.settings),
      }).toEqual({ contract: implementation.contract, recognised: true });
    }
  });

  test("Value.Default runs against the settings schema", () => {
    expect(Value.Default(manifest.settings, {})).toEqual({});
  });
});
