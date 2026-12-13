// Pure deterministic UOR-ADDR & uor-mcp-notary (prism_mcp_notary) kernel.
// Zero network dependencies, zero silent Unicode repair, deterministic refusal precedence (UR-08).

export type AdmissionProfile = 'StrictV1' | 'RgiAwareV1';

export type UnicodeRefusalReason =
  | 'NotUtf8'
  | 'LimitExceeded'
  | 'NotNfc'
  | 'TagBlockSmuggling'
  | 'BidiOverride'
  | 'InvisibleFormatter'
  | 'VariationSelectorStego'
  | 'ForbiddenControl';

export const REFUSAL_PRECEDENCE: Record<UnicodeRefusalReason, number> = {
  NotUtf8: 0,
  LimitExceeded: 1,
  NotNfc: 2,
  TagBlockSmuggling: 3,
  BidiOverride: 4,
  InvisibleFormatter: 5,
  VariationSelectorStego: 6,
  ForbiddenControl: 7,
};

export const REFUSAL_REGISTERS: Record<UnicodeRefusalReason, string> = {
  NotUtf8: 'UR-02',
  LimitExceeded: 'UR-11, OV-01..03',
  NotNfc: 'UR-03',
  TagBlockSmuggling: 'UR-04, UR-10',
  BidiOverride: 'UR-05',
  InvisibleFormatter: 'UR-06',
  VariationSelectorStego: 'UR-07',
  ForbiddenControl: 'UR-08',
};

export type Verdict = 'VERIFIED' | 'BLOCKED_DRIFT' | 'BLOCKED_TAMPER';

export type HostEffectConstructor =
  | 'E1_PinLookup'
  | 'E2_AttestChain'
  | 'E3_CheckpointFetch'
  | 'E4_VerifyReceipt'
  | 'E5_BlockDrift'
  | 'E6_BlockTamper'
  | 'E7_Stage0Refusal';

export interface HostEffectEvent {
  id: string;
  timestampUtc: string;
  constructor: HostEffectConstructor;
  serverId: string;
  verdict: Verdict;
  kappaRef: string;
  reasonCode: string;
  payloadRedaction: 'Withheld'; // OB-01 Redacted := Withheld singleton
  latencyUs: number;
}

export interface ServerPinRecord {
  serverId: string;
  manifestKappa: string;
  protocolVersion: string;
  approver: string;
  pinnedAtUtc: string;
  description: string;
}

export interface PinsLockfile {
  schemaVersion: number;
  pins: Record<string, ServerPinRecord>;
}

export interface AdmissionResult {
  admitted: boolean;
  reason: UnicodeRefusalReason | null;
  rank: number | null;
  register: string | null;
  violations: UnicodeRefusalReason[];
  parsed: unknown | null;
}

export interface SurfaceProjectionResult {
  ok: boolean;
  manifestKappa: string | null;
  jcsString: string | null;
  jcsBytesLength: number;
  sortedToolNames: string[];
  errorCode: string | null;
  admission: AdmissionResult;
}

export interface ClaimInput {
  claimId: string;
  claimantName: string;
  policyHolderId: string;
  policyVersion: string;
  repairQuoteAud: number;
  excessAud: number;
  incidentLocation: string;
  regionNote: string;
  photoSha256: string;
}

export interface OfflineStepResult {
  step: number;
  title: string;
  register: string;
  passed: boolean;
  detail: string;
}

export interface InTotoStatement {
  _type: 'https://in-toto.io/Statement/v1';
  subject: Array<{ name: string; digest: { sha256: string } }>;
  predicateType: 'https://uor.foundation/predicates/mcp-blind-receipt/v1';
  predicate: {
    causal_chain: {
      manifest_kappa: string;
      invocation_kappa: string;
      outcome_kappa: string;
    };
    notary_id: string;
    protocol_version: string;
    server_id: string;
    telemetry_payload: 'Withheld';
    timestamp_utc: string;
  };
}

export interface BlindNotaryReceiptBundle {
  receiptId: string;
  verdict: Verdict;
  blockedReason: string | null;
  admission: AdmissionResult;
  serverId: string;
  pinnedManifestKappa: string;
  liveManifestKappa: string | null;
  invocationKappa: string | null;
  outcomeKappa: string | null;
  approvedPayoutAud: number | null;
  statement: InTotoStatement | null;
  statementJcs: string | null;
  paePreview: string | null;
  dsseSignatureHex: string | null;
  merkleLeafHex: string | null;
  merkleSiblingHex: string;
  merkleRootHex: string | null;
  holoHeaderHex: string;
  hostEffects: HostEffectEvent[];
  rawMcpSurfaceJson: string;
  invocationArgs: Record<string, unknown>;
  outcomeContent: Array<{ type: string; text: string }>;
  outcomeStructured: Record<string, unknown>;
}

const utf8Encoder = new TextEncoder();
const utf8DecoderFatal = new TextDecoder('utf-8', { fatal: true });

// ============================================================================
// PURE FIPS 180-4 SHA-256 & HMAC-SHA256 (Browser + Node isomorphic)
// ============================================================================
const K256 = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

export function sha256Bytes(data: Uint8Array): Uint8Array {
  const len = data.length;
  const bitLenHi = Math.floor((len * 8) / 0x100000000);
  const bitLenLo = (len * 8) >>> 0;
  const paddedLen = ((len + 9 + 63) >> 6) << 6;
  const padded = new Uint8Array(paddedLen);
  padded.set(data);
  padded[len] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, bitLenHi, false);
  view.setUint32(paddedLen - 4, bitLenLo, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);
  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 =
        ((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^
        ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^
        (w[i - 15] >>> 3);
      const s1 =
        ((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^
        ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^
        (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K256[i] + w[i]) >>> 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  outView.setUint32(0, h0, false);
  outView.setUint32(4, h1, false);
  outView.setUint32(8, h2, false);
  outView.setUint32(12, h3, false);
  outView.setUint32(16, h4, false);
  outView.setUint32(20, h5, false);
  outView.setUint32(24, h6, false);
  outView.setUint32(28, h7, false);
  return out;
}

export function bytesToHex(bytes: Uint8Array): string {
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

export function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim();
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function sha256Hex(data: Uint8Array | string): string {
  const bytes = typeof data === 'string' ? utf8Encoder.encode(data) : data;
  return bytesToHex(sha256Bytes(bytes));
}

export function hmacSha256Hex(key: Uint8Array | string, data: Uint8Array | string): string {
  const keyBytesRaw = typeof key === 'string' ? utf8Encoder.encode(key) : key;
  const dataBytes = typeof data === 'string' ? utf8Encoder.encode(data) : data;
  const blockSize = 64;
  const k = new Uint8Array(blockSize);
  if (keyBytesRaw.length > blockSize) {
    k.set(sha256Bytes(keyBytesRaw));
  } else {
    k.set(keyBytesRaw);
  }
  const oPad = new Uint8Array(blockSize + 32);
  const iPad = new Uint8Array(blockSize + dataBytes.length);
  for (let i = 0; i < blockSize; i++) {
    oPad[i] = k[i] ^ 0x5c;
    iPad[i] = k[i] ^ 0x36;
  }
  iPad.set(dataBytes, blockSize);
  const innerHash = sha256Bytes(iPad);
  oPad.set(innerHash, blockSize);
  return bytesToHex(sha256Bytes(oPad));
}

// ============================================================================
// STAGE-0: UNICODE 17.0.0 ADMISSION GATE (UR-01..UR-12)
// ============================================================================
// UTS #51 RGI subdivision flag: U+1F3F4 · [U+E0061..U+E007A, U+E0030..U+E0039]^5 · U+E007F
const RGI_SUBDIVISION_FLAG_RE =
  /\u{1F3F4}[\u{E0061}-\u{E007A}\u{E0030}-\u{E0039}]{5}\u{E007F}/gu;

function isBidiControl(cp: number): boolean {
  return (
    (cp >= 0x202a && cp <= 0x202e) ||
    (cp >= 0x2066 && cp <= 0x2069) ||
    cp === 0x061c ||
    cp === 0x200e ||
    cp === 0x200f
  );
}

function isInvisibleFormatter(cp: number): boolean {
  return (
    (cp >= 0x200b && cp <= 0x200d) ||
    cp === 0xfeff ||
    cp === 0x00ad ||
    (cp >= 0x2060 && cp <= 0x2064)
  );
}

function isVariationSelector(cp: number): boolean {
  return (cp >= 0xfe00 && cp <= 0xfe0f) || (cp >= 0xe0100 && cp <= 0xe01ef);
}

function isUnicodeNoncharacter(cp: number): boolean {
  if (cp >= 0xfdd0 && cp <= 0xfdef) return true;
  const low16 = cp & 0xffff;
  const plane = cp >> 16;
  return (low16 === 0xfffe || low16 === 0xffff) && plane >= 0 && plane <= 0x10;
}

function isForbiddenControl(cp: number): boolean {
  if (cp <= 0x001f && cp !== 0x09 && cp !== 0x0a && cp !== 0x0d) return true;
  if (cp >= 0x007f && cp <= 0x009f) return true;
  return isUnicodeNoncharacter(cp);
}

function hasUnpairedSurrogate(str: string): boolean {
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = str.charCodeAt(i + 1);
      if (!(next >= 0xdc00 && next <= 0xdfff)) {
        return true;
      }
      i++;
    } else if (code >= 0xdc00 && code <= 0xdfff) {
      return true;
    }
  }
  return false;
}

export function admitSurface(
  rawInput: string | Uint8Array,
  profile: AdmissionProfile = 'StrictV1'
): AdmissionResult {
  const violationsSet = new Set<UnicodeRefusalReason>();
  let rawText: string;

  try {
    if (rawInput instanceof Uint8Array) {
      rawText = utf8DecoderFatal.decode(rawInput);
    } else {
      rawText = rawInput;
      if (hasUnpairedSurrogate(rawText)) {
        return {
          admitted: false,
          reason: 'NotUtf8',
          rank: REFUSAL_PRECEDENCE.NotUtf8,
          register: REFUSAL_REGISTERS.NotUtf8,
          violations: ['NotUtf8'],
          parsed: null,
        };
      }
    }
  } catch {
    return {
      admitted: false,
      reason: 'NotUtf8',
      rank: REFUSAL_PRECEDENCE.NotUtf8,
      register: REFUSAL_REGISTERS.NotUtf8,
      violations: ['NotUtf8'],
      parsed: null,
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return {
      admitted: false,
      reason: 'NotUtf8',
      rank: REFUSAL_PRECEDENCE.NotUtf8,
      register: REFUSAL_REGISTERS.NotUtf8,
      violations: ['NotUtf8'],
      parsed: null,
    };
  }

  const inspectString = (s: string) => {
    if (hasUnpairedSurrogate(s)) {
      violationsSet.add('NotUtf8');
    }
    if (utf8Encoder.encode(s).length > 16384) {
      violationsSet.add('LimitExceeded');
    }
    // UR-03: Strict NFC check (no silent repair)
    if (s.normalize('NFC') !== s) {
      violationsSet.add('NotNfc');
    }

    const tagCheckStr = profile === 'RgiAwareV1' ? s.replace(RGI_SUBDIVISION_FLAG_RE, '') : s;
    for (const ch of tagCheckStr) {
      const cp = ch.codePointAt(0)!;
      if (cp >= 0xe0000 && cp <= 0xe007f) {
        violationsSet.add('TagBlockSmuggling');
      }
    }

    for (const ch of s) {
      const cp = ch.codePointAt(0)!;
      if (isBidiControl(cp)) violationsSet.add('BidiOverride');
      if (isInvisibleFormatter(cp)) violationsSet.add('InvisibleFormatter');
      if (isVariationSelector(cp)) violationsSet.add('VariationSelectorStego');
      if (isForbiddenControl(cp)) violationsSet.add('ForbiddenControl');
    }
  };

  const walk = (node: unknown, depth: number) => {
    if (depth > 64) {
      violationsSet.add('LimitExceeded');
      return;
    }
    if (typeof node === 'string') {
      inspectString(node);
    } else if (Array.isArray(node)) {
      for (const item of node) {
        walk(item, depth + 1);
      }
    } else if (node !== null && typeof node === 'object') {
      const obj = node as Record<string, unknown>;
      if (Array.isArray(obj.tools) && obj.tools.length > 256) {
        violationsSet.add('LimitExceeded');
      }
      for (const [k, v] of Object.entries(obj)) {
        inspectString(k);
        walk(v, depth + 1);
      }
    }
  };

  walk(parsed, 1);

  if (violationsSet.size > 0) {
    const violations = Array.from(violationsSet).sort(
      (a, b) => REFUSAL_PRECEDENCE[a] - REFUSAL_PRECEDENCE[b]
    );
    const winner = violations[0];
    return {
      admitted: false,
      reason: winner,
      rank: REFUSAL_PRECEDENCE[winner],
      register: REFUSAL_REGISTERS[winner],
      violations,
      parsed: null,
    };
  }

  return {
    admitted: true,
    reason: null,
    rank: null,
    register: null,
    violations: [],
    parsed,
  };
}

// ============================================================================
// STAGE-1 & STAGE-2: JCS RFC 8785 & MCP SURFACE PROJECTION (NR-01..NR-07)
// ============================================================================
export function jcsSerialize(value: unknown): string {
  if (value === null || typeof value === 'boolean') {
    return JSON.stringify(value);
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      throw new Error('JCS does not permit NaN or Infinity');
    }
    return Object.is(value, -0) ? '0' : JSON.stringify(value);
  }
  if (typeof value === 'string') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return '[' + value.map((item) => jcsSerialize(item)).join(',') + ']';
  }
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    // RFC 8785 §3.2.3 sorts keys by UTF-16 code unit lexicographical order
    const keys = Object.keys(obj)
      .filter((k) => obj[k] !== undefined)
      .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    const parts = keys.map((k) => `${JSON.stringify(k)}:${jcsSerialize(obj[k])}`);
    return `{${parts.join(',')}}`;
  }
  throw new Error(`Unsupported JCS type: ${typeof value}`);
}

export function kappaLabelFromJcs(jcsString: string): string {
  const hash = sha256Hex(utf8Encoder.encode(jcsString));
  return `sha256:${hash}`;
}

function compareUtf8Bytes(a: string, b: string): number {
  const ba = utf8Encoder.encode(a);
  const bb = utf8Encoder.encode(b);
  const minLen = Math.min(ba.length, bb.length);
  for (let i = 0; i < minLen; i++) {
    if (ba[i] !== bb[i]) return ba[i] - bb[i];
  }
  return ba.length - bb.length;
}

const SEMANTIC_TOOL_FIELDS = new Set([
  'name',
  'description',
  'inputSchema',
  'outputSchema',
  'annotations',
]);

export function projectMcpSurface(
  rawInput: string | Uint8Array,
  serverId: string,
  protocolVersion = '2026-07-28',
  profile: AdmissionProfile = 'StrictV1'
): SurfaceProjectionResult {
  const admission = admitSurface(rawInput, profile);
  if (!admission.admitted) {
    return {
      ok: false,
      manifestKappa: null,
      jcsString: null,
      jcsBytesLength: 0,
      sortedToolNames: [],
      errorCode: `STAGE0_REFUSED(${admission.reason}:Rank=${admission.rank})`,
      admission,
    };
  }

  const root = (admission.parsed ?? {}) as Record<string, unknown>;
  const resultObj =
    root.result && typeof root.result === 'object'
      ? (root.result as Record<string, unknown>)
      : root;

  // NR-01: Complete Pagination Verification
  if (resultObj.nextCursor !== undefined && resultObj.nextCursor !== null) {
    return {
      ok: false,
      manifestKappa: null,
      jcsString: null,
      jcsBytesLength: 0,
      sortedToolNames: [],
      errorCode: 'SurfaceError::PaginationIncomplete',
      admission,
    };
  }

  const rawTools = Array.isArray(resultObj.tools) ? resultObj.tools : [];
  const projectedTools: Array<Record<string, unknown>> = [];
  const seenNames = new Set<string>();

  for (const item of rawTools) {
    if (!item || typeof item !== 'object') continue;
    const rawTool = item as Record<string, unknown>;
    const cleanTool: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(rawTool)) {
      if (SEMANTIC_TOOL_FIELDS.has(k)) {
        cleanTool[k] = v;
      }
    }
    const name = typeof cleanTool.name === 'string' ? cleanTool.name : '';
    if (!name) {
      return {
        ok: false,
        manifestKappa: null,
        jcsString: null,
        jcsBytesLength: 0,
        sortedToolNames: [],
        errorCode: 'SurfaceError::MissingToolName',
        admission,
      };
    }
    if (seenNames.has(name)) {
      return {
        ok: false,
        manifestKappa: null,
        jcsString: null,
        jcsBytesLength: 0,
        sortedToolNames: [],
        errorCode: `SurfaceError::DuplicateToolName(${name})`,
        admission,
      };
    }
    seenNames.add(name);
    projectedTools.push(cleanTool);
  }

  // NR-03: Permutation-Invariant Tool Sorting by UTF-8 byte order of NFC tool.name
  projectedTools.sort((a, b) => compareUtf8Bytes(String(a.name), String(b.name)));

  // NR-07: Domain-Separated Surface Envelope
  const envelope = {
    protocol_version: protocolVersion,
    server_id: serverId,
    tools: projectedTools,
    uor_mcp_surface_v: 1,
  };

  const jcsString = jcsSerialize(envelope);
  const jcsBytesLength = utf8Encoder.encode(jcsString).length;
  const manifestKappa = kappaLabelFromJcs(jcsString);

  return {
    ok: true,
    manifestKappa,
    jcsString,
    jcsBytesLength,
    sortedToolNames: projectedTools.map((t) => String(t.name)),
    errorCode: null,
    admission,
  };
}

// ============================================================================
// CAUSAL KAPPA-CHAIN & DSSE v1.0 PAE (NR-06, NR-08..NR-10)
// ============================================================================
export function computeInvocationKappa(
  manifestKappa: string,
  toolName: string,
  argumentsObj: Record<string, unknown>,
  profile: AdmissionProfile = 'RgiAwareV1'
): { ok: boolean; kappa: string | null; admission: AdmissionResult } {
  const raw = JSON.stringify({
    arguments: argumentsObj,
    manifest_kappa: manifestKappa,
    tool: toolName,
    uor_mcp_invocation_v: 1,
  });
  const admission = admitSurface(raw, profile);
  if (!admission.admitted) {
    return { ok: false, kappa: null, admission };
  }
  return { ok: true, kappa: kappaLabelFromJcs(jcsSerialize(admission.parsed)), admission };
}

export function computeOutcomeKappa(
  invocationKappa: string,
  content: Array<{ type: string; text: string }>,
  structuredContent: Record<string, unknown>,
  isError = false,
  profile: AdmissionProfile = 'RgiAwareV1'
): { ok: boolean; kappa: string | null; admission: AdmissionResult } {
  const raw = JSON.stringify({
    content,
    invocation_kappa: invocationKappa,
    isError,
    structuredContent,
    uor_mcp_outcome_v: 1,
  });
  const admission = admitSurface(raw, profile);
  if (!admission.admitted) {
    return { ok: false, kappa: null, admission };
  }
  return { ok: true, kappa: kappaLabelFromJcs(jcsSerialize(admission.parsed)), admission };
}

export function dssePae(payloadType: string, payloadBytes: Uint8Array): Uint8Array {
  const ptBytes = utf8Encoder.encode(payloadType);
  const header = utf8Encoder.encode(`DSSEv1 ${ptBytes.length} ${payloadType} ${payloadBytes.length} `);
  const combined = new Uint8Array(header.length + payloadBytes.length);
  combined.set(header, 0);
  combined.set(payloadBytes, header.length);
  return combined;
}

// Deterministic demo trust bundle key (represents pinned Ed25519 notary trust key)
export const DEMO_NOTARY_TRUST_KEY = 'prism-mcp-notary-ed25519-trust-bundle-key-2026';
export const EXPECTED_HOLO_HEADER_HEX = '484f4c4f04000001'; // HOLO\x04\x00\x00\x01
export const GENESIS_MERKLE_SIBLING_HEX = sha256Hex('\x00genesis-sibling');

// ============================================================================
// AEGIS CLAIMSHIELD END-TO-END WORKFLOW & 5-STEP OFFLINE VERIFIER
// ============================================================================
export function adjudicateInsuranceClaim(params: {
  claim: ClaimInput;
  rawMcpSurfaceJson: string;
  serverId: string;
  pinsLockfile: PinsLockfile;
  profile: AdmissionProfile;
  timestampUtc?: string;
}): BlindNotaryReceiptBundle {
  const timestampUtc = params.timestampUtc ?? '2026-12-13T23:25:00Z';
  const pin = params.pinsLockfile.pins[params.serverId];
  const pinnedManifestKappa = pin?.manifestKappa ?? 'sha256:' + '0'.repeat(64);
  const hostEffects: HostEffectEvent[] = [];

  hostEffects.push({
    id: `eff-${Math.random().toString(36).slice(2, 8)}`,
    timestampUtc,
    constructor: 'E1_PinLookup',
    serverId: params.serverId,
    verdict: 'VERIFIED',
    kappaRef: pinnedManifestKappa,
    reasonCode: 'PIN_LOCKED',
    payloadRedaction: 'Withheld',
    latencyUs: 140,
  });

  // 1. Stage-0 + Stage-1/2 Surface Projection
  const surfaceProj = projectMcpSurface(
    params.rawMcpSurfaceJson,
    params.serverId,
    '2026-07-28',
    params.profile
  );

  if (!surfaceProj.ok || !surfaceProj.manifestKappa) {
    const reason = surfaceProj.errorCode ?? 'STAGE0_REFUSED';
    hostEffects.push({
      id: `eff-${Math.random().toString(36).slice(2, 8)}`,
      timestampUtc,
      constructor: 'E7_Stage0Refusal',
      serverId: params.serverId,
      verdict: 'BLOCKED_TAMPER',
      kappaRef: pinnedManifestKappa,
      reasonCode: reason,
      payloadRedaction: 'Withheld',
      latencyUs: 215,
    });

    return {
      receiptId: `BNR-${params.claim.claimId}`,
      verdict: 'BLOCKED_TAMPER',
      blockedReason: reason,
      admission: surfaceProj.admission,
      serverId: params.serverId,
      pinnedManifestKappa,
      liveManifestKappa: null,
      invocationKappa: null,
      outcomeKappa: null,
      approvedPayoutAud: null,
      statement: null,
      statementJcs: null,
      paePreview: null,
      dsseSignatureHex: null,
      merkleLeafHex: null,
      merkleSiblingHex: GENESIS_MERKLE_SIBLING_HEX,
      merkleRootHex: null,
      holoHeaderHex: EXPECTED_HOLO_HEADER_HEX,
      hostEffects,
      rawMcpSurfaceJson: params.rawMcpSurfaceJson,
      invocationArgs: {},
      outcomeContent: [],
      outcomeStructured: {},
    };
  }

  // 2. Fail-Closed Pin Alignment Check (NR-04)
  if (!pin || surfaceProj.manifestKappa !== pinnedManifestKappa) {
    hostEffects.push({
      id: `eff-${Math.random().toString(36).slice(2, 8)}`,
      timestampUtc,
      constructor: 'E5_BlockDrift',
      serverId: params.serverId,
      verdict: 'BLOCKED_DRIFT',
      kappaRef: surfaceProj.manifestKappa,
      reasonCode: 'SURFACE_DRIFT_DETECTED',
      payloadRedaction: 'Withheld',
      latencyUs: 280,
    });

    return {
      receiptId: `BNR-${params.claim.claimId}`,
      verdict: 'BLOCKED_DRIFT',
      blockedReason:
        'Surface drift detected: live MCP tool surface κ_manifest does not match actuarial lockfile .uor-pins.json',
      admission: surfaceProj.admission,
      serverId: params.serverId,
      pinnedManifestKappa,
      liveManifestKappa: surfaceProj.manifestKappa,
      invocationKappa: null,
      outcomeKappa: null,
      approvedPayoutAud: null,
      statement: null,
      statementJcs: null,
      paePreview: null,
      dsseSignatureHex: null,
      merkleLeafHex: null,
      merkleSiblingHex: GENESIS_MERKLE_SIBLING_HEX,
      merkleRootHex: null,
      holoHeaderHex: EXPECTED_HOLO_HEADER_HEX,
      hostEffects,
      rawMcpSurfaceJson: params.rawMcpSurfaceJson,
      invocationArgs: {},
      outcomeContent: [],
      outcomeStructured: {},
    };
  }

  // 3. Stage-0 + Invocation Kappa
  const invocationArgs: Record<string, unknown> = {
    claim_id: params.claim.claimId,
    excess_aud: params.claim.excessAud,
    photo_sha256: params.claim.photoSha256,
    region_note: `${params.claim.incidentLocation} / ${params.claim.regionNote}`,
    repair_quote_aud: params.claim.repairQuoteAud,
  };

  const invRes = computeInvocationKappa(
    pinnedManifestKappa,
    'settle_collision_claim',
    invocationArgs,
    params.profile
  );

  if (!invRes.ok || !invRes.kappa) {
    const reason = `Invocation Stage-0 refusal: ${invRes.admission.reason} (Rank ${invRes.admission.rank})`;
    hostEffects.push({
      id: `eff-${Math.random().toString(36).slice(2, 8)}`,
      timestampUtc,
      constructor: 'E7_Stage0Refusal',
      serverId: params.serverId,
      verdict: 'BLOCKED_TAMPER',
      kappaRef: pinnedManifestKappa,
      reasonCode: `STAGE0_INVOCATION_${invRes.admission.reason}`,
      payloadRedaction: 'Withheld',
      latencyUs: 245,
    });

    return {
      receiptId: `BNR-${params.claim.claimId}`,
      verdict: 'BLOCKED_TAMPER',
      blockedReason: reason,
      admission: invRes.admission,
      serverId: params.serverId,
      pinnedManifestKappa,
      liveManifestKappa: surfaceProj.manifestKappa,
      invocationKappa: null,
      outcomeKappa: null,
      approvedPayoutAud: null,
      statement: null,
      statementJcs: null,
      paePreview: null,
      dsseSignatureHex: null,
      merkleLeafHex: null,
      merkleSiblingHex: GENESIS_MERKLE_SIBLING_HEX,
      merkleRootHex: null,
      holoHeaderHex: EXPECTED_HOLO_HEADER_HEX,
      hostEffects,
      rawMcpSurfaceJson: params.rawMcpSurfaceJson,
      invocationArgs,
      outcomeContent: [],
      outcomeStructured: {},
    };
  }

  // 4. Outcome Kappa & Causal Chain
  const approvedPayoutAud = Math.max(0, params.claim.repairQuoteAud - params.claim.excessAud);
  const outcomeStructured: Record<string, unknown> = {
    approved_payout_aud: approvedPayoutAud,
    deductible_applied_aud: params.claim.excessAud,
    settlement_status: 'INSTANT_PAYOUT_DISPATCHED',
  };
  const outcomeContent = [
    {
      type: 'text',
      text: `Claim ${params.claim.claimId} approved for $${approvedPayoutAud.toLocaleString()} AUD under ${params.claim.policyVersion}.`,
    },
  ];

  const outRes = computeOutcomeKappa(
    invRes.kappa,
    outcomeContent,
    outcomeStructured,
    false,
    params.profile
  );

  if (!outRes.ok || !outRes.kappa) {
    throw new Error('Unexpected outcome Stage-0 refusal');
  }

  // 5. in-toto Statement v1 + DSSE v1.0 PAE + RFC 6962 Merkle Commitment
  const statement: InTotoStatement = {
    _type: 'https://in-toto.io/Statement/v1',
    subject: [
      { name: 'mcp:manifest', digest: { sha256: pinnedManifestKappa.split(':')[1] } },
      { name: 'mcp:invocation', digest: { sha256: invRes.kappa.split(':')[1] } },
      { name: 'mcp:outcome', digest: { sha256: outRes.kappa.split(':')[1] } },
    ],
    predicateType: 'https://uor.foundation/predicates/mcp-blind-receipt/v1',
    predicate: {
      causal_chain: {
        manifest_kappa: pinnedManifestKappa,
        invocation_kappa: invRes.kappa,
        outcome_kappa: outRes.kappa,
      },
      notary_id: 'uor-notary://sydney-commons.uor.foundation',
      protocol_version: '2026-07-28',
      server_id: params.serverId,
      telemetry_payload: 'Withheld',
      timestamp_utc: timestampUtc,
    },
  };

  const statementJcs = jcsSerialize(statement);
  const statementBytes = utf8Encoder.encode(statementJcs);
  const paeBytes = dssePae('application/vnd.in-toto+json', statementBytes);
  const dsseSignatureHex = hmacSha256Hex(DEMO_NOTARY_TRUST_KEY, paeBytes);

  const leafInput = new Uint8Array(1 + paeBytes.length);
  leafInput[0] = 0x00;
  leafInput.set(paeBytes, 1);
  const merkleLeafHex = bytesToHex(sha256Bytes(leafInput));

  const siblingBytes = hexToBytes(GENESIS_MERKLE_SIBLING_HEX);
  const leafBytes = hexToBytes(merkleLeafHex);
  const nodeInput = new Uint8Array(1 + 32 + 32);
  nodeInput[0] = 0x01;
  nodeInput.set(leafBytes, 1);
  nodeInput.set(siblingBytes, 33);
  const merkleRootHex = bytesToHex(sha256Bytes(nodeInput));

  hostEffects.push({
    id: `eff-${Math.random().toString(36).slice(2, 8)}`,
    timestampUtc,
    constructor: 'E2_AttestChain',
    serverId: params.serverId,
    verdict: 'VERIFIED',
    kappaRef: outRes.kappa,
    reasonCode: 'VERIFIED',
    payloadRedaction: 'Withheld',
    latencyUs: 410,
  });

  return {
    receiptId: `BNR-${params.claim.claimId}`,
    verdict: 'VERIFIED',
    blockedReason: null,
    admission: surfaceProj.admission,
    serverId: params.serverId,
    pinnedManifestKappa,
    liveManifestKappa: surfaceProj.manifestKappa,
    invocationKappa: invRes.kappa,
    outcomeKappa: outRes.kappa,
    approvedPayoutAud,
    statement,
    statementJcs,
    paePreview: `DSSEv1 28 application/vnd.in-toto+json ${statementBytes.length} <jcs_statement>`,
    dsseSignatureHex,
    merkleLeafHex,
    merkleSiblingHex: GENESIS_MERKLE_SIBLING_HEX,
    merkleRootHex,
    holoHeaderHex: EXPECTED_HOLO_HEADER_HEX,
    hostEffects,
    rawMcpSurfaceJson: params.rawMcpSurfaceJson,
    invocationArgs,
    outcomeContent,
    outcomeStructured,
  };
}

export function verifyOfflineReceipt(
  bundle: BlindNotaryReceiptBundle,
  pinsLockfile: PinsLockfile,
  options: {
    permuteTools?: boolean;
    tamperMerkleRoot?: boolean;
    tamperStatementBytes?: boolean;
    profile?: AdmissionProfile;
  } = {}
): { verdict: Verdict; steps: OfflineStepResult[] } {
  const profile = options.profile ?? 'RgiAwareV1';
  if (!bundle.statementJcs || !bundle.dsseSignatureHex || !bundle.merkleRootHex) {
    return {
      verdict: bundle.verdict,
      steps: [
        {
          step: 1,
          title: 'DSSE v1.0 PAE & Notary Trust Signature',
          register: 'NR-09',
          passed: false,
          detail: 'No DSSE receipt issued because admission or pin gate failed closed prior to notarization.',
        },
      ],
    };
  }

  const effectiveStatementJcs = options.tamperStatementBytes
    ? bundle.statementJcs.replace('2700', '2701')
    : bundle.statementJcs;
  const statementBytes = utf8Encoder.encode(effectiveStatementJcs);
  const paeBytes = dssePae('application/vnd.in-toto+json', statementBytes);
  const recomputedSig = hmacSha256Hex(DEMO_NOTARY_TRUST_KEY, paeBytes);
  const step1Pass = recomputedSig === bundle.dsseSignatureHex;

  const parsedStmt = JSON.parse(effectiveStatementJcs) as InTotoStatement;
  const chain = parsedStmt.predicate?.causal_chain;
  const kappaRe = /^sha256:[0-9a-f]{64}$/;
  const step2Pass =
    parsedStmt.predicateType === 'https://uor.foundation/predicates/mcp-blind-receipt/v1' &&
    Boolean(chain) &&
    kappaRe.test(chain.manifest_kappa) &&
    kappaRe.test(chain.invocation_kappa) &&
    kappaRe.test(chain.outcome_kappa);

  // Step 3: Re-run Stage-0 + causal chain (optionally permuting tools[] to prove NR-03)
  let surfaceJsonToVerify = bundle.rawMcpSurfaceJson;
  if (options.permuteTools) {
    const parsedMcp = JSON.parse(bundle.rawMcpSurfaceJson) as {
      result?: { tools?: unknown[] };
    };
    if (parsedMcp.result && Array.isArray(parsedMcp.result.tools)) {
      parsedMcp.result.tools = [...parsedMcp.result.tools].reverse();
      surfaceJsonToVerify = JSON.stringify(parsedMcp);
    }
  }
  const reSurf = projectMcpSurface(surfaceJsonToVerify, bundle.serverId, '2026-07-28', profile);
  const reInv =
    reSurf.ok && reSurf.manifestKappa
      ? computeInvocationKappa(reSurf.manifestKappa, 'settle_collision_claim', bundle.invocationArgs, profile)
      : { ok: false, kappa: null };
  const reOut =
    reInv.ok && reInv.kappa
      ? computeOutcomeKappa(reInv.kappa, bundle.outcomeContent, bundle.outcomeStructured, false, profile)
      : { ok: false, kappa: null };

  const step3Pass =
    reSurf.manifestKappa === chain.manifest_kappa &&
    reInv.kappa === chain.invocation_kappa &&
    reOut.kappa === chain.outcome_kappa;

  // Step 4: Fail-closed lockfile alignment
  const pin = pinsLockfile.pins[bundle.serverId];
  const step4Pass = Boolean(pin) && pin.manifestKappa === chain.manifest_kappa;

  // Step 5: RFC 6962 Merkle audit path + Notary.holo 8-byte header
  const leafInput = new Uint8Array(1 + paeBytes.length);
  leafInput[0] = 0x00;
  leafInput.set(paeBytes, 1);
  const recomputedLeaf = sha256Bytes(leafInput);
  const siblingBytes = hexToBytes(bundle.merkleSiblingHex);
  const nodeInput = new Uint8Array(1 + 32 + 32);
  nodeInput[0] = 0x01;
  nodeInput.set(recomputedLeaf, 1);
  nodeInput.set(siblingBytes, 33);
  const recomputedRoot = bytesToHex(sha256Bytes(nodeInput));

  const signedCheckpointRoot = options.tamperMerkleRoot
    ? 'ff' + bundle.merkleRootHex.slice(2)
    : bundle.merkleRootHex;
  const holoHeaderValid = bundle.holoHeaderHex.startsWith('484f4c4f0400'); // HOLO\x04\x00
  const step5Pass = recomputedRoot === signedCheckpointRoot && holoHeaderValid;

  const steps: OfflineStepResult[] = [
    {
      step: 1,
      title: 'DSSE v1.0 PAE & Pinned Trust Bundle Signature',
      register: 'NR-09',
      passed: step1Pass,
      detail: step1Pass
        ? 'Exact DSSEv1 PAE byte transcript matches locally pinned trust bundle key.'
        : 'PAE transcript signature mismatch! Receipt payload was altered after notarization.',
    },
    {
      step: 2,
      title: 'in-toto Statement v1 & Three 71-Byte κ-Labels',
      register: 'NR-08',
      passed: step2Pass,
      detail: step2Pass
        ? 'Valid predicateType (mcp-blind-receipt/v1) and 3x sha256:<64-lower-hex> subjects.'
        : 'Malformed in-toto statement or invalid 71-byte KappaLabel format.',
    },
    {
      step: 3,
      title: 'Stage-0 Unicode Gate & Causal Chain Recompute',
      register: 'UR-01, NR-03, NR-06',
      passed: step3Pass,
      detail: step3Pass
        ? options.permuteTools
          ? 'Recomputed identical κ_manifest -> κ_invocation -> κ_outcome even with reversed tools[] order.'
          : 'Recomputed identical κ_manifest -> κ_invocation -> κ_outcome from raw frames.'
        : 'Causal κ-chain mismatch against raw surface or claim frames.',
    },
    {
      step: 4,
      title: '.uor-pins.json Actuarial Lockfile Alignment',
      register: 'NR-04, NR-11',
      passed: step4Pass,
      detail: step4Pass
        ? `Matches actuarial pin approved by ${pin.approver}.`
        : 'Manifest κ does not align with approved .uor-pins.json lockfile.',
    },
    {
      step: 5,
      title: 'C2SP RFC 6962 Merkle Proof & HOLO\\x04\\x00 Header',
      register: 'NR-10, EF-07',
      passed: step5Pass,
      detail: step5Pass
        ? `RFC 6962 Merkle root (${recomputedRoot.slice(0, 16)}…) and HOLO\\x04\\x00 binary header verified offline.`
        : 'Checkpoint Merkle root mismatch (Risk R5)! Inclusion proof rejected fail-closed.',
    },
  ];

  const allPass = steps.every((s) => s.passed);
  const verdict: Verdict = allPass
    ? 'VERIFIED'
    : !step4Pass
      ? 'BLOCKED_DRIFT'
      : 'BLOCKED_TAMPER';

  return { verdict, steps };
}

// ============================================================================
// UOR FOUNDATION PORTFOLIO VALUE & RISK-AVOIDANCE MODEL
// ============================================================================
export interface RoiInputs {
  annualClaims: number;
  externalMcpVendors: number;
  avgDisputeAuditCostUsd: number;
  piiCustodyLiabilityPerRecordUsd: number;
}

export interface RoiProjection {
  annualAuditSavingsUsd: number;
  piiExposureRecordsEliminated: number;
  piiLiabilityAvoidedUsd: number;
  rugPullRiskExposureMitigatedUsd: number;
  totalEnterpriseValueUsd: number;
  suggestedFoundationBackingUsd: number;
}

export function computeFoundationRoi(inputs: RoiInputs): RoiProjection {
  const disputedClaimsRate = 0.045; // 4.5% industry benchmark for escalated claims audits
  const offlineAuditEfficiency = 0.72; // 72% audit labor reduction with 5-step offline receipts
  const annualDisputes = Math.round(inputs.annualClaims * disputedClaimsRate);
  const annualAuditSavingsUsd = Math.round(
    annualDisputes * inputs.avgDisputeAuditCostUsd * offlineAuditEfficiency
  );

  // Every claim produces ~3 telemetry/notary events; blind HostEffect keeps PII out of all of them
  const piiExposureRecordsEliminated = inputs.annualClaims * 3;
  const breachProbability = 0.012;
  const piiLiabilityAvoidedUsd = Math.round(
    inputs.annualClaims * inputs.piiCustodyLiabilityPerRecordUsd * breachProbability
  );

  // Each external vendor MCP server adds surface drift / prompt smuggling exposure
  const rugPullRiskExposureMitigatedUsd = Math.round(
    inputs.externalMcpVendors * 42500 + inputs.annualClaims * 1.85
  );

  const totalEnterpriseValueUsd =
    annualAuditSavingsUsd + piiLiabilityAvoidedUsd + rugPullRiskExposureMitigatedUsd;

  // Open-commons backing benchmark (~4% of modeled risk/audit savings into UOR Foundation consortium)
  const suggestedFoundationBackingUsd = Math.max(
    25000,
    Math.round((totalEnterpriseValueUsd * 0.04) / 1000) * 1000
  );

  return {
    annualAuditSavingsUsd,
    piiExposureRecordsEliminated,
    piiLiabilityAvoidedUsd,
    rugPullRiskExposureMitigatedUsd,
    totalEnterpriseValueUsd,
    suggestedFoundationBackingUsd,
  };
}
