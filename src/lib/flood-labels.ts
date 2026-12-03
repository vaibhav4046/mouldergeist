// Pure flood helpers with no I/O and no Node imports, so client components
// (HygrothermalHud) can use them without pulling the server cache or the
// ioredis client into the browser bundle.

export interface FloodSummary {
  availableInRegion: boolean;
  liveReachable: boolean;
  activeCount: number | null;
  severityLabel: string;
  rivers: string[];
  stale?: boolean;
  lastUpdated?: string;
}

// Haversine distance in kilometres between two WGS84 points.
// Used to pick the genuinely nearest EA gauge instead of the first label
// the EA API happens to return (verified live: "Bridge Trafford" is first
// for L15 3JA yet sits ~19 km away in Chester).
export function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const R = 6371; // mean Earth radius, km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return 2 * R * Math.asin(Math.sqrt(a));
}

export function formatLastUpdatedHHMM(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "unknown time";
  return d.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/London",
  });
}

// Single source of truth for every flood label in the product: the HUD tile,
// the council CSV "Flood Context" column, and the voice briefing all read
// from here, so a stale or offline feed can never render as "0 Alerts".
export function describeFloods(floods: FloodSummary): {
  tileLabel: string;
  tileSubline: string;
  csvLabel: string;
} {
  if (!floods.availableInRegion) {
    return { tileLabel: floods.severityLabel, tileSubline: "Regional", csvLabel: floods.severityLabel };
  }
  if (floods.liveReachable && floods.activeCount !== null) {
    return {
      tileLabel: `${floods.activeCount} Alerts`,
      tileSubline: floods.rivers[0] ?? "EA Rivers",
      csvLabel: `${floods.activeCount} EA Alerts`,
    };
  }
  if (floods.stale && floods.activeCount !== null && floods.lastUpdated) {
    const when = formatLastUpdatedHHMM(floods.lastUpdated);
    return {
      tileLabel: `${floods.activeCount} Alerts`,
      tileSubline: `Last updated ${when}`,
      csvLabel: `${floods.activeCount} EA Alerts (last updated ${when}, live feed unreachable)`,
    };
  }
  return { tileLabel: "EA Offline", tileSubline: "EA Rivers", csvLabel: "EA Feed Unavailable" };
}
