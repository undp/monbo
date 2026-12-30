import { describe, expect, it } from "vitest";
import type { UploadField } from "@/interfaces/UploadField";
import { makeAdminUploadFields, makeCustomField } from "@/test/factories";
import { canDelete, editableParts, endDateAddLock, fieldLocks, moveField } from "./fieldRules";

const defaults = makeAdminUploadFields().fields;
const field = (id: string) => defaults.find((f) => f.id === id) as UploadField;
const PRODUCTION_FIELDS = ["productionDate", "productionDateEnd", "production", "cropType"];

describe("fieldLocks", () => {
  it("locks the EUDR minimum in the built-in report, with the EUDR reason", () => {
    for (const id of ["productionDate", "production", "cropType"]) {
      const locks = fieldLocks(field(id), true, defaults, true);
      expect([locks.enabled, locks.required, locks.inReport]).toEqual([
        "admin:fields:locks:eudrMinimum",
        "admin:fields:locks:eudrMinimum",
        "admin:fields:locks:eudrMinimum",
      ]);
      expect(locks.edit).toBe("admin:fields:locks:fixedName");
    }
    const end = fieldLocks(field("productionDateEnd"), true, defaults, true);
    expect([end.enabled, end.required, end.inReport]).toEqual([null, null, null]);
    expect(fieldLocks(field("association"), true, defaults, true).enabled).toBeNull();
  });

  it("leaves the same fields free in another report", () => {
    for (const id of ["productionDate", "production", "cropType"]) {
      const locks = fieldLocks(field(id), true, defaults, false);
      expect([locks.enabled, locks.required, locks.inReport]).toEqual([null, null, null]);
    }
  });

  it("locks every switch and the edit of a core field, with the core reason", () => {
    const locks = fieldLocks(field("producer"), true, defaults, false);
    for (const key of ["enabled", "required", "inReport", "edit"] as const) {
      expect(locks[key]).toBe("admin:fields:locks:core");
    }
    expect(locks.move).toBeNull();
  });

  it("locks required and report of a disabled field, not its enable switch", () => {
    const locks = fieldLocks({ ...field("association"), enabled: false }, true, defaults, false);
    expect(locks.required).toBe("admin:fields:locks:enableFirst");
    expect(locks.inReport).toBe("admin:fields:locks:enableFirst");
    expect(locks.enabled).toBeNull();
  });

  it("leaves an enabled builtin and a custom field free", () => {
    expect(fieldLocks(field("association"), true, defaults, false)).toEqual({
      enabled: null,
      required: null,
      inReport: null,
      edit: null,
      delete: null,
      move: null,
    });
    expect(fieldLocks(makeCustomField(), true, defaults, false).edit).toBeNull();
  });

  it("turns the delete off only when the file can't be written", () => {
    expect(fieldLocks(makeCustomField(), true, defaults, false).delete).toBeNull();
    for (const f of [field("producer"), field("association"), makeCustomField()]) {
      expect(fieldLocks(f, false, defaults, false).delete).toBe("admin:fields:locks:file");
    }
  });

  it("locks the name of the production fields", () => {
    for (const id of PRODUCTION_FIELDS) {
      const locks = fieldLocks(field(id), true, defaults, false);
      expect(locks.edit).toBe("admin:fields:locks:fixedName");
      expect([locks.enabled, locks.required, locks.inReport]).toEqual([null, null, null]);
    }
  });

  it("locks the end date's enable switch while the start date is off", () => {
    const startOff = defaults.map((f) => (f.id === "productionDate" ? { ...f, enabled: false } : f));
    expect(fieldLocks(field("productionDateEnd"), true, startOff, false).enabled).toBe(
      "admin:fields:locks:startDateFirst"
    );
    expect(fieldLocks(field("productionDateEnd"), true, defaults, false).enabled).toBeNull();
    expect(fieldLocks(field("production"), true, startOff, false).enabled).toBeNull();
  });

  it("locks the end date's required switch while the start date is optional", () => {
    const startOptional = defaults.map((f) =>
      f.id === "productionDate" ? { ...f, required: false } : f
    );
    expect(fieldLocks(field("productionDateEnd"), true, startOptional, false).required).toBe(
      "admin:fields:locks:startDateRequired"
    );
    expect(fieldLocks(field("productionDateEnd"), true, defaults, false).required).toBeNull();
  });

  it("locks the start date's required switch while the end date is required", () => {
    const endRequired = defaults.map((f) =>
      f.id === "productionDateEnd" ? { ...f, required: true } : f
    );
    expect(fieldLocks(field("productionDate"), true, endRequired, false).required).toBe(
      "admin:fields:locks:endDateRequired"
    );
    expect(fieldLocks(field("productionDate"), true, defaults, false).required).toBeNull();
    expect(fieldLocks(field("production"), true, endRequired, false).required).toBeNull();
  });

  it("treats documents as a core field", () => {
    expect(fieldLocks(field("documents"), true, defaults, false).edit).toBe("admin:fields:locks:core");
  });

  it("locks everything, the move included, when the file can't be written", () => {
    const locks = fieldLocks(makeCustomField(), false, defaults, false);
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

  it("offers nothing for the production fields, documents and core fields", () => {
    for (const id of ["cropType", ...PRODUCTION_FIELDS, "documents", "producer"]) {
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

describe("canDelete", () => {
  it("deletes a custom field and a suggested one in any report", () => {
    for (const builtinReport of [true, false]) {
      expect(canDelete(makeCustomField(), builtinReport)).toBe(true);
      expect(canDelete(field("region"), builtinReport)).toBe(true);
    }
  });

  it("keeps the EUDR minimum in the built-in report and frees it elsewhere", () => {
    for (const id of ["productionDate", "production", "cropType"]) {
      expect(canDelete(field(id), true)).toBe(false);
    }
    expect(canDelete(field("cropType"), false)).toBe(true);
    expect(canDelete(field("productionDateEnd"), true)).toBe(true);
  });

  it("never deletes a core field", () => {
    for (const f of defaults.filter((d) => d.kind === "core")) {
      expect(canDelete(f, true)).toBe(false);
      expect(canDelete(f, false)).toBe(false);
    }
  });
});

describe("endDateAddLock", () => {
  it("waits for an active production date", () => {
    const lock = "admin:fields:add:endNeedsStart";
    expect(endDateAddLock(defaults.filter((f) => f.id !== "productionDate"))).toBe(lock);
    expect(
      endDateAddLock(defaults.map((f) => (f.id === "productionDate" ? { ...f, enabled: false } : f)))
    ).toBe(lock);
    expect(endDateAddLock(defaults)).toBeNull();
  });
});
