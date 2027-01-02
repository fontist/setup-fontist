# Setup Fontist

[![Test action](https://github.com/fontist/setup-fontist/actions/workflows/test-action.yml/badge.svg)](https://github.com/fontist/setup-fontist/actions/workflows/test-action.yml)
[![GitHub Marketplace](https://img.shields.io/badge/Marketplace-Setup%20Fontist-purple?logo=github)](https://github.com/marketplace/actions/setup-fontist)

🔠 Install [Fontist](https://www.fontist.org/) for GitHub Actions

<table align=center><td>

```yml
- uses: fontist/setup-fontist@v2
- run: fontist install "Fira Code"
```

</table>

This action installs [Fontist](https://www.fontist.org/), a cross-platform font package manager, on GitHub Actions runners. It is available on the [GitHub Marketplace](https://github.com/marketplace/actions/setup-fontist).

- 💎 Uses Ruby to install the Fontist Ruby gem
- 🟦 Works with Windows, Ubuntu and macOS
- ⚡ Caches the installation in the runner tool cache and in the workflow cache
- 📐 Caches `~/.fontist` font installs using `cache-dependency-path`
- 🔤 Installs fonts directly through the `fonts` input
- 🔐 Supports private formula repositories with GitHub token authentication
- 🟢 Runs on the GitHub Actions Node.js 24 runtime

# Prerequisites

This action requires **Ruby 3.3 or later**. Current Fontist releases depend on gems (such as `marcel` 2.1 and `git` 6.1) that require Ruby 3.3+, so Ruby 3.2 runners must upgrade Ruby first. Most GitHub-hosted runners already provide Ruby 3.3+:

| Runner | Default Ruby | Works out of the box? |
|--------|-------------|----------------------|
| `ubuntu-latest` (26.04), `ubuntu-26.04` | 3.3+ | ✅ Yes |
| `ubuntu-24.04`, `ubuntu-24.04-arm` | 3.2 | ❌ Needs `ruby/setup-ruby` |
| `ubuntu-22.04`, `ubuntu-22.04-arm` | 3.0.2 | ❌ Needs `ruby/setup-ruby` |
| `macos-latest` (26), `macos-26`, `macos-15`, `macos-15-intel` | 3.3+ | ✅ Yes |
| `windows-latest` (2025), `windows-2022` | 3.3.14 | ⚠️ Recommended: `ruby/setup-ruby` (see [Troubleshooting](#windows-native-extension-build-failures)) |
| `windows-11-arm` | N/A | ❌ Not supported (Nokogiri lacks Windows ARM gems) |

For runners that need a newer or known-good Ruby version, add `ruby/setup-ruby@v1` before this action:

```yaml
- uses: ruby/setup-ruby@v1
  with:
    ruby-version: "3.3"
- uses: fontist/setup-fontist@v2
```

The action itself runs on the **Node.js 24** runtime built into the runner. No Node.js setup is required for normal use. Self-hosted runners must run runner version 2.328.0 or later; GitHub Enterprise Server requires 3.16 or later.

# Usage

```yaml
on: push
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: fontist/setup-fontist@v2
      - run: fontist install "Fira Code"
```

## Inputs

| Input | Description | Default |
|-------|-------------|---------|
| `fontist-version` | Version of Fontist to install: `latest`, an exact version such as `3.0.72`, or a semver range such as `3.x` or `~3.0.0`. | `latest` |
| `github-token` | Token used to access private formula repositories. Uses the workflow's `GITHUB_TOKEN` by default. Pass a PAT for repositories in other organizations. | `${{ github.token }}` |
| `formula-repos` | Multiline list of private Fontist formula repositories, one `NAME URL` pair per line. Blank lines and lines starting with `#` are ignored. | `""` |
| `fonts` | Fonts to install with `fontist install`. Use one font per line, or separate names with commas or semicolons. | `""` |
| `cache` | Cache the Fontist installation and `~/.fontist` using `@actions/cache`. Set to `false` to disable the workflow cache. | `true` |
| `cache-dependency-path` | Multiline list of globs hashed to build the `~/.fontist` cache key. If no files match, `~/.fontist` is not cached. | `manifest.yml`<br>`manifest.yaml` |

## Outputs

| Output | Description |
|--------|-------------|
| `fontist-version` | The version of Fontist that was installed (for example, `3.0.72`). |
| `cache-hit` | `true` if Fontist or its font data was restored from the runner tool cache or workflow cache, `false` if Fontist was freshly installed. |

```yaml
- uses: fontist/setup-fontist@v2
  id: setup-fontist
- run: echo "Installed Fontist ${{ steps.setup-fontist.outputs.fontist-version }}"
```

# Version pinning

- **`fontist/setup-fontist@v2`** (recommended for most users) follows the latest v2.x release. The `v2` major tag is moved on every v2.x release.
- **`fontist/setup-fontist@v2.2.0`** pins an exact release for reproducible builds.
- **`fontist/setup-fontist@<full-commit-sha>`** pins an immutable commit and is the strongest supply-chain option. Dependabot can keep SHA pins updated when configured for `github-actions`.

Existing `v1` tags remain available for older workflows. See [CHANGELOG.md](CHANGELOG.md) for release history.

# Scenarios

## Install fonts directly

Pass fonts through the `fonts` input instead of running `fontist install` in a separate step:

```yaml
- uses: fontist/setup-fontist@v2
  with:
    fonts: |
      Fira Code
      Inter
```

```yaml
- uses: fontist/setup-fontist@v2
  with:
    fonts: Fira Code, Inter
```

Fonts are installed after formula repositories are set up, so fonts from private formula repositories can be requested here too.

## Install a specific version

```yaml
- uses: fontist/setup-fontist@v2
  with:
    fontist-version: "3.0.72"  # or "3.x" or "~3.0.0"
```

## Use with a manifest file

Create a `manifest.yml` file in your repository:

```yaml
# manifest.yml
Fira Code:
- Regular
- Bold
Source Sans Pro:
- Regular
```

Then install it in your workflow. The default `cache-dependency-path` already includes `manifest.yml` and `manifest.yaml`, so changing the manifest produces a new `~/.fontist` cache key:

```yaml
- uses: fontist/setup-fontist@v2
- run: fontist manifest install manifest.yml
```

## Private formula repositories

Provide private formula repositories with `formula-repos` (one `NAME URL` pair per line):

```yaml
- uses: fontist/setup-fontist@v2
  with:
    # The default GITHUB_TOKEN can read the current repository.
    # Use a PAT for formula repositories in other organizations.
    github-token: ${{ secrets.PRIVATE_FONTS_TOKEN }}
    formula-repos: |
      acme https://github.com/acme/fontist-formulas.git
      corp https://github.com/corp/fonts.git
    fonts: Acme Custom Font
```

The token is masked in logs and passed to `fontist` through the `GIT_CONFIG_*` environment variables, so it is not written to `~/.gitconfig` or `~/.git-credentials`. `GIT_TERMINAL_PROMPT` is disabled to fail fast instead of hanging on authentication prompts. Git 2.31 or later is required for this mechanism.

> **Note:** `${{ github.token }}` is scoped to the current repository by default. To access private formula repositories in other organizations, pass a [Personal Access Token](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/creating-a-personal-access-token) with read access to those repositories (for example, a fine-grained token with **Contents: Read**, or a classic token with `repo` scope).

## Disable caching

```yaml
- uses: fontist/setup-fontist@v2
  with:
    cache: false
```

`cache: false` disables the workflow cache (both the installation cache and the `~/.fontist` data cache). The runner's local tool cache is still checked if a previous step in the same job already installed Fontist.

## Custom cache key

By default, the `~/.fontist` cache key is derived from `manifest.yml` and `manifest.yaml`. Include any files that describe the fonts you install so cache entries are invalidated when they change:

```yaml
- uses: fontist/setup-fontist@v2
  with:
    cache-dependency-path: |
      fonts/requirements.yml
      **/manifest.yml
```

If no files match the globs, `~/.fontist` is not cached (the Fontist installation itself is still cached). To cache fonts installed through the `fonts` input, reference a file that lists them in `cache-dependency-path` or use a manifest file.

## Caching behavior

1. **Runner tool cache (`$RUNNER_TOOL_CACHE`)** — reused within the same job and on persistent self-hosted runners.
2. **Workflow cache (installation)** — keyed by Fontist version, operating system, architecture, runner image (`ImageOS`) and Ruby version (`fontist-<version>-<os>-<arch>-<image>-ruby-<ruby>-installation`). Restored in later jobs and workflow runs before falling back to `gem install`. Including the runner image and Ruby version prevents native gem installations from being reused across incompatible environments.
3. **Workflow cache (`~/.fontist`)** — keyed by Fontist version, OS, architecture and the hash of `cache-dependency-path`; saved by the action's `post` step.

If cache restore or save fails, the action logs a warning and continues with a fresh installation.

# Recommended permissions

Only repository read access is normally needed:

```yaml
permissions:
  contents: read
```

`@actions/cache` uses the runner's cache service token, not `GITHUB_TOKEN`, so no `actions:` permissions are required for caching. To read a private formula repository in the same repository, the default `contents: read` token is sufficient. For private formula repositories in another organization, use a PAT with read access as described above.

# Troubleshooting

## Ruby version too old

If you see `Ruby 3.3.0+ is required, but found Ruby 3.2.3`, your runner's default Ruby is too old. Add `ruby/setup-ruby@v1` with `ruby-version: "3.3"` before this action; see [Prerequisites](#prerequisites).

## Windows native extension build failures

On Windows runners, `gem install fontist` can fail with `Failed to build gem native extension`. Install a specific Ruby version before using this action:

```yaml
- uses: ruby/setup-ruby@v1
  with:
    ruby-version: "4.1"
- uses: fontist/setup-fontist@v2
```

See [issue #17](https://github.com/fontist/setup-fontist/issues/17) for details.

## Windows ARM not supported

**Windows ARM (`windows-11-arm`) is not currently supported** because [Nokogiri](https://github.com/sparklemotion/nokogiri), a dependency of Fontist, does not provide native gems for Windows ARM. The test workflow includes an experimental Windows ARM job; when it passes, Nokogiri has added Windows ARM support.

## Private formula repository authentication fails

- Confirm `github-token` has read access to the repository URL. The default `GITHUB_TOKEN` only covers the repository running the workflow.
- For cross-organization access, pass a PAT (fine-grained **Contents: Read**, or classic `repo` scope).
- Check the repository URL uses `https://github.com/...` (HTTPS). Token authentication is applied to `https://github.com/` URLs.
- Malformed `formula-repos` lines are skipped with a warning; each line must contain exactly `NAME URL`.

## Fontist version not found

`fontist-version` is resolved against the versions published on RubyGems. If no version matches, the action lists the latest available version. Check the requested range and retry.

## Cache warnings or misses

- `cache-dependency-path` globs are evaluated in the workspace. If no files match, `~/.fontist` is not cached.
- Workflow caches are scoped to a branch/ref and key; caches saved on one branch may not be visible to another.
- Installation cache keys include the OS, architecture, runner image and Ruby version, so incompatible environments are kept separate.
- A cache save for an existing key is skipped or logged as informational; this does not affect the job.

## Self-hosted runner and Node.js runtime

This action declares `using: node24`. Update self-hosted runners to version 2.328.0 or later (GitHub Enterprise Server 3.16 or later). Older runners that cannot run Node 24 actions will fail before the action starts.

# Development

This action is built with [Bun](https://bun.sh/) and runs on the Node.js 24 runtime (`using: node24` in `action.yml`). Node.js 24 is used for type checking and unit tests. The Bun version is pinned to `1.5.0` through `packageManager` in `package.json`, and dependencies are locked in `bun.lock`. `package-lock.json` is kept in sync for npm tooling; `bun.lock` is authoritative for builds.

```bash
# Install dependencies (locked)
bun install --frozen-lockfile

# Build the action (compiles src/main.ts and src/post.ts to dist/)
bun run build

# Type check
bun run lint

# Run unit tests
bun run test

# Validate action.yml metadata for GitHub Marketplace
bun run validate:action

# Check formatting
bun run format:check

# Format source files
bun run format
```

`bun run build` is deterministic: `scripts/build.mjs` defines `__dirname` for bundled CommonJS dependencies so local checkout paths never appear in `dist/`, and fails if any machine-specific path leaks into the committed bundles. The compiled `dist/main.js` and `dist/post.js` files are committed to the repository; CI rebuilds them from source and fails if `dist/` is stale.

**Testing:** Tests run in GitHub Actions on `.github/workflows/test-action.yml` across Ubuntu, macOS and Windows runners. The workflow validates metadata and workflows (`actionlint`, `zizmor`), verifies the committed `dist/` bundle, exercises fresh installs, tool-cache hits, cross-job workflow cache restores, cache-disabled mode, the `fonts` input, private formula repositories and error paths. Open a pull request to trigger the full matrix.

# Support

See [SUPPORT.md](SUPPORT.md) for how to get help. Report security issues privately as described in [SECURITY.md](SECURITY.md).

# License

The scripts and documentation in this project are released under the [MIT License](LICENSE).

# Contributions

This GitHub Action was originally created by @jcbhmr for the [Typst project](https://github.com/typst-community/typst.js) and contributed to [Fontist](https://www.fontist.org).

Huge thanks to @jcbhmr for the tremendous effort in improving the Fontist ecosystem!
