import * as THREE from 'three'

/** A place on the globe, in degrees. South and west are negative. */
export type LatLng = { lat: number; lng: number }

/** Where Bruno lives: the first pin, shown on arrival. */
export const HOME: LatLng = { lat: -12.977, lng: -38.501 } // Salvador, Bahia

const D = Math.PI / 180

/**
 * The point on a unit sphere for a lat/lng, matching how three's SphereGeometry lays an
 * equirectangular map (left edge = 180°W, top = north pole).
 */
export function latLngToVec(p: LatLng, r = 1, out = new THREE.Vector3()): THREE.Vector3 {
  const phi = (p.lng + 180) * D
  const theta = (90 - p.lat) * D
  return out.set(-Math.sin(theta) * Math.cos(phi), Math.cos(theta), Math.sin(theta) * Math.sin(phi)).multiplyScalar(r)
}

/**
 * Where the sun is straight overhead right now (the subsolar point), to a fraction of a degree:
 * latitude from the season (the sun's declination), longitude from the UTC time of day, corrected
 * by the equation of time (the sun runs up to ~16 minutes ahead of or behind the clock).
 */
export function subsolarPoint(date = new Date()): LatLng {
  const start = Date.UTC(date.getUTCFullYear(), 0, 0)
  const day = (date.getTime() - start) / 86_400_000 // day of the year, with the fraction
  const decl = -23.44 * Math.cos(((2 * Math.PI) / 365) * (day + 10))
  const b = ((2 * Math.PI) / 365) * (day - 81)
  const eot = 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b) // minutes
  const utcHours = date.getUTCHours() + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600
  let lng = -15 * (utcHours - 12 + eot / 60)
  lng = ((((lng + 180) % 360) + 360) % 360) - 180
  return { lat: decl, lng }
}

/**
 * The globe's yaw (turn around its axis) and pitch (tip toward the viewer) that bring a place to
 * face the camera. `lift` puts the place that many degrees above the centre of the disc: with only
 * the top half of the earth on screen, the place has to sit in that half to be seen.
 */
export function facing(p: LatLng, lift = 0): { yaw: number; pitch: number } {
  return { yaw: -(p.lng + 90) * D, pitch: (p.lat - lift) * D }
}
