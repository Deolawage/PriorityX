//domain.test.js

import { matchesDomain, parseHostname } from "@priorityx/core";

function expectError(input, code) {
  const result = parseHostname(input);

  expect(result.ok).toBe(false);
  expect(result.error.code).toBe(code);
  expect(typeof result.error.message).toBe("string");
  expect(result.error.message.length).toBeGreaterThan(0);
  expect(result.error).not.toHaveProperty("input");
  expect(result.error).not.toHaveProperty("value");
}

describe("parseHostname", () => {
  test.each([
    ["example.com", "example.com"],
    ["Example.COM", "example.com"],
    ["  Example.COM  ", "example.com"],
    ["\tExample.COM\n", "example.com"],
    ["Example.COM.", "example.com"],
    ["  Example.COM.  ", "example.com"],
    ["a-b.example", "a-b.example"],
    ["a--b.example", "a--b.example"],
    ["example.123", "example.123"],
    ["BÜCHER.de", "xn--bcher-kva.de"],
    ["faß.de", "xn--fa-hia.de"],
    ["例え.テスト", "xn--r8jz45g.xn--zckzah"],
    ["例え。テスト", "xn--r8jz45g.xn--zckzah"],
    ["例え．テスト", "xn--r8jz45g.xn--zckzah"],
    ["例え｡テスト", "xn--r8jz45g.xn--zckzah"],
    ["xn--bcher-kva.de", "xn--bcher-kva.de"],
    ["127.0.0.1.example.com", "127.0.0.1.example.com"],
    ["127.1.example.com", "127.1.example.com"]
  ])("normalizes %s", (input, expected) => {
    expect(parseHostname(input)).toEqual({
      ok: true,
      value: expected
    });
  });

  test.each([
    [null, "HOSTNAME_NOT_STRING"],
    [undefined, "HOSTNAME_NOT_STRING"],
    [42, "HOSTNAME_NOT_STRING"],
    [{}, "HOSTNAME_NOT_STRING"],
    [new String("example.com"), "HOSTNAME_NOT_STRING"]
  ])("rejects invalid input type %#", (input, code) => {
    expectError(input, code);
  });

  test.each([
    ["", "HOSTNAME_EMPTY"],
    ["   ", "HOSTNAME_EMPTY"],
    [".", "HOSTNAME_EMPTY"],
    ["...", "HOSTNAME_EMPTY_LABEL"]
  ])("rejects empty input %#", (input, code) => {
    expectError(input, code);
  });

  test.each([
    ["example\u0000.com", "HOSTNAME_CONTROL_CHARACTER"],
    ["example\n.com", "HOSTNAME_CONTROL_CHARACTER"],
    ["example\u007F.com", "HOSTNAME_CONTROL_CHARACTER"]
  ])("rejects embedded controls %#", (input, code) => {
    expectError(input, code);
  });

  test.each([
    ["https://example.com", "HOSTNAME_URL_NOT_ALLOWED"],
    ["http://example.com/path", "HOSTNAME_URL_NOT_ALLOWED"],
    ["ftp://example.com", "HOSTNAME_URL_NOT_ALLOWED"],
    ["custom://example.com", "HOSTNAME_URL_NOT_ALLOWED"],
    ["mailto:user@example.com", "HOSTNAME_URL_NOT_ALLOWED"],
    ["https:example.com", "HOSTNAME_URL_NOT_ALLOWED"],
    ["//example.com", "HOSTNAME_URL_NOT_ALLOWED"],
    ["https://example.com:443/path?x=1#y", "HOSTNAME_URL_NOT_ALLOWED"]
  ])("rejects URLs and schemes %#", (input, code) => {
    expectError(input, code);
  });

  test.each([
    ["127.0.0.1", "HOSTNAME_IP_NOT_ALLOWED"],
    ["127.1", "HOSTNAME_IP_NOT_ALLOWED"],
    ["2130706433", "HOSTNAME_IP_NOT_ALLOWED"],
    ["0x7f000001", "HOSTNAME_IP_NOT_ALLOWED"],
    ["0177.0.0.1", "HOSTNAME_IP_NOT_ALLOWED"],
    ["127.0.0.1.", "HOSTNAME_IP_NOT_ALLOWED"],
    ["::1", "HOSTNAME_IP_NOT_ALLOWED"],
    ["[::1]", "HOSTNAME_IP_NOT_ALLOWED"],
    ["2001:db8::1", "HOSTNAME_IP_NOT_ALLOWED"],
    ["::ffff:192.0.2.1", "HOSTNAME_IP_NOT_ALLOWED"],
    ["fe80::1%eth0", "HOSTNAME_IP_NOT_ALLOWED"]
  ])("rejects IP addresses %#", (input, code) => {
    expectError(input, code);
  });

  test.each([
    ["example.com:443", "HOSTNAME_PORT_NOT_ALLOWED"],
    ["example.com:0", "HOSTNAME_PORT_NOT_ALLOWED"],
    ["localhost:443", "HOSTNAME_PORT_NOT_ALLOWED"],
    ["example.com:443/path", "HOSTNAME_PORT_NOT_ALLOWED"],
    ["example.com:443?x=1", "HOSTNAME_PORT_NOT_ALLOWED"],
    ["example.com:443#x", "HOSTNAME_PORT_NOT_ALLOWED"]
  ])("rejects ports %#", (input, code) => {
    expectError(input, code);
  });

  test.each([
    ["example.com/path", "HOSTNAME_PATH_NOT_ALLOWED"],
    ["example.com\\path", "HOSTNAME_PATH_NOT_ALLOWED"],
    ["example.com/path?x=1#y", "HOSTNAME_PATH_NOT_ALLOWED"]
  ])("rejects paths %#", (input, code) => {
    expectError(input, code);
  });

  test.each([
    ["example.com?x=1", "HOSTNAME_QUERY_NOT_ALLOWED"],
    ["example.com?x=1#y", "HOSTNAME_QUERY_NOT_ALLOWED"]
  ])("rejects queries %#", (input, code) => {
    expectError(input, code);
  });

  test.each([
    ["example.com#fragment", "HOSTNAME_FRAGMENT_NOT_ALLOWED"],
    ["example.com#fragment?x=1", "HOSTNAME_QUERY_NOT_ALLOWED"]
  ])("rejects fragments %#", (input, code) => {
    expectError(input, code);
  });

  test.each([
    ["*.example.com", "HOSTNAME_PATTERN_NOT_ALLOWED"],
    ["example.*", "HOSTNAME_PATTERN_NOT_ALLOWED"],
    ["^example.com$", "HOSTNAME_PATTERN_NOT_ALLOWED"],
    ["example[0-9].com", "HOSTNAME_PATTERN_NOT_ALLOWED"],
    ["example(com).com", "HOSTNAME_PATTERN_NOT_ALLOWED"],
    ["example|com", "HOSTNAME_PATTERN_NOT_ALLOWED"],
    ["example+.com", "HOSTNAME_PATTERN_NOT_ALLOWED"]
  ])("rejects wildcard and regex patterns %#", (input, code) => {
    expectError(input, code);
  });


  test.each([
    ["localhost", "HOSTNAME_SINGLE_LABEL"],
    ["com", "HOSTNAME_SINGLE_LABEL"],
    ["localhost.", "HOSTNAME_SINGLE_LABEL"]
  ])("rejects single-label hostnames %#", (input, code) => {
    expectError(input, code);
  });

  test.each([
    [".example.com", "HOSTNAME_EMPTY_LABEL"],
    ["example..com", "HOSTNAME_EMPTY_LABEL"],
    ["example.com..", "HOSTNAME_EMPTY_LABEL"]
  ])("rejects empty DNS labels %#", (input, code) => {
    expectError(input, code);
  });

  test.each([
    ["-example.com", "HOSTNAME_INVALID_LABEL"],
    ["example-.com", "HOSTNAME_INVALID_LABEL"],
    ["exa_mple.com", "HOSTNAME_INVALID_LABEL"],
    ["example com", "HOSTNAME_INVALID_LABEL"],
    ["user@example.com", "HOSTNAME_INVALID_LABEL"],
    ["example%2ecom", "HOSTNAME_INVALID_LABEL"],
    ["example.com:notaport", "HOSTNAME_PORT_NOT_ALLOWED"],
    ["example.com:", "HOSTNAME_PORT_NOT_ALLOWED"],
    ["example.com:443abc", "HOSTNAME_PORT_NOT_ALLOWED"]
  ])("rejects invalid DNS labels %#", (input, code) => {
    expectError(input, code);
  });

  test.each([
    ["xn--", "HOSTNAME_IDNA_INVALID"],
    ["\uD800.example.com", "HOSTNAME_IDNA_INVALID"]
  ])("rejects invalid IDNA %#", (input, code) => {
    expectError(input, code);
  });

  test.each([
    ["example%2ecom", "HOSTNAME_INVALID_LABEL"],
    ["é%2eexample.com", "HOSTNAME_INVALID_LABEL"],
    ["é%2Eexample.com", "HOSTNAME_INVALID_LABEL"],
    ["é%2fexample.com", "HOSTNAME_INVALID_LABEL"],
    ["é@example.com", "HOSTNAME_INVALID_LABEL"],
    ["é@x.example.com", "HOSTNAME_INVALID_LABEL"],
["user@x.example.com", "HOSTNAME_INVALID_LABEL"],
["é@x.example.com.", "HOSTNAME_INVALID_LABEL"]
    ])("rejects percent and user-info syntax %#", (input, code) => {
    expectError(input, code);
  });

  test("enforces maximum hostname length", () => {
    const maximum = `${"a".repeat(63)}.${"b".repeat(63)}.${"c".repeat(63)}.${"d".repeat(61)}`;
    const overMaximum = `${"a".repeat(63)}.${"b".repeat(63)}.${"c".repeat(63)}.${"d".repeat(62)}`;

    expect(maximum).toHaveLength(253);
    expect(overMaximum).toHaveLength(254);
    expect(parseHostname(maximum)).toEqual({
      ok: true,
      value: maximum
    });
    expectError(overMaximum, "HOSTNAME_TOO_LONG");
    expect(parseHostname(`${maximum}.`)).toEqual({
      ok: true,
      value: maximum
    });
  });

  test("enforces maximum label length", () => {
    const maximumLabel = "a".repeat(63);
    const overMaximumLabel = "b".repeat(64);

    expect(parseHostname(`${maximumLabel}.com`)).toEqual({
      ok: true,
      value: `${maximumLabel}.com`
    });
    expectError(`${overMaximumLabel}.com`, "HOSTNAME_LABEL_TOO_LONG");
  });

  test("uses deterministic error precedence", () => {
    expectError(
      "https://example.com:443/path?x=1#y",
      "HOSTNAME_URL_NOT_ALLOWED"
    );
    expectError("[::1]:443", "HOSTNAME_IP_NOT_ALLOWED");
    expectError("example.com:443/path?x=1#y", "HOSTNAME_PORT_NOT_ALLOWED");
    expectError("example.com/path?x=1#y", "HOSTNAME_PATH_NOT_ALLOWED");
    expectError("example.com?x=1#y", "HOSTNAME_QUERY_NOT_ALLOWED");
    expectError("example.com#x", "HOSTNAME_FRAGMENT_NOT_ALLOWED");
    expectError("*.example.com?x=1", "HOSTNAME_QUERY_NOT_ALLOWED");
  });

  test("documents the strict Punycode A-label limitation", () => {
    expect(parseHostname("xn--invalid.example")).toEqual({
      ok: true,
      value: "xn--invalid.example"
    });
  });
});

describe("matchesDomain", () => {
  test.each([
    ["example.com", "example.com", true],
    ["www.example.com", "example.com", true],
    ["shop.example.com", "example.com", true],
    ["deep.shop.example.com", "example.com", true],
    ["notexample.com", "example.com", false],
    ["example.org", "example.com", false],
    ["example.com.ng", "example.com", false],
    ["shop.example.org", "example.com", false],
    ["xn--bcher-kva.de", "xn--bcher-kva.de", true],
    ["www.xn--bcher-kva.de", "xn--bcher-kva.de", true]
  ])("matches %s against %s", (hostname, domain, expected) => {
    expect(matchesDomain(hostname, domain)).toBe(expected);
  });

  test.each([
    ["Example.com", "example.com"],
    ["example.com.", "example.com"],
    ["https://example.com", "example.com"],
    ["BÜCHER.de", "xn--bcher-kva.de"],
    ["127.0.0.1", "example.com"],
    ["example..com", "example.com"],
    ["example.com", "Example.com"],
    ["example.com", "example.com."],
    ["example.com", "https://example.com"],
    ["example.com", "BÜCHER.de"],
    ["example.com", "127.0.0.1"],
    ["example.com", "example..com"]
  ])("rejects non-canonical input %s against %s", (hostname, domain) => {
    expect(matchesDomain(hostname, domain)).toBe(false);
  });

  test.each([
    [null, "example.com"],
    [undefined, "example.com"],
    [42, "example.com"],
    [{}, "example.com"],
    ["example.com", null],
    ["example.com", undefined],
    ["example.com", 42],
    ["example.com", {}]
  ])("returns false for invalid argument types", (hostname, domain) => {
    expect(matchesDomain(hostname, domain)).toBe(false);
  });

  test("does not normalize canonical input", () => {
    expect(matchesDomain("www.Example.com", "example.com")).toBe(false);
    expect(matchesDomain("www.example.com", "Example.com")).toBe(false);
    expect(matchesDomain("www.example.com.", "example.com")).toBe(false);
  });

  test("uses DNS label boundaries", () => {
    expect(matchesDomain("notexample.com", "example.com")).toBe(false);
    expect(matchesDomain("example.com.evil", "example.com")).toBe(false);
    expect(matchesDomain("badexample.com", "example.com")).toBe(false);
  });
});
