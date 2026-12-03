import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { formatDateTime, formatDistance, MISMATCH_METERS } from './geoFormat';

export interface VisitMapPerson {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  accuracy: number;
  distance: number;
  inside: boolean;
  checkedInAt: string;
}

interface Props {
  client: { latitude: number; longitude: number; label: string };
  radius: number;
  people: VisitMapPerson[];
  focusId?: string | null;
  height?: number;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean).slice(0, 2);
  return words.map((word) => word[0].toUpperCase()).join('') || '?';
}

function personColor(person: VisitMapPerson): string {
  if (person.distance > MISMATCH_METERS) return '#dc2626';
  return person.inside ? '#059669' : '#d97706';
}

export default function VisitMap({
  client,
  radius,
  people,
  focusId = null,
  height = 360,
}: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layersRef = useRef<L.LayerGroup | null>(null);
  const markersRef = useRef<Map<string, L.Marker>>(new Map());
  const peopleRef = useRef<VisitMapPerson[]>(people);
  peopleRef.current = people;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const map = L.map(el, {
      zoomControl: true,
      scrollWheelZoom: false,
      attributionControl: true,
    });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
    }).addTo(map);

    const layers = L.layerGroup().addTo(map);
    mapRef.current = map;
    layersRef.current = layers;

    return () => {
      markersRef.current.clear();
      layersRef.current = null;
      mapRef.current = null;
      map.remove();
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layers = layersRef.current;
    if (!map || !layers) return;

    layers.clearLayers();
    markersRef.current.clear();

    const clientLatLng: [number, number] = [client.latitude, client.longitude];

    const geofence = L.circle(clientLatLng, {
      radius,
      color: '#4f46e5',
      weight: 2,
      fillColor: '#6366f1',
      fillOpacity: 0.08,
      dashArray: '6 6',
    }).addTo(layers);

    const clientPinHtml = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="40" viewBox="0 0 32 40" style="filter:drop-shadow(0 2px 3px rgba(0,0,0,.35));display:block"><path d="M16 2C8.82 2 3 7.82 3 15c0 9.5 13 23 13 23s13-13.5 13-23c0-7.18-5.82-13-13-13z" fill="#e11d48" stroke="#ffffff" stroke-width="2"/><circle cx="16" cy="15" r="5" fill="#ffffff"/></svg>`;
    L.marker(clientLatLng, {
      icon: L.divIcon({
        className: '',
        iconSize: [32, 40],
        iconAnchor: [16, 38],
        popupAnchor: [0, -34],
        html: clientPinHtml,
      }),
    })
      .bindPopup(`<strong>${escapeHtml(client.label)}</strong><br/>Client location`)
      .addTo(layers);

    people.forEach((person) => {
      const color = personColor(person);
      const personLatLng: [number, number] = [person.latitude, person.longitude];

      L.circle(personLatLng, {
        radius: person.accuracy,
        color,
        fillColor: color,
        weight: 1,
        fillOpacity: 0.06,
      }).addTo(layers);

      L.polyline([personLatLng, clientLatLng], {
        color,
        weight: 2,
        dashArray: '4 6',
        opacity: 0.8,
      })
        .bindTooltip(escapeHtml(formatDistance(person.distance)), {
          permanent: true,
          direction: 'center',
          className: 'visit-map-distance',
        })
        .addTo(layers);

      const badgeHtml = `<div style="width:30px;height:30px;border-radius:9999px;background:${color};border:2px solid #ffffff;font:600 11px/30px system-ui;color:#ffffff;display:flex;align-items:center;justify-content:center;box-shadow:0 1px 4px rgba(0,0,0,.35)">${escapeHtml(getInitials(person.name))}</div>`;

      const marker = L.marker(personLatLng, {
        icon: L.divIcon({
          className: '',
          iconSize: [30, 30],
          iconAnchor: [15, 15],
          html: badgeHtml,
        }),
      })
        .bindPopup(
          `<strong>${escapeHtml(person.name)}</strong><br/>${escapeHtml(
            formatDistance(person.distance)
          )} from client · ±${person.accuracy} m<br/>${escapeHtml(
            formatDateTime(person.checkedInAt)
          )}`
        )
        .addTo(layers);

      markersRef.current.set(person.id, marker);
    });

    if (people.length === 0) {
      map.fitBounds(geofence.getBounds().pad(0.25), { maxZoom: 16 });
    } else {
      const bounds = L.latLngBounds([
        clientLatLng,
        ...people.map((person): [number, number] => [person.latitude, person.longitude]),
      ]);
      map.fitBounds(bounds.pad(0.25), { maxZoom: 16 });
    }
  }, [client, radius, people]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusId) return;

    const target = peopleRef.current.find((person) => person.id === focusId);
    if (!target) return;

    map.flyTo([target.latitude, target.longitude], 16, { duration: 0.6 });
    markersRef.current.get(focusId)?.openPopup();
  }, [focusId]);

  const hasMismatch = people.some((person) => person.distance > MISMATCH_METERS);

  return (
    <div>
      <div
        ref={containerRef}
        style={{ height }}
        className="w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100"
      />
      <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#e11d48]" />
          Client
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full border-2 border-dashed border-[#4f46e5] bg-[#6366f1]/15" />
          Geofence {formatDistance(radius)}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#059669]" />
          Inside
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#d97706]" />
          Outside
        </span>
        {hasMismatch && (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#dc2626]" />
            Location mismatch
          </span>
        )}
      </div>
    </div>
  );
}
