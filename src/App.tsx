/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import {
  BlindNotaryReceiptBundle,
  HostEffectEvent,
  PinsLockfile,
} from './lib/notaryEngine';
import {
  createInitialPinsLockfile,
  INITIAL_HOST_EFFECTS,
} from './data/aegisPresets';
import { CustomerClaimPortal } from './components/CustomerClaimPortal';
import { PinsAndTelemetryView } from './components/PinsAndTelemetryView';
import { ProtocolLabView } from './components/ProtocolLabView';
import { FoundationValueView } from './components/FoundationValueView';

type ActiveTab = 'portal' | 'telemetry' | 'lab' | 'foundation';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>(() => {
    if (typeof window !== 'undefined') {
      const tabParam = new URLSearchParams(window.location.search).get('tab');
      if (
        tabParam === 'portal' ||
        tabParam === 'telemetry' ||
        tabParam === 'lab' ||
        tabParam === 'foundation'
      ) {
        return tabParam;
      }
    }
    return 'portal';
  });

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
      document.documentElement.scrollTop = 0;
    }
  }, [activeTab]);

  const [pinsLockfile, setPinsLockfile] = useState<PinsLockfile>(() =>
    createInitialPinsLockfile()
  );
  const [hostEffects, setHostEffects] = useState<HostEffectEvent[]>(
    INITIAL_HOST_EFFECTS
  );
  const [portalSessionKey, setPortalSessionKey] = useState(0);

  const handleClaimProcessed = (receipt: BlindNotaryReceiptBundle) => {
    setHostEffects((prev) => [...receipt.hostEffects, ...prev].slice(0, 40));
  };

  const handleRotatePin = (serverId: string, newKappa: string, approver: string) => {
    const timestampUtc = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
    setPinsLockfile((prev) => {
      const existing = prev.pins[serverId];
      if (!existing) return prev;
      return {
        ...prev,
        pins: {
          ...prev.pins,
          [serverId]: {
            ...existing,
            manifestKappa: newKappa,
            approver,
            pinnedAtUtc: timestampUtc,
          },
        },
      };
    });
    setHostEffects((prev) => [
      {
        id: `eff-pin-${Date.now()}`,
        timestampUtc,
        constructor: 'E1_PinLookup',
        serverId,
        verdict: 'VERIFIED',
        kappaRef: newKappa,
        reasonCode: 'PIN_ROTATED',
        payloadRedaction: 'Withheld',
        latencyUs: 155,
      },
      ...prev,
    ]);
  };

  const handleResetDemo = () => {
    setPinsLockfile(createInitialPinsLockfile());
    setHostEffects(INITIAL_HOST_EFFECTS);
    setPortalSessionKey((k) => k + 1);
    setActiveTab('portal');
  };

  const navItems: Array<{ id: ActiveTab; label: string }> = [
    { id: 'portal', label: 'Claim Portal' },
    { id: 'telemetry', label: 'Pins & Telemetry' },
    { id: 'lab', label: 'Protocol Lab' },
    { id: 'foundation', label: 'UOR Foundation' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('portal');
            }}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Aegis ClaimShield
          </a>

          {/* Zone 2: 4 clean single-line navigation links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium"
          >
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1 whitespace-nowrap shrink-0 border-b-2 ${
                    active
                      ? 'text-blue-700 border-blue-700 font-semibold'
                      : 'text-slate-600 border-transparent hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleResetDemo}
              className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              Reset Demo
            </button>
          </div>
        </div>

        {/* Mobile navigation row (< md) */}
        <nav
          aria-label="Mobile navigation"
          className="md:hidden border-t border-slate-100 px-4 py-2 flex items-center gap-4 overflow-x-auto text-xs font-medium"
        >
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`py-1 whitespace-nowrap shrink-0 border-b-2 ${
                  active
                    ? 'text-blue-700 border-blue-700 font-semibold'
                    : 'text-slate-600 border-transparent'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Content */}
      <main id="top" className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10">
        {activeTab === 'portal' && (
          <CustomerClaimPortal
            key={portalSessionKey}
            pinsLockfile={pinsLockfile}
            onClaimProcessed={handleClaimProcessed}
            onNavigateToFoundation={() => setActiveTab('foundation')}
          />
        )}
        {activeTab === 'telemetry' && (
          <PinsAndTelemetryView
            pinsLockfile={pinsLockfile}
            hostEffects={hostEffects}
            onRotatePin={handleRotatePin}
          />
        )}
        {activeTab === 'lab' && <ProtocolLabView />}
        {activeTab === 'foundation' && <FoundationValueView />}
      </main>

      {/* Quiet Institutional Footer */}
      <footer className="bg-white border-t border-slate-200 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div>
            Aegis Mutual Insurance (Faux Commercial Showcase) · Powered by UOR-ADDR Blind Notary
          </div>
          <div>
            UOR Foundation Open-Commons Scope (WT-06) · MIT OR Apache-2.0
          </div>
        </div>
      </footer>
    </div>
  );
}
