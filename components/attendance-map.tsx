"use client"

import "leaflet/dist/leaflet.css"

import { useMemo } from "react"
import L from "leaflet"
import {
  Circle,
  LayersControl,
  MapContainer,
  Marker,
  TileLayer,
  useMapEvents,
} from "react-leaflet"

function MapClickHandler({
  onChange,
}: {
  onChange: (lat: number, lng: number) => void
}) {
  useMapEvents({
    click(event) {
      onChange(event.latlng.lat, event.latlng.lng)
    },
  })

  return null
}

export function AttendanceMap({
  latitude,
  longitude,
  radius,
  onChange,
}: {
  latitude: number
  longitude: number
  radius: number
  onChange: (lat: number, lng: number) => void
}) {
  const markerIcon = useMemo(
    () =>
      L.divIcon({
        className: "",
        html: '<div class="size-5 rounded-full border-2 border-primary-foreground bg-primary shadow-md"></div>',
        iconSize: [20, 20],
        iconAnchor: [10, 10],
      }),
    []
  )

  return (
    <MapContainer
      center={[latitude, longitude]}
      zoom={15}
      scrollWheelZoom
      className="h-[360px] w-full rounded-lg"
    >
      <LayersControl position="topright">
        <LayersControl.BaseLayer checked name="Peta modern">
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
            url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
          />
        </LayersControl.BaseLayer>
        <LayersControl.BaseLayer name="Satelit">
          <TileLayer
            attribution='Tiles &copy; <a href="https://www.esri.com/">Esri</a>'
            url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
          />
        </LayersControl.BaseLayer>
        <LayersControl.BaseLayer name="OpenStreetMap">
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
        </LayersControl.BaseLayer>
      </LayersControl>
      <MapClickHandler onChange={onChange} />
      <Marker
        draggable
        position={[latitude, longitude]}
        icon={markerIcon}
        eventHandlers={{
          dragend(event) {
            const marker = event.target as L.Marker
            const position = marker.getLatLng()
            onChange(position.lat, position.lng)
          },
        }}
      />
      <Circle
        center={[latitude, longitude]}
        radius={radius}
        pathOptions={{
          color: "var(--primary)",
          fillColor: "var(--primary)",
          fillOpacity: 0.12,
        }}
      />
    </MapContainer>
  )
}
