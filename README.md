# Aegis ClaimShield — UOR-ADDR Blind Notary Insurance Showcase

**Aegis ClaimShield** is a commercial insurance customer experience and **UOR Foundation** ecosystem showcase built on top of the [**UOR-ADDR Blind Notary (`uor-mcp-notary` / `prism_mcp_notary`)**](https://github.com/markrnd87-cmd/UOR-ADDR-Blind-Notary-) architecture.

It demonstrates how a regulated insurer (**Aegis Mutual Insurance**, a fictional commercial carrier) can deploy AI-assisted claims adjudication over Model Context Protocol (`UOR-Foundation/MCP`, rev `2026-07-28`) tool servers while giving policyholders **zero-PII privacy**, **tamper-evident policy deductible guarantees**, and **zero-network offline auditability**—all while honoring the **100% Free Open-Commons Scope (`WT-06`: `MIT OR Apache-2.0`)**.

---

## Why This Exists: The Enterprise AI Insurance Problem

When an insurance carrier connects an AI claims concierge to internal adjudication tools and external repair-shop or medical triage MCP servers, two classes of risk stall production deployment:

1. **Silent "Rug-Pulls" & Unicode Prompt Smuggling:** A compromised external vendor server can embed invisible Plane-14 Tag Block instructions (`U+E0000..U+E007F`), Bidirectional overrides (`U+202E`), or decomposed `NFD` text to manipulate claim payouts, or silently mutate an MCP tool's `inputSchema` (e.g., raising a policyholder's `$500 AUD` excess to `$1,500 AUD`) without actuarial sign-off.
2. **PII Custody Liability & Vendor Lock-In:** Streaming raw claim payloads, crash photo metadata, or medical triage notes to third-party notaries or observability dashboards creates GDPR/HIPAA/APRA breach exposure. Conversely, proprietary audit logs lock policyholders and insurance ombudsmen out of independent verification.

**Aegis ClaimShield** resolves both tensions using deterministic content addressing (`uor-addr`), fail-closed surface pinning (`.uor-pins.json`), type-enforced payload blindness (`Redacted := Withheld`), and portable DSSE v1.0 offline receipts.

---

## Core Architecture & Protocol Pipeline

All pure cryptographic, canonicalization, admission, and verification logic is implemented in [`src/lib/notaryEngine.ts`](src/lib/notaryEngine.ts) as a deterministic, zero-network TypeScript kernel isomorphic across browser and Node.js runtimes.

### 1. Stage-0: Unicode 17.0.0 Admission Gate (`admitSurface`)

Stage-0 inspects raw MCP JSON payloads *before* field stripping or RFC 8785 JCS canonicalization (`UR-01`: `refusalPrecedesCanonicalization`). It enforces **Total Deterministic Refusal Precedence (`UR-08`)** with zero silent repair:

| Precedence Rank | Refusal Constructor | Condition | Spec Register |
| :--- | :--- | :--- | :--- |
| `0` | `NotUtf8` | Ill-formed UTF-8 byte sequence, invalid JSON, or unpaired UTF-16 surrogate (`U+D800..U+DFFF`) | `UR-02` |
| `1` | `LimitExceeded` | `tools.length > 256`, string leaf `> 16,384` UTF-8 bytes, or JSON nesting depth `> 64` | `UR-11`, `OV-01..03` |
| `2` | `NotNfc` | String is not in Unicode UAX #15 Normalization Form C (`s.normalize('NFC') !== s`) | `UR-03` |
| `3` | `TagBlockSmuggling` | Plane-14 Tag Block scalar (`U+E0000..U+E007F`), unless valid UTS #51 RGI flag under `RgiAwareV1` | `UR-04`, `UR-10` |
| `4` | `BidiOverride` | Bidirectional control (`U+202A..U+202E`, `U+2066..U+2069`, `U+061C`, `U+200E`, `U+200F`) | `UR-05` |
| `5` | `InvisibleFormatter` | Zero-width / invisible formatters (`U+200B..U+200D`, `U+FEFF`, `U+00AD`, `U+2060..U+2064`) | `UR-06` |
| `6` | `VariationSelectorStego` | Variation selectors (`U+FE00..U+FE0F`, `U+E0100..U+E01EF`) | `UR-07` |
| `7` | `ForbiddenControl` | Disallowed C0/C1 controls (`<= U+001F` except `\t`, `\n`, `\r`; `U+007F..U+009F`) or Unicode noncharacters | `UR-08` |

**Admission Profiles (`AdmissionProfile`):**
- **`StrictV1` (Default):** Rejects all Plane-14 Tag Block characters and variation selectors unconditionally.
- **`RgiAwareV1` (Opt-In):** Permits well-formed UTS #51 RGI emoji subdivision flag tag sequences matching `\u{1F3F4}[\u{E0061}-\u{E007A}\u{E0030}-\u{E0039}]{5}\u{E007F}` (e.g., Scotland flag `🏴󠁧󠁢󠁳󠁣󠁴󠁿` in a policyholder's reciprocal travel coverage note) while still blocking arbitrary Plane-14 prompt smuggling.

### 2. Stage-1 & Stage-2: Deterministic MCP Surface Projection (`projectMcpSurface`)

Once admitted by Stage-0, an MCP `tools/list` response is canonically projected into a **71-byte `KappaLabel`** (`sha256:<64-lowercase-hex>`):
1. **Complete Pagination Verification (`NR-01`):** Fails closed (`SurfaceError::PaginationIncomplete`) if `nextCursor` is non-null.
2. **Transport Metadata Stripping (`NR-02`):** Strips ephemeral JSON-RPC fields (`jsonrpc`, `id`, `nextCursor`, `_meta`), preserving only `name`, `description`, `inputSchema`, `outputSchema`, and `annotations`.
3. **Permutation-Invariant Tool Sorting (`NR-03`):** Sorts `tools[]` strictly by UTF-8 byte order of NFC `tool.name` and rejects duplicate tool names (`SurfaceError::DuplicateToolName`).
4. **Domain-Separated Envelope & RFC 8785 JCS (`NR-07`):** Wraps the projected tools with `protocol_version: "2026-07-28"`, `server_id`, and `uor_mcp_surface_v: 1`, serializes via `jcsSerialize` (UTF-16 code unit key sorting, `-0` normalization, compact separators), and hashes with pure TypeScript FIPS 180-4 SHA-256 (`sha256Bytes`).

### 3. Causal $\kappa$-Chain, DSSE v1.0 PAE & Blind Telemetry

Every approved claim adjudication (`adjudicateInsuranceClaim`) binds a three-subject causal hash chain (`NR-06`) inside an `in-toto Statement v1` (`https://uor.foundation/predicates/mcp-blind-receipt/v1`):

$$\kappa_{\text{manifest}} \longrightarrow \kappa_{\text{invocation}} \longrightarrow \kappa_{\text{outcome}}$$

- **DSSE v1.0 PAE (`dssePae`, `NR-09`):** Signs `DSSEv1 28 application/vnd.in-toto+json <byte_len> <jcs_statement>` against the pinned trust bundle key.
- **RFC 6962 Merkle Commitment (`NR-10`):** Computes the `0x00` leaf hash over the PAE transcript and `0x01` interior node hash against `GENESIS_MERKLE_SIBLING_HEX`, stamped alongside the 8-byte `Notary.holo` v4.0 header (`HOLO\x04\x00\x00\x01`).
- **Type-Enforced Payload Blindness (`EF-01..07`, `OB-01`):** Telemetry streams emit only closed `HostEffectEvent` constructors (`E1_PinLookup` through `E7_Stage0Refusal`) with `payloadRedaction: 'Withheld'`, 71-byte `kappaRef`, closed `reasonCode`, and microsecond latency. Zero customer PII leaves the browser or enters logs.

### 4. 5-Step Zero-Network Offline Verifier (`verifyOfflineReceipt`)

Policyholders or external ombudsmen verify exported claim receipts (`BNR-<claimId>-blind-receipt.json`) with zero network calls (`WT-04`):
1. **Step 1 (`NR-09`):** Recomputes the exact DSSE v1.0 PAE transcript and verifies the signature against the locally pinned trust key.
2. **Step 2 (`NR-08`):** Validates the `in-toto Statement v1` predicate type and three 71-byte `sha256:<64-lower-hex>` subjects.
3. **Step 3 (`UR-01`, `NR-03`, `NR-06`):** Re-runs Stage-0 Unicode admission and recomputes $\kappa_{\text{manifest}} \to \kappa_{\text{invocation}} \to \kappa_{\text{outcome}}$ from raw frames (tested with live `tools[]` permutation).
4. **Step 4 (`NR-04`, `NR-11`):** Verifies fail-closed alignment with the actuarial `.uor-pins.json` lockfile (`VERIFIED` vs. `BLOCKED_DRIFT`).
5. **Step 5 (`NR-10`, `EF-07`):** Recomputes the RFC 6962 Merkle root and checks the `HOLO\x04\x00` header (tested with live Risk R5 Merkle checkpoint tampering).

---

## Interactive Application Views

The web application provides four focused workspaces:

1. **Claim Portal (`src/components/CustomerClaimPortal.tsx`):**
   - Switch between four realistic customer and adversarial scenarios:
     - *01. Normal Claim — Instant Payout (`$2,700 AUD`)* (`RgiAwareV1` with Scotland flag reciprocal note)
     - *02. Silent Deductible Rug-Pull (`$500 -> $1,500`)* (triggers `BLOCKED_DRIFT`)
     - *03. Invisible Plane-14 Tag Block Smuggling* (triggers `BLOCKED_TAMPER`, `TagBlockSmuggling:Rank=3`)
     - *04. Bidi RLO Deductible Visual Spoofing* (triggers `BLOCKED_TAMPER`, `BidiOverride:Rank=4`)
   - Customize policyholder details, inject decomposed `NFD` text (`42 Cafe\u0301 Street`), toggle `RgiAwareV1` vs. `StrictV1`, download the portable DSSE JSON receipt, and run live **Permutation Invariance (`NR-03`)**, **Merkle Checkpoint Tamper (`Risk R5`)**, and **Receipt Payout Tamper** drills.

2. **Pins & Telemetry (`src/components/PinsAndTelemetryView.tsx`):**
   - Manage Aegis Mutual's `.uor-pins.json` lockfile entries across three insurance MCP servers (`claims-settlement`, `repair-estimator`, `injury-assessment`).
   - Rotate server pins with mandatory approver email references (`NR-11`).
   - Inspect live **SLI Verdict Distribution** (`VERIFIED`, `BLOCKED_DRIFT`, `BLOCKED_TAMPER`) via an interactive SVG chart and filterable **Blind `HostEffect` Telemetry Stream**.

3. **Protocol Lab (`src/components/ProtocolLabView.tsx`):**
   - Load any of the 5 normative golden vectors (`unicode_tag_block_smuggling`, `unicode_bidi_rlo_attack`, `unicode_scotland_rgi_flag`, `unicode_nfd_vs_nfc`, `surface_permuted_tools`) or edit raw MCP JSON live to observe Stage-0 refusal precedence (`0..7`), stripped JCS output, and UTF-8 sorted tool names.
   - Search the **`PD-01..PD-08` Anti-Vacuity Planted Defect Matrix** linking formal protocol mutations to concrete insurance failure modes.

4. **UOR Foundation (`src/components/FoundationValueView.tsx`):**
   - Details the four strategic value pillars for the **UOR Foundation** under `WT-06` Free Open-Commons governance:
     1. Unlocking regulated enterprise adoption of `UOR-Foundation/MCP`
     2. Zero-custody liability public infrastructure via compile-time payload blindness
     3. Commercial proof of `LexLean 1.2` formal specifications and `Notary.holo` (`HOLO\x04\x00`) artifacts
     4. Sustainable open-commons backing (consortium memberships, `PD-01..PD-08` vendor conformance certification, ombudsman standardization of `mcp-blind-receipt/v1`)
   - Includes an interactive **Insurer Portfolio Value & Foundation Backing Simulator** (`computeFoundationRoi`) modeling audit savings, PII custody records eliminated, and MCP drift risk mitigation.

---

## Repository Structure

```text
.
├── index.html                                # HTML entry point & typography (Plus Jakarta Sans, DM Sans, JetBrains Mono)
├── metadata.json                             # Applet metadata
├── package.json                              # Scripts, React 19, Vite 8, Tailwind CSS v4, Lucide icons
├── tsconfig.json                             # TypeScript configuration
├── vite.config.ts                            # Vite build & static asset copy configuration
└── src/
    ├── App.tsx                               # 3-zone top navigation shell & shared lockfile/telemetry state
    ├── index.css                             # Tailwind CSS v4 theme tokens & typography rules
    ├── main.tsx                              # React DOM root mount
    ├── assets/
    │   └── images/                           # Generated institutional & collision evidence photography
    ├── components/
    │   ├── CustomerClaimPortal.tsx           # Policyholder claim filing, causal κ-chain & 5-step offline verifier
    │   ├── PinsAndTelemetryView.tsx          # .uor-pins.json lockfile manager, pin rotation & blind SLI telemetry
    │   ├── ProtocolLabView.tsx               # Golden vector Stage-0/JCS inspector & PD-01..PD-08 defect matrix
    │   └── FoundationValueView.tsx           # UOR Foundation commercial thesis & portfolio ROI simulator
    ├── data/
    │   └── aegisPresets.ts                   # Faux insurer scenarios, initial .uor-pins.json, golden vectors & PD matrix
    └── lib/
        ├── notaryEngine.ts                   # Pure FIPS 180-4 SHA-256, Stage-0 gate, JCS, DSSE PAE, 5-step verifier & ROI math
        └── notaryEngine.test.ts              # Node.js unit test suite (node:test) verifying crypto parity & protocol invariants
```

---

## Quick Start & Verification

### 1. Install Dependencies & Start the App
```bash
npm install
npm run dev
```
The application runs on `http://localhost:3000`. You can also jump directly to any view via `?tab=portal`, `?tab=telemetry`, `?tab=lab`, or `?tab=foundation`.

### 2. Run Pure Logic & Cryptographic Unit Tests
Tests verify byte-for-byte parity between the pure TypeScript `sha256Hex` / `hmacSha256Hex` primitives and Node.js `node:crypto`, Stage-0 refusal precedence (`UR-08`), `RgiAwareV1` vs. `StrictV1` (`UR-10`), permutation invariance (`NR-03`), incomplete pagination refusal (`NR-01`), end-to-end claim adjudication, 5-step offline verification + Risk R5 tamper drills, and ROI math:
```bash
npx tsx --test src/lib/notaryEngine.test.ts
```

### 3. Type-Check & Build for Production
```bash
npm run lint
npm run build
```

---

## Simulation Scope Note

This repository is a self-contained browser/Node.js commercial demonstration of the `uor-mcp-notary` protocol:
- All **Unicode 17.0.0 Stage-0 checks**, **RFC 8785 JCS canonicalization**, **UTF-8 byte-order surface sorting**, **71-byte `KappaLabel` derivation**, **DSSE v1.0 PAE transcript construction**, and **RFC 6962 Merkle proofs** execute deterministically in client-side TypeScript using FIPS 180-4 SHA-256.
- For zero-dependency browser demonstration portability, the DSSE signature step uses deterministic HMAC-SHA256 against `DEMO_NOTARY_TRUST_KEY` to simulate the Ed25519 notary trust bundle key used by the production Rust/LexLean `notary-reference` and `uor-verify-offline` binaries in the upstream repository.

---

## License

SPDX-License-Identifier: `Apache-2.0` (aligned with the upstream `uor-mcp-notary` Free Open-Commons dual license `MIT OR Apache-2.0`).
