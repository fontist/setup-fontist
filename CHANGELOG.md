# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/)
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [2.2.0] - 2027-01-02

### Added

- `fonts` input to install one or more fonts directly with `fontist install`
  (one font per line, or separated by commas or semicolons).
- Unit tests for version resolution, input parsing and cache keys.
- Marketplace metadata validation (`bun run validate:action`) and workflow
  validation with `actionlint` and `zizmor`.
- `SECURITY.md`, `SUPPORT.md` and this changelog.
- Dependabot configuration for Bun dependencies and GitHub Actions.

### Changed

- Updated the action runtime from Node.js 20 (`using: node20`) to Node.js 24
  (`using: node24`), the current GitHub Actions JavaScript runtime.
- Raised the minimum Ruby version from 3.2 to 3.3, matching the requirements of
  current Fontist dependencies (`marcel` 2.1, `git` 6.1, `parallel` 2.3), and
  updated runner matrices and documentation accordingly.
- Updated dependencies: `@actions/cache` 6.3.0, `@actions/core` 3.0.1,
  `@actions/glob` 0.7.0, `@actions/tool-cache` 4.0.0, `execa` 10.2.1,
  `semver` 7.8.6, TypeScript 7.1.2, `@types/node` 24.x, Prettier 3.10.3.
- Moved build and type-checking tooling (`bun`, `prettier`, `typescript`,
  `@types/node`, `@types/semver`) to `devDependencies` with explicit ranges.
- Pinned Bun 1.5.0 via `packageManager` and refreshed `bun.lock`. Refreshed
  `package-lock.json` so it matches `package.json`; Bun (`bun.lock`) remains the
  build package manager.
- Made `dist/` builds reproducible by removing host-specific `__dirname`
  paths from the bundles; added `scripts/build.mjs` and stopped ignoring
  `dist/`.
- Regenerated `dist/main.js` and `dist/post.js` from source.
- Modernized `test-action.yml` and `publish-action.yml`: current action majors
  pinned to commit SHAs, least-privilege permissions, concurrency groups,
  Ubuntu/macOS/Windows matrices, cache hit/miss coverage, `fonts` input tests,
  private and local formula repository tests, and error-path tests.
- Tests now run against the checked-in `dist/` bundle after CI verifies that a
  fresh build matches it.
- Updated `README.md` for Node.js 24, current runner images, inputs/outputs
  tables, version pinning, caching, private formula repositories, permissions
  and troubleshooting.
- Updated `action.yml` metadata: added `author`, documented defaults and
  descriptions, and clarified outputs.

### Fixed

- `cache-hit` output is now set by the action.
- The Fontist installation workflow cache now saves and restores the same
  directory, so installations can be reused across jobs instead of only within
  the tool cache.
- Cache keys now include the runner architecture, runner image and Ruby
  version, preventing incompatible cached gem installations from being
  restored across runner environments.
- `fontist-version` resolution reports invalid ranges and unmatched versions
  with actionable errors instead of an assertion failure.
- Git authentication for private formula repositories no longer writes the
  token to `~/.git-credentials` or `~/.gitconfig`; the token is masked and
  passed through `GIT_CONFIG_*` environment variables.
- `formula-repos` parsing ignores comments, reports malformed lines as
  warnings, and redacts credentials from logged URLs.
- `fontist`, `fontist repo setup` and `fontist install` failures now include
  actionable context.
- Fixed the `action.yml` typo "lile" and removed invalid `value` fields from
  outputs for a JavaScript action.
- Replaced the deprecated `play` branding icon with `type`.

## [2.1.0] - 2026-03-12

### Added

- Ruby 3.2+ version check with instructions to use `ruby/setup-ruby@v1`.
- Support for private formula repositories via the `formula-repos` and
  `github-token` inputs.
- Tested platform matrix covering Ubuntu, macOS and Windows runners.

### Fixed

- Windows wrapper script calls `ruby` explicitly.
- Retry `fontist update` after clearing cached formulas on failure.
- Default `cache-dependency-path` now includes `manifest.yml` and
  `manifest.yaml`.

### Changed

- Fontist versions are resolved from the RubyGems API instead of GitHub tags.
- Updated GitHub Actions dependencies and README documentation.

## [2.0.1] - 2024-02-10

### Fixed

- Cache handling when multiple `fontist/setup-fontist` steps run in one
  workflow.

## [2.0.0] - 2024-02-10

### Added

- Cache the Fontist gem installation and `~/.fontist` between workflow runs.
- Semver range support for `fontist-version`.
- Wrapper scripts that isolate the Fontist installation from system Ruby.

## [1.0.1] - 2024-01-25

### Fixed

- Minor release fixes to the initial action and publishing workflow.

## [1.0.0] - 2024-01-25

### Added

- Initial release of `fontist/setup-fontist`.

[2.2.0]: https://github.com/fontist/setup-fontist/compare/v2.1.0...v2.2.0
[2.1.0]: https://github.com/fontist/setup-fontist/compare/v2.0.1...v2.1.0
[2.0.1]: https://github.com/fontist/setup-fontist/compare/v2.0.0...v2.0.1
[2.0.0]: https://github.com/fontist/setup-fontist/compare/v1.0.1...v2.0.0
[1.0.1]: https://github.com/fontist/setup-fontist/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/fontist/setup-fontist/commits/v1.0.0
