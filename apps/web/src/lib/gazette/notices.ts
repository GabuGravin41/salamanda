export type NoticeType =
  | 'Auction'
  | 'Winding-Up'
  | 'Receivership'
  | 'Estate'
  | 'Charge Discharge'
  | 'Appointment';

export interface GazetteNotice {
  id: string;
  gazetteNo: string;
  issue: string;
  type: NoticeType;
  debtor: string;
  creditor: string;
  summary?: string;
  sourceUrl?: string;
  auctioneer?: string;
  lawFirm?: string;
  court?: string;
  lr?: string;
  acreage?: string;
  county: string;
  reservePrice?: number;
  eventDate: string;
  daysLeft: number;
  watched?: string;
}

export const GAZETTE_CURRENT_ISSUE = 'Vol. CXXVIII — No. 212';
export const GAZETTE_CURATED_UPDATED_AT = '2026-10-21T16:00:00.000Z';

const VALID_NOTICE_TYPES = new Set<NoticeType>([
  'Auction',
  'Winding-Up',
  'Receivership',
  'Estate',
  'Charge Discharge',
  'Appointment',
]);

export function normalizeNoticeType(category: string): NoticeType {
  if (VALID_NOTICE_TYPES.has(category as NoticeType)) {
    return category as NoticeType;
  }
  const lower = category.toLowerCase();
  if (lower.includes('auction')) return 'Auction';
  if (lower.includes('winding') || lower.includes('insolv')) return 'Winding-Up';
  if (lower.includes('receiv') || lower.includes('admin')) return 'Receivership';
  if (lower.includes('charge') || lower.includes('discharge')) return 'Charge Discharge';
  if (lower.includes('estate') || lower.includes('succession') || lower.includes('probate')) return 'Estate';
  return 'Appointment';
}

/**
 * Sample Kenya Gazette edition ported from Gazette Radar into Salamanda.
 * Clearly labeled as illustrative sample records until connected to a live
 * Kenya Gazette (kenyalaw.org) automated ingestion feed.
 */
export const gazetteNotices: GazetteNotice[] = [
  // AUCTIONS
  { id: '1', gazetteNo: 'GN 14821', issue: GAZETTE_CURRENT_ISSUE, type: 'Auction', debtor: 'Simba Agro Holdings Ltd', creditor: 'Equity Bank (Kenya) Ltd', auctioneer: 'Keysian Auctioneers', lr: 'LR No. 12715/48', acreage: '4.05 ha', county: 'Nakuru', reservePrice: 186_000_000, eventDate: '2026-11-11', daysLeft: 21, watched: 'Simba Agro Holdings' },
  { id: '2', gazetteNo: 'GN 14790', issue: GAZETTE_CURRENT_ISSUE, type: 'Auction', debtor: 'Jane Wanjiru Kamau', creditor: 'Co-operative Bank of Kenya', auctioneer: 'Garam Investments Auctioneers', lr: 'Kiambu/Ruiru East/1234', acreage: '0.1 ha', county: 'Kiambu', reservePrice: 14_500_000, eventDate: '2026-11-18', daysLeft: 28 },
  { id: '3', gazetteNo: 'GN 14752', issue: GAZETTE_CURRENT_ISSUE, type: 'Auction', debtor: 'Westlands Heights Developers', creditor: 'Stanbic Bank Kenya', auctioneer: 'Moran Auctioneers', lr: 'LR No. 1870/IX/211', acreage: '0.42 ha', county: 'Nairobi', reservePrice: 412_000_000, eventDate: '2026-11-25', daysLeft: 35, watched: 'LR 1870/IX/211' },
  { id: '4', gazetteNo: 'GN 14699', issue: GAZETTE_CURRENT_ISSUE, type: 'Auction', debtor: 'Kipkemoi Daniel Yego', creditor: 'KCB Bank Kenya Ltd', auctioneer: 'Gachara Auctioneers', lr: 'Uasin Gishu/Kesses/Block 7/988', acreage: '0.8 ha', county: 'Uasin Gishu', reservePrice: 9_800_000, eventDate: '2026-11-04', daysLeft: 14 },
  { id: '5', gazetteNo: 'GN 14683', issue: GAZETTE_CURRENT_ISSUE, type: 'Auction', debtor: 'Rift Highlands Tea Growers Ltd', creditor: 'NCBA Bank Kenya PLC', auctioneer: 'Ngatia & Associates Auctioneers', lr: 'Trans-Nzoia/Kitale Block 4/128', acreage: '22.3 ha', county: 'Trans-Nzoia', reservePrice: 78_500_000, eventDate: '2026-12-02', daysLeft: 42 },
  { id: '6', gazetteNo: 'GN 14671', issue: GAZETTE_CURRENT_ISSUE, type: 'Auction', debtor: 'Fatuma Mwanaheri Salim', creditor: 'HF Group PLC', auctioneer: 'City Auctioneers Ltd', lr: 'Mombasa/Block XII/445', acreage: '0.05 ha', county: 'Mombasa', reservePrice: 22_000_000, eventDate: '2026-11-14', daysLeft: 24 },
  { id: '7', gazetteNo: 'GN 14655', issue: GAZETTE_CURRENT_ISSUE, type: 'Auction', debtor: 'Eldoret Grain Processors Ltd', creditor: 'Diamond Trust Bank Kenya Ltd', auctioneer: 'Eldoret Court Auctioneers', lr: 'LR No. 3099/7', acreage: '1.2 ha', county: 'Uasin Gishu', reservePrice: 55_000_000, eventDate: '2026-11-28', daysLeft: 38 },
  { id: '8', gazetteNo: 'GN 14640', issue: GAZETTE_CURRENT_ISSUE, type: 'Auction', debtor: 'Nakuru Cold Chain Investments', creditor: 'Equity Bank (Kenya) Ltd', auctioneer: 'Nakuru Court Auctioneers', lr: 'Nakuru/Nakuru East/Block 7/3022', acreage: '0.25 ha', county: 'Nakuru', reservePrice: 31_000_000, eventDate: '2026-11-21', daysLeft: 31 },
  { id: '9', gazetteNo: 'GN 14622', issue: GAZETTE_CURRENT_ISSUE, type: 'Auction', debtor: 'Kisumu Marina Properties Ltd', creditor: 'Standard Chartered Bank Kenya', auctioneer: 'Kariuki & Sons Auctioneers', lr: 'Kisumu Municipality/Block 19/701', acreage: '0.35 ha', county: 'Kisumu', reservePrice: 48_000_000, eventDate: '2026-12-09', daysLeft: 49 },
  { id: '10', gazetteNo: 'GN 14601', issue: GAZETTE_CURRENT_ISSUE, type: 'Auction', debtor: 'Machakos Livestock Processors Ltd', creditor: 'I&M Bank Kenya Ltd', auctioneer: 'Apex Court Auctioneers', lr: 'Machakos/Athi/Block 2/887', acreage: '3.2 ha', county: 'Machakos', reservePrice: 62_000_000, eventDate: '2026-12-05', daysLeft: 45 },
  // WINDING-UP
  { id: '11', gazetteNo: 'GN 14803', issue: GAZETTE_CURRENT_ISSUE, type: 'Winding-Up', debtor: 'Pwani Logistics Company Ltd', creditor: 'KCB Bank Kenya Ltd', lawFirm: 'Oraro & Company Advocates', court: 'High Court, Commercial Div. — Insolvency E087/2026', county: 'Mombasa', eventDate: '2026-11-04', daysLeft: 14, watched: 'Pwani Logistics' },
  { id: '12', gazetteNo: 'GN 14768', issue: GAZETTE_CURRENT_ISSUE, type: 'Winding-Up', debtor: 'Coastline Bottlers Ltd', creditor: 'Kenya Revenue Authority', lawFirm: 'Coulson Harney LLP', court: 'High Court Mombasa — Insolvency Cause E039/2026', county: 'Mombasa', eventDate: '2026-11-18', daysLeft: 28 },
  { id: '13', gazetteNo: 'GN 14745', issue: GAZETTE_CURRENT_ISSUE, type: 'Winding-Up', debtor: 'Savanna Steel Industries Ltd', creditor: 'Absa Bank Kenya PLC', lawFirm: 'Hamilton Harrison & Mathews', court: 'Milimani Commercial Courts — Insolvency E174/2026', county: 'Nairobi', eventDate: '2026-11-28', daysLeft: 38, watched: 'Savanna Steel' },
  { id: '14', gazetteNo: 'GN 14720', issue: GAZETTE_CURRENT_ISSUE, type: 'Winding-Up', debtor: 'Western Sugar Millers Ltd', creditor: 'Government of Kenya', lawFirm: 'Kilach & Kimani Advocates', court: 'High Court, Kakamega — Insolvency E011/2026', county: 'Kakamega', eventDate: '2026-12-02', daysLeft: 42 },
  { id: '15', gazetteNo: 'GN 14698', issue: GAZETTE_CURRENT_ISSUE, type: 'Winding-Up', debtor: 'Nairobi Media & Print Holdings Ltd', creditor: 'Kenya Commercial Bank Ltd', lawFirm: 'Kaplan & Stratton Advocates', court: 'Milimani Commercial Courts — Insolvency E201/2026', county: 'Nairobi', eventDate: '2026-11-14', daysLeft: 24 },
  // RECEIVERSHIP
  { id: '16', gazetteNo: 'GN 14776', issue: GAZETTE_CURRENT_ISSUE, type: 'Receivership', debtor: 'Rift Valley Millers Ltd', creditor: 'NCBA Bank Kenya PLC', lawFirm: 'Bowmans (Coulson Harney)', county: 'Uasin Gishu', eventDate: '2026-10-30', daysLeft: 9, watched: 'Rift Valley Millers' },
  { id: '17', gazetteNo: 'GN 14741', issue: GAZETTE_CURRENT_ISSUE, type: 'Receivership', debtor: 'Maritim Construction & Engineering Ltd', creditor: 'DTB Kenya Ltd', lawFirm: 'Walker Kontos Advocates', county: 'Nairobi', eventDate: '2026-11-07', daysLeft: 17 },
  { id: '18', gazetteNo: 'GN 14715', issue: GAZETTE_CURRENT_ISSUE, type: 'Receivership', debtor: 'Coastal Fishing Industries Ltd', creditor: 'Family Bank Ltd', lawFirm: 'Khanna & Anjarwalla', county: 'Kilifi', eventDate: '2026-11-21', daysLeft: 31 },
  { id: '19', gazetteNo: 'GN 14689', issue: GAZETTE_CURRENT_ISSUE, type: 'Receivership', debtor: 'Trans-African Pipeline Contractors Ltd', creditor: 'National Bank of Kenya Ltd', lawFirm: 'Mohammed Muigai LLP', county: 'Nairobi', eventDate: '2026-12-05', daysLeft: 45 },
  { id: '20', gazetteNo: 'GN 14663', issue: GAZETTE_CURRENT_ISSUE, type: 'Receivership', debtor: 'Nanyuki Game Ranches Ltd', creditor: 'SBM Bank Kenya Ltd', lawFirm: 'Coulson Harney LLP', county: 'Laikipia', eventDate: '2026-11-25', daysLeft: 35 },
  // ESTATE
  { id: '21', gazetteNo: 'GN 14731', issue: GAZETTE_CURRENT_ISSUE, type: 'Estate', debtor: 'Estate of Peter Otieno Ochieng', creditor: '—', court: 'High Court, Kisumu — Succ. Cause E412/2026', county: 'Kisumu', eventDate: '2026-11-21', daysLeft: 30 },
  { id: '22', gazetteNo: 'GN 14714', issue: GAZETTE_CURRENT_ISSUE, type: 'Estate', debtor: 'Estate of Margaret Wambui Ngugi', creditor: '—', court: 'High Court, Thika — Succ. Cause E188/2026', county: 'Kiambu', eventDate: '2026-11-28', daysLeft: 38 },
  { id: '23', gazetteNo: 'GN 14700', issue: GAZETTE_CURRENT_ISSUE, type: 'Estate', debtor: 'Estate of Abdullahi Hussein Omar', creditor: '—', court: 'High Court, Garissa — Succ. Cause E041/2026', county: 'Garissa', eventDate: '2026-12-09', daysLeft: 49 },
  { id: '24', gazetteNo: 'GN 14688', issue: GAZETTE_CURRENT_ISSUE, type: 'Estate', debtor: 'Estate of Charity Akinyi Oluoch', creditor: '—', court: 'High Court, Siaya — Succ. Cause E097/2026', county: 'Siaya', eventDate: '2026-11-14', daysLeft: 24 },
  { id: '25', gazetteNo: 'GN 14675', issue: GAZETTE_CURRENT_ISSUE, type: 'Estate', debtor: 'Estate of Joseph Kimani Mwangi', creditor: '—', court: 'Milimani Succession Court — E2201/2026', county: 'Nairobi', eventDate: '2026-12-02', daysLeft: 42 },
  // CHARGE DISCHARGE
  { id: '26', gazetteNo: 'GN 14708', issue: GAZETTE_CURRENT_ISSUE, type: 'Charge Discharge', debtor: 'Laikipia Ranching Co.', creditor: 'Absa Bank Kenya PLC', lr: 'LR No. 5432/7', acreage: '220 ha', county: 'Laikipia', eventDate: '2026-10-16', daysLeft: 0 },
  { id: '27', gazetteNo: 'GN 14692', issue: GAZETTE_CURRENT_ISSUE, type: 'Charge Discharge', debtor: 'Halisi Agri-Business Park Ltd', creditor: 'Equity Bank (Kenya) Ltd', lr: 'Kajiado/Ngong/Block 38/2201', acreage: '12.1 ha', county: 'Kajiado', eventDate: '2026-10-21', daysLeft: 0 },
  { id: '28', gazetteNo: 'GN 14677', issue: GAZETTE_CURRENT_ISSUE, type: 'Charge Discharge', debtor: 'Nyali Beach Residences Ltd', creditor: 'KCB Bank Kenya Ltd', lr: 'Mombasa/Block XXIV/19', acreage: '0.3 ha', county: 'Mombasa', eventDate: '2026-10-28', daysLeft: 7 },
  { id: '29', gazetteNo: 'GN 14661', issue: GAZETTE_CURRENT_ISSUE, type: 'Charge Discharge', debtor: 'Thika Textile Mills Ltd', creditor: 'Co-operative Bank of Kenya', lr: 'Thika/Block 6/322', acreage: '2.8 ha', county: 'Kiambu', eventDate: '2026-11-04', daysLeft: 14 },
  { id: '30', gazetteNo: 'GN 14648', issue: GAZETTE_CURRENT_ISSUE, type: 'Charge Discharge', debtor: 'Ol Kalou Dairy Farmers Cooperative', creditor: 'Cooperative Bank of Kenya', lr: 'Nyandarua/Ol Kalou/Block 5/119', acreage: '8.0 ha', county: 'Nyandarua', eventDate: '2026-11-11', daysLeft: 21 },
];

export function filterGazetteNotices(
  items: GazetteNotice[],
  query: string,
  type: string,
  county: string,
  onlySaved: boolean,
  savedIds: string[]
): GazetteNotice[] {
  const search = query.trim().toLowerCase();
  return items.filter(
    (n) =>
      (type === 'All' || n.type === type) &&
      (county === 'All counties' || n.county === county) &&
      (!onlySaved || savedIds.includes(n.id)) &&
      [n.debtor, n.creditor, n.lr, n.county, n.auctioneer, n.lawFirm, n.court, n.gazetteNo, n.summary]
        .join(' ')
        .toLowerCase()
        .includes(search)
  );
}

export function formatGazetteKES(n: number): string {
  if (n >= 1e9) return `KES ${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `KES ${(n / 1e6).toFixed(1)}M`;
  return `KES ${n.toLocaleString('en-KE')}`;
}
