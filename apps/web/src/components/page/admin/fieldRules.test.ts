import { describe, expect, it } from "vitest";
import type { UploadField } from "@/interfaces/UploadField";
import { makeAdminUploadFields, makeCustomField } from "@/test/factories";
import { editableParts, fieldLocks, moveField } from "./fieldRules";

const field = (id: string) =>
  makeAdminUploadFields().fields.find((f) => f.id === id) as UploadField;

describe("fieldLocks", () => {
  it("locks every switch and the edit of a core field, with the core reason", () => {
    const locks = fieldLocks(field("producer"), true);
    for (const key of ["enabled", "required", "inReport", "edit"] as const) {
      expect(locks[key]).toBe("admin:fields:locks:core");
    }
    expect(locks.move).toBeNull();
  });

  it("locks required and report of a disabled field, not its enable switch", () => {
    const locks = fieldLocks({ ...field("association"), enabled: false }, true);
    expect(locks.required).toBe("admin:fields:locks:enableFirst");
    expect(locks.inReport).toBe("admin:fields:locks:enableFirst");
    expect(locks.enabled).toBeNull();
  });

  it("leaves an enabled builtin and a custom field free", () => {
    expect(fieldLocks(field("association"), true)).toEqual({
      enabled: null,
      required: null,
      inReport: null,
      edit: null,
      delete: null,
      move: null,
    });
    expect(fieldLocks(makeCustomField(), true).edit).toBeNull();
  });

  it("turns the delete off only when the file can't be written", () => {
    expect(fieldLocks(makeCustomField(), true).delete).toBeNull();
    for (const f of [field("producer"), field("association"), makeCustomField()]) {
      expect(fieldLocks(f, false).delete).toBe("admin:fields:locks:file");
    }
  });

  it("doesn't offer to edit documents", () => {
    expect(fieldLocks(field("documents"), true).edit).toBe("admin:fields:locks:documents");
  });

  it("locks everything, the move included, when the file can't be written", () => {
    const locks = fieldLocks(makeCustomField(), false);
    expect(Object.values(locks).every((lock) => lock === "admin:fields:locks:file")).toBe(true);
  });
});

describe("editableParts", () => {
  it("offers label, example and the type to see on a custom field", () => {
    expect(editableParts(makeCustomField())).toEqual({ label: true, example: true, type: true });
  });

  it("offers only the label of region and association", () => {
    for (const id of ["region", "association"]) {
      expect(editableParts(field(id))).toEqual({ label: true, example: false, type: false });
    }
  });

  it("offers nothing for documents and core fields", () => {
    for (const id of ["documents", "producer"]) {
      expect(editableParts(field(id))).toEqual({ label: false, example: false, type: false });
    }
  });
});

describe("moveField", () => {
  const ids = ["a", "b", "c"];

  it("swaps a field with its neighbour", () => {
    expect(moveField(ids, 1, -1)).toEqual(["b", "a", "c"]);
    expect(moveField(ids, 1, 1)).toEqual(["a", "c", "b"]);
  });

  it("leaves the order unchanged at the ends, without touching the input", () => {
    expect(moveField(ids, 0, -1)).toEqual(ids);
    expect(moveField(ids, 2, 1)).toEqual(ids);
    expect(moveField(ids, 1, -1)).not.toBe(ids);
    expect(ids).toEqual(["a", "b", "c"]);
  });
});
