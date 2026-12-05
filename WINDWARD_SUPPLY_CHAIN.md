# Windward supply chain

First pass, 4 December 2026. The product artifact is `index.html`, packed from `source/` by `node source/build.mjs`. The packer is deterministic from those inputs: it does not stamp the date into the file. Comments and spare whitespace are stripped unless `--dev`. Names stay. Reviewers rebuild; they do not hand-edit `index.html`.

Companion docs: [WINDWARD_SECURITY.md](WINDWARD_SECURITY.md), [WINDWARD_CRYPTO_INVENTORY.md](WINDWARD_CRYPTO_INVENTORY.md), [WINDWARD_SECURITY_ROADMAP.md](WINDWARD_SECURITY_ROADMAP.md).

## Inventory

| Input | State on this pass |
| --- | --- |
| npm packages | None in the three `package.json` files. `engines.node` is `>=22`. |
| Lockfiles | None. The security gate treats a lockfile, while `npmDependencies` in `source/security-allowlist.json` is empty, as a failure. A future approved dependency needs both an allowlist entry and a lockfile. |
| Packed runtime | The `parts` and `deferred` arrays in `source/build.mjs`, plus `source/ui.css`. The security gate parses those arrays so the check tracks the packer. |
| External runtime network | One allowlisted URL, the `og:image` preview. No `script src`, no stylesheet link, no `fetch(`, no WebSocket in the packed page. |
| CI | `.github/workflows/budget-gate.yml` (Node 20, size gate, which now runs the security gate). `.github/workflows/security-gate.yml` (Node 22, security gate on every push and pull request). `.github/workflows/windward-daily.yml` (Node 22, company-os and AEI validate; scheduled). |
| Actions | `actions/checkout@v4` and `actions/setup-node@v4` in each workflow. Floating tags, not commit SHAs. Recorded in the generated SBOM. |
| Pages | No workflow in this repo publishes Pages. [OPERATIONS/RELEASE.md](OPERATIONS/RELEASE.md) says the mirror is `jordanz00/Windward` and that only a landed Origin `main` is remirrored. |
| Secrets in git | The security gate’s token patterns matched nothing on this pass. The daily workflow references host secrets by name. |

The budget workflow’s Node 20 and the manifest’s `>=22` are different. The security workflow installs Node 22. This pass does not change the budget workflow’s runtime. SHA-256 and the size checks exist on both.

## What the new checks do

`node source/security-gate.mjs` (also `npm run security:gate`, and the tail of `node source/budget-gate.mjs` unless `--json` or `--skip-security`):

1. Parses `source/build.mjs` and refuses to pass if the security script or its allowlist is in the packed set.
2. Reads `index.html` and the packed sources. External URLs must be absent, except the allowlisted preview URL in `index.html` and in `source/build.mjs`. Dev `*.mjs` tools may call `127.0.0.1` or `localhost` only.
3. Rejects Web Crypto, Node crypto, and network APIs in the packed page and in `index.html`. `tools/aei/src/registry/hash.ts` may call `createHash` only with `sha256`. No other file under `tools/` may use those APIs.
4. Rejects `eval` unless it executes `.textContent` of a `ww-deferred-*` element in the same file. The known call sites are places, score, ancient wreck, deep sea, stream, and bench.
5. Rejects `<script src>`, `type=module`, iframes, and external stylesheets in `index.html`.
6. Walks text files for secret-shaped tokens. It skips the gate script (the patterns live there), binaries, and files over 2 MB.
7. Reads every `package.json`. A dependency name must be in `source/security-allowlist.json`. A declared dependency requires a lockfile. A lockfile with an empty allowlist fails.
8. Writes `dist/windward-release-manifest.json` and `dist/windward-sbom.json`. Both are gitignored.

The SBOM is CycloneDX 1.5-shaped JSON produced by this script. Components are the Node engine (scope excluded), `node:crypto` at SHA-256 (scope excluded), and each GitHub Action ref (scope excluded). One service entry names GitHub Pages. The official CycloneDX CLI is not installed, and this pass did not validate the file with it. Treat the SBOM as an inventory that happens to use that schema, not as a certified attestation.

The manifest’s `schemaVersion` is 1. `algorithm` is SHA-256. `signature` is null. The note in the file says the hashes do not authenticate a publisher.

The security pass that wrote this file inspected `a22f6ae` (4 December 2026). That commit's `index.html` was 736,101 bytes, SHA-256 `760414615b9c73cc24aadce8d6c2d7405b099dfbb920fdac863352179a7235d4`, about 255 KB gzip, 214 KB brotli, and 226 KB critical gzip. Later stages changed the page. Current sizes are in `WINDWARD_SIZE_BUDGET.md` (Stage 13: 750,447 bytes, SHA-256 `5ef5be46f1f68f8256529aef357d4ab793d156ff3455f4282c9aef495fdc6a4e`, critical gzip 231.4 KiB). The ceilings are still 1024 KB. This file is the record of that pass, not a new audit.

## Automated checks and host checks

| Check | Automated in this repo | Needs the host or a person |
| --- | --- | --- |
| Unexpected external URL in the page | Yes, `security-gate` | |
| Web Crypto or other crypto API in the page | Yes | |
| Secret-shaped strings in the tree | Yes, pattern scan | GitHub secret scanning and push protection, if enabled. Not visible from the repo. |
| npm dependency allowlist and lockfile presence | Yes | A vulnerability database scan. There are no packages to scan. When the first dependency is approved, add a scanner; do not add one that is itself an unreviewed dependency before that. |
| SHA-256 manifest and SBOM | Yes, generated, not signed | Publishing them beside a release |
| `index.html` matches a fresh pack | Reviewer runs `node source/build.mjs` and looks at the diff | |
| Action tag pinned to a SHA | Recorded, not enforced | A follow-up that pins the SHAs after checking them |
| Signed commits, branch protection, required reviews | No | GitHub settings on both repositories |
| Release signature / SLSA provenance | No | Founder-approved workflow. See below. |
| Pages bytes match Origin `index.html` | No | The remirror step. This pass does not publish. |
| TLS version and certificate on Pages | No. A one-off OpenSSL probe is written up in the inventory. The gate does not open the network. | GitHub and Let’s Encrypt |
| Post-quantum TLS | No | The host and the browser |

## Distribution

Origin `jordan-zabady/windward-8148` is the engineering source. The public URL is `https://jordanz00.github.io/Windward/` on repository `jordanz00/Windward`. Copying a landed `index.html` to that repository is a publish. It is not a build. A person with the mirror credential can publish bytes that did not come from the Origin commit the manifest names. A hash comparison would catch an accidental mismatch. A signature, verified with a key that is not stored only on that same host, is what would catch a substituted file after the fact.

HTTPS on the way from Pages to the browser protects that one download against a network attacker. It does not tell a reader that the file is the Origin build, and it does not survive a later copy. A signature does not configure TLS. This pass adds neither a new TLS setup nor a signature.

The preview image is the only intentional outbound reference. It is on the same Pages host. A client that only runs the island does not request it. A social crawler might.

## Signing options

Not implemented. Adopting one is a level-4 decision (sign / publish) in `company/POLICIES.md`.

| Option | What it would bind | Algorithm today | Fit for this repo | Post-quantum readiness |
| --- | --- | --- | --- | --- |
| GitHub artifact attestations (SLSA build provenance) | A CI-built `index.html` to the workflow run and the source revision, checked with GitHub’s tools | The platform’s current signer. This pass did not re-fetch GitHub’s attestation docs. | Best fit when a release workflow is approved. No library inside the HTML. No long-lived signing key in the repo. Needs the host’s OIDC token permission, which this pass does not grant. | Depends on GitHub’s signer. Revisit when that product’s stable path is a NIST PQC signature. Do not turn on an experimental algorithm mode. |
| minisign detached signature | The file bytes, checked with a small public key | Ed25519 | Good for a person who has the file and the public key and is not logged into GitHub. The public key has to be distributed on a channel other than the Pages host being checked. | Ed25519 is a classical elliptic-curve signature. A future quantum computer is a migration concern for the signature, not a reason to skip signing now, and not a reason to ship a hand-rolled replacement. Move when minisign’s stable release verifies ML-DSA or another FIPS signature. |
| GPG or SSH signed git tag | The git tag object | Whatever key the founder holds (commonly RSA or Ed25519) | Good for developers who clone the repo. Invisible to someone who only opens the Pages URL. | Same as any classical public-key signature. Do not generate a new key in an experimental PQ mode of GPG for this project. |
| Vendored ML-DSA or SLH-DSA | A signature this repo would implement or bundle | FIPS 204 or FIPS 205 | Refused. It adds a crypto dependency, a verification story nobody’s browser performs automatically, and a chance of a non-standard implementation. | The standards exist. The maintained, interoperable tool does not yet need to live inside Windward. |
| LMS / XMSS | Firmware and software signing in the advisory’s CNSA table | Stateful hash-based (SP 800-208) | Refused. Stateful signatures are a poor fit for a single HTML file copied by hand, and Windward has no firmware. | Not a near-term Windward control. |

Recommendation: when the founder wants authentic releases, start with platform provenance for the CI artifact and, if offline checks matter, a detached minisign or GPG signature whose public key is published out of band. Keep `signature: null` in the manifest until that exists. Do not add `liboqs` or any other PQ implementation to this repository in order to look ready.

## Reproducible build

A reviewer with Node 22 (the budget workflow still uses Node 20 for the size numbers) runs `node source/build.mjs` and should see an empty diff for `index.html` if the source matches the commit. The security gate does not rewrite `index.html`. It only writes under `dist/`, which is gitignored.

The dev harness’s optional `ws` module is outside that reproduction. The page does not need it. The WebGPU gate needs a browser; that requirement is unchanged and is documented in `DEVELOPMENT_STANDARDS.md`.
