# Name

## Four-Input Investigation

This document records the behavior of the current, unmodified `parseHostname()` implementation for:

```text
é%2eexample.com
é%2Eexample.com
é%2fexample.com
é@example.com
```

No implementation files were modified during this investigation.

## Relevant Validation Behavior

The parser contains an ASCII-only character guard:

```javascript
if (
  /^[\u0000-\u007F]+$/.test(candidate) &&
  !ASCII_HOSTNAME_CHARACTERS.test(candidate)
) {
  return failure("HOSTNAME_INVALID_LABEL");
}
```

The guard only runs when every character in the candidate is ASCII.

All four inputs contain `é`, which is not ASCII. Therefore, the guard does not run for any of them.

Each input proceeds to the WHATWG URL sentinel conversion:

```text
http://x.<candidate>.invalid
```

## 1. `é%2eexample.com`

### Actual result

```json
{
  "ok": true,
  "value": "xn--9ca.example.com"
}
```

### Accepted or rejected?

Accepted.

### Validation stage responsible

The input reaches `toAsciiHostname()`.

The sentinel URL is:

```text
http://x.é%2eexample.com.invalid
```

WHATWG parsing produces:

```text
x.xn--9ca.example.com.invalid
```

The exact sentinel prefix and suffix are removed, yielding:

```text
xn--9ca.example.com
```

The result then passes:

- IPv4 detection.
- DNS hostname and label validation.

### WHATWG decoding or normalization

WHATWG URL parsing performs both:

- `%2e` is decoded to a dot.
- `é` is converted to the Punycode label `xn--9ca`.
- The result is lowercased.

The parser therefore accepts a percent-encoded dot in this input.

## 2. `é%2Eexample.com`

### Actual result

```json
{
  "ok": true,
  "value": "xn--9ca.example.com"
}
```

### Accepted or rejected?

Accepted.

### Validation stage responsible

The input reaches `toAsciiHostname()` and follows the same path as `%2e`.

### WHATWG decoding or normalization

WHATWG URL parsing performs both:

- `%2E` is decoded to a dot.
- `é` is converted to `xn--9ca`.
- The result is lowercased.

The uppercase escape is normalized identically to the lowercase escape.

## 3. `é%2fexample.com`

### Actual result

```json
{
  "ok": false,
  "error": {
    "code": "HOSTNAME_IDNA_INVALID",
    "message": "Hostname contains invalid internationalized domain name syntax."
  }
}
```

### Accepted or rejected?

Rejected.

### Validation stage responsible

The input reaches `toAsciiHostname()`.

The sentinel URL is:

```text
http://x.é%2fexample.com.invalid
```

The WHATWG URL parser throws:

```text
TypeError: Invalid URL
```

`toAsciiHostname()` catches the parser exception and returns `null`.

`parseHostname()` converts that `null` to:

```text
HOSTNAME_IDNA_INVALID
```

### WHATWG decoding or normalization

No successful normalized hostname is returned.

The `%2f` encoded slash is rejected by WHATWG URL parsing.

## 4. `é@example.com`

### Actual result

```json
{
  "ok": false,
  "error": {
    "code": "HOSTNAME_IDNA_INVALID",
    "message": "Hostname contains invalid internationalized domain name syntax."
  }
}
```

### Accepted or rejected?

Rejected.

### Validation stage responsible

The input reaches `toAsciiHostname()`.

WHATWG URL parsing interprets the sentinel URL:

```text
http://x.é@example.com.invalid
```

as having:

```text
username: x.%C3%A9
hostname: example.com.invalid
```

The parsed hostname does not begin with the required sentinel prefix `x.`.

The exact sentinel verification fails and `toAsciiHostname()` returns `null`.

`parseHostname()` maps that `null` to:

```text
HOSTNAME_IDNA_INVALID
```

### WHATWG decoding or normalization

WHATWG URL parsing does normalize part of the input:

- `é` is percent-encoded in the username as `%C3%A9`.
- `@` is interpreted as the user-information separator.
- The hostname becomes `example.com.invalid`.

The parser does not treat `é@example.com` as a hostname.

The exact sentinel verification then rejects the parsed result.

## Summary Table

| Input | Result | Accepted? | Responsible stage | WHATWG behavior |
|---|---|---|---|---|
| `é%2eexample.com` | `{ ok: true, value: "xn--9ca.example.com" }` | Yes | `toAsciiHostname()` and DNS validation | Decodes `%2e` to dot; converts `é` to Punycode |
| `é%2Eexample.com` | `{ ok: true, value: "xn--9ca.example.com" }` | Yes | `toAsciiHostname()` and DNS validation | Decodes `%2E` to dot; converts `é` to Punycode |
| `é%2fexample.com` | `HOSTNAME_IDNA_INVALID` | No | `toAsciiHostname()` URL parsing exception | `%2f` is rejected; no successful normalization |
| `é@example.com` | `HOSTNAME_IDNA_INVALID` | No | Exact sentinel verification after URL parsing | Interprets `@` as user-info separator; percent-encodes `é` |

## Main Finding

The ASCII-only guard does not run for these inputs because all four contain `é`.

The first two inputs are accepted because WHATWG URL parsing decodes `%2e` and `%2E` to dots and converts `é` to Punycode.

The final two inputs are rejected because:

- `%2f` causes the WHATWG URL parser to throw.
- `@` causes the URL parser to interpret user information, so exact sentinel verification fails.
