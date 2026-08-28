import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { MapContainer, TileLayer, Marker, Popup, Circle, useMap } from 'react-leaflet'
import L from 'leaflet'
import { ArrowRight, LocateFixed, MapPin, MapPinned, Compass, ShieldAlert, Info } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/ErrorState'
import { EmptyState } from '@/components/ui/EmptyState'
import { Spinner } from '@/components/ui/Spinner'
import { Input } from '@/components/ui/Input'
import { PartnerCard } from './PartnerCard'
import { PartnerModal } from './PartnerModal'
import { useGeolocation } from '@/hooks/useGeolocation'
import { useMeta } from '@/hooks/useHealth'
import { locatePartners } from '@/api/partners'
import type { ApiError } from '@/api/client'
import { useLanguage } from '@/i18n/LanguageContext'
import type { AssessmentRecord, CoreScheme, Partner } from '@/types'

type Source = 'none' | 'gps' | 'demo' | 'manual'
const FALLBACK_DEMO = { latitude: 20.4625, longitude: 85.883, label: 'Cuttack, Odisha (demo)' }

function markerIcon(p: Partner, selected: boolean) {
  const color = p.eligible_for_disbursement ? (selected ? '#ee7a1c' : '#213d73') : p.fund_utilization_status === 'overdue' ? '#c8372d' : '#d4900a'
  return L.divIcon({
    className: '',
    html: `<div style="width:26px;height:26px;border-radius:50%;background:${color};color:#fff;font:600 11px Inter,system-ui;display:flex;align-items:center;justify-content:center;border:2px solid #fff;box-shadow:0 2px 6px rgba(18,33,63,.35)">${p.rank}</div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
    popupAnchor: [0, -14],
  })
}
const userIcon = L.divIcon({
  className: '',
  html: '<div style="width:18px;height:18px;border-radius:50%;background:#ee7a1c;border:3px solid #fff;box-shadow:0 0 0 4px rgba(238,122,28,.25)"></div>',
  iconSize: [18, 18],
  iconAnchor: [9, 9],
})

function Recenter({ lat, lon, radiusKm }: { lat: number; lon: number; radiusKm: number }) {
  const map = useMap()
  useEffect(() => {
    const bounds = L.latLng(lat, lon).toBounds(radiusKm * 2000)
    map.fitBounds(bounds, { padding: [16, 16] })
  }, [map, lat, lon, radiusKm])
  return null
}

export function PartnerDiscovery({ scheme, initial, onContinue }: {
  scheme: CoreScheme
  initial?: { partners?: Partner[]; location?: AssessmentRecord['searchLocation']; selected?: Partner | null }
  onContinue: (partners: Partner[], location: AssessmentRecord['searchLocation'], selected: Partner | null) => void
}) {
  const { dict: t, lang, fmt } = useLanguage()
  const meta = useMeta()
  const demo = meta.data?.demo_location ?? FALLBACK_DEMO
  const geo = useGeolocation()

  const [source, setSource] = useState<Source>(initial?.location ? 'manual' : 'none')
  const [lat, setLat] = useState<number | null>(initial?.location?.latitude ?? null)
  const [lon, setLon] = useState<number | null>(initial?.location?.longitude ?? null)
  const [label, setLabel] = useState<string | undefined>(initial?.location?.label)
  const [radius, setRadius] = useState<number>(initial?.location?.radius_km ?? 50)
  const [onlyEligible, setOnlyEligible] = useState(false)
  const [selected, setSelected] = useState<Partner | null>(initial?.selected ?? null)
  const [details, setDetails] = useState<Partner | null>(null)
  const [manualLat, setManualLat] = useState<string>(initial?.location?.latitude?.toString() ?? '')
  const [manualLon, setManualLon] = useState<string>(initial?.location?.longitude?.toString() ?? '')

  const mutation = useMutation({
    mutationFn: (args: { lat: number; lon: number; radius: number }) =>
      locatePartners({ user_lat: args.lat, user_lon: args.lon, recommended_scheme: scheme, radius_km: args.radius, lang }),
  })
  const partners = mutation.data ?? initial?.partners ?? []

  // Status labels and exclusion reasons come localised from the backend, so a
  // language switch re-runs the search for the same place and keeps the selection.
  const hasResults = partners.length > 0
  const langAtMount = useRef(lang)
  useEffect(() => {
    if (langAtMount.current === lang) return
    langAtMount.current = lang
    if (lat === null || lon === null || !hasResults) return
    mutation.mutate(
      { lat, lon, radius },
      { onSuccess: (list) => setSelected((prev) => (prev ? list.find((p) => p.partner_id === prev.partner_id) ?? null : null)) },
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang])

  // React to GPS resolution.
  useEffect(() => {
    if (source === 'gps' && geo.status === 'granted' && geo.latitude !== undefined && geo.longitude !== undefined) {
      setLat(geo.latitude)
      setLon(geo.longitude)
      setLabel(t.assessment.yourLocation)
      mutation.mutate({ lat: geo.latitude, lon: geo.longitude, radius })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geo.status, source])

  function useDemo() {
    setSource('demo')
    setLat(demo.latitude)
    setLon(demo.longitude)
    setLabel(demo.label)
    setSelected(null)
    mutation.mutate({ lat: demo.latitude, lon: demo.longitude, radius })
  }
  function useGps() {
    setSource('gps')
    setSelected(null)
    geo.request()
  }
  function useManual() {
    const la = Number(manualLat), lo = Number(manualLon)
    if (!Number.isFinite(la) || !Number.isFinite(lo) || Math.abs(la) > 90 || Math.abs(lo) > 180) return
    setSource('manual')
    setLat(la)
    setLon(lo)
    setLabel(`${la.toFixed(4)}, ${lo.toFixed(4)}`)
    setSelected(null)
    mutation.mutate({ lat: la, lon: lo, radius })
  }
  function research() {
    if (lat === null || lon === null) return
    mutation.mutate({ lat, lon, radius })
  }

  const visible = useMemo(() => (onlyEligible ? partners.filter((p) => p.eligible_for_disbursement) : partners), [partners, onlyEligible])
  const eligibleCount = partners.filter((p) => p.eligible_for_disbursement).length
  const hasLocation = lat !== null && lon !== null
  const showGeoIssue = source === 'gps' && (geo.status === 'denied' || geo.status === 'unsupported' || geo.status === 'error')

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-semibold text-ink-900">{t.assessment.partnersTitle}</h2>
        <p className="mt-1 text-sm text-ink-500">{t.assessment.partnersSub}</p>
      </div>

      {/* Location chooser */}
      <div className="card-base p-4 sm:p-5">
        <p className="eyebrow mb-3">{t.assessment.locationTitle}</p>
        <div className="grid gap-3 sm:grid-cols-3">
          <button type="button" onClick={useGps} className={`flex items-start gap-3 rounded-xl border p-3 text-left transition-colors ${source === 'gps' ? 'border-navy-500 bg-navy-50' : 'border-ink-200 hover:border-ink-300'}`}>
            <LocateFixed className="mt-0.5 h-4 w-4 text-navy-700" />
            <span>
              <span className="block text-[13px] font-semibold text-ink-900">{t.assessment.useMyLocation}</span>
              <span className="block text-[12px] text-ink-500">GPS / browser</span>
            </span>
          </button>
          <button type="button" onClick={useDemo} className={`flex items-start gap-3 rounded-xl border p-3 text-left transition-colors ${source === 'demo' ? 'border-navy-500 bg-navy-50' : 'border-ink-200 hover:border-ink-300'}`}>
            <MapPinned className="mt-0.5 h-4 w-4 text-saffron-600" />
            <span>
              <span className="block text-[13px] font-semibold text-ink-900">{t.assessment.useDemoLocation}</span>
              <span className="block text-[12px] text-ink-500">{t.assessment.demoLocationHint}</span>
            </span>
          </button>
          <div className={`rounded-xl border p-3 ${source === 'manual' ? 'border-navy-500 bg-navy-50' : 'border-ink-200'}`}>
            <span className="flex items-center gap-2 text-[13px] font-semibold text-ink-900"><Compass className="h-4 w-4 text-ink-500" /> {t.assessment.manualLocation}</span>
            <div className="mt-2 flex gap-2">
              <Input placeholder={t.assessment.latitude} value={manualLat} onChange={(e) => setManualLat(e.target.value)} inputMode="decimal" aria-label={t.assessment.latitude} />
              <Input placeholder={t.assessment.longitude} value={manualLon} onChange={(e) => setManualLon(e.target.value)} inputMode="decimal" aria-label={t.assessment.longitude} />
              <Button size="sm" variant="outline" onClick={useManual}>{t.common.search}</Button>
            </div>
          </div>
        </div>

        {source === 'gps' && geo.status === 'requesting' && <Spinner label={t.assessment.geoRequesting} compact />}
        {showGeoIssue && (
          <div className="mt-3 flex items-start gap-2 rounded-lg border border-warning-100 bg-warning-50 px-3 py-2 text-[13px] text-warning-700">
            <ShieldAlert className="mt-0.5 h-4 w-4 flex-shrink-0" />
            <span>
              {geo.status === 'denied' ? t.assessment.geoDenied : geo.status === 'unsupported' ? t.assessment.geoUnsupported : `${t.assessment.geoError} ${geo.errorMessage ?? ''}`}
              <Button variant="link" size="sm" className="ml-2" onClick={useDemo}>{t.assessment.useDemoLocation}</Button>
            </span>
          </div>
        )}

        {hasLocation && (
          <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-ink-100 pt-4">
            <div className="flex-1 min-w-[220px]">
              <div className="mb-1 flex items-center justify-between text-[12.5px]">
                <span className="font-medium text-ink-700">{t.assessment.radius}</span>
                <span className="tabular font-semibold text-navy-800">{radius} {t.common.km}</span>
              </div>
              <input type="range" min={5} max={200} step={5} value={radius} onChange={(e) => setRadius(Number(e.target.value))} onMouseUp={research} onTouchEnd={research} onKeyUp={research} aria-label={t.assessment.radius} />
            </div>
            <label className="inline-flex items-center gap-2 text-[12.5px] text-ink-700">
              <input type="checkbox" checked={onlyEligible} onChange={(e) => setOnlyEligible(e.target.checked)} className="h-3.5 w-3.5 rounded border-ink-300 text-navy-600 focus:ring-navy-300" />
              {t.assessment.onlyEligible}
            </label>
            <p className="text-[12px] text-ink-500">{fmt(t.assessment.searchingNear, { radius, lat: lat!.toFixed(4), lon: lon!.toFixed(4) })}</p>
          </div>
        )}
      </div>

      {mutation.isPending && <Spinner label={t.assessment.searching} />}
      {mutation.isError && <ErrorState error={mutation.error as ApiError} onRetry={research} />}

      {hasLocation && !mutation.isPending && !mutation.isError && (mutation.isSuccess || initial?.partners) && (
        partners.length === 0 ? (
          <EmptyState
            icon={<MapPin className="h-5 w-5" />}
            title={fmt(t.assessment.noPartners, { radius })}
            description={t.assessment.noPartnersSub}
            action={<Button variant="outline" size="sm" onClick={useDemo}>{t.assessment.useDemoLocation}</Button>}
          />
        ) : (
          <>
            <p className="text-[13px] text-ink-600">{fmt(t.assessment.found, { n: partners.length, e: eligibleCount })}</p>
            <div className="h-[22rem] overflow-hidden rounded-xl border border-ink-200 print:hidden">
              <MapContainer center={[lat!, lon!]} zoom={10} scrollWheelZoom={false} style={{ height: '100%', width: '100%' }}>
                <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                <Recenter lat={lat!} lon={lon!} radiusKm={radius} />
                <Circle center={[lat!, lon!]} radius={radius * 1000} pathOptions={{ color: '#213d73', weight: 1, fillOpacity: 0.04 }} />
                <Marker position={[lat!, lon!]} icon={userIcon}><Popup>{label ?? t.assessment.yourLocation}</Popup></Marker>
                {visible.map((p) => (
                  <Marker key={p.partner_id} position={[p.latitude, p.longitude]} icon={markerIcon(p, selected?.partner_id === p.partner_id)} eventHandlers={{ click: () => setDetails(p) }}>
                    <Popup>
                      <strong>#{p.rank} {p.name}</strong><br />{p.status_label} · {p.distance_km.toFixed(1)} km
                    </Popup>
                  </Marker>
                ))}
              </MapContainer>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {visible.map((p) => (
                <PartnerCard
                  key={p.partner_id}
                  partner={p}
                  selected={selected?.partner_id === p.partner_id}
                  onSelect={() => setSelected(selected?.partner_id === p.partner_id ? null : p)}
                  onViewDetails={() => setDetails(p)}
                />
              ))}
            </div>
            <p className="flex items-start gap-1.5 text-[12px] text-ink-500"><Info className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" /> {t.assessment.illustrative}</p>
          </>
        )
      )}

      <div className="flex flex-col-reverse items-stretch gap-3 border-t border-ink-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
        <Button variant="ghost" onClick={() => onContinue(partners, hasLocation ? { latitude: lat!, longitude: lon!, label, radius_km: radius } : null, selected)}>
          {t.assessment.skipPartners}
        </Button>
        <Button
          disabled={!hasLocation || partners.length === 0}
          onClick={() => onContinue(partners, { latitude: lat!, longitude: lon!, label, radius_km: radius }, selected)}
          iconRight={<ArrowRight className="h-4 w-4" />}
        >
          {t.assessment.continueToReport}
        </Button>
      </div>

      <PartnerModal partner={details} onClose={() => setDetails(null)} />
    </div>
  )
}
