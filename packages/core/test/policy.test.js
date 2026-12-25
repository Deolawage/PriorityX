import { evaluatePolicy } from "@priorityx/core";

function expectFailure(result, code) {
  expect(result.ok).toBe(false);
  expect(result.error.code).toBe(code);
  expect(typeof result.error.message).toBe("string");
  expect(result.error.message.length).toBeGreaterThan(0);
}

describe("evaluatePolicy", () => {
  test.each([
    ["example.com", ["example.com"], "example.com"],
    ["www.example.com", ["example.com"], "example.com"],
    ["shop.example.com", ["example.com"], "example.com"],
    ["deep.shop.example.com", ["example.com"], "example.com"]
  ])("blocks %s against %s", (hostname, blocklist, matchedDomain) => {
    expect(evaluatePolicy(hostname, blocklist)).toEqual({
      ok: true,
      value: {
        decision: "blocked",
        reason: "domain_match",
        matchedDomain
      }
    });
  });

  test.each([
    ["notexample.com", ["example.com"]],
    ["example.org", ["example.com"]],
    ["example.com.ng", ["example.com"]],
    ["example.com", []]
  ])("allows %s against %s", (hostname, blocklist) => {
    expect(evaluatePolicy(hostname, blocklist)).toEqual({
      ok: true,
      value: {
        decision: "allowed",
        reason: "no_match",
        matchedDomain: null
      }
    });
  });

  test("reports an exact domain over a parent domain", () => {
    expect(
      evaluatePolicy("shop.example.com", [
        "example.com",
        "shop.example.com"
      ])
    ).toEqual({
      ok: true,
      value: {
        decision: "blocked",
        reason: "domain_match",
        matchedDomain: "shop.example.com"
      }
    });
  });

  test("reports the child domain for a deeper hostname", () => {
    expect(
      evaluatePolicy("deep.shop.example.com", [
        "example.com",
        "shop.example.com"
      ])
    ).toEqual({
      ok: true,
      value: {
        decision: "blocked",
        reason: "domain_match",
        matchedDomain: "shop.example.com"
      }
    });
  });

  test("uses the longest matching canonical hostname", () => {
    expect(
      evaluatePolicy("deep.shop.example.com", [
        "example.com",
        "shop.example.com",
        "deep.shop.example.com"
      ])
    ).toEqual({
      ok: true,
      value: {
        decision: "blocked",
        reason: "domain_match",
        matchedDomain: "deep.shop.example.com"
      }
    });
  });

  test.each([
    [null, "POLICY_INVALID_HOSTNAME"],
    [undefined, "POLICY_INVALID_HOSTNAME"],
    [42, "POLICY_INVALID_HOSTNAME"],
    [{}, "POLICY_INVALID_HOSTNAME"],
    ["", "POLICY_INVALID_HOSTNAME"],
    ["https://example.com", "POLICY_INVALID_HOSTNAME"],
    ["127.0.0.1", "POLICY_INVALID_HOSTNAME"],
    ["Example.com", "POLICY_HOSTNAME_NOT_CANONICAL"],
    ["example.com.", "POLICY_HOSTNAME_NOT_CANONICAL"],
    ["BÜCHER.de", "POLICY_HOSTNAME_NOT_CANONICAL"]
  ])("rejects invalid hostname %s", (hostname, code) => {
    expectFailure(evaluatePolicy(hostname, []), code);
  });

  test.each([
    null,
    undefined,
    {},
    "example.com",
    42
  ])("rejects invalid blocklist type %#", (blocklist) => {
    expectFailure(
      evaluatePolicy("example.com", blocklist),
      "POLICY_INVALID_BLOCKLIST"
    );
  });

  test("rejects an invalid blocklist entry", () => {
    expectFailure(
      evaluatePolicy("example.com", ["example.com", "https://reddit.com"]),
      "POLICY_INVALID_BLOCKLIST"
    );
  });

  test("rejects a duplicate blocklist entry", () => {
    expectFailure(
      evaluatePolicy("example.com", ["example.com", "example.com"]),
      "POLICY_INVALID_BLOCKLIST"
    );
  });

  test("rejects a non-canonical blocklist entry", () => {
    expectFailure(
      evaluatePolicy("example.com", ["example.com", "Example.com"]),
      "POLICY_INVALID_BLOCKLIST"
    );
  });

  test("validates hostname before blocklist", () => {
    expectFailure(
      evaluatePolicy("Example.com", ["example.com", "example.com"]),
      "POLICY_HOSTNAME_NOT_CANONICAL"
    );
  });

  test("does not include raw input in error messages", () => {
    const hostname = "Example.com";
    const result = evaluatePolicy(hostname, []);

    expect(JSON.stringify(result)).not.toContain(hostname);
  });

  test("returns the documented blocked structure", () => {
    expect(evaluatePolicy("example.com", ["example.com"])).toEqual({
      ok: true,
      value: {
        decision: "blocked",
        reason: "domain_match",
        matchedDomain: "example.com"
      }
    });
  });

  test("returns the documented allowed structure", () => {
    expect(evaluatePolicy("example.com", [])).toEqual({
      ok: true,
      value: {
        decision: "allowed",
        reason: "no_match",
        matchedDomain: null
      }
    });
  });
});
