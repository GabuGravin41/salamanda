import type { MetadataRoute } from 'next';

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://salamanda.vercel.app').replace(/\/$/, '');

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const routes = ['', '/gazette', '/bonds', '/tbills', '/mmf', '/dividends', '/autopsies', '/assets', '/compare', '/ladder', '/alerts', '/sources'];
  return routes.map((path, idx) => ({
    url: `${SITE_URL}${path}`,
    lastModified: now,
    changeFrequency: idx <= 1 ? 'daily' : 'weekly',
    priority: idx === 0 ? 1.0 : idx === 1 ? 0.95 : 0.7,
  }));
}
