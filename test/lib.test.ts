import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  MIN_RUBY_VERSION,
  cacheKeyPrefix,
  dataCacheKey,
  installationCacheDirName,
  installationCacheKey,
  isSupportedRubyVersion,
  parseFontsInput,
  parseFormulaRepos,
  parseRubyVersion,
  redactUrl,
  resolveFontistVersion,
  type RubyGemsVersion,
} from "../src/lib.ts";

const versions: RubyGemsVersion[] = [
  { number: "2.9.0" },
  { number: "3.0.72" },
  { number: "3.1.0" },
  { number: "4.0.0.rc1", prerelease: true },
  { number: "not-semver" },
];

describe("parseRubyVersion", () => {
  it("parses standard ruby --version output", () => {
    assert.equal(
      parseRubyVersion(
        "ruby 3.2.0 (2022-12-25 revision 526679e5f4) [arm64-darwin22]",
      ),
      "3.2.0",
    );
  });

  it("returns null when no version is present", () => {
    assert.equal(parseRubyVersion("ruby is not installed"), null);
  });
});

describe("isSupportedRubyVersion", () => {
  it("accepts Ruby 3.3.0 and newer", () => {
    assert.equal(isSupportedRubyVersion(MIN_RUBY_VERSION), true);
    assert.equal(isSupportedRubyVersion("3.4.13"), true);
    assert.equal(isSupportedRubyVersion("4.1.0"), true);
  });

  it("rejects older and invalid versions", () => {
    assert.equal(isSupportedRubyVersion("3.2.3"), false);
    assert.equal(isSupportedRubyVersion("3.2.0"), false);
    assert.equal(isSupportedRubyVersion("3.0.2"), false);
    assert.equal(isSupportedRubyVersion("not-a-version"), false);
  });
});

describe("resolveFontistVersion", () => {
  it("resolves latest to the highest stable version", () => {
    assert.equal(resolveFontistVersion(versions, "latest"), "3.1.0");
    assert.equal(resolveFontistVersion(versions, ""), "3.1.0");
    assert.equal(resolveFontistVersion(versions, "  "), "3.1.0");
  });

  it("resolves exact versions and semver ranges", () => {
    assert.equal(resolveFontistVersion(versions, "3.0.72"), "3.0.72");
    assert.equal(resolveFontistVersion(versions, " 3.0.x "), "3.0.72");
    assert.equal(resolveFontistVersion(versions, "~3.0.0"), "3.0.72");
  });

  it("rejects invalid ranges and unmatched versions", () => {
    assert.throws(
      () => resolveFontistVersion(versions, "not a range"),
      /Invalid fontist-version "not a range"/,
    );
    assert.throws(
      () => resolveFontistVersion(versions, "9.x"),
      /No Fontist version satisfies "9.x"\. Latest available version is 3\.1\.0\./,
    );
  });

  it("fails when RubyGems returns no usable versions", () => {
    assert.throws(
      () =>
        resolveFontistVersion(
          [{ number: "4.0.0.rc1", prerelease: true }],
          "latest",
        ),
      /no valid Fontist versions/,
    );
  });
});

describe("parseFormulaRepos", () => {
  it("parses NAME URL lines and ignores comments and blanks", () => {
    const result = parseFormulaRepos(
      [
        "# private repositories",
        "acme   https://github.com/acme/fontist-formulas.git",
        "",
        "corp\thttps://github.com/corp/fonts.git",
      ].join("\n"),
    );

    assert.deepEqual(result, {
      repos: [
        {
          name: "acme",
          url: "https://github.com/acme/fontist-formulas.git",
        },
        { name: "corp", url: "https://github.com/corp/fonts.git" },
      ],
      warnings: [],
    });
  });

  it("warns about malformed lines without failing", () => {
    const result = parseFormulaRepos(
      "only-name\nname url extra\nok https://example.com/repo.git",
    );

    assert.deepEqual(result.repos, [
      { name: "ok", url: "https://example.com/repo.git" },
    ]);
    assert.equal(result.warnings.length, 2);
    assert.match(result.warnings[0], /line 1/);
    assert.match(result.warnings[1], /line 2/);
  });
});

describe("parseFontsInput", () => {
  it("splits lines and comma or semicolon separated entries", () => {
    assert.deepEqual(
      parseFontsInput([
        "Fira Code",
        "Inter, Source Sans 3; Roboto",
        "  ",
        "Noto Sans",
      ]),
      ["Fira Code", "Inter", "Source Sans 3", "Roboto", "Noto Sans"],
    );
  });

  it("returns an empty list for empty input", () => {
    assert.deepEqual(parseFontsInput([]), []);
  });
});

describe("redactUrl", () => {
  it("redacts embedded credentials", () => {
    assert.equal(
      redactUrl("https://user:secret@github.com/acme/fonts.git"),
      "https://***:***@github.com/acme/fonts.git",
    );
  });

  it("leaves URLs without credentials and invalid URLs unchanged", () => {
    assert.equal(
      redactUrl("https://github.com/acme/fonts.git"),
      "https://github.com/acme/fonts.git",
    );
    assert.equal(redactUrl("not a url"), "not a url");
  });
});

describe("cache keys", () => {
  it("includes version, OS and architecture", () => {
    const prefix = cacheKeyPrefix("3.0.72", "Linux", "ARM64");
    assert.equal(prefix, "fontist-3.0.72-Linux-ARM64");
    assert.equal(
      dataCacheKey(prefix, "abc123"),
      "fontist-3.0.72-Linux-ARM64-data-abc123",
    );
  });

  it("isolates installation caches by runner image and Ruby version", () => {
    const a = installationCacheKey(
      "3.0.72",
      "Linux",
      "X64",
      "ubuntu24",
      "3.3.14",
    );
    const b = installationCacheKey(
      "3.0.72",
      "Linux",
      "X64",
      "ubuntu26",
      "3.3.8",
    );
    assert.equal(
      a,
      "fontist-3.0.72-Linux-X64-ubuntu24-ruby-3.3.14-installation",
    );
    assert.notEqual(a, b);

    const dir = installationCacheDirName(
      "3.0.72",
      "Linux",
      "X64",
      "ubuntu 24/arm",
      "3.3.14",
    );
    assert.equal(
      dir,
      "setup-fontist-installation-3.0.72-Linux-X64-ubuntu-24-arm-ruby-3.3.14",
    );
  });
});
