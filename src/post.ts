#!/usr/bin/env node
import * as cache from "@actions/cache";
import * as core from "@actions/core";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

const cacheDir = join(homedir(), ".fontist");

try {
  if (core.getBooleanInput("cache")) {
    const dataKey = core.getState("data-key");
    if (!dataKey) {
      core.info("No 'data-key' state found. Skipping ~/.fontist cache save.");
    } else if (!existsSync(cacheDir)) {
      core.info(`${cacheDir} does not exist. Skipping cache save.`);
    } else {
      core.info(`Saving ${cacheDir} with key ${dataKey}`);
      await cache.saveCache([cacheDir], dataKey);
    }
  }
} catch (error) {
  core.warning(`Failed to save ~/.fontist cache: ${errorMessage(error)}`);
}

// '@actions/cache' hangs unless we do this.
process.exit();
