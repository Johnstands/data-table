---
title: "Publishing to npm from GitHub Actions: EOTP with tokens, E403 with a default trusted publisher"
date: 2026-12-20
category: integration-issues
module: release
problem_type: integration_issue
component: development_workflow
symptoms:
  - "npm publish in the release workflow failed with EOTP: This operation requires a one-time password"
  - "After switching to trusted publishing, npm publish failed with E403 Forbidden, OIDC permission denied for this action"
  - "npmjs.com showed the trusted publisher as Status: Valid while every publish was refused"
root_cause: config_error
resolution_type: config_change
severity: high
retire_when: "npm makes direct publish the default for a new trusted publisher; check whether the Allow npm publish box still starts unticked"
tags:
  - npm
  - trusted-publishing
  - oidc
  - github-actions
  - release
  - provenance
---

# Publishing to npm from GitHub Actions: EOTP with tokens, E403 with a default trusted publisher

## Problem

`@jxyeverfight/data-table` is published by `.github/workflows/release.yml` when a `v*` tag is pushed. Getting the first two releases out took three failed runs, none of them caused by the workflow's code: each was an npm account or package setting, and npmjs.com gave no hint before a publish was tried.

## Symptoms

- With an npm token in the `NPM_TOKEN` secret: `npm error code EOTP` / `This operation requires a one-time password`. A run can't type a code.
- With trusted publishing set up: `npm error 403 ... OIDC permission denied for this action`, after the tests passed and the provenance statement was signed.
- The trusted publisher's card on npmjs.com said **Status: Valid** throughout, and its four fields matched the workflow exactly.

## What Didn't Work

- **An ordinary granular access token.** The account requires two-factor authentication for publishing, so every publish with it asked for a one-time password.
- **Re-running with an updated token that still lacked the bypass.** Same `EOTP`.
- **Checking the four trusted-publisher fields** (owner, repository, workflow filename, environment). They were right; the 403 came from a fifth setting.

## Solution

Two settings on npmjs.com, nothing in the workflow:

1. **First publish of a new package:** use a granular access token created with **"Bypass two-factor authentication"** ticked, stored as `NPM_TOKEN` in the `npm` GitHub environment. 0.1.0 went out this way. npm prints a notice that bypass tokens are being restricted for publishing, so treat this as a one-off.
2. **Every release after:** trusted publishing. In the package's settings on npmjs.com add a trusted publisher with
   - GitHub Actions, owner `Johnstands`, repository `data-table`
   - workflow filename `release.yml` (filename only, not the path)
   - environment `npm`
   - **Allowed actions: tick "Allow `npm publish`".** A new trusted publisher only allows `npm stage publish` (staged releases approved by hand on npmjs.com); its card shows "Permissions: npm stage publish". That is what the 403 meant.

   Then delete `NPM_TOKEN`, revoke the token, and set the package's Publishing access to "Require two-factor authentication and disallow tokens". Trusted publishing keeps working with that on. 0.1.1 was the first release published this way (PR #3, PR #4).

The workflow side, already in `release.yml`: `permissions: id-token: write`, `environment: npm` on the publish job, Node 24 (its bundled npm supports trusted publishing), and `npm publish --access public` with no token. Provenance is added automatically. `package.json` needs `repository.url` pointing at the GitHub repo for provenance to verify.

## Why This Works

Trusted publishing replaces a stored token with GitHub's short-lived OIDC identity, which npm matches against the trusted publisher's owner, repository, workflow file and environment. Matching those only proves who is publishing. The Allowed actions setting separately decides what that identity may do, and it starts at staging only, so a correct identity still got 403 on a direct `npm publish`.

## Prevention

- When a publish fails with 403 "OIDC permission denied for this action", check the trusted publisher's **Permissions** line before re-checking the four identity fields. "npm stage publish" alone means direct publish is off.
- A failed release run can be re-run on the same tag after fixing npm settings (`gh run rerun <id>`); nothing on GitHub needs to change. A version that never reached npm can be retagged, but a published version number can never be reused.
- To keep a manual approval step instead, leave the box unticked and change the workflow to `npm stage publish`, then approve each release on npmjs.com.

## Related Issues

- `README.md`, Publishing section: the release steps.
- `docs/solutions/performance-issues/tanstack-row-models-too-slow-at-100k-rows.md` is the other learning in this repo (unrelated area).
