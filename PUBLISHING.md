# Publishing

Local-only release flow. No GitHub Actions auto-publish.

## Prerequisites

- Logged into npm: `npm whoami` → `rookie-ricardo`
- If publish asks for 2FA: use `npm publish --otp=<code>` or a granular token with Bypass 2FA
- Clean git working tree on `main`

## SemVer

| Bump | When |
|---|---|
| **major** (`2.0.0`) | Breaking API / behavior change |
| **minor** (`1.1.0`) | Backward-compatible features |
| **patch** (`1.0.1`) | Backward-compatible fixes / docs-only npm refresh |

From `1.0.0` onward, treat public Facade signatures and documented error semantics as the contract.

## Release steps

```bash
# 1) Decide version and edit files
#    - package.json "version"
#    - CHANGELOG.md (add a new ## [x.y.z] section)
#    - README only if API/docs changed

# 2) Verify (live upstream; needs network)
npm test
npm run build

# 3) Commit on main
git add -A
git commit -m "Release vX.Y.Z."
git push origin main

# 4) Tag (annotated)
git tag -a vX.Y.Z -m "vX.Y.Z"
git push origin vX.Y.Z

# 5) Publish to npm
npm publish --access public
# or, with OTP:
# npm publish --access public --otp=123456

# 6) Confirm
npm view cn-market-data version
```

`prepublishOnly` already runs `build` + `test` before the registry upload.

## Checklist

- [ ] `package.json` version matches intended release
- [ ] `CHANGELOG.md` has the same version section
- [ ] Tests / build green
- [ ] `main` pushed
- [ ] Annotated tag `vX.Y.Z` pushed
- [ ] `npm publish` succeeded
- [ ] `npm view cn-market-data version` shows the new version

## Do not

- Force-push tags already published to npm
- Reuse a version string after a successful publish (bump instead)
- Commit `.npmrc` tokens or OTP secrets
