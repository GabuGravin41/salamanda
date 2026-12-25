import React from 'react';
import type { Metadata } from 'next';
import { GazetteNewspaperDesk } from '../../components/GazetteNewspaperDesk';

export const metadata: Metadata = {
  title: 'Kenya Gazette Dispatch — Auctions, Winding-Up, Receiverships & Estates | Salamanda',
  description:
    'Free searchable Kenyan Gazette newspaper covering bank auctions, High Court winding-up petitions, corporate receiverships, estate succession, and charge discharges.',
};

export default function GazettePage() {
  return <GazetteNewspaperDesk />;
}
