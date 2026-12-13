import React, { useMemo, useState } from 'react';
import { CheckCircle2, XCircle, Search } from 'lucide-react';
import {
  AdmissionProfile,
  REFUSAL_PRECEDENCE,
  REFUSAL_REGISTERS,
  UnicodeRefusalReason,
  projectMcpSurface,
} from '../lib/notaryEngine';
import {
  AEGIS_CLAIMS_SERVER_ID,
  GOLDEN_VECTORS,
  PLANTED_DEFECT_MATRIX,
} from '../data/aegisPresets';

export const ProtocolLabView: React.FC = () => {
  const [selectedVectorId, setSelectedVectorId] = useState<string>(GOLDEN_VECTORS[0].id);
  const [profile, setProfile] = useState<AdmissionProfile>(GOLDEN_VECTORS[0].profile);
  const [rawPayload, setRawPayload] = useState<string>(GOLDEN_VECTORS[0].payload);
  const [defectSearch, setDefectSearch] = useState('');

  const projection = useMemo(
    () => projectMcpSurface(rawPayload, AEGIS_CLAIMS_SERVER_ID, '2026-07-28', profile),
    [rawPayload, profile]
  );

  const handleLoadVector = (vectorId: string) => {
    const found = GOLDEN_VECTORS.find((v) => v.id === vectorId);
    if (!found) return;
    setSelectedVectorId(found.id);
    setProfile(found.profile);
    setRawPayload(found.payload);
  };

  const filteredDefects = useMemo(() => {
    if (!defectSearch.trim()) return PLANTED_DEFECT_MATRIX;
    const q = defectSearch.toLowerCase();
    return PLANTED_DEFECT_MATRIX.filter(
      (d) =>
        d.id.toLowerCase().includes(q) ||
        d.register.toLowerCase().includes(q) ||
        d.mutation.toLowerCase().includes(q) ||
        d.insuranceImpact.toLowerCase().includes(q)
    );
  }, [defectSearch]);

  const precedenceRows = Object.entries(REFUSAL_PRECEDENCE) as Array<
    [UnicodeRefusalReason, number]
  >;

  return (
    <div className="space-y-10">
      <div className="border-b border-slate-200 pb-4">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">
          Stage-0 Admission Gate & Planted Defect Lab
        </h1>
        <p className="text-sm text-slate-600 mt-1 max-w-3xl">
          Inspect how raw MCP JSON payloads pass through Unicode 17.0.0 admission before RFC 8785
          JCS canonicalization, and explore the PD-01..PD-08 anti-vacuity conformance catalog.
        </p>
      </div>

      {/* Golden Vector Interactive Inspector */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Live Stage-0 Gate & JCS Surface Projector
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Select a normative golden vector or edit the raw MCP payload below
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
            <button
              type="button"
              onClick={() => setProfile('StrictV1')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                profile === 'StrictV1'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              StrictV1 (Default)
            </button>
            <button
              type="button"
              onClick={() => setProfile('RgiAwareV1')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                profile === 'RgiAwareV1'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              RgiAwareV1 (Opt-In)
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {GOLDEN_VECTORS.map((vec) => (
            <button
              key={vec.id}
              type="button"
              onClick={() => handleLoadVector(vec.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                selectedVectorId === vec.id
                  ? 'bg-blue-50 border-blue-600 text-blue-900'
                  : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {vec.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-6 space-y-2">
            <label htmlFor="raw-mcp-json" className="block text-xs font-medium text-slate-700">
              Raw MCP JSON Input (Before Stage-1 Stripping)
            </label>
            <textarea
              id="raw-mcp-json"
              rows={13}
              value={rawPayload}
              onChange={(e) => setRawPayload(e.target.value)}
              className="w-full p-3.5 text-xs font-mono bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="lg:col-span-6 space-y-4">
            <div
              className={`p-4 rounded-xl border ${
                projection.ok
                  ? 'bg-emerald-50/70 border-emerald-200'
                  : 'bg-red-50 border-red-200'
              }`}
            >
              <div className="flex items-center gap-2">
                {projection.ok ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
                ) : (
                  <XCircle className="w-5 h-5 text-red-700 shrink-0" />
                )}
                <span
                  className={`text-sm font-bold ${
                    projection.ok ? 'text-emerald-900' : 'text-red-900'
                  }`}
                >
                  {projection.ok
                    ? 'ADMITTED & PROJECTED (71-Byte κ_manifest)'
                    : `REFUSED FAIL-CLOSED: ${projection.errorCode}`}
                </span>
              </div>

              {!projection.admission.admitted && (
                <div className="mt-2 text-xs text-red-800 space-y-1">
                  <div>
                    Winning Refusal Reason: <strong>{projection.admission.reason}</strong> (Rank{' '}
                    {projection.admission.rank} · {projection.admission.register})
                  </div>
                  <div>
                    All Violated Predicates: {projection.admission.violations.join(', ')}
                  </div>
                </div>
              )}

              {projection.ok && projection.manifestKappa && (
                <div className="mt-3 space-y-2 text-xs">
                  <div>
                    <span className="text-emerald-800 font-medium">Manifest κ-Label:</span>
                    <div className="font-mono text-slate-900 break-all mt-0.5 tabular-nums">
                      {projection.manifestKappa}
                    </div>
                  </div>
                  <div className="text-emerald-900">
                    UTF-8 Sorted Tools (NR-03):{' '}
                    <span className="font-mono">{projection.sortedToolNames.join(' -> ')}</span>
                  </div>
                  <div className="text-emerald-900 font-mono tabular-nums">
                    Canonical JCS Envelope Size: {projection.jcsBytesLength} bytes
                  </div>
                </div>
              )}
            </div>

            {projection.jcsString && (
              <div className="space-y-1.5">
                <div className="text-xs font-medium text-slate-700">
                  Stage-2 Canonical RFC 8785 JCS Envelope
                </div>
                <pre className="p-3.5 text-xs font-mono bg-slate-900 text-slate-100 rounded-lg overflow-x-auto max-h-48">
                  {projection.jcsString}
                </pre>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Total Deterministic Refusal Precedence Table (UR-08) */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">
            Total Deterministic Refusal Precedence (UR-08)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Lowest rank always wins when an adversarial insurance payload triggers multiple Unicode
            violations simultaneously
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-2.5 px-6">Rank</th>
                <th className="py-2.5 px-4">Constructor</th>
                <th className="py-2.5 px-4">Register</th>
                <th className="py-2.5 px-6">Active on Current Input</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {precedenceRows.map(([reason, rank]) => {
                const triggered = projection.admission.violations.includes(reason);
                const isWinner = projection.admission.reason === reason;
                return (
                  <tr key={reason} className={isWinner ? 'bg-red-50/70' : ''}>
                    <td className="py-2.5 px-6 font-mono tabular-nums text-slate-700">{rank}</td>
                    <td className="py-2.5 px-4 font-mono font-semibold text-slate-900">
                      {reason}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-slate-600">
                      {REFUSAL_REGISTERS[reason]}
                    </td>
                    <td className="py-2.5 px-6">
                      {isWinner ? (
                        <span className="font-semibold text-red-700">Winning Refusal</span>
                      ) : triggered ? (
                        <span className="text-amber-700">Detected (Secondary)</span>
                      ) : (
                        <span className="text-slate-400">Clear</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* PD-01..PD-08 Anti-Vacuity Planted Defect Matrix */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Anti-Vacuity Planted Defect Matrix (PD-01..PD-08)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Mandatory red-gate conformance checks required before certifying enterprise MCP servers
            </p>
          </div>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              aria-label="Filter planted defects"
              placeholder="Search PD-01..PD-08..."
              value={defectSearch}
              onChange={(e) => setDefectSearch(e.target.value)}
              className="pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
        </div>
        <div className="divide-y divide-slate-100">
          {filteredDefects.map((item) => (
            <div key={item.id} className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs">
              <div className="lg:col-span-2">
                <div className="font-mono font-bold text-slate-900">{item.id}</div>
                <div className="font-mono text-slate-500 mt-0.5">{item.register}</div>
              </div>
              <div className="lg:col-span-4">
                <div className="font-semibold text-slate-700">Planted Mutation</div>
                <p className="text-slate-600 mt-0.5">{item.mutation}</p>
              </div>
              <div className="lg:col-span-3">
                <div className="font-semibold text-slate-700">Expected Red Gate</div>
                <p className="text-slate-600 mt-0.5">{item.expectedGate}</p>
              </div>
              <div className="lg:col-span-3">
                <div className="font-semibold text-blue-800">Insurance Value</div>
                <p className="text-slate-600 mt-0.5">{item.insuranceImpact}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
