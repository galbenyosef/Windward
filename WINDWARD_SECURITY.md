# Windward security

First pass, 4 December 2026. Windward is a standalone browser WebGPU page: one HTML file, no account, no server of its own. It is not a National Security System. Commercial National Security Algorithm Suite 2.0 (CNSA 2.0) is guidance for those systems. This repository does not implement CNSA 2.0, and it does not implement cryptographic primitives.

The work in this pass is an inventory, a supply-chain check, and an honest split between algorithms Windward runs, algorithms the browser runs, and algorithms the host runs. Transport security (HTTPS) and artifact authenticity (a signature a person can check) are different controls. The page has the first only when GitHub Pages serves it. It does not have the second.

Related records: [WINDWARD_CRYPTO_INVENTORY.md](WINDWARD_CRYPTO_INVENTORY.md), [WINDWARD_SUPPLY_CHAIN.md](WINDWARD_SUPPLY_CHAIN.md), [WINDWARD_SECURITY_ROADMAP.md](WINDWARD_SECURITY_ROADMAP.md). Product gates: [DEVELOPMENT_STANDARDS.md](DEVELOPMENT_STANDARDS.md). Publish path: [OPERATIONS/RELEASE.md](OPERATIONS/RELEASE.md).

An implementer wrote this pass. Running the gate below is a self-check. It is not independent approval. Signing a release or publishing the Pages mirror is a founder decision (`company/POLICIES.md`, level 4).

## Sources read for this pass

Fetched and read on 4 December 2026:

- NSA press release, 2 December 2026, “NSA Advises Immediate Transition to Post-Quantum Cryptography to Protect National Security Systems,” from `nsa.gov` (article 4662430). It tells National Security Systems owners, operators, and vendors to accelerate a move to post-quantum cryptography and to implement CNSA 2.0. It says frontier SI companies disclosed recent discoveries that affect some cryptographic systems now in use, together with the existing quantum-computing concern. It does not name those discoveries or the systems. It does not say that NIST’s post-quantum standards are broken.
- NSA cybersecurity advisory “Immediate Actions to Push Toward Post-Quantum,” document PP-26-4956, December 2026, version 1.0. The text was read from the American Hospital Association’s copy of that PDF. A `media.defense.gov` original was not fetched. Footnote 1 of the advisory says CNSA 2.0 is the post-quantum suite approved for national security systems, and that “PQC” in the advisory means that suite when the audience is an NSS. The six actions are: inventory cryptography; move TLS services to TLS 1.3 with approved profiles (hybrid key agreement pointed at IETF RFC 10024, which was not fetched); stand up post-quantum certificate authorities; replace certificates and re-sign software and firmware; update products so those features can be turned on; isolate what cannot be upgraded and watch for weak algorithms. The appendix table for CNSA 2.0 lists AES-256 (FIPS 197), ML-KEM-1024 (FIPS 203), ML-DSA-87 (FIPS 204), SHA-384 or SHA-512 (FIPS 180-4), LMS/XMSS for firmware and software signing (NIST SP 800-208), and SHA-3 only for internal hardware integrity. The advisory’s table does not list SLH-DSA.
- NIST Post-Quantum Cryptography project page (`csrc.nist.gov/projects/post-quantum-cryptography`). NIST released three standards in August 2024: FIPS 203 ML-KEM, FIPS 204 ML-DSA, FIPS 205 SLH-DSA. The page says those three are the foundation for most deployments and can be used now, that Falcon and HQC were selected for further standardization, and that NIST IR 8547’s timeline removes quantum-vulnerable algorithms from NIST standards by 2035. The IR itself was not fetched.
- FIPS 203, 204, and 205 publication pages (final, 13 August 2024). ML-KEM is a key-encapsulation mechanism with parameter sets ML-KEM-512, ML-KEM-768, and ML-KEM-1024, believed secure against a quantum adversary. ML-DSA and SLH-DSA are signature schemes; the ML-DSA page says the same about a large-scale quantum computer. SLH-DSA is the stateless hash-based scheme from SPHINCS+. The FIPS 203 page has a planning note (17 November 2025) that an issue will be corrected later. The FIPS 204 page has a planning note (31 July 2026) about several minor issues. The errata spreadsheets were not fetched. Those notes are not a finding that the standards have failed, and this pass does not treat them as one.

The CNSA 2.0 FAQ PDF and the Ars Technica summary were not used. Claims below come from the pages listed here or from this repository.

## What this pass found

No cryptographic library ships in the page. No Web Crypto calls. No hand-written cipher, key agreement, or signature. No npm dependencies in the root package, `tools/aei`, or `tools/company-os`. No lockfile. The only SHA-256 in the repo is Node’s `createHash("sha256")` in `tools/aei/src/registry/hash.ts`, used to hash AEI evidence rows. It is not in `index.html`.

The page’s one external URL is the social preview image `https://jordanz00.github.io/Windward/media/lagoon.jpg`, written by `source/build.mjs` into `og:image`. The running app does not fetch it. `source/security-allowlist.json` names that URL. Any other external URL in the packed page fails the gate.

GitHub Pages TLS is not configured here. A handshake from this environment on 4 December 2026, about 12:15 PM EST, to `jordanz00.github.io:443` negotiated TLS 1.3, cipher `TLS_AES_128_GCM_SHA256`, ephemeral X25519 (253-bit), peer signature RSA-PSS. The leaf certificate was `CN=*.github.io`, Let’s Encrypt `CN=YR1`, RSA 2048, signature RSA-SHA256, not before 30 September 2026 7:44:46 PM EDT, not after 29 December 2026 6:44:45 PM EST. OpenSSL 3.0.13 verified the chain. That OpenSSL cannot offer the group `X25519MLKEM768`, so the probe does not show whether Pages would negotiate a hybrid key agreement with a client that offers one. Windward cannot modernize that TLS by editing the HTML file.

There is no release signature. A person who downloads `index.html` can hash it and compare, and cannot cryptographically bind that hash to a publisher. That is a missing control, not a discovered compromise of the current page.

Procedural noise (`hash21` in WGSL, `hash21xz`, `mulberry32`, the linear congruential `seeded` helper, `Math.random` in audio) is not cryptography. Replacing it with SHA-256 or a post-quantum algorithm would not secure anything.

## Actual gaps and future migration

These are separate lists on purpose.

Gaps and missing controls, current:

- Releases are unsigned. The Pages mirror is a copy onto `jordanz00/Windward` after Origin `main` lands (`OPERATIONS/RELEASE.md`). Nothing in CI compares the live file to a signed statement.
- GitHub Actions are referenced as `actions/checkout@v4` and `actions/setup-node@v4`. Those are floating tags.
- Deferred startup code is `eval` of `text/plain` scripts embedded in the same HTML file (`ww-deferred-*`). The trust boundary is the file. The gate allows only that shape.
- Host settings that this repo cannot see: branch protection, required reviews, secret scanning, and push protection on Origin and on the Pages repository.

Future migration, not a current break of the page:

- The observed Pages certificate is RSA and the negotiated key agreement was X25519. A cryptographically relevant quantum computer would change the long-term strength of those public-key algorithms. The HTML is public, so recorded traffic does not carry a user secret. Replacing the certificate and the key agreement is GitHub’s and Let’s Encrypt’s work.
- CNSA 2.0 prefers SHA-384 or SHA-512 for NSS. AEI’s evidence hash is SHA-256. SHA-256 is a hash, not a public-key algorithm. This pass leaves it in place. A later change would be a new evidence schema, not an edit of old rows.
- ML-DSA and SLH-DSA are candidates for a future release signature once a maintained tool offers them as a stable default. They are not used now. ML-KEM would matter for the host’s TLS, not for the graphics code.

The advisory’s undisclosed discoveries are not assigned to any algorithm in this inventory. This pass does not claim that TLS 1.3, SHA-256, RSA, X25519, or FIPS 203/204/205 are broken.

## Controls added

`source/security-gate.mjs` is a Node script with no npm dependencies. It is not packed into `index.html`. `node source/budget-gate.mjs` runs it after the size checks, so `node source/build.mjs` does too. `.github/workflows/security-gate.yml` runs it on every push and pull request. `.github/workflows/budget-gate.yml` still runs the size gate, which now includes this script, on product changes.

The script fails the command if the packed page or `index.html` gains an unexpected external URL, a Web Crypto or Node crypto call, a network API (`fetch(`, WebSocket, and the others named in the script), a `script src`, or an `eval` that is not a same-file deferred chunk. It fails if any `package.json` gains a dependency that is not listed in `source/security-allowlist.json`, or if a lockfile appears while that list is empty. It checks that `tools/aei/src/registry/hash.ts` uses SHA-256 only. It scans tracked text for secret-shaped tokens (cloud access-key ids, private-key blocks, GitHub, Slack, Anthropic, Google API, and npm tokens). The pattern list lives in the script so the docs do not carry sample secrets.

On success it writes `dist/windward-release-manifest.json` (SHA-256 of the page and the build inputs) and `dist/windward-sbom.json` (a CycloneDX 1.5-shaped inventory). Both are gitignored. They are regenerated, not a baseline to overwrite. The CycloneDX CLI was not added and did not validate the file.

Nothing in this pass changes shaders, simulation, or the bytes of `index.html`.

## What stays outside the app

| Control | Where it actually lives |
| --- | --- |
| HTTPS, certificates, TLS version, cipher suite | GitHub Pages and the browser |
| Account authentication, signed commits, branch protection, secret scanning | GitHub settings for Origin and for `jordanz00/Windward` |
| A future post-quantum certificate or hybrid key agreement | The host and the browser, when they ship it |
| Release signature or SLSA provenance | Not implemented. Founder approval before any signing workflow |
| AEI evidence hashes | `tools/aei`, development records, not the island |

## Signing

Evaluated, not adopted. See [WINDWARD_SUPPLY_CHAIN.md](WINDWARD_SUPPLY_CHAIN.md). The recommendation is to keep classical, maintained signing (GitHub artifact attestations for a CI-built page, and a detached minisign or GPG signature if a file must be checked away from GitHub) until a post-quantum signature is the stable default in that same tool. Experimental algorithms stay out. No PQ library is vendored.

## Reviewing this again

After a new dependency, a workflow change, a new packed source file, a new hash use, or a change to how the page is published: run `node source/security-gate.mjs`, read the findings, and update the inventory and the roadmap in the same change. Do not mark that review successful without the command’s output.
