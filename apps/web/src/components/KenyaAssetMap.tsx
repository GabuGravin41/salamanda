'use client';

import React, { useEffect, useRef, useState, useMemo } from 'react';
import Link from 'next/link';
import { Asset } from '@salamanda/shared-types';
import { formatSectorLabel } from '../lib/formatters';
import { escapeHtml } from '../lib/escape-html';
import {
  MapPin,
  ArrowUpRight,
  Maximize2,
  Minimize2,
  Layers,
  Compass,
} from 'lucide-react';

interface KenyaAssetMapProps {
  assets: Asset[];
  compact?: boolean;
  className?: string;
}

export function KenyaAssetMap({
  assets,
  compact = false,
  className = '',
}: KenyaAssetMapProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const markersGroupRef = useRef<any>(null);
  const [activeSector, setActiveSector] = useState<string>('ALL');
  const [selectedAsset, setSelectedAsset] = useState<Asset | null>(null);
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setIsClient(true);
  }, []);

  useEffect(() => {
    return () => {
      mapInstanceRef.current?.remove();
      mapInstanceRef.current = null;
      markersGroupRef.current = null;
    };
  }, []);

  // Only plot coordinates that carry an explicit source reference.
  const mappedAssets = useMemo(() => {
    return assets
      .filter((asset) => Boolean(asset.coordinates && asset.metadata?.coordinatesSourceUrl))
      .map((asset) => ({ ...asset, coords: [asset.coordinates!.lat, asset.coordinates!.lng] as [number, number] }))
      .filter((a) => {
        if (activeSector === 'ALL') return true;
        if (activeSector === 'DISTRESSED') {
          return ['DEFUNCT', 'LIQUIDATED', 'UNDER_RECEIVERSHIP', 'UNDER_ADMINISTRATION', 'DISTRESSED'].includes(a.status);
        }
        return a.sector === activeSector;
      });
  }, [assets, activeSector]);

  useEffect(() => {
    if (!isClient || !mapContainerRef.current) return;

    let isMounted = true;

    // Dynamically import Leaflet on client-side
    import('leaflet').then((L) => {
      if (!isMounted || !mapContainerRef.current) return;

      // Import Leaflet CSS dynamically if not yet attached
      if (!document.getElementById('leaflet-css')) {
        const link = document.createElement('link');
        link.id = 'leaflet-css';
        link.rel = 'stylesheet';
        link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
        document.head.appendChild(link);
      }

      // Initialize map instance if not already created
      if (!mapInstanceRef.current) {
        const defaultCenter: [number, number] = compact
          ? [-0.5, 36.8] // Centered for Kenya corridor
          : [0.2, 37.5]; // Whole Kenya center

        const map = L.map(mapContainerRef.current, {
          center: defaultCenter,
          zoom: compact ? 6 : 7,
          minZoom: 5,
          maxZoom: 16,
          zoomControl: !compact,
          attributionControl: false,
        });

        // Use CartoDB Positron tiles: crisp, calm, minimal, perfect institutional match
        L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
          maxZoom: 19,
          subdomains: 'abcd',
        }).addTo(map);

        markersGroupRef.current = L.layerGroup().addTo(map);
        mapInstanceRef.current = map;
      }

      // Update markers
      if (markersGroupRef.current) {
        markersGroupRef.current.clearLayers();

        mappedAssets.forEach((asset) => {
          const color = '#245649';
          const safeTitle = escapeHtml(asset.name);

          // Crisp SVG Pin marker
          const customIcon = L.divIcon({
            className: 'custom-map-marker',
            html: `
              <div style="
                background: ${color};
                width: ${compact ? '12px' : '16px'};
                height: ${compact ? '12px' : '16px'};
                border-radius: 50%;
                border: 2px solid #ffffff;
                box-shadow: 0 1px 4px rgba(0,0,0,0.3);
                cursor: pointer;
                transition: transform 0.15s ease;
              " title="${safeTitle}"></div>
            `,
            iconSize: [compact ? 12 : 16, compact ? 12 : 16],
            iconAnchor: [compact ? 6 : 8, compact ? 6 : 8],
          });

          const marker = L.marker(asset.coords, { icon: customIcon });

          marker.on('click', () => {
            setSelectedAsset(asset);
          });

          marker.addTo(markersGroupRef.current);
        });
      }
    });

    return () => {
      isMounted = false;
    };
  }, [isClient, mappedAssets, compact]);

  const resetView = (region: 'kenya' | 'nairobi' | 'western' | 'coast') => {
    if (!mapInstanceRef.current) return;
    if (region === 'kenya') {
      mapInstanceRef.current.setView([0.2, 37.5], compact ? 6 : 7);
    } else if (region === 'nairobi') {
      mapInstanceRef.current.setView([-1.286389, 36.817223], 11);
    } else if (region === 'western') {
      mapInstanceRef.current.setView([0.1, 34.8], 9);
    } else if (region === 'coast') {
      mapInstanceRef.current.setView([-4.0435, 39.6682], 10);
    }
  };

  return (
    <div className={`relative flex flex-col bg-card border border-border rounded-lg overflow-hidden ${className}`}>
      {/* Map Control Toolbar */}
      <div className="flex items-center justify-between p-2.5 border-b border-border bg-muted/40 text-xs">
        <div className="flex items-center gap-1.5 overflow-x-auto">
          <span className="text-[10px] font-mono text-muted-foreground mr-1 hidden sm:inline">
            REGIONS:
          </span>
          <button
            type="button"
            onClick={() => resetView('kenya')}
            className="px-2 py-0.5 rounded text-[10px] font-medium bg-card border border-border hover:bg-muted text-foreground transition-colors"
          >
            All Kenya
          </button>
          <button
            type="button"
            onClick={() => resetView('nairobi')}
            className="px-2 py-0.5 rounded text-[10px] font-medium bg-card border border-border hover:bg-muted text-foreground transition-colors"
          >
            Nairobi
          </button>
          <button
            type="button"
            onClick={() => resetView('western')}
            className="px-2 py-0.5 rounded text-[10px] font-medium bg-card border border-border hover:bg-muted text-foreground transition-colors"
          >
            Western
          </button>
          <button
            type="button"
            onClick={() => resetView('coast')}
            className="px-2 py-0.5 rounded text-[10px] font-medium bg-card border border-border hover:bg-muted text-foreground transition-colors"
          >
            Coast
          </button>
        </div>

        <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-emerald-600 inline-block" />
            Active
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-amber-500 inline-block" />
            Distressed
          </span>
        </div>
      </div>

      {/* Leaflet Map Surface */}
      <div
        ref={mapContainerRef}
        className={`w-full ${compact ? 'h-[240px]' : 'h-[540px]'} bg-muted/20 relative z-0`}
      >
        {mappedAssets.length === 0 && (
          <div className="absolute inset-x-3 bottom-3 z-[500] border border-border bg-card/95 px-3 py-2 text-xs text-muted-foreground">
            Asset markers are withheld until coordinates have a linked source.
          </div>
        )}
      </div>

      {/* Selected Asset Interactive Bottom Drawer */}
      {selectedAsset && (
        <div className="p-3 border-t border-border bg-card flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs animate-in fade-in duration-150">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <strong className="text-foreground text-sm font-semibold">
                {selectedAsset.name}
              </strong>
              <span className="status-badge status-active text-[9px] py-0.5">
                <span />
                Status review pending
              </span>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Sector and location review pending · financial data not audited
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href={`/assets/${selectedAsset.slug}`}
              className="px-2.5 py-1 rounded bg-primary text-primary-foreground font-medium text-[11px] hover:opacity-90 inline-flex items-center gap-1"
            >
              <span>Full Dossier</span>
              <ArrowUpRight size={12} />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
