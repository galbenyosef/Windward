# Windward security roadmap

First pass, 4 December 2026. This is the security pillar of the product: inventory, distribution integrity, and the ability to change surrounding infrastructure later. It is not a plan to put post-quantum algorithms inside the renderer.

Policy context and the sources actually read: [WINDWARD_SECURITY.md](WINDWARD_SECURITY.md). The living inventory: [WINDWARD_CRYPTO_INVENTORY.md](WINDWARD_CRYPTO_INVENTORY.md). The checks and the signing evaluation: [WINDWARD_SUPPLY_CHAIN.md](WINDWARD_SUPPLY_CHAIN.md).

Windward stays a single HTML file. Security work that needs a new runtime dependency, a larger page, or a crypto API in `source/*.js` has to justify that cost against this constraint. The dev gate added here has no runtime dependency and does not change `index.html`.

## Now

Landed in this change, still subject to independent review and merge:

- Four records: this file, the security overview, the cryptographic inventory, and the supply-chain note.
- `source/security-gate.mjs` and `source/security-allowlist.json`.
- The size gate, the pre-commit hook’s budget step, and a GitHub Actions workflow run that gate.
- A generated SHA-256 manifest and a CycloneDX 1.5-shaped SBOM under `dist/`, gitignored, unsigned.

No rendering code, no hand-edit of `index.html`, no Pages publish, no new cryptographic algorithm.

## Next, and only with founder approval

These are missing controls. They are not claims that the current page has been tampered with.

1. Confirm, on both Origin and `jordanz00/Windward`, the host settings this repo cannot see: branch protection, required reviews, secret scanning, and push protection. Turn on what is still off. That is a GitHub setting, not a patch.
2. Pin `actions/checkout` and `actions/setup-node` to commit SHAs after reading the tag the workflow should track. The gate already records that the refs float. It does not guess the SHA.
3. When a release is worth signing: GitHub artifact attestations for the built `index.html`, and a detached minisign or GPG signature if the file must be checked away from GitHub. Publish the public key somewhere other than the Pages host under test. Leave experimental post-quantum modes off. Update the manifest’s `signature` field only when a real signature exists.
4. On each Pages remirror, compare the published `index.html` SHA-256 to the Origin file for that commit. A match is a consistency check. It becomes an authenticity check only after step 3.
5. Keep Node versions in the workflows aligned with `package.json` `engines` when someone next touches those workflows. The budget job still installs Node 20; engines and the security job say 22.

Signing and publishing stay on the founder approval list in `company/POLICIES.md`.

## Later, when the tool is the stable default

- Prefer the signing tool’s stable ML-DSA (FIPS 204) or, if that tool’s hash-based option is the one it supports cleanly, SLH-DSA (FIPS 205). Do not vendor either algorithm. Do not switch AEI’s SHA-256 to SHA-384 unless a new evidence schema needs it; do not rewrite old evidence rows.
- Watch GitHub Pages and Let’s Encrypt for TLS 1.3 hybrid key agreement (the advisory points at RFC 10024; that RFC was not read here) and for certificate algorithms that are not RSA. Record a new observation in the inventory when it is actually negotiated. The app still will not configure it.
- The first real npm dependency, if one is ever justified, enters `source/security-allowlist.json` with a lockfile in the same change. Add a vulnerability scan only then, using a maintained tool, and keep it out of `index.html`.
- The optional dev-only `ws` require in the WebGPU harness should be a declared, locked dev dependency or dropped. It must stay out of the packed page.

## Out of scope

- Implementing ML-KEM, ML-DSA, SLH-DSA, LMS, XMSS, or any other primitive in this repository.
- Treating CNSA 2.0 parameter sets (ML-KEM-1024, ML-DSA-87, AES-256, SHA-384/512) as requirements for a public graphics page.
- Replacing `hash21`, `mulberry32`, or `Math.random` with a cryptographic function.
- A crypto abstraction layer in the graphics engine.
- Claiming the December 2026 advisory’s unnamed discoveries have broken a named standard.
- Shipping a post-quantum library so the SBOM contains a PQ component.
- Raising size ceilings to make room for signatures inside the HTML file. A detached signature or an attestation lives beside the file.

## Recursive review

Trigger a review when any of these change: a `package.json` dependency, a lockfile, a GitHub Action, the packer’s file list, a new `crypto` or `fetch(` call, the Pages host, the TLS observation, or the hash algorithm in `tools/aei`.

The review is: run `node source/security-gate.mjs`, update the inventory if a row changed, and say whether the change is a present gap or a future migration. The implementer who made the change does not approve it. The gate output is evidence for a separate reviewer, not a self-certification.

The manifest and SBOM are regenerated on each run. They are not protected baselines. Corrections to these markdown records are edits with a date. Corrections to AEI evidence, if a hash migration ever happens, are new records that name what they supersede.
