import React from 'react';
import { AlertsSignupForm } from '../../components/AlertsSignupForm';

export default function AlertsPage() {
  return (
    <div className="space-y-6">
      <div className="border-b border-border pb-4">
        <div className="text-xs font-mono uppercase text-primary font-semibold">
          AUTOMATED MARKET MONITORING
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground mt-1">
          Kenyan Yield &amp; Auction Alerts
        </h1>
        <p className="text-xs text-muted-foreground mt-1">
          Get notified on weekly CBK T-Bill cutoffs, tax-free IFB openings, and Top MMF net yield shifts.
        </p>
      </div>

      <AlertsSignupForm />
    </div>
  );
}
