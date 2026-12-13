import React, { useMemo, useState } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  Download,
  CheckCircle2,
  XCircle,
  Camera,
  Lock,
  RefreshCw,
} from 'lucide-react';
import {
  AdmissionProfile,
  BlindNotaryReceiptBundle,
  ClaimInput,
  PinsLockfile,
  adjudicateInsuranceClaim,
  verifyOfflineReceipt,
} from '../lib/notaryEngine';
import {
  AEGIS_CLAIMS_SERVER_ID,
  DEFAULT_CLAIM_SCENARIOS,
} from '../data/aegisPresets';

interface CustomerClaimPortalProps {
  pinsLockfile: PinsLockfile;
  onClaimProcessed: (receipt: BlindNotaryReceiptBundle) => void;
  onNavigateToFoundation: () => void;
}

export const CustomerClaimPortal: React.FC<CustomerClaimPortalProps> = ({
  pinsLockfile,
  onClaimProcessed,
  onNavigateToFoundation,
}) => {
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>(
    DEFAULT_CLAIM_SCENARIOS[0].id
  );
  const [profile, setProfile] = useState<AdmissionProfile>(DEFAULT_CLAIM_SCENARIOS[0].profile);
  const [claim, setClaim] = useState<ClaimInput>(DEFAULT_CLAIM_SCENARIOS[0].claim);
  const [surfaceJson, setSurfaceJson] = useState<string>(
    DEFAULT_CLAIM_SCENARIOS[0].rawMcpSurfaceJson
  );

  // Initial receipt computed synchronously on first render so customer experience is immediately rich
  const [receipt, setReceipt] = useState<BlindNotaryReceiptBundle>(() =>
    adjudicateInsuranceClaim({
      claim: DEFAULT_CLAIM_SCENARIOS[0].claim,
      rawMcpSurfaceJson: DEFAULT_CLAIM_SCENARIOS[0].rawMcpSurfaceJson,
      serverId: AEGIS_CLAIMS_SERVER_ID,
      pinsLockfile,
      profile: DEFAULT_CLAIM_SCENARIOS[0].profile,
    })
  );

  const [photoLoadError, setPhotoLoadError] = useState(false);
  const [heroLoadError, setHeroLoadError] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Offline Verifier interactive tamper & permutation drills
  const [permuteToolsDrill, setPermuteToolsDrill] = useState(false);
  const [tamperMerkleDrill, setTamperMerkleDrill] = useState(false);
  const [tamperStatementDrill, setTamperStatementDrill] = useState(false);

  const offlineVerification = useMemo(
    () =>
      verifyOfflineReceipt(receipt, pinsLockfile, {
        permuteTools: permuteToolsDrill,
        tamperMerkleRoot: tamperMerkleDrill,
        tamperStatementBytes: tamperStatementDrill,
        profile,
      }),
    [receipt, pinsLockfile, permuteToolsDrill, tamperMerkleDrill, tamperStatementDrill, profile]
  );

  const handleSelectScenario = (scenarioId: string) => {
    const found = DEFAULT_CLAIM_SCENARIOS.find((s) => s.id === scenarioId);
    if (!found) return;
    setSelectedScenarioId(found.id);
    setProfile(found.profile);
    setClaim(found.claim);
    setSurfaceJson(found.rawMcpSurfaceJson);
    setFormError(null);
    setPermuteToolsDrill(false);
    setTamperMerkleDrill(false);
    setTamperStatementDrill(false);

    const nextReceipt = adjudicateInsuranceClaim({
      claim: found.claim,
      rawMcpSurfaceJson: found.rawMcpSurfaceJson,
      serverId: AEGIS_CLAIMS_SERVER_ID,
      pinsLockfile,
      profile: found.profile,
      timestampUtc: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
    });
    setReceipt(nextReceipt);
    onClaimProcessed(nextReceipt);
  };

  const handleSubmitClaim = (e: React.FormEvent) => {
    e.preventDefault();
    if (!claim.claimantName.trim() || !claim.claimId.trim()) {
      setFormError('Claimant name and claim ID are required.');
      return;
    }
    if (!Number.isFinite(claim.repairQuoteAud) || claim.repairQuoteAud <= 0) {
      setFormError('Repair quote must be greater than $0 AUD.');
      return;
    }
    setFormError(null);
    setPermuteToolsDrill(false);
    setTamperMerkleDrill(false);
    setTamperStatementDrill(false);

    const nextReceipt = adjudicateInsuranceClaim({
      claim,
      rawMcpSurfaceJson: surfaceJson,
      serverId: AEGIS_CLAIMS_SERVER_ID,
      pinsLockfile,
      profile,
      timestampUtc: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
    });
    setReceipt(nextReceipt);
    onClaimProcessed(nextReceipt);
  };

  const handleDownloadReceipt = () => {
    if (!receipt.statement) return;
    const exportPayload = {
      receipt_id: receipt.receiptId,
      dsse_envelope: {
        payloadType: 'application/vnd.in-toto+json',
        payload_jcs: receipt.statementJcs,
        pae_preview: receipt.paePreview,
        signature_hmac_ed25519_sim: receipt.dsseSignatureHex,
      },
      c2sp_checkpoint: {
        merkle_leaf: receipt.merkleLeafHex,
        merkle_sibling: receipt.merkleSiblingHex,
        merkle_root: receipt.merkleRootHex,
        holo_header: receipt.holoHeaderHex,
      },
    };
    const blob = new Blob([JSON.stringify(exportPayload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${receipt.receiptId.toLowerCase()}-blind-receipt.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const activePin = pinsLockfile.pins[AEGIS_CLAIMS_SERVER_ID];

  return (
    <div className="space-y-10">
      {/* Institutional Hero Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="lg:col-span-7 p-8 lg:p-10 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-medium">
              <span>Aegis Mutual Insurance</span>
              <span aria-hidden="true">·</span>
              <span>Policy V4.2 Comprehensive Auto</span>
              <span aria-hidden="true">·</span>
              <span>Powered by UOR Blind Notary</span>
            </div>
            <h1 className="text-3xl lg:text-4xl font-bold tracking-tight text-slate-900 leading-tight">
              Instant claim settlement with mathematical proof and zero PII exposure
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-2xl">
              When you file a claim with Aegis ClaimShield, your browser seals evidence into a
              deterministic 71-byte address before transmission. External repair and adjudication
              tool servers cannot smuggle hidden instructions or alter your $500 deductible without
              failing closed.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-2">
            <a
              href="#claim-workbench"
              className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
            >
              Test Live Claim Workbench
            </a>
            <button
              type="button"
              onClick={onNavigateToFoundation}
              className="px-5 py-2.5 text-sm font-semibold text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0"
            >
              View UOR Foundation Value
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 relative min-h-[260px] bg-slate-100">
          {!heroLoadError ? (
            <img
              src="/src/assets/images/aegis_claim_hero_1797204939912.jpg"
              alt="Aegis Mutual Insurance institutional atrium"
              referrerPolicy="no-referrer"
              onError={() => setHeroLoadError(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-8 bg-slate-100 text-slate-500">
              <ShieldCheck className="w-10 h-10 text-blue-700 mb-3" />
              <p className="text-sm font-medium text-slate-700">Aegis Mutual ClaimShield</p>
            </div>
          )}
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/85 via-slate-950/45 to-transparent p-6 text-white">
            <p className="text-xs font-medium text-slate-200">
              Actuarial Pin Authority: {activePin?.approver}
            </p>
            <p className="text-xs font-mono text-slate-300 truncate mt-1 tabular-nums">
              {activePin?.manifestKappa}
            </p>
          </div>
        </div>
      </section>

      {/* Full-Width 4-Column Operational KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4" aria-label="Protocol guarantees">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Pinned Policy Excess</p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900 font-mono tabular-nums">
            $500 AUD
          </p>
          <p className="mt-1 text-xs text-slate-500">Locked in .uor-pins.json</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Customer PII Sent to Notary</p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900 font-mono tabular-nums">
            0 Bytes
          </p>
          <p className="mt-1 text-xs text-slate-500">Redacted := Withheld (OB-01)</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Canonical Address Wire Size</p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900 font-mono tabular-nums">
            71 Bytes
          </p>
          <p className="mt-1 text-xs text-slate-500">RFC 8785 JCS + NFC KappaLabel</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Offline Ombudsman Audit</p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900 font-mono tabular-nums">
            5 Steps
          </p>
          <p className="mt-1 text-xs text-slate-500">Zero network sockets (WT-04)</p>
        </div>
      </section>

      {/* Interactive Customer Claim Workbench */}
      <section id="claim-workbench" className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">
              01. Customer Claim Submission & Live Blind Notarization
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Choose a preset scenario or adjust the claim inputs to see how Stage-0 admission,
              surface pinning, and offline DSSE receipts protect the policyholder.
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
            <button
              type="button"
              onClick={() => setProfile('RgiAwareV1')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                profile === 'RgiAwareV1'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Profile: RgiAwareV1
            </button>
            <button
              type="button"
              onClick={() => setProfile('StrictV1')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                profile === 'StrictV1'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Profile: StrictV1
            </button>
          </div>
        </div>

        {/* Scenario Selector Tabs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {DEFAULT_CLAIM_SCENARIOS.map((sc) => {
            const active = sc.id === selectedScenarioId;
            return (
              <button
                key={sc.id}
                type="button"
                onClick={() => handleSelectScenario(sc.id)}
                className={`text-left p-4 rounded-xl border transition-colors ${
                  active
                    ? 'bg-blue-50/70 border-blue-600 text-slate-900'
                    : 'bg-white border-slate-200 hover:border-slate-300 text-slate-700'
                }`}
              >
                <div className="text-xs font-semibold text-blue-800">{sc.expectedOutcome}</div>
                <div className="mt-1 text-sm font-semibold text-slate-900 leading-snug">
                  {sc.title}
                </div>
                <div className="mt-1 text-xs text-slate-600 line-clamp-2">{sc.subtitle}</div>
              </button>
            );
          })}
        </div>

        {/* Two-Column Workbench: Left = Customer Form, Right = Cryptographic Pipeline & Offline Verifier */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Customer Claim Form */}
          <form
            onSubmit={handleSubmitClaim}
            className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Policyholder Claim Filing
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Client-side edge sealing before server invocation
                </p>
              </div>
              <span className="text-xs font-mono text-slate-500 tabular-nums">
                {claim.policyHolderId}
              </span>
            </div>

            {/* Evidence Photo Preview */}
            <div className="space-y-2">
              <div className="text-xs font-medium text-slate-700">
                Attached Crash Photo (schema.org/Photograph)
              </div>
              <div className="relative rounded-lg overflow-hidden border border-slate-200 bg-slate-100 aspect-[16/9]">
                {!photoLoadError ? (
                  <img
                    src="/src/assets/images/collision_damage_evidence_1797204940513.jpg"
                    alt="Silver sedan front bumper collision damage evidence"
                    referrerPolicy="no-referrer"
                    onError={() => setPhotoLoadError(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center text-slate-500 p-4">
                    <Camera className="w-7 h-7 mb-2" />
                    <span className="text-xs">Front bumper collision evidence</span>
                  </div>
                )}
              </div>
              <div className="text-xs font-mono text-slate-500 truncate tabular-nums">
                sha256:{claim.photoSha256}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="claimant-name"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Policyholder Name
                </label>
                <input
                  id="claimant-name"
                  type="text"
                  value={claim.claimantName}
                  onChange={(e) => setClaim({ ...claim, claimantName: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div>
                <label
                  htmlFor="claim-id"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Claim Reference
                </label>
                <input
                  id="claim-id"
                  type="text"
                  value={claim.claimId}
                  onChange={(e) => setClaim({ ...claim, claimId: e.target.value })}
                  className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="repair-quote"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Repair Quote (AUD)
                </label>
                <input
                  id="repair-quote"
                  type="number"
                  min={1}
                  value={claim.repairQuoteAud}
                  onChange={(e) =>
                    setClaim({ ...claim, repairQuoteAud: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div>
                <label
                  htmlFor="excess-aud"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Policy Excess (AUD)
                </label>
                <input
                  id="excess-aud"
                  type="number"
                  value={claim.excessAud}
                  onChange={(e) => setClaim({ ...claim, excessAud: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="incident-location"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Incident Location
              </label>
              <input
                id="incident-location"
                type="text"
                value={claim.incidentLocation}
                onChange={(e) => setClaim({ ...claim, incidentLocation: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label
                  htmlFor="region-note"
                  className="block text-xs font-medium text-slate-700"
                >
                  Reciprocal Coverage Note
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setClaim({
                      ...claim,
                      regionNote: '42 Cafe\u0301 Street (NFD decomposed test)',
                    })
                  }
                  className="text-xs text-blue-700 hover:underline whitespace-nowrap"
                >
                  Inject NFD Test
                </button>
              </div>
              <input
                id="region-note"
                type="text"
                value={claim.regionNote}
                onChange={(e) => setClaim({ ...claim, regionNote: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              <p className="mt-1 text-xs text-slate-500">
                Tip: Switch profile above to StrictV1 to watch Scotland flag (🏴󠁧󠁢󠁳󠁣󠁴󠁿) fail UR-04,
                while RgiAwareV1 admits it safely.
              </p>
            </div>

            {formError && (
              <div
                role="alert"
                className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800"
              >
                {formError}
              </div>
            )}

            <button
              type="submit"
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap"
            >
              Submit & Seal Claim
            </button>
          </form>

          {/* Right Column: Live Cryptographic Verdict, Blind Receipt & 5-Step Verifier */}
          <div className="lg:col-span-7 space-y-6">
            {/* Verdict Summary Card */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                <div className="flex items-start gap-3">
                  {receipt.verdict === 'VERIFIED' && (
                    <ShieldCheck className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" />
                  )}
                  {receipt.verdict === 'BLOCKED_DRIFT' && (
                    <AlertTriangle className="w-6 h-6 text-amber-700 shrink-0 mt-0.5" />
                  )}
                  {receipt.verdict === 'BLOCKED_TAMPER' && (
                    <ShieldAlert className="w-6 h-6 text-red-700 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                      <span>Receipt {receipt.receiptId}</span>
                      <span aria-hidden="true">·</span>
                      <span>Profile {profile}</span>
                    </div>
                    <h3
                      data-testid="claim-verdict-heading"
                      className={`text-lg font-bold mt-0.5 ${
                        receipt.verdict === 'VERIFIED'
                          ? 'text-emerald-800'
                          : receipt.verdict === 'BLOCKED_DRIFT'
                            ? 'text-amber-800'
                            : 'text-red-800'
                      }`}
                    >
                      {receipt.verdict === 'VERIFIED' &&
                        `VERIFIED — Instant Payout $${receipt.approvedPayoutAud?.toLocaleString()} AUD`}
                      {receipt.verdict === 'BLOCKED_DRIFT' &&
                        'BLOCKED_DRIFT — Unapproved Deductible Mutation'}
                      {receipt.verdict === 'BLOCKED_TAMPER' &&
                        'BLOCKED_TAMPER — Stage-0 Unicode Gate Refusal'}
                    </h3>
                  </div>
                </div>

                {receipt.statement && (
                  <button
                    type="button"
                    onClick={handleDownloadReceipt}
                    className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    <Download className="w-4 h-4" />
                    Download DSSE Receipt
                  </button>
                )}
              </div>

              {receipt.blockedReason && (
                <div
                  className={`p-4 rounded-lg border text-sm ${
                    receipt.verdict === 'BLOCKED_DRIFT'
                      ? 'bg-amber-50 border-amber-200 text-amber-900'
                      : 'bg-red-50 border-red-200 text-red-900'
                  }`}
                >
                  <div className="font-semibold">Fail-Closed Protection Triggered</div>
                  <div className="mt-1 text-xs font-mono break-all">{receipt.blockedReason}</div>
                  {receipt.admission && !receipt.admission.admitted && (
                    <div className="mt-2 text-xs">
                      Register: {receipt.admission.register} · Precedence Rank:{' '}
                      {receipt.admission.rank} · All detected:{' '}
                      {receipt.admission.violations.join(', ')}
                    </div>
                  )}
                </div>
              )}

              {/* Causal Kappa-Chain Ledger */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-slate-900">
                    3-Subject Causal κ-Chain & Payload Blindness
                  </h4>
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
                    <Lock className="w-3.5 h-3.5" />
                    Telemetry Payload: Withheld (OB-01)
                  </span>
                </div>

                <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg text-xs">
                  <div className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <span className="font-medium text-slate-600 shrink-0">
                      1. mcp:manifest
                    </span>
                    <span className="font-mono text-[11px] text-slate-900 break-all tabular-nums">
                      {receipt.pinnedManifestKappa}
                    </span>
                  </div>
                  {receipt.liveManifestKappa &&
                    receipt.liveManifestKappa !== receipt.pinnedManifestKappa && (
                      <div className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-amber-50/70">
                        <span className="font-medium text-amber-800 shrink-0">
                          Live Server κ (Drifted)
                        </span>
                        <span className="font-mono text-[11px] text-amber-900 break-all tabular-nums">
                          {receipt.liveManifestKappa}
                        </span>
                      </div>
                    )}
                  <div className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <span className="font-medium text-slate-600 shrink-0">2. mcp:invocation</span>
                    <span className="font-mono text-[11px] text-slate-900 break-all tabular-nums">
                      {receipt.invocationKappa ?? 'Not computed (failed closed before invocation)'}
                    </span>
                  </div>
                  <div className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <span className="font-medium text-slate-600 shrink-0">3. mcp:outcome</span>
                    <span className="font-mono text-[11px] text-slate-900 break-all tabular-nums">
                      {receipt.outcomeKappa ?? 'Not computed (failed closed)'}
                    </span>
                  </div>
                  {receipt.paePreview && (
                    <div className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-50">
                      <span className="font-medium text-slate-600 shrink-0">
                        DSSE v1.0 PAE
                      </span>
                      <span className="font-mono text-[11px] text-slate-700 break-all tabular-nums">
                        {receipt.paePreview}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* 5-Step Zero-Network Offline Verifier */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    5-Step Zero-Network Offline Verifier
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Customer or insurance ombudsman audit with zero network calls (WT-04)
                  </p>
                </div>
                <span
                  data-testid="offline-verifier-verdict"
                  className={`text-xs font-semibold font-mono px-2.5 py-1 rounded-md self-start sm:self-auto ${
                    offlineVerification.verdict === 'VERIFIED'
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      : offlineVerification.verdict === 'BLOCKED_DRIFT'
                        ? 'bg-amber-50 text-amber-800 border border-amber-200'
                        : 'bg-red-50 text-red-800 border border-red-200'
                  }`}
                >
                  {offlineVerification.verdict}
                </span>
              </div>

              {/* Interactive Drills */}
              {receipt.statement && (
                <div className="flex flex-wrap items-center gap-3 pb-1">
                  <button
                    type="button"
                    onClick={() => setPermuteToolsDrill((v) => !v)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                      permuteToolsDrill
                        ? 'bg-blue-50 border-blue-600 text-blue-800'
                        : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    {permuteToolsDrill
                      ? 'Permuted tools[] Order: ON'
                      : 'Test Permutation Invariance (NR-03)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setTamperMerkleDrill((v) => !v)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                      tamperMerkleDrill
                        ? 'bg-red-50 border-red-600 text-red-800'
                        : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {tamperMerkleDrill
                      ? 'Merkle Checkpoint Tampered (R5)'
                      : 'Tamper Merkle Checkpoint (Risk R5)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setTamperStatementDrill((v) => !v)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                      tamperStatementDrill
                        ? 'bg-red-50 border-red-600 text-red-800'
                        : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {tamperStatementDrill
                      ? 'Receipt Payout Altered (+$1)'
                      : 'Tamper Receipt Payout (+$1)'}
                  </button>
                </div>
              )}

              <div className="space-y-2.5">
                {offlineVerification.steps.map((st) => (
                  <div
                    key={st.step}
                    className={`p-3.5 rounded-lg border flex items-start gap-3 ${
                      st.passed
                        ? 'bg-slate-50/70 border-slate-200'
                        : 'bg-red-50 border-red-200'
                    }`}
                  >
                    {st.passed ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-900">
                          Step {st.step}: {st.title}
                        </span>
                        <span className="text-xs font-mono text-slate-500">{st.register}</span>
                      </div>
                      <p className="text-xs text-slate-600 mt-1">{st.detail}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
