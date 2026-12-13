import React, { useMemo, useState } from 'react';
import { Lock, KeyRound, Search, CheckCircle2, AlertTriangle, ShieldAlert } from 'lucide-react';
import { HostEffectEvent, PinsLockfile, Verdict, sha256Hex } from '../lib/notaryEngine';

interface PinsAndTelemetryViewProps {
  pinsLockfile: PinsLockfile;
  hostEffects: HostEffectEvent[];
  onRotatePin: (serverId: string, newKappa: string, approver: string) => void;
}

export const PinsAndTelemetryView: React.FC<PinsAndTelemetryViewProps> = ({
  pinsLockfile,
  hostEffects,
  onRotatePin,
}) => {
  const [verdictFilter, setVerdictFilter] = useState<'ALL' | Verdict>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [hoveredSegment, setHoveredSegment] = useState<Verdict | null>(null);

  // Pin rotation state
  const serverIds = Object.keys(pinsLockfile.pins);
  const [selectedServerId, setSelectedServerId] = useState<string>(serverIds[0] ?? '');
  const [approverInput, setApproverInput] = useState('actuarial-board@aegis-mutual.example');
  const [rotationNote, setRotationNote] = useState('Policy V4.3 scheduled excess schedule');
  const [rotationMessage, setRotationMessage] = useState<string | null>(null);
  const [rotationError, setRotationError] = useState<string | null>(null);

  const sliCounts = useMemo(() => {
    const counts = { VERIFIED: 0, BLOCKED_DRIFT: 0, BLOCKED_TAMPER: 0 };
    for (const ev of hostEffects) {
      counts[ev.verdict] += 1;
    }
    return counts;
  }, [hostEffects]);

  const totalEvents = hostEffects.length;
  const p95LatencyUs = useMemo(() => {
    if (hostEffects.length === 0) return 0;
    const sorted = [...hostEffects].map((e) => e.latencyUs).sort((a, b) => a - b);
    const idx = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95));
    return sorted[idx];
  }, [hostEffects]);

  const filteredEvents = useMemo(() => {
    return hostEffects.filter((ev) => {
      if (verdictFilter !== 'ALL' && ev.verdict !== verdictFilter) return false;
      if (!searchTerm.trim()) return true;
      const q = searchTerm.toLowerCase();
      return (
        ev.serverId.toLowerCase().includes(q) ||
        ev.reasonCode.toLowerCase().includes(q) ||
        ev.kappaRef.toLowerCase().includes(q) ||
        ev.constructor.toLowerCase().includes(q)
      );
    });
  }, [hostEffects, verdictFilter, searchTerm]);

  const handleRotateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!approverInput.trim() || !approverInput.includes('@')) {
      setRotationError('Mandatory approver email reference required (NR-11).');
      setRotationMessage(null);
      return;
    }
    if (!rotationNote.trim()) {
      setRotationError('Provide a policy or release note to derive the new surface pin.');
      setRotationMessage(null);
      return;
    }
    setRotationError(null);
    const derivedKappa = `sha256:${sha256Hex(`${selectedServerId}:${rotationNote}:${Date.now()}`)}`;
    onRotatePin(selectedServerId, derivedKappa, approverInput.trim());
    setRotationMessage(`Updated ${selectedServerId} pin approved by ${approverInput.trim()}.`);
  };

  // SVG Donut segments
  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  const segments: Array<{ key: Verdict; label: string; count: number; stroke: string }> = [
    { key: 'VERIFIED', label: 'Verified', count: sliCounts.VERIFIED, stroke: '#15803d' },
    { key: 'BLOCKED_DRIFT', label: 'Blocked Drift', count: sliCounts.BLOCKED_DRIFT, stroke: '#b45309' },
    { key: 'BLOCKED_TAMPER', label: 'Blocked Tamper', count: sliCounts.BLOCKED_TAMPER, stroke: '#b91c1c' },
  ];

  let cumulativeFraction = 0;

  return (
    <div className="space-y-10">
      <div className="border-b border-slate-200 pb-4">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">
          Actuarial Lockfile (.uor-pins.json) & Blind SLI Telemetry
        </h1>
        <p className="text-sm text-slate-600 mt-1 max-w-3xl">
          Every MCP tool server used by Aegis Mutual is pinned to a 71-byte manifest κ-label.
          Observability records strictly emit closed HostEffect constructors with{' '}
          <span className="font-mono text-slate-900">Redacted := Withheld</span> (OB-01).
        </p>
      </div>

      {/* Top Row: SLI Distribution Chart + Pin Rotation Manager */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* SLI Donut & Metrics */}
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                SLI Verdict Distribution (OB-08)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Live breakdown across verified claims, surface drift, and Stage-0 refusals
              </p>
            </div>
            <div className="text-right">
              <div className="text-xs text-slate-500">p95 Gate Latency</div>
              <div className="text-sm font-bold font-mono tabular-nums text-slate-900">
                {p95LatencyUs} µs
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-8">
            <div className="relative w-40 h-40 shrink-0">
              <svg viewBox="0 0 160 160" className="w-full h-full -rotate-90" role="img" aria-label="SLI verdict distribution chart">
                <circle
                  cx="80"
                  cy="80"
                  r={radius}
                  fill="none"
                  stroke="#e2e8f0"
                  strokeWidth="18"
                />
                {totalEvents > 0 &&
                  segments.map((seg) => {
                    const fraction = seg.count / totalEvents;
                    const dashArray = `${fraction * circumference} ${circumference}`;
                    const dashOffset = -cumulativeFraction * circumference;
                    cumulativeFraction += fraction;
                    if (seg.count === 0) return null;
                    return (
                      <circle
                        key={seg.key}
                        cx="80"
                        cy="80"
                        r={radius}
                        fill="none"
                        stroke={seg.stroke}
                        strokeWidth={hoveredSegment === seg.key ? '22' : '18'}
                        strokeDasharray={dashArray}
                        strokeDashoffset={dashOffset}
                        className="transition-all duration-200 cursor-pointer"
                        onMouseEnter={() => setHoveredSegment(seg.key)}
                        onMouseLeave={() => setHoveredSegment(null)}
                      />
                    );
                  })}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                <span className="text-2xl font-bold font-mono tabular-nums text-slate-900">
                  {hoveredSegment ? sliCounts[hoveredSegment] : totalEvents}
                </span>
                <span className="text-xs text-slate-500">
                  {hoveredSegment ? hoveredSegment.replace('BLOCKED_', '') : 'Total Events'}
                </span>
              </div>
            </div>

            <div className="flex-1 w-full space-y-3">
              {segments.map((seg) => {
                const pct = totalEvents > 0 ? Math.round((seg.count / totalEvents) * 100) : 0;
                return (
                  <div
                    key={seg.key}
                    onMouseEnter={() => setHoveredSegment(seg.key)}
                    onMouseLeave={() => setHoveredSegment(null)}
                    className="flex items-center justify-between p-2.5 rounded-lg border border-slate-100 hover:border-slate-200 transition-colors"
                  >
                    <div className="flex items-center gap-2.5">
                      {seg.key === 'VERIFIED' && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                      )}
                      {seg.key === 'BLOCKED_DRIFT' && (
                        <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                      )}
                      {seg.key === 'BLOCKED_TAMPER' && (
                        <ShieldAlert className="w-4 h-4 text-red-700 shrink-0" />
                      )}
                      <span className="text-xs font-medium text-slate-700">{seg.label}</span>
                    </div>
                    <div className="text-xs font-mono tabular-nums text-slate-900">
                      <span className="font-semibold">{seg.count}</span>{' '}
                      <span className="text-slate-500">({pct}%)</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* .uor-pins.json Lockfile Rotation Form */}
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Rotate Actuarial Server Pin (NR-11)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Every pin rotation requires an explicit approver identity in .uor-pins.json
              </p>
            </div>
            <KeyRound className="w-5 h-5 text-slate-400" />
          </div>

          <form onSubmit={handleRotateSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="pin-server-select"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Target MCP Server
              </label>
              <select
                id="pin-server-select"
                value={selectedServerId}
                onChange={(e) => setSelectedServerId(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {serverIds.map((id) => (
                  <option key={id} value={id}>
                    {id}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-4">
              <div>
                <label
                  htmlFor="pin-approver"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Mandatory Approver Reference
                </label>
                <input
                  id="pin-approver"
                  type="email"
                  value={approverInput}
                  onChange={(e) => setApproverInput(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div>
                <label
                  htmlFor="pin-note"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Policy / Release Identifier
                </label>
                <input
                  id="pin-note"
                  type="text"
                  value={rotationNote}
                  onChange={(e) => setRotationNote(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            </div>

            {rotationError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                {rotationError}
              </div>
            )}
            {rotationMessage && (
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
                {rotationMessage}
              </div>
            )}

            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
            >
              Sign & Update Lockfile Pin
            </button>
          </form>
        </section>
      </div>

      {/* Pinned Servers Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">
            Active .uor-pins.json Lockfile Entries
          </h2>
          <span className="text-xs font-mono text-slate-500 tabular-nums">
            {serverIds.length} servers pinned
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-3 px-6">MCP Server ID</th>
                <th className="py-3 px-4">Approver (NR-11)</th>
                <th className="py-3 px-4">Pinned κ_manifest (71-Byte)</th>
                <th className="py-3 px-6 text-right">Pinned At (UTC)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {Object.values(pinsLockfile.pins).map((pin) => (
                <tr key={pin.serverId} className="hover:bg-slate-50/70">
                  <td className="py-3.5 px-6">
                    <div className="font-mono font-medium text-slate-900">{pin.serverId}</div>
                    <div className="text-slate-500 mt-0.5">{pin.description}</div>
                  </td>
                  <td className="py-3.5 px-4 text-slate-700">{pin.approver}</td>
                  <td className="py-3.5 px-4 font-mono text-slate-800 tabular-nums break-all max-w-xs">
                    {pin.manifestKappa}
                  </td>
                  <td className="py-3.5 px-6 text-right font-mono text-slate-500 tabular-nums whitespace-nowrap">
                    {pin.pinnedAtUtc}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Blind HostEffect Audit Stream */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Blind HostEffect Telemetry Stream (EF-01..EF-07)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Zero customer names, claim quotes, or repair arguments appear in observability logs
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                aria-label="Filter telemetry events"
                placeholder="Search κ-label or reason..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(['ALL', 'VERIFIED', 'BLOCKED_DRIFT', 'BLOCKED_TAMPER'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setVerdictFilter(tab)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    verdictFilter === tab
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab === 'ALL' ? 'All' : tab.replace('BLOCKED_', '')}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          {filteredEvents.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <p className="text-sm font-medium text-slate-700">
                No telemetry events match your current filter.
              </p>
              <button
                type="button"
                onClick={() => {
                  setVerdictFilter('ALL');
                  setSearchTerm('');
                }}
                className="text-xs font-semibold text-blue-700 hover:underline"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-6">Constructor</th>
                  <th className="py-3 px-4">Verdict</th>
                  <th className="py-3 px-4">Reason Code</th>
                  <th className="py-3 px-4">Payload Redaction</th>
                  <th className="py-3 px-4">κ Commitment</th>
                  <th className="py-3 px-6 text-right">Latency</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredEvents.map((ev) => (
                  <tr key={ev.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-6 font-mono font-medium text-slate-900 whitespace-nowrap">
                      {ev.constructor}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`font-semibold ${
                          ev.verdict === 'VERIFIED'
                            ? 'text-emerald-700'
                            : ev.verdict === 'BLOCKED_DRIFT'
                              ? 'text-amber-700'
                              : 'text-red-700'
                        }`}
                      >
                        {ev.verdict}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-700">{ev.reasonCode}</td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 font-mono text-slate-600">
                        <Lock className="w-3 h-3 text-slate-400" />
                        {ev.payloadRedaction}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-600 tabular-nums max-w-[200px] truncate">
                      {ev.kappaRef}
                    </td>
                    <td className="py-3 px-6 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {ev.latencyUs} µs
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
};
