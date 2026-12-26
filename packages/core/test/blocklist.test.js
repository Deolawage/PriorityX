//PriorityX Core - Blocklist Tests
import {
  addDomain,
  hasDomain,
  removeDomain
} from "@priorityx/core";

function expectFailure(result, code) {
  expect(result.ok).toBe(false);
  expect(result.error.code).toBe(code);
  expect(typeof result.error.message).toBe("string");
  expect(result.error.message.length).toBeGreaterThan(0);
  expect(result.error).not.toHaveProperty("domain");
  expect(result.error).not.toHaveProperty("blocklist");
}

describe("addDomain", () => {
  test("adds to an empty blocklist", () => {
    expect(addDomain([], "example.com")).toEqual({
      ok: true,
      value: {
        blocklist: ["example.com"],
        status: "added"
      }
    });
  });

  test("adds to a populated blocklist", () => {
    expect(addDomain(["reddit.com"], "example.com")).toEqual({
      ok: true,
      value: {
        blocklist: ["reddit.com", "example.com"],
        status: "added"
      }
    });
  });

  test("returns already_exists without mutating", () => {
    const blocklist = ["example.com", "reddit.com"];
    const original = [...blocklist];
    const result = addDomain(blocklist, "example.com");

    expect(result).toEqual({
      ok: true,
      value: {
        blocklist,
        status: "already_exists"
      }
    });
    expect(result.value.blocklist).toBe(blocklist);
    expect(blocklist).toEqual(original);
  });

  test.each([
    ["Example.com", "BLOCKLIST_DOMAIN_NOT_CANONICAL"],
    ["example.com.", "BLOCKLIST_DOMAIN_NOT_CANONICAL"],
    ["BÜCHER.de", "BLOCKLIST_DOMAIN_NOT_CANONICAL"],
    ["https://example.com", "BLOCKLIST_INVALID_DOMAIN"],
    ["127.0.0.1", "BLOCKLIST_INVALID_DOMAIN"],
    ["*.example.com", "BLOCKLIST_INVALID_DOMAIN"],
    ["example[0-9].com", "BLOCKLIST_INVALID_DOMAIN"]
  ])("rejects invalid domain %s", (domain, code) => {
    expectFailure(addDomain([], domain), code);
  });

  test.each([
    null,
    undefined,
    42,
    {},
    []
  ])("rejects invalid domain type %#", (domain) => {
    expectFailure(addDomain([], domain), "BLOCKLIST_INVALID_DOMAIN");
  });

  test.each([
    null,
    undefined,
    {},
    "example.com",
    42
  ])("rejects invalid blocklist type %#", (blocklist) => {
    expectFailure(addDomain(blocklist, "example.com"), "BLOCKLIST_NOT_ARRAY");
  });

  test("rejects a blocklist containing an invalid entry", () => {
    expectFailure(
      addDomain(["example.com", "https://reddit.com"], "facebook.com"),
      "BLOCKLIST_INVALID_DOMAIN"
    );
  });

  test("rejects a blocklist containing a non-canonical entry", () => {
    expectFailure(
      addDomain(["example.com", "Example.com"], "facebook.com"),
      "BLOCKLIST_DOMAIN_NOT_CANONICAL"
    );
  });

  test("rejects a blocklist containing duplicate entries", () => {
    expectFailure(
      addDomain(["example.com", "example.com"], "facebook.com"),
      "BLOCKLIST_DUPLICATE_DOMAIN"
    );
  });

  test("returns a new array after a successful addition", () => {
    const blocklist = ["reddit.com"];
    const result = addDomain(blocklist, "example.com");

    expect(result.value.blocklist).not.toBe(blocklist);
    expect(blocklist).toEqual(["reddit.com"]);
  });
});

describe("removeDomain", () => {
  test("removes an existing domain", () => {
    expect(removeDomain(["example.com", "reddit.com"], "example.com")).toEqual({
      ok: true,
      value: {
        blocklist: ["reddit.com"],
        status: "removed"
      }
    });
  });

  test("returns not_found without mutating", () => {
    const blocklist = ["example.com", "reddit.com"];
    const original = [...blocklist];
    const result = removeDomain(blocklist, "facebook.com");

    expect(result).toEqual({
      ok: true,
      value: {
        blocklist,
        status: "not_found"
      }
    });
    expect(result.value.blocklist).toBe(blocklist);
    expect(blocklist).toEqual(original);
  });

  test("removes the only entry", () => {
    expect(removeDomain(["example.com"], "example.com")).toEqual({
      ok: true,
      value: {
        blocklist: [],
        status: "removed"
      }
    });
  });

  test.each([
    ["Example.com", "BLOCKLIST_DOMAIN_NOT_CANONICAL"],
    ["example.com.", "BLOCKLIST_DOMAIN_NOT_CANONICAL"],
    ["https://example.com", "BLOCKLIST_INVALID_DOMAIN"],
    ["127.0.0.1", "BLOCKLIST_INVALID_DOMAIN"]
  ])("rejects invalid domain %s", (domain, code) => {
    expectFailure(removeDomain(["example.com"], domain), code);
  });

  test.each([
    null,
    undefined,
    {},
    "example.com",
    42
  ])("rejects invalid blocklist type %#", (blocklist) => {
    expectFailure(removeDomain(blocklist, "example.com"), "BLOCKLIST_NOT_ARRAY");
  });

  test("returns a new array after a successful removal", () => {
    const blocklist = ["example.com", "reddit.com"];
    const result = removeDomain(blocklist, "example.com");

    expect(result.value.blocklist).not.toBe(blocklist);
    expect(blocklist).toEqual(["example.com", "reddit.com"]);
  });
});

describe("hasDomain", () => {
  test("finds an existing domain", () => {
    expect(hasDomain(["example.com", "reddit.com"], "reddit.com")).toEqual({
      ok: true,
      value: true
    });
  });

  test("returns false for a valid absent domain", () => {
    expect(hasDomain(["example.com"], "reddit.com")).toEqual({
      ok: true,
      value: false
    });
  });

  test.each([
    ["Example.com", "BLOCKLIST_DOMAIN_NOT_CANONICAL"],
    ["example.com.", "BLOCKLIST_DOMAIN_NOT_CANONICAL"],
    ["https://example.com", "BLOCKLIST_INVALID_DOMAIN"],
    ["127.0.0.1", "BLOCKLIST_INVALID_DOMAIN"]
  ])("rejects invalid domain %s", (domain, code) => {
    expectFailure(hasDomain(["example.com"], domain), code);
  });

  test.each([
    null,
    undefined,
    {},
    "example.com",
    42
  ])("rejects invalid blocklist type %#", (blocklist) => {
    expectFailure(hasDomain(blocklist, "example.com"), "BLOCKLIST_NOT_ARRAY");
  });

  test("rejects an invalid blocklist entry", () => {
    expectFailure(
      hasDomain(["example.com", "https://reddit.com"], "example.com"),
      "BLOCKLIST_INVALID_DOMAIN"
    );
  });

  test("rejects duplicate blocklist entries", () => {
    expectFailure(
      hasDomain(["example.com", "example.com"], "example.com"),
      "BLOCKLIST_DUPLICATE_DOMAIN"
    );
  });

  test("uses exact membership only", () => {
    expect(hasDomain(["example.com"], "www.example.com")).toEqual({
      ok: true,
      value: false
    });
  });
});
