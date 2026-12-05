# Windward cryptographic inventory

First pass, 4 December 2026. Method: read the source, the packer, the workflows, and the package manifests; search for Web Crypto, Node `crypto`, signature libraries, and external URLs; read the NSA and NIST documents listed in [WINDWARD_SECURITY.md](WINDWARD_SECURITY.md). Every row is one of three suppliers. A blank cell means that supplier does not provide that function.

Post-quantum algorithms are recorded only where a real function exists or where a host already performs one. Procedural hashes used for terrain, plants, and clouds are listed so they are not mistaken for cryptographic dependencies.

## Windward-implemented

| Function | Where | Algorithm | In `index.html`? | Post-quantum note |
| --- | --- | --- | --- | --- |
| Evidence row integrity | `tools/aei/src/registry/hash.ts`, called from `tools/aei/src/registry/db.ts` and `export.ts` | SHA-256 via Node `createHash("sha256")`. `content_sha256` is the canonical JSON of the payload. `row_hash` is SHA-256 over the canonical row material plus that digest, chained with `prev_hash`. | No | A hash, not a public-key algorithm. CNSA 2.0’s NSS column prefers SHA-384 or SHA-512. That preference is not applied here. No migration in this pass. A future change is a new AEI schema; old rows stay. |
| Release inventory hashes | `source/security-gate.mjs` (dev-only) | SHA-256 of `index.html` and build inputs, written to `dist/windward-release-manifest.json` | No | Same algorithm, same note. The manifest’s `signature` field is null. |
| Procedural noise | `source/shaders.js` `hash21`, `hash22`, `hash31`; `source/app.js` `hash21xz`; `source/sky.js` and `source/env.js` call the same family | Small float hash (`fract` / multiply), not a cryptographic hash | Yes, as shader and JS source | Not a security boundary. Do not replace with SHA-2 or ML-DSA. |
| Procedural seeds | `source/app.js` `mulberry32`; `source/world-gen.js` `seeded` (numerical recipes LCG); `Math.random` in `source/audio.js` | Non-cryptographic PRNGs | Yes | Not used for keys, tokens, or secrets. `crypto.getRandomValues` is not used. |
| Preference storage | `localStorage` keys `ww-q`, `ww-sfx`, `ww-fluid`; `sessionStorage` keys `ww-boot`, `wwgl`, `wwgln` | None | Yes | Quality, sound, and crash-recovery flags. Not credentials. |

No public-key generation, no certificates, no TLS stack, no password hash, no JWT, no WebCrypto `subtle` calls, and no third-party crypto package appear in `source/` or `tools/`. The security gate fails the build if a packed file or `index.html` grows one.

The AEI chain detects accidental corruption and casual edits of the evidence database. Anyone who can write the database can recompute the chain. It does not authenticate the author. That is a property of a local integrity log, not a vulnerability in the island page.

## Supplied by the browser

The page asks the browser for WebGPU, Web Audio, `localStorage`, and `sessionStorage`. It does not ask the browser to run Web Crypto.

| Function | Who configures it | What this pass can say |
| --- | --- | --- |
| HTTPS to load the page, when the page is opened from Pages | The browser validates the host certificate | Observed for `jordanz00.github.io` on 4 December 2026; details in the host table. Opening `index.html` as a local file does not use TLS. |
| Web Crypto | Not called | Absence is checked by `source/security-gate.mjs`. |
| Platform random for `Math.random` | The JS engine | Not a cryptographic RNG. |

A future browser that negotiates a hybrid or ML-KEM key agreement does that inside its TLS stack. The HTML does not select the group.

## Supplied by external infrastructure

| Function | Supplier | Observed or recorded | Windward control |
| --- | --- | --- | --- |
| TLS for `https://jordanz00.github.io/Windward/` | GitHub Pages, Let’s Encrypt | 4 December 2026, about 12:15 PM EST, OpenSSL 3.0.13: TLS 1.3, `TLS_AES_128_GCM_SHA256`, ephemeral X25519 (253-bit), peer signature RSA-PSS. Leaf `CN=*.github.io`, issuer Let’s Encrypt `CN=YR1`, RSA 2048, RSA-SHA256. Not before 30 September 2026, 7:44:46 PM EDT. Not after 29 December 2026, 6:44:45 PM EST. Chain verified (return code 0). Intermediate YR1 is RSA 2048; ISRG Root YR is RSA 4096, signed by ISRG Root X1. | None. App code cannot change the certificate or the cipher. |
| Hybrid post-quantum key agreement on that host | Unknown from this probe | OpenSSL 3.0.13 rejected the group name `X25519MLKEM768`, so this client could not offer it. The handshake that completed used X25519. | None. |
| Git hosting, account login, tokens | GitHub (Origin `jordan-zabady/windward-8148` and the Pages mirror `jordanz00/Windward`) | Workflows read `secrets.GITHUB_TOKEN` and, for the daily job, `secrets.ANTHROPIC_API_KEY`. The daily workflow prints whether the Anthropic key is non-empty. It does not print the key. No key material is in the tree. | The repo can avoid storing secrets. It cannot see whether the host has secret scanning or branch protection turned on. |
| Social preview fetch | Any client that unfurls the link | `og:image` points at `https://jordanz00.github.io/Windward/media/lagoon.jpg` | The URL is allowlisted. The island does not request it. |
| CI runner images and Action tags | GitHub-hosted runners | `actions/checkout@v4`, `actions/setup-node@v4` in three workflows | The repo chooses the ref. The refs are floating tags. |

## Quantum-vulnerable public-key use

Inside Windward’s code and npm manifests: none. There is no RSA, ECDSA, Ed25519, or Diffie-Hellman implementation, and no dependency that provides one.

Outside the process, on the host that serves the public page: the certificate chain observed above is RSA, and the negotiated key agreement was X25519. Those are future migration items for the host. They are not a defect in the shaders, and this pass does not call them a present break. AES-128-GCM, which the handshake used for the record layer, is a symmetric cipher. The advisory’s NSS column prefers AES-256. The page does not choose the suite.

SHA-256 in the AEI registry and in the dev manifest is not in that public-key list.

## FIPS 203, 204, and 205 against this architecture

| Standard | Role | Where it would sit | Decision |
| --- | --- | --- | --- |
| FIPS 203 ML-KEM | Key establishment | A TLS stack or a custom handshake | No Windward key establishment. The relevant future change is the host’s TLS, and possibly the browser’s, using a maintained stack. ML-KEM-1024 is the CNSA 2.0 parameter for NSS. Windward is not an NSS and does not add ML-KEM. |
| FIPS 204 ML-DSA | Signatures, including software | A release signature over `index.html` | Not adopted. It is the general-purpose signature in the advisory’s CNSA 2.0 table (parameter ML-DSA-87 for NSS). A future signing tool may offer it. This repo will not vendor an implementation ahead of that. |
| FIPS 205 SLH-DSA | Stateless hash-based signatures | A release signature, if a tool chooses it as the hash-based option | Not adopted. NIST presents it as a signature standard beside ML-DSA. The advisory appendix read for this pass lists ML-DSA for general signatures and LMS/XMSS for firmware. Windward has no firmware. SLH-DSA signatures are large; they do not belong inside the HTML file. |

No algorithm from these standards is experimental inside Windward, because none is implemented. “Experimental” in the roadmap means a draft or a non-default mode of a signing tool, which this pass also refuses.

## Dependency crypto

| Package manifest | Runtime dependencies | Dev dependencies | Crypto packages |
| --- | --- | --- | --- |
| `package.json` | none | none | none |
| `tools/aei/package.json` | none | none | none (Node built-in `node:crypto` only) |
| `tools/company-os/package.json` | none | none | none |

`source/wgsl-gate.mjs`, `source/ambient-audio-verify.mjs`, and `source/audio-fix-verify.mjs` optionally `require('ws')` from a local install or `/tmp/ww-gate-deps` to talk to Chrome’s DevTools socket on `127.0.0.1`. That module is not declared in a manifest, not locked, and not packed into the page. It is a dev harness, not a product dependency. The gate allows loopback URLs in those `*.mjs` tools and rejects any other host.
