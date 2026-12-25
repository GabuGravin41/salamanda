'use client';

import React, { useState } from 'react';
import { BellRing, CheckCircle2, AlertCircle } from 'lucide-react';

export function AlertsSignupForm() {
  const [email, setEmail] = useState('');
  const [investorType, setInvestorType] = useState('RETAIL');
  const [notifyIfbAuctions, setNotifyIfbAuctions] = useState(true);
  const [notifyTbillWeekly, setNotifyTbillWeekly] = useState(true);
  const [notifyMmfChanges, setNotifyMmfChanges] = useState(true);
  const [notifyNseDividends, setNotifyNseDividends] = useState(false);
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus('submitting');
    setMessage('');

    try {
      const res = await fetch('/api/alerts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          investorType,
          notifyIfbAuctions,
          notifyTbillWeekly,
          notifyMmfChanges,
          notifyNseDividends,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Could not save subscription.');
      }
      setStatus('success');
      setMessage('Subscribed! Your Kenyan fixed-income alert preferences are saved.');
      setEmail('');
    } catch (err) {
      setStatus('error');
      setMessage(err instanceof Error ? err.message : 'Subscription failed.');
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-card border border-border rounded-lg p-6 max-w-2xl space-y-5 shadow-sm"
    >
      <div className="flex items-center gap-2">
        <BellRing className="size-5 text-emerald-500" />
        <div>
          <h2 className="font-semibold text-base text-foreground">
            Subscribe to Verified Yield &amp; Auction Digests
          </h2>
          <p className="text-xs text-muted-foreground">
            Zero spam. Receive source-linked Kenyan fixed-income and Gazette updates as new official rates publish.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className="space-y-1 text-xs">
          <span className="font-medium text-foreground block">Email address</span>
          <input
            type="email"
            required
            placeholder="investor@domain.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full h-9 px-3 rounded border border-border bg-background text-foreground placeholder:text-muted-foreground text-xs"
          />
        </label>

        <label className="space-y-1 text-xs">
          <span className="font-medium text-foreground block">Investor profile</span>
          <select
            value={investorType}
            onChange={(e) => setInvestorType(e.target.value)}
            className="w-full h-9 px-3 rounded border border-border bg-background text-foreground text-xs"
          >
            <option value="RETAIL">Kenyan Retail Investor</option>
            <option value="DIASPORA">Diaspora / Non-Resident</option>
            <option value="IFA">Financial Advisor / Wealth Manager</option>
            <option value="SACCO_CHAMA">SACCO / Chama / SME Treasurer</option>
          </select>
        </label>
      </div>

      <div className="space-y-2.5 pt-2 border-t border-border text-xs">
        <p className="font-medium text-foreground">Alert triggers</p>
        <label className="flex items-center gap-2.5 cursor-pointer">
          <input
            type="checkbox"
            checked={notifyIfbAuctions}
            onChange={(e) => setNotifyIfbAuctions(e.target.checked)}
          />
          <span>CBK Tax-Free Infrastructure Bond (IFB) primary auctions &amp; tap sales</span>
        </label>
        <label className="flex items-center gap-2.5 cursor-pointer">
          <input
            type="checkbox"
            checked={notifyTbillWeekly}
            onChange={(e) => setNotifyTbillWeekly(e.target.checked)}
          />
          <span>Weekly CBK 91 / 182 / 364-Day Treasury Bill auction results</span>
        </label>
        <label className="flex items-center gap-2.5 cursor-pointer">
          <input
            type="checkbox"
            checked={notifyMmfChanges}
            onChange={(e) => setNotifyMmfChanges(e.target.checked)}
          />
          <span>Weekly Top 10 CMA Money Market Fund net yield summary</span>
        </label>
        <label className="flex items-center gap-2.5 cursor-pointer">
          <input
            type="checkbox"
            checked={notifyNseDividends}
            onChange={(e) => setNotifyNseDividends(e.target.checked)}
          />
          <span>NSE book-closure &amp; cum-dividend deadline reminders</span>
        </label>
      </div>

      {status === 'success' && (
        <div className="flex items-center gap-2 rounded border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 size={15} />
          <span>{message}</span>
        </div>
      )}

      {status === 'error' && (
        <div className="flex items-center gap-2 rounded border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300">
          <AlertCircle size={15} />
          <span>{message}</span>
        </div>
      )}

      <button
        type="submit"
        disabled={status === 'submitting'}
        className="px-5 py-2 rounded bg-primary text-primary-foreground text-xs font-semibold hover:opacity-90 disabled:opacity-50"
      >
        {status === 'submitting' ? 'Saving...' : 'Save Alert Preferences'}
      </button>
    </form>
  );
}
