import React from 'react';
import type { Metadata } from 'next';
import { GazetteNewspaperDesk } from '../../components/GazetteNewspaperDesk';
import { loadGazetteFeed } from '../../lib/gazette/server';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Kenya Gazette Dispatch — Auctions, Winding-Up, Receiverships & Estates | Salamanda',
  description:
    'Free searchable Kenyan Gazette newspaper covering bank auctions, High Court winding-up petitions, corporate receiverships, estate succession, and charge discharges.',
};

export default async function GazettePage() {
  const feed = await loadGazetteFeed(120);

  return (
    <GazetteNewspaperDesk
      initialNotices={feed.data}
      source={feed.source}
      lastUpdated={feed.lastUpdated}
      issue={feed.issue}
    />
  );
}
