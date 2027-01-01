import * as semver from "semver";

export const MIN_RUBY_VERSION = "3.3.0";

export interface RubyGemsVersion {
  number: string;
  prerelease?: boolean;
}

export interface FormulaRepo {
  name: string;
  url: string;
}

export interface ParsedFormulaRepos {
  repos: FormulaRepo[];
  warnings: string[];
}

/**
 * Extract the x.y.z version from `ruby --version` output.
 */
export function parseRubyVersion(output: string): string | null {
  const match = output.match(/ruby\s+(\d+\.\d+\.\d+)/);
  return match ? match[1] : null;
}

export function isSupportedRubyVersion(version: string): boolean {
  return (
    semver.valid(version) !== null && !semver.lt(version, MIN_RUBY_VERSION)
  );
}

/**
 * Resolve the Fontist version to install from the RubyGems versions API.
 */
export function resolveFontistVersion(
  entries: RubyGemsVersion[],
  requestedInput: string,
): string {
  const requested = requestedInput.trim() || "latest";
  const range = requested === "latest" ? "*" : requested;
  const versions = entries
    .filter((entry) => !entry.prerelease && semver.valid(entry.number) !== null)
    .map((entry) => entry.number);

  if (versions.length === 0) {
    throw new Error("RubyGems returned no valid Fontist versions.");
  }

  if (range !== "*" && semver.validRange(range) === null) {
    throw new Error(
      `Invalid fontist-version "${requested}". Expected "latest", an exact ` +
        `version like "3.0.72", or a semver range like "3.x" or "~3.0.0".`,
    );
  }

  const version = semver.maxSatisfying(versions, range);
  if (!version) {
    const latest = semver.maxSatisfying(versions, "*");
    throw new Error(
      `No Fontist version satisfies "${requested}". ` +
        `Latest available version is ${latest ?? "unknown"}.`,
    );
  }

  return version;
}

/**
 * Parse the multiline `formula-repos` input (lines of "NAME URL").
 * Blank lines and lines starting with `#` are ignored. Malformed lines are
 * reported as warnings and skipped.
 */
export function parseFormulaRepos(input: string): ParsedFormulaRepos {
  const repos: FormulaRepo[] = [];
  const warnings: string[] = [];

  input.split(/\r?\n/).forEach((rawLine, index) => {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) {
      return;
    }
    const parts = line.split(/\s+/);
    if (parts.length !== 2) {
      warnings.push(
        `Ignoring malformed formula-repos line ${index + 1}: expected "NAME URL".`,
      );
      return;
    }
    repos.push({ name: parts[0], url: parts[1] });
  });

  return { repos, warnings };
}

/**
 * Parse the `fonts` input. Each entry (usually one per line) may contain
 * several font names separated by commas or semicolons.
 */
export function parseFontsInput(entries: string[]): string[] {
  return entries
    .flatMap((entry) => entry.split(/[,;]/))
    .map((font) => font.trim())
    .filter(Boolean);
}

/**
 * Hide credentials embedded in a URL before logging it.
 */
export function redactUrl(url: string): string {
  try {
    const parsed = new URL(url);
    if (parsed.username || parsed.password) {
      parsed.username = parsed.username ? "***" : "";
      parsed.password = parsed.password ? "***" : "";
      return parsed.toString();
    }
    return url;
  } catch {
    return url;
  }
}

export function cacheKeyPrefix(
  version: string,
  os: string,
  arch: string,
): string {
  return `fontist-${version}-${os}-${arch}`;
}

function cacheSegment(value: string): string {
  return value.replace(/[^A-Za-z0-9._-]+/g, "-");
}

export function installationCacheKey(
  version: string,
  os: string,
  arch: string,
  image: string,
  rubyVersion: string,
): string {
  return (
    `${cacheKeyPrefix(version, os, arch)}-${cacheSegment(image)}` +
    `-ruby-${cacheSegment(rubyVersion)}-installation`
  );
}

export function installationCacheDirName(
  version: string,
  os: string,
  arch: string,
  image: string,
  rubyVersion: string,
): string {
  return (
    `setup-fontist-installation-${version}-${cacheSegment(os)}-` +
    `${cacheSegment(arch)}-${cacheSegment(image)}-ruby-${cacheSegment(rubyVersion)}`
  );
}

export function dataCacheKey(prefix: string, hash: string): string {
  return `${prefix}-data-${hash}`;
}
