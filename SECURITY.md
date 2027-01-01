# Security Policy

## Supported versions

| Version | Supported |
|---------|-----------|
| `v2.x`  | ✅ Security fixes are released for the latest `v2.x` release |
| `v1.x`  | ❌ No longer supported |

## Reporting a vulnerability

Please report security issues **privately** using GitHub's private vulnerability
reporting:

[Report a vulnerability](https://github.com/fontist/setup-fontist/security/advisories/new)

Do not open a public issue for a suspected vulnerability. Include:

- the affected release or commit,
- the workflow or inputs needed to reproduce the issue,
- the potential impact, and
- any suggested mitigation.

We will acknowledge the report, investigate it, and coordinate disclosure and a
fix release through the private advisory.

## Security model and recommendations

- **Token handling:** `github-token` is masked with the Actions secret masker.
  For private formula repositories it is passed to child `git` processes
  through `GIT_CONFIG_*` environment variables rather than written to
  `~/.gitconfig` or `~/.git-credentials`. Use a short-lived, least-privilege
  token scoped only to the repositories Fontist must read.
- **Workflow permissions:** The action only needs `contents: read` from the
  workflow token for normal use. Cache operations use the runner's cache
  service token, not `GITHUB_TOKEN`.
- **Version pinning:** Pin a full commit SHA (or at least an exact release tag)
  when you need immutable builds. Floating major tags such as `v2` move as new
  releases are published.
- **Untrusted input:** Do not pass untrusted pull request input into
  `formula-repos`, `fonts` or `cache-dependency-path`. The action runs on the
  runner with the job's permissions.
- **Private formula repositories:** Access is limited to the token supplied in
  `github-token`. The default `GITHUB_TOKEN` only covers the repository running
  the workflow.
- **Caches:** Installation and `~/.fontist` caches are scoped by repository,
  branch/ref and key. Key generation includes Fontist version, operating
  system, architecture and the hash of `cache-dependency-path`.

## Dependency advisories

Dependencies are pinned in `bun.lock` and monitored with Dependabot and
`bun audit`. At the time of the `v2.2.0` release, `@actions/glob` (and its
transitive `minimatch` dependency) had moderate advisories without a compatible
fixed version available upstream; updates will be picked up when
`@actions/glob` publishes a fix.
