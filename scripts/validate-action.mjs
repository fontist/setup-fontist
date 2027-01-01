#!/usr/bin/env bun
// Validates action.yml against GitHub Marketplace and GitHub Actions metadata
// requirements before a release is published.
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const errors = [];

const SUPPORTED_BRANDING_COLORS = new Set([
  "white",
  "black",
  "yellow",
  "blue",
  "green",
  "orange",
  "red",
  "purple",
  "gray-dark",
]);

// Feather icons supported by GitHub Actions metadata (v4.28.0).
const SUPPORTED_BRANDING_ICONS = new Set(
  "activity airplay alert-circle alert-octagon alert-triangle align-center align-justify align-left align-right anchor aperture archive arrow-down-circle arrow-down-left arrow-down-right arrow-down arrow-left-circle arrow-left arrow-right-circle arrow-right arrow-up-circle arrow-up-left arrow-up-right arrow-up at-sign award bar-chart-2 bar-chart battery-charging battery bell-off bell bluetooth bold book-open book bookmark box briefcase calendar camera-off camera cast check-circle check-square check chevron-down chevron-left chevron-right chevron-up chevrons-down chevrons-left chevrons-right chevrons-up circle clipboard clock cloud-drizzle cloud-lightning cloud-off cloud-rain cloud-snow cloud code command compass copy corner-down-left corner-down-right corner-left-down corner-left-up corner-right-down corner-right-up corner-up-left corner-up-right cpu credit-card crop crosshair database delete disc dollar-sign download-cloud download droplet edit-2 edit-3 edit external-link eye-off eye fast-forward feather file-minus file-plus file-text file film filter flag folder-minus folder-plus folder gift git-branch git-commit git-merge git-pull-request globe grid hard-drive hash headphones heart help-circle home image inbox info italic layers layout life-buoy link-2 link list loader lock log-in log-out mail map-pin map maximize-2 maximize menu message-circle message-square mic-off mic minimize-2 minimize minus-circle minus-square minus monitor moon more-horizontal more-vertical move music navigation-2 navigation octagon package paperclip pause-circle pause percent phone-call phone-forwarded phone-incoming phone-missed phone-off phone-outgoing phone pie-chart play-circle play plus-circle plus-square plus pocket power printer radio refresh-ccw refresh-cw repeat rewind rotate-ccw rotate-cw rss save scissors search send server settings share-2 share shield-off shield shopping-bag shopping-cart shuffle sidebar skip-back skip-forward slash sliders smartphone speaker square star stop-circle sun sunrise sunset table tablet tag target terminal thermometer thumbs-down thumbs-up toggle-left toggle-right trash-2 trash trending-down trending-up triangle truck tv type umbrella underline unlock upload-cloud upload user-check user-minus user-plus user-x user users video-off video voicemail volume-1 volume-2 volume-x volume watch wifi-off wifi wind x-circle x-square x zap-off zap zoom-in zoom-out".split(
    " ",
  ),
);

const REQUIRED_INPUTS = [
  "fontist-version",
  "github-token",
  "formula-repos",
  "fonts",
  "cache",
  "cache-dependency-path",
];
const REQUIRED_OUTPUTS = ["fontist-version", "cache-hit"];

function check(condition, message) {
  if (!condition) {
    errors.push(message);
  }
}

let metadata;
try {
  metadata = Bun.YAML.parse(readFileSync(join(root, "action.yml"), "utf8"));
} catch (error) {
  console.error(`Failed to parse action.yml: ${error.message}`);
  process.exit(1);
}

if (typeof metadata !== "object" || metadata === null) {
  console.error("action.yml must be a YAML mapping");
  process.exit(1);
}

// Marketplace listing limits.
check(
  typeof metadata.name === "string" &&
    metadata.name.length > 0 &&
    metadata.name.length <= 75,
  "name must be a non-empty string of at most 75 characters",
);
check(
  typeof metadata.description === "string" &&
    metadata.description.length > 0 &&
    metadata.description.length <= 125,
  "description must be a non-empty string of at most 125 characters",
);
check(
  metadata.description === undefined || !metadata.description.includes("lile"),
  'description contains the typo "lile"',
);
check(
  typeof metadata.author === "string" && metadata.author.length > 0,
  "author must be a non-empty string",
);

// Branding.
const branding = metadata.branding;
check(
  typeof branding === "object" && branding !== null,
  "branding must be configured for Marketplace",
);
if (branding) {
  check(
    SUPPORTED_BRANDING_COLORS.has(branding.color),
    `branding.color "${branding.color}" is not a supported Marketplace color`,
  );
  check(
    SUPPORTED_BRANDING_ICONS.has(branding.icon),
    `branding.icon "${branding.icon}" is not a supported Feather icon`,
  );
}

// Runtime and entry points.
const runs = metadata.runs;
check(typeof runs === "object" && runs !== null, "runs must be configured");
if (runs) {
  check(
    runs.using === "node24",
    `runs.using must be "node24" (found "${runs.using}")`,
  );
  check(
    typeof runs.main === "string" && runs.main.length > 0,
    "runs.main must be set",
  );
  check(
    typeof runs.post === "string" && runs.post.length > 0,
    "runs.post must be set",
  );
  for (const key of ["main", "post"]) {
    const entry = runs[key];
    if (typeof entry === "string") {
      const entryPath = join(root, entry);
      check(
        existsSync(entryPath) && statSync(entryPath).size > 0,
        `runs.${key} file "${entry}" must exist and not be empty`,
      );
    }
  }
}

// Inputs.
const inputs = metadata.inputs;
check(
  typeof inputs === "object" && inputs !== null,
  "inputs must be configured",
);
for (const input of REQUIRED_INPUTS) {
  const definition = inputs?.[input];
  check(
    typeof definition === "object" && definition !== null,
    `input "${input}" must be defined`,
  );
  if (!definition) {
    continue;
  }
  check(
    typeof definition.description === "string" &&
      definition.description.trim().length > 0,
    `input "${input}" must have a description`,
  );
  check(
    Object.prototype.hasOwnProperty.call(definition, "default"),
    `input "${input}" must document its default value`,
  );
}
check(
  inputs?.["fontist-version"]?.default === "latest",
  'input "fontist-version" must default to "latest"',
);
check(
  String(inputs?.cache?.default) === "true",
  'input "cache" must default to "true"',
);
check(
  String(inputs?.["github-token"]?.default ?? "").includes("github.token"),
  'input "github-token" must default to the workflow token',
);

// Outputs. JavaScript actions set outputs at runtime; `value` is only valid
// for composite actions.
const outputs = metadata.outputs;
check(
  typeof outputs === "object" && outputs !== null,
  "outputs must be configured",
);
for (const output of REQUIRED_OUTPUTS) {
  const definition = outputs?.[output];
  check(
    typeof definition === "object" && definition !== null,
    `output "${output}" must be defined`,
  );
  if (!definition) {
    continue;
  }
  check(
    typeof definition.description === "string" &&
      definition.description.trim().length > 0,
    `output "${output}" must have a description`,
  );
  check(
    !Object.prototype.hasOwnProperty.call(definition, "value"),
    `output "${output}" must not set "value" for a JavaScript action`,
  );
}

// Marketplace-facing repository files and documentation coverage.
for (const file of ["README.md", "LICENSE", "SECURITY.md", "CHANGELOG.md"]) {
  check(
    existsSync(join(root, file)),
    `${file} must exist at the repository root`,
  );
}
const readmePath = join(root, "README.md");
if (existsSync(readmePath)) {
  const readme = readFileSync(readmePath, "utf8");
  check(
    readme.includes("fontist/setup-fontist@"),
    "README.md must document usage of fontist/setup-fontist",
  );
  for (const input of REQUIRED_INPUTS) {
    check(readme.includes(input), `README.md must document input "${input}"`);
  }
  for (const output of REQUIRED_OUTPUTS) {
    check(
      readme.includes(output),
      `README.md must document output "${output}"`,
    );
  }
}

if (errors.length > 0) {
  for (const error of errors) {
    console.error(`error: ${error}`);
  }
  process.exit(1);
}

console.log(
  `action.yml is valid (name: ${metadata.name}, ` +
    `description: ${metadata.description.length}/125 chars, ` +
    `runtime: ${runs.using}, inputs: ${Object.keys(inputs).length}, ` +
    `outputs: ${Object.keys(outputs).length})`,
);
