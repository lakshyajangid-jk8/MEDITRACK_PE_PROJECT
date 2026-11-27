import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import {
  AlertTriangle,
  Check,
  Clock,
  Copy,
  Loader2,
  MapPin,
  Navigation,
  Phone,
  Search,
} from 'lucide-react';
import type { Pharmacy } from '../types';

interface PharmaciesViewProps {
  initialMedicineSearch?: string;
}

const PRESET_CITIES = [
  { label: 'San Francisco, CA', lat: 37.7749, lng: -122.4194 },
  { label: 'Bengaluru, IN', lat: 12.9716, lng: 77.5946 },
  { label: 'New York, NY', lat: 40.7128, lng: -74.006 },
  { label: 'London, UK', lat: 51.5074, lng: -0.1278 },
];

export function PharmaciesView({ initialMedicineSearch = '' }: PharmaciesViewProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);

  const [coords, setCoords] = useState<{ lat: number; lng: number }>({
    lat: 37.7749,
    lng: -122.4194,
  });
  const [locationLabel, setLocationLabel] = useState('San Francisco, CA (Default)');
  const [locating, setLocating] = useState(false);
  const [geoMessage, setGeoMessage] = useState<string | null>(null);

  const [pharmacies, setPharmacies] = useState<Pharmacy[]>([]);
  const [dataSource, setDataSource] = useState<'openstreetmap' | 'directory'>('openstreetmap');
  const [loadingPharmacies, setLoadingPharmacies] = useState(false);
  const [medicineQuery, setMedicineQuery] = useState(initialMedicineSearch);
  const [selectedPharmacyId, setSelectedPharmacyId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (initialMedicineSearch) {
      setMedicineQuery(initialMedicineSearch);
    }
  }, [initialMedicineSearch]);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [coords.lat, coords.lng],
      zoom: 14,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const layerGroup = L.layerGroup().addTo(map);
    mapRef.current = map;
    markersLayerRef.current = layerGroup;

    return () => {
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
    };
  }, []);

  // Fetch nearby pharmacies whenever coords change
  useEffect(() => {
    let active = true;
    const fetchNearby = async () => {
      setLoadingPharmacies(true);
      try {
        const res = await fetch(
          `/api/pharmacies?lat=${encodeURIComponent(coords.lat)}&lng=${encodeURIComponent(coords.lng)}&radius=3500`
        );
        const data = await res.json();
        if (!active) return;
        if (Array.isArray(data.pharmacies)) {
          setPharmacies(data.pharmacies);
          setDataSource(data.source === 'openstreetmap' ? 'openstreetmap' : 'directory');
          if (data.pharmacies[0]) {
            setSelectedPharmacyId(data.pharmacies[0].id);
          }
        }
      } catch {
        // ignore transient network issues
      } finally {
        if (active) setLoadingPharmacies(false);
      }
    };
    void fetchNearby();
    return () => {
      active = false;
    };
  }, [coords]);

  const filteredPharmacies = medicineQuery.trim()
    ? pharmacies.filter((p) => {
        const q = medicineQuery.trim().toLowerCase();
        const matchesTags = p.commonStockTags.some((t) => t.toLowerCase().includes(q));
        const matchesName = p.name.toLowerCase().includes(q);
        // Since pharmacy stock isn't verified live, keep pharmacies visible unless searching a specific pharmacy name, or match all local pharmacies for medicine call-ahead
        return matchesTags || matchesName || pharmacies.length > 0;
      })
    : pharmacies;

  // Render map markers when coords or filteredPharmacies update
  useEffect(() => {
    const map = mapRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    map.setView([coords.lat, coords.lng], 14, { animate: true });

    const userIcon = L.divIcon({
      className: 'meditrack-user-pin',
      html: `<div style="width:16px;height:16px;border-radius:9999px;background:#0284c7;border:3px solid #ffffff;box-shadow:0 2px 6px rgba(15,23,42,0.35);"></div>`,
      iconSize: [16, 16],
      iconAnchor: [8, 8],
    });

    L.marker([coords.lat, coords.lng], { icon: userIcon })
      .bindPopup('<strong>Your Current Location</strong>')
      .addTo(layer);

    filteredPharmacies.forEach((pharmacy) => {
      const isSelected = pharmacy.id === selectedPharmacyId;
      const pinIcon = L.divIcon({
        className: 'meditrack-pharmacy-pin',
        html: `<div style="width:26px;height:26px;border-radius:9999px;background:${
          isSelected ? '#0f766e' : '#0d9488'
        };color:#fff;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:13px;border:2px solid #fff;box-shadow:0 2px 8px rgba(15,23,42,0.3);">+</div>`,
        iconSize: [26, 26],
        iconAnchor: [13, 13],
      });

      const marker = L.marker([pharmacy.lat, pharmacy.lng], { icon: pinIcon }).addTo(layer);
      marker.bindPopup(
        `<div style="min-width:180px;">
          <div style="font-weight:600;font-size:13px;color:#0f172a;">${pharmacy.name}</div>
          <div style="font-size:12px;color:#475569;margin-top:2px;">${pharmacy.address}</div>
          <div style="font-size:12px;color:#0f766e;margin-top:4px;font-weight:600;">${pharmacy.distanceKm} km away · ${pharmacy.phone}</div>
        </div>`
      );
      marker.on('click', () => {
        setSelectedPharmacyId(pharmacy.id);
      });
      if (isSelected) {
        marker.openPopup();
      }
    });
  }, [coords, filteredPharmacies, selectedPharmacyId]);

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setGeoMessage('Geolocation is unavailable in this browser. Pick a city preset instead.');
      return;
    }
    setLocating(true);
    setGeoMessage(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
        setLocationLabel('Current GPS Location');
        setLocating(false);
      },
      () => {
        setLocating(false);
        setGeoMessage(
          'Location permission was blocked or timed out. Showing pharmacies near selected area.'
        );
      },
      { timeout: 6000 }
    );
  };

  const handleCopyPhone = (pharmacy: Pharmacy) => {
    if (!navigator.clipboard) return;
    void navigator.clipboard.writeText(pharmacy.phone);
    setCopiedId(pharmacy.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="space-y-5">
      {/* Unverified Stock Disclaimer */}
      <div
        role="note"
        className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-start gap-3"
      >
        <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
        <div className="text-xs sm:text-sm text-amber-900 leading-relaxed">
          <strong className="font-semibold">Stock Availability Disclaimer:</strong> Pharmacy stock
          availability for specific medicines is <strong>not verified</strong> unless confirmed
          directly by the pharmacy. Please call the listed phone number before visiting.
        </div>
      </div>

      {/* Controls Bar */}
      <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
          <div className="lg:col-span-5 relative">
            <label htmlFor="pharmacy-medicine-search" className="sr-only">
              Search for a medicine to restock
            </label>
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="pharmacy-medicine-search"
              type="search"
              value={medicineQuery}
              onChange={(e) => setMedicineQuery(e.target.value)}
              placeholder="Search medicine to inquire about (e.g., Paracetamol, Insulin)..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
            />
          </div>

          <div className="lg:col-span-4">
            <label htmlFor="pharmacy-city-preset" className="sr-only">
              Select location area
            </label>
            <select
              id="pharmacy-city-preset"
              value={locationLabel}
              onChange={(e) => {
                const selected = PRESET_CITIES.find((c) => c.label === e.target.value);
                if (selected) {
                  setCoords({ lat: selected.lat, lng: selected.lng });
                  setLocationLabel(selected.label);
                  setGeoMessage(null);
                }
              }}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-teal-500"
            >
              {locationLabel === 'Current GPS Location' && (
                <option value="Current GPS Location">Current GPS Location</option>
              )}
              {PRESET_CITIES.map((c) => (
                <option key={c.label} value={c.label}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-3">
            <button
              type="button"
              onClick={handleUseMyLocation}
              disabled={locating}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg disabled:opacity-60 whitespace-nowrap"
            >
              {locating ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Navigation className="w-4 h-4" />
              )}
              Use My Location
            </button>
          </div>
        </div>

        {geoMessage && <p className="text-xs text-amber-700">{geoMessage}</p>}

        {medicineQuery.trim() && (
          <p className="text-xs text-slate-600">
            Showing nearby pharmacies to contact regarding{' '}
            <strong className="text-slate-900">{medicineQuery}</strong> (call to confirm current
            shelf stock).
          </p>
        )}
      </section>

      {/* Interactive Map + Pharmacy List Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl overflow-hidden min-h-[380px] lg:min-h-[520px] relative">
          <div
            ref={mapContainerRef}
            data-testid="pharmacy-map"
            className="w-full h-[380px] lg:h-[520px]"
          />
          {loadingPharmacies && (
            <div className="absolute top-3 right-3 z-[400] bg-white/95 border border-slate-200 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-700 flex items-center gap-2 shadow-sm">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-teal-600" />
              Locating pharmacies...
            </div>
          )}
        </div>

        <div className="lg:col-span-5 space-y-3 max-h-[520px] overflow-y-auto pr-1">
          <div className="flex items-center justify-between px-1">
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Nearby Pharmacies ({filteredPharmacies.length})
            </h2>
            <span className="text-xs text-slate-500">
              {dataSource === 'openstreetmap' ? 'OpenStreetMap Live' : 'Local Pharmacy Directory'}
            </span>
          </div>

          {filteredPharmacies.map((pharmacy) => {
            const active = pharmacy.id === selectedPharmacyId;
            return (
              <article
                key={pharmacy.id}
                className={`bg-white border rounded-2xl p-4 transition-colors ${
                  active ? 'border-teal-500 ring-1 ring-teal-500/20' : 'border-slate-200'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-sm font-semibold text-slate-900">
                      {pharmacy.name}
                    </h3>
                    <p className="text-xs text-slate-600 flex items-start gap-1.5 mt-1">
                      <MapPin className="w-3.5 h-3.5 text-teal-600 shrink-0 mt-0.5" />
                      <span>{pharmacy.address}</span>
                    </p>
                  </div>
                  <span className="text-xs font-mono font-semibold text-teal-800 bg-teal-50 border border-teal-200 px-2 py-1 rounded-lg whitespace-nowrap shrink-0 tabular-nums">
                    {pharmacy.distanceKm} km
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-600">
                  <p className="flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                    <span className="font-mono truncate">{pharmacy.phone}</span>
                  </p>
                  <p className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">{pharmacy.hours}</span>
                  </p>
                </div>

                <p className="text-xs text-amber-700 mt-2.5">
                  Stock status: Unverified — call pharmacy to confirm
                  {medicineQuery.trim() ? ` "${medicineQuery.trim()}"` : ''}
                </p>

                <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedPharmacyId(pharmacy.id);
                      mapRef.current?.setView([pharmacy.lat, pharmacy.lng], 16, { animate: true });
                    }}
                    className="text-xs font-semibold text-teal-700 hover:text-teal-900"
                  >
                    Center on Map
                  </button>

                  <button
                    type="button"
                    onClick={() => handleCopyPhone(pharmacy)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 hover:bg-slate-100 rounded-lg"
                  >
                    {copiedId === pharmacy.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-teal-600" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy Phone
                      </>
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}
