import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  admitSurface,
  projectMcpSurface,
  sha256Hex,
  hmacSha256Hex,
  adjudicateInsuranceClaim,
  verifyOfflineReceipt,
  computeFoundationRoi,
} from './notaryEngine';
import {
  AEGIS_CLAIMS_SERVER_ID,
  APPROVED_CLAIMS_MCP_SURFACE,
  createInitialPinsLockfile,
  DEFAULT_CLAIM_SCENARIOS,
} from '../data/aegisPresets';

test('Pure TS SHA-256 and HMAC-SHA256 match Node node:crypto byte-for-byte', () => {
  const sample = 'DSSEv1 28 application/vnd.in-toto+json 42 {"hello":"Aegis ClaimShield 🏴󠁧󠁢󠁳󠁣󠁴󠁿"}';
  const expectedHash = crypto.createHash('sha256').update(sample, 'utf8').digest('hex');
  assert.equal(sha256Hex(sample), expectedHash);

  const key = 'prism-mcp-notary-ed25519-trust-bundle-key-2026';
  const expectedHmac = crypto.createHmac('sha256', key).update(sample, 'utf8').digest('hex');
  assert.equal(hmacSha256Hex(key, sample), expectedHmac);
});

test('Stage-0 enforces Total Deterministic Refusal Precedence (UR-08)', () => {
  // Multi-violation: NotNfc (Rank 2) + BidiOverride (Rank 4) -> NotNfc must win
  const multi = JSON.stringify({
    tools: [{ name: 'settle_claim', description: 'Cafe\u0301 Street \u202eSpoof' }],
  });
  const res = admitSurface(multi, 'StrictV1');
  assert.equal(res.admitted, false);
  assert.equal(res.reason, 'NotNfc');
  assert.equal(res.rank, 2);
  assert.ok(res.violations.includes('BidiOverride'));
});

test('Stage-0 RgiAwareV1 permits UTS #51 Scotland flag while blocking arbitrary Plane-14 smuggling (UR-10)', () => {
  const scotlandFlag = '\u{1F3F4}\u{E0067}\u{E0062}\u{E0073}\u{E0063}\u{E0074}\u{E007F}';
  const validRgi = JSON.stringify({ note: `Reciprocal cover ${scotlandFlag}` });

  assert.equal(admitSurface(validRgi, 'StrictV1').reason, 'TagBlockSmuggling');
  assert.equal(admitSurface(validRgi, 'RgiAwareV1').admitted, true);

  const smuggled = JSON.stringify({
    note: `Reciprocal cover ${scotlandFlag} \u{E0041}\u{E0050}\u{E0050}`,
  });
  assert.equal(admitSurface(smuggled, 'RgiAwareV1').reason, 'TagBlockSmuggling');
});

test('Stage-1/2 surface projection is permutation-invariant (NR-03) and fails closed on incomplete pagination (NR-01)', () => {
  const projA = projectMcpSurface(
    JSON.stringify(APPROVED_CLAIMS_MCP_SURFACE),
    AEGIS_CLAIMS_SERVER_ID
  );
  const permuted = {
    ...APPROVED_CLAIMS_MCP_SURFACE,
    result: {
      ...APPROVED_CLAIMS_MCP_SURFACE.result,
      tools: [...APPROVED_CLAIMS_MCP_SURFACE.result.tools].reverse(),
    },
  };
  const projB = projectMcpSurface(JSON.stringify(permuted), AEGIS_CLAIMS_SERVER_ID);

  assert.equal(projA.ok, true);
  assert.equal(projB.ok, true);
  assert.equal(projA.manifestKappa, projB.manifestKappa);
  assert.equal(projA.manifestKappa?.length, 71);
  assert.deepEqual(projA.sortedToolNames, ['inspect_photo_evidence', 'settle_collision_claim']);

  const paginated = {
    ...APPROVED_CLAIMS_MCP_SURFACE,
    result: { ...APPROVED_CLAIMS_MCP_SURFACE.result, nextCursor: 'cursor-page-2' },
  };
  const projPaged = projectMcpSurface(JSON.stringify(paginated), AEGIS_CLAIMS_SERVER_ID);
  assert.equal(projPaged.ok, false);
  assert.equal(projPaged.errorCode, 'SurfaceError::PaginationIncomplete');
});

test('Aegis ClaimShield end-to-end adjudication, 5-step offline verification, permutation invariance & tamper drills', () => {
  const pins = createInitialPinsLockfile();
  const approvedScenario = DEFAULT_CLAIM_SCENARIOS[0];
  const receipt = adjudicateInsuranceClaim({
    claim: approvedScenario.claim,
    rawMcpSurfaceJson: approvedScenario.rawMcpSurfaceJson,
    serverId: AEGIS_CLAIMS_SERVER_ID,
    pinsLockfile: pins,
    profile: approvedScenario.profile,
  });

  assert.equal(receipt.verdict, 'VERIFIED');
  assert.equal(receipt.approvedPayoutAud, 2700);
  assert.ok(receipt.hostEffects.every((e) => e.payloadRedaction === 'Withheld'));

  // 5-Step Offline Verifier passes normally AND with permuted tools[]
  const offlineClean = verifyOfflineReceipt(receipt, pins, { permuteTools: true });
  assert.equal(offlineClean.verdict, 'VERIFIED');
  assert.equal(offlineClean.steps.length, 5);
  assert.ok(offlineClean.steps.every((s) => s.passed));

  // Tampering Merkle Root fails Step 5 closed (Risk R5)
  const offlineTamperMerkle = verifyOfflineReceipt(receipt, pins, { tamperMerkleRoot: true });
  assert.equal(offlineTamperMerkle.verdict, 'BLOCKED_TAMPER');
  assert.equal(offlineTamperMerkle.steps[4].passed, false);

  // Silent deductible rug-pull scenario triggers BLOCKED_DRIFT
  const driftScenario = DEFAULT_CLAIM_SCENARIOS[1];
  const driftReceipt = adjudicateInsuranceClaim({
    claim: driftScenario.claim,
    rawMcpSurfaceJson: driftScenario.rawMcpSurfaceJson,
    serverId: AEGIS_CLAIMS_SERVER_ID,
    pinsLockfile: pins,
    profile: driftScenario.profile,
  });
  assert.equal(driftReceipt.verdict, 'BLOCKED_DRIFT');
});

test('UOR Foundation ROI model computes deterministic positive savings', () => {
  const roi = computeFoundationRoi({
    annualClaims: 120000,
    externalMcpVendors: 18,
    avgDisputeAuditCostUsd: 420,
    piiCustodyLiabilityPerRecordUsd: 165,
  });
  assert.ok(roi.annualAuditSavingsUsd > 0);
  assert.equal(roi.piiExposureRecordsEliminated, 360000);
  assert.ok(roi.totalEnterpriseValueUsd > roi.suggestedFoundationBackingUsd);
});
