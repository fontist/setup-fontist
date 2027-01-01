#!/usr/bin/env node
import { $ } from "execa";
import * as core from "@actions/core";
import * as tc from "@actions/tool-cache";
import * as cache from "@actions/cache";
import * as glob from "@actions/glob";
import { chmod, mkdir, rm, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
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
} from "./lib.ts";

const RUBYGEMS_VERSIONS_URL =
  "https://rubygems.org/api/v1/versions/fontist.json";

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `Required environment variable ${name} is not set. ` +
        `Is this running as a GitHub Actions action?`,
    );
  }
  return value;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function ensureSupportedRuby(): Promise<string> {
  let output: string;
  try {
    ({ stdout: output } = await $`ruby --version`);
  } catch (error) {
    const code = (error as { code?: string }).code;
    const message = errorMessage(error);
    if (
      code === "ENOENT" ||
      message.includes("ENOENT") ||
      message.includes("command not found")
    ) {
      throw new Error(
        "Ruby is required but not installed.\n\n" +
          "Please add this step before fontist/setup-fontist:\n\n" +
          "  - uses: ruby/setup-ruby@v1\n" +
          "    with:\n" +
          "      ruby-version: '3.3'",
      );
    }
    throw new Error(
      "Ruby is required but could not be executed. Please ensure Ruby is " +
        "available on the runner. GitHub-hosted runners include Ruby by " +
        "default. For self-hosted runners, install Ruby 3.3 or later first.",
    );
  }

  const version = parseRubyVersion(output);
  if (!version) {
    throw new Error(`Could not parse Ruby version from: ${output.trim()}`);
  }

  if (!isSupportedRubyVersion(version)) {
    throw new Error(
      `Ruby ${MIN_RUBY_VERSION}+ is required, but found Ruby ${version}.\n\n` +
        `Please add this step before using fontist/setup-fontist:\n\n` +
        `  - uses: ruby/setup-ruby@v1\n` +
        `    with:\n` +
        `      ruby-version: "3.3"\n`,
    );
  }

  core.info(`Found Ruby ${version} (minimum required: ${MIN_RUBY_VERSION})`);
  return version;
}

/**
 * Make git authenticate github.com requests with the provided token.
 *
 * The configuration is passed through GIT_CONFIG_* environment variables
 * rather than written to ~/.gitconfig or ~/.git-credentials, so the token is
 * not persisted on self-hosted runners and does not appear on disk. Child git
 * processes started by `fontist` inherit these variables.
 */
function configureGitAuth(githubToken: string): void {
  if (!githubToken) {
    return;
  }

  core.setSecret(githubToken);
  core.info("Configuring git to authenticate github.com requests...");

  const currentCount = Number.parseInt(process.env.GIT_CONFIG_COUNT ?? "0", 10);
  const index =
    Number.isInteger(currentCount) && currentCount > 0 ? currentCount : 0;
  process.env.GIT_CONFIG_COUNT = String(index + 1);
  process.env[`GIT_CONFIG_KEY_${index}`] =
    `url.https://x-access-token:${githubToken}@github.com/.insteadOf`;
  process.env[`GIT_CONFIG_VALUE_${index}`] = "https://github.com/";
  process.env.GIT_TERMINAL_PROMPT = "0";
}

async function fetchFontistVersions(): Promise<RubyGemsVersion[]> {
  let response: Response;
  try {
    response = await fetch(RUBYGEMS_VERSIONS_URL, {
      headers: {
        Accept: "application/json",
        "User-Agent": "fontist/setup-fontist",
      },
      signal: AbortSignal.timeout(30_000),
    });
  } catch (error) {
    throw new Error(
      `Failed to fetch Fontist versions from ${RUBYGEMS_VERSIONS_URL}: ` +
        errorMessage(error),
    );
  }

  if (response.status !== 200) {
    throw new Error(`${response.url} returned HTTP ${response.status}`);
  }
  if (!response.headers.get("content-type")?.includes("application/json")) {
    throw new Error(`${response.url} did not return application/json`);
  }

  const json: unknown = await response.json();
  if (!Array.isArray(json)) {
    throw new Error(
      `${RUBYGEMS_VERSIONS_URL} returned an unexpected response body`,
    );
  }
  return json as RubyGemsVersion[];
}

async function installFontist(
  version: string,
  installCacheDir: string,
): Promise<string> {
  await rm(installCacheDir, { recursive: true, force: true });
  await mkdir(installCacheDir, { recursive: true });

  const installDir = join(installCacheDir, "install-dir");
  const bindir = join(installCacheDir, "bindir");

  core.info(`Using RubyGems to install Fontist v${version}...`);
  core.info(`Installing to ${installDir}`);
  core.info(`Installing binaries to ${bindir}`);

  try {
    await $({
      stdio: "inherit",
    })`gem install fontist --version ${version} --no-document --install-dir ${installDir} --bindir ${bindir}`;
  } catch (error) {
    const message = errorMessage(error);
    const isWindows = process.platform === "win32";

    let helpMessage = `Failed to install Fontist v${version} via RubyGems.\n\n`;
    helpMessage += `Error: ${message}\n\n`;

    if (isWindows && message.includes("native extension")) {
      helpMessage +=
        `This appears to be a Windows native extension build failure.\n` +
        `Try installing a specific Ruby version first:\n\n` +
        `  - uses: ruby/setup-ruby@v1\n` +
        `    with:\n` +
        `      ruby-version: "3.4"\n\n` +
        `See https://github.com/fontist/setup-fontist/issues/17 for more details.`;
    } else if (
      message.includes("conflicting dependencies") ||
      message.includes("Gem::DependencyResolutionError")
    ) {
      helpMessage +=
        `This appears to be a Ruby dependency conflict.\n` +
        `Try installing a newer Ruby version first:\n\n` +
        `  - uses: ruby/setup-ruby@v1\n` +
        `    with:\n` +
        `      ruby-version: "3.4"\n`;
    } else {
      helpMessage += `Please ensure Ruby and build tools are properly installed.`;
    }

    throw new Error(helpMessage);
  }

  return tc.cacheDir(installCacheDir, "fontist", version);
}

async function run(): Promise<void> {
  process.env.GIT_TERMINAL_PROMPT ??= "0";

  const rubyVersion = await ensureSupportedRuby();

  const githubToken = core.getInput("github-token");
  configureGitAuth(githubToken);

  const requestedVersion = core.getInput("fontist-version");
  core.info(
    requestedVersion.trim() && requestedVersion.trim() !== "latest"
      ? `Resolving Fontist version matching '${requestedVersion.trim()}'...`
      : "Resolving latest Fontist version...",
  );
  const version = resolveFontistVersion(
    await fetchFontistVersions(),
    requestedVersion,
  );
  core.info(`Resolved version: v${version}`);

  const runnerTemp = requireEnv("RUNNER_TEMP");
  const runnerOs = process.env.RUNNER_OS || process.platform;
  const runnerArch = process.env.RUNNER_ARCH || process.arch;
  const runnerImage = process.env.ImageOS || runnerOs;
  const homeDir = homedir();
  const fontistDataDir = join(homeDir, ".fontist");
  const workflowCache = core.getBooleanInput("cache");
  const keyPrefix = cacheKeyPrefix(version, runnerOs, runnerArch);
  const installCacheKey = installationCacheKey(
    version,
    runnerOs,
    runnerArch,
    runnerImage,
    rubyVersion,
  );
  const installCacheDir = join(
    runnerTemp,
    installationCacheDirName(
      version,
      runnerOs,
      runnerArch,
      runnerImage,
      rubyVersion,
    ),
  );

  let found = tc.find("fontist", version);
  let cacheHit = Boolean(found);

  if (found) {
    core.info(`Fontist v${version} found in tool cache.`);
  } else {
    core.info(`Fontist v${version} not found in tool cache.`);

    if (workflowCache) {
      await rm(installCacheDir, { recursive: true, force: true });
      await mkdir(installCacheDir, { recursive: true });

      core.info(
        `Attempting to restore Fontist installation from workflow cache: ${installCacheKey}`,
      );
      try {
        const restoredKey = await cache.restoreCache(
          [installCacheDir],
          installCacheKey,
        );
        if (restoredKey) {
          core.info(
            `Restored Fontist installation from workflow cache: ${installCacheDir}`,
          );
          found = await tc.cacheDir(installCacheDir, "fontist", version);
          cacheHit = true;
        } else {
          core.info("Fontist installation not found in workflow cache.");
        }
      } catch (error) {
        core.warning(
          `Failed to restore Fontist installation cache: ${errorMessage(error)}`,
        );
      }
    }
  }

  if (!found) {
    found = await installFontist(version, installCacheDir);

    if (workflowCache) {
      core.info(
        `Caching Fontist installation in workflow cache: ${installCacheKey}`,
      );
      try {
        await cache.saveCache([installCacheDir], installCacheKey);
      } catch (error) {
        core.warning(
          `Failed to save Fontist installation cache: ${errorMessage(error)}`,
        );
      }
    }
  }

  const installDir = join(found, "install-dir");
  const bindir = join(found, "bindir");

  const wrappers = join(found, "wrappers");
  core.info(`Creating wrapper scripts in ${wrappers}...`);
  await mkdir(wrappers, { recursive: true });

  const bash = `\
#!/bin/bash
export GEM_PATH='${installDir}'
export GEM_HOME='${installDir}'
exec ruby '${join(bindir, "fontist")}' "$@"`;
  await writeFile(join(wrappers, "fontist"), bash);
  await chmod(join(wrappers, "fontist"), 0o755);

  const cmd = `\
@echo off\r
set GEM_PATH=${installDir}\r
set GEM_HOME=${installDir}\r
${join(bindir, "fontist")} %*`;
  await writeFile(join(wrappers, "fontist.cmd"), cmd);

  core.addPath(wrappers);

  if (workflowCache) {
    const cacheDependencyPath = core.getInput("cache-dependency-path").trim();
    if (cacheDependencyPath) {
      const hash = await glob.hashFiles(cacheDependencyPath);
      if (hash) {
        const dataKey = dataCacheKey(keyPrefix, hash);
        core.info(
          `Attempting to restore ~/.fontist from workflow cache: ${dataKey}`,
        );
        try {
          const restoredKey = await cache.restoreCache(
            [fontistDataDir],
            dataKey,
          );
          if (restoredKey) {
            cacheHit = true;
            core.info("Restored ~/.fontist from workflow cache.");
          } else {
            core.info(
              "~/.fontist not found in workflow cache; it will be saved after the job.",
            );
            core.saveState("data-key", dataKey);
          }
        } catch (error) {
          core.warning(
            `Failed to restore ~/.fontist cache: ${errorMessage(error)}`,
          );
          core.saveState("data-key", dataKey);
        }
      } else {
        core.info(
          `No files matched cache-dependency-path: ${cacheDependencyPath}`,
        );
      }
    } else {
      core.info("cache-dependency-path is empty; skipping ~/.fontist cache.");
    }
  }

  core.setOutput("fontist-version", version);
  core.setOutput("cache-hit", String(cacheHit));
  core.info(`✅ Fontist v${version} installed!`);

  core.info("Running 'fontist update'...");
  try {
    await $({ stdio: "inherit" })`fontist update`;
  } catch {
    core.info("'fontist update' failed, clearing formulas and retrying...");
    const formulasDir = join(fontistDataDir, "versions", "v4", "formulas");
    await rm(formulasDir, { recursive: true, force: true });
    await $({ stdio: "inherit" })`fontist update`;
  }

  // Set up private formula repositories.
  const { repos, warnings } = parseFormulaRepos(core.getInput("formula-repos"));
  for (const warning of warnings) {
    core.warning(warning);
  }
  for (const repo of repos) {
    core.info(
      `Setting up formula repository: ${repo.name} -> ${redactUrl(repo.url)}`,
    );
    try {
      await $({
        stdio: "inherit",
      })`fontist repo setup ${repo.name} ${repo.url}`;
    } catch (error) {
      throw new Error(
        `Failed to set up formula repository "${repo.name}" (${redactUrl(repo.url)}): ` +
          `${errorMessage(error)}\n\n` +
          `If this is a private repository, check that the "github-token" input ` +
          `has read access to it. The default GITHUB_TOKEN only has access to ` +
          `the current repository; use a Personal Access Token with read access ` +
          `for private repositories in other organizations.`,
      );
    }
  }

  // Install requested fonts. Each entry may contain several fonts separated
  // by commas or semicolons (GitHub Actions inputs are plain strings).
  const fonts = parseFontsInput(core.getMultilineInput("fonts"));
  for (const font of fonts) {
    core.info(`Installing font: ${font}`);
    try {
      await $({ stdio: "inherit" })`fontist install ${font}`;
    } catch (error) {
      throw new Error(
        `Failed to install font "${font}": ${errorMessage(error)}`,
      );
    }
  }
}

run().then(
  () => {
    // '@actions/cache' hangs unless we do this.
    process.exit();
  },
  (error: unknown) => {
    core.setFailed(errorMessage(error));
    process.exit(1);
  },
);
