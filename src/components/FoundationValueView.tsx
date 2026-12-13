import React, { useMemo, useState } from 'react';
import { computeFoundationRoi, RoiInputs } from '../lib/notaryEngine';

export const FoundationValueView: React.FC = () => {
  const [inputs, setInputs] = useState<RoiInputs>({
    annualClaims: 120000,
    externalMcpVendors: 18,
    avgDisputeAuditCostUsd: 420,
    piiCustodyLiabilityPerRecordUsd: 165,
  });

  const roi = useMemo(() => computeFoundationRoi(inputs), [inputs]);

  const pillars = [
    {
      index: '01.',
      title: 'Unlocking Regulated Enterprise Adoption of UOR-Foundation/MCP',
      metric: 'Stage-0 + .uor-pins.json',
      body: 'Insurers, banks, and healthcare providers stall AI agent rollouts because external MCP tool servers can silently change pricing or smuggle hidden Unicode prompts. By shipping prism_mcp_notary alongside UOR-Foundation/MCP, the Foundation removes the primary CISO blocker to institutional deployment.',
    },
    {
      index: '02.',
      title: 'Zero-Custody Liability Infrastructure via Payload Blindness',
      metric: 'Redacted := Withheld (EF-01..07)',
      body: 'Traditional compliance logs ingest customer PII, turning open-source maintainers and public transparency logs into regulated data processors. Compile-time HostEffect blindness ensures public Watchtower catalogs and C2SP checkpoints never touch raw claim payloads.',
    },
    {
      index: '03.',
      title: 'Commercial Proof of LexLean 1.2 & Hologram Artifacts',
      metric: 'Notary.holo (HOLO\\x04\\x00)',
      body: 'Every refusal rank (UR-08), permutation-invariance theorem (NR-03), and anti-vacuity drill (PD-01..PD-08) is anchored in zero-sorry LexLean specifications compiled to WASM and binary holograms. Auditors verify the exact mathematical spec rather than trusting bespoke glue code.',
    },
    {
      index: '04.',
      title: 'Sustainable Open-Commons Backing Without Proprietary Lock-In',
      metric: 'WT-06 (MIT OR Apache-2.0)',
      body: 'Honoring WT-06, the notary core remains 100% free open-commons. The Foundation captures long-term backing through regulated industry consortium memberships, PD-01..PD-08 conformance badges for vendor marketplaces, and ombudsman standardization of mcp-blind-receipt/v1.',
    },
  ];

  return (
    <div className="space-y-10">
      <div className="border-b border-slate-200 pb-4">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-medium mb-2">
          <span>UOR Foundation Ecosystem Brief</span>
          <span aria-hidden="true">·</span>
          <span>Free Commons Edition (WT-06)</span>
          <span aria-hidden="true">·</span>
          <span>MIT OR Apache-2.0</span>
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">
          Commercial & Ecosystem Value to the UOR Foundation
        </h1>
        <p className="text-sm text-slate-600 mt-1.5 max-w-3xl">
          How adapting UOR-ADDR Blind Notary into Aegis ClaimShield establishes UOR-Foundation/MCP
          and uor-addr as mandatory compliance infrastructure across regulated financial services.
        </p>
      </div>

      {/* 4 Strategic Value Pillars (2x2 clean grid, no nested card clutter) */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {pillars.map((p) => (
          <article key={p.index} className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
              <span className="font-mono text-blue-700 font-semibold">{p.index}</span>
              <span className="font-mono">{p.metric}</span>
            </div>
            <h2 className="text-lg font-bold text-slate-900 leading-snug">{p.title}</h2>
            <p className="text-sm text-slate-600 leading-relaxed">{p.body}</p>
          </article>
        ))}
      </section>

      {/* Interactive Portfolio Impact Simulator */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 lg:p-8 space-y-6">
        <div className="border-b border-slate-100 pb-4">
          <h2 className="text-xl font-bold text-slate-900">
            Insurer Portfolio Value & Foundation Backing Simulator
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Modeled projection estimating annual audit efficiency, PII custody liability avoided,
            and sustainable open-commons consortium funding based on carrier scale.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Controls */}
          <div className="lg:col-span-5 space-y-5">
            <div>
              <div className="flex justify-between text-xs font-medium text-slate-700 mb-1.5">
                <label htmlFor="roi-claims">Annual Automated Claims Volume</label>
                <span className="font-mono tabular-nums text-slate-900">
                  {inputs.annualClaims.toLocaleString()}
                </span>
              </div>
              <input
                id="roi-claims"
                type="range"
                min={10000}
                max={500000}
                step={10000}
                value={inputs.annualClaims}
                onChange={(e) =>
                  setInputs({ ...inputs, annualClaims: Number(e.target.value) })
                }
                className="w-full accent-blue-700"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-medium text-slate-700 mb-1.5">
                <label htmlFor="roi-vendors">External Repair & Medical MCP Vendors</label>
                <span className="font-mono tabular-nums text-slate-900">
                  {inputs.externalMcpVendors}
                </span>
              </div>
              <input
                id="roi-vendors"
                type="range"
                min={2}
                max={100}
                step={1}
                value={inputs.externalMcpVendors}
                onChange={(e) =>
                  setInputs({ ...inputs, externalMcpVendors: Number(e.target.value) })
                }
                className="w-full accent-blue-700"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-medium text-slate-700 mb-1.5">
                <label htmlFor="roi-audit">Average Dispute Audit Cost (USD)</label>
                <span className="font-mono tabular-nums text-slate-900">
                  ${inputs.avgDisputeAuditCostUsd}
                </span>
              </div>
              <input
                id="roi-audit"
                type="range"
                min={100}
                max={1200}
                step={20}
                value={inputs.avgDisputeAuditCostUsd}
                onChange={(e) =>
                  setInputs({ ...inputs, avgDisputeAuditCostUsd: Number(e.target.value) })
                }
                className="w-full accent-blue-700"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-medium text-slate-700 mb-1.5">
                <label htmlFor="roi-pii">PII Custody Liability Benchmark / Record (USD)</label>
                <span className="font-mono tabular-nums text-slate-900">
                  ${inputs.piiCustodyLiabilityPerRecordUsd}
                </span>
              </div>
              <input
                id="roi-pii"
                type="range"
                min={50}
                max={350}
                step={5}
                value={inputs.piiCustodyLiabilityPerRecordUsd}
                onChange={(e) =>
                  setInputs({
                    ...inputs,
                    piiCustodyLiabilityPerRecordUsd: Number(e.target.value),
                  })
                }
                className="w-full accent-blue-700"
              />
            </div>
          </div>

          {/* Readouts */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-xs font-medium text-slate-500">
                Offline Dispute Audit Savings / Year
              </div>
              <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900">
                ${roi.annualAuditSavingsUsd.toLocaleString()}
              </div>
              <p className="mt-1 text-xs text-slate-600">
                72% faster ombudsman resolution via 5-step DSSE offline receipts
              </p>
            </div>

            <div className="p-5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-xs font-medium text-slate-500">
                PII Custody Exposure Eliminated
              </div>
              <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900">
                {roi.piiExposureRecordsEliminated.toLocaleString()} records
              </div>
              <p className="mt-1 text-xs text-slate-600">
                ${roi.piiLiabilityAvoidedUsd.toLocaleString()} modeled breach liability avoided
              </p>
            </div>

            <div className="p-5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-xs font-medium text-slate-500">
                MCP Drift & Smuggling Risk Mitigated
              </div>
              <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900">
                ${roi.rugPullRiskExposureMitigatedUsd.toLocaleString()}
              </div>
              <p className="mt-1 text-xs text-slate-600">
                Stage-0 + .uor-pins.json fail-closed protection across {inputs.externalMcpVendors}{' '}
                vendors
              </p>
            </div>

            <div className="p-5 rounded-xl bg-blue-50 border border-blue-200">
              <div className="text-xs font-semibold text-blue-800">
                Total Carrier Value & Commons Backing
              </div>
              <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-blue-950">
                ${roi.totalEnterpriseValueUsd.toLocaleString()}
              </div>
              <p className="mt-1 text-xs text-blue-900 font-mono tabular-nums">
                Consortium benchmark (4%): ${roi.suggestedFoundationBackingUsd.toLocaleString()}/yr
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Open-Commons Ecosystem Matrix */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">
            UOR Foundation Ecosystem Flywheel (100% Free Open-Commons Compliant)
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-3 px-6">Stakeholder</th>
                <th className="py-3 px-4">Open-Commons Artifact Used</th>
                <th className="py-3 px-6">Commercial & Ecosystem Outcome</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              <tr>
                <td className="py-3.5 px-6 font-semibold text-slate-900">
                  Policyholder (Alice)
                </td>
                <td className="py-3.5 px-4 font-mono text-slate-700">
                  uor-verify-offline + DSSE Receipt
                </td>
                <td className="py-3.5 px-6 text-slate-600">
                  Portable, zero-network proof of $500 deductible and claim payout without vendor
                  lock-in.
                </td>
              </tr>
              <tr>
                <td className="py-3.5 px-6 font-semibold text-slate-900">
                  Insurer (Aegis Mutual)
                </td>
                <td className="py-3.5 px-4 font-mono text-slate-700">
                  sidecar-cli + .uor-pins.json + E1..E7
                </td>
                <td className="py-3.5 px-6 text-slate-600">
                  Safe agentic claim automation across external repair/medical MCP vendors with zero
                  PII leakage.
                </td>
              </tr>
              <tr>
                <td className="py-3.5 px-6 font-semibold text-slate-900">
                  Repair / Triage MCP Vendors
                </td>
                <td className="py-3.5 px-4 font-mono text-slate-700">
                  tests/conformance (PD-01..PD-08)
                </td>
                <td className="py-3.5 px-6 text-slate-600">
                  Earns UOR-Verified surface conformance to qualify for regulated insurance carrier
                  procurement.
                </td>
              </tr>
              <tr>
                <td className="py-3.5 px-6 font-semibold text-slate-900">
                  Ombudsman & Regulators
                </td>
                <td className="py-3.5 px-4 font-mono text-slate-700">
                  mcp-blind-receipt/v1 + C2SP Merkle
                </td>
                <td className="py-3.5 px-6 text-slate-600">
                  Standardizes verifiable, tamper-evident AI claims adjudication across the entire
                  insurance sector.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
