// src/lib/__tests__/uk-open-data.test.ts
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';

// vi.mock is hoisted before imports - declare it at module scope so all tests share it.
vi.mock('@/lib/cache', () => ({
  cacheGet: vi.fn(() => Promise.resolve(null)),
  cacheSet: vi.fn(() => Promise.resolve()),
}));

import { fetchUkOpenContext } from '../uk-open-data';
import { cacheGet, cacheSet } from '@/lib/cache';

// ---------------------------------------------------------------------------
// Mock helper
// ---------------------------------------------------------------------------
function makeFetch(responses: Record<string, unknown>) {
  return vi.fn((url: string) => {
    const key = Object.keys(responses).find(k => url.includes(k));
    if (!key) return Promise.resolve({ ok: false, json: () => Promise.resolve({}) });
    return Promise.resolve({ ok: true, json: () => Promise.resolve(responses[key]) });
  });
}

// ---------------------------------------------------------------------------
// Shared mock data
// ---------------------------------------------------------------------------
const FLOOD_RESPONSE = {
  items: [
    { severity: "Flood Alert", floodAreaID: "area-1", floodArea: { riverOrSea: "River Test" } },
  ],
};
const STATION_RESPONSE = {
  items: [{ label: "Station A" }, { label: "Station B" }],
};
const METEO_RESPONSE = {
  current: { soil_moisture_0_to_1cm: 0.3, rain: 2.5, wind_speed_10m: 15 },
};
const GRID_RESPONSE = {
  data: [
    {
      shortname: "South England",
      data: [
        {
          intensity: { forecast: 150, index: "moderate" },
          generationmix: [
            { fuel: "wind", perc: 20 },
            { fuel: "solar", perc: 10 },
            { fuel: "hydro", perc: 5 },
            { fuel: "nuclear", perc: 25 },
            { fuel: "gas", perc: 40 },
          ],
        },
      ],
    },
  ],
};

beforeEach(() => {
  // Reset cache mocks to default (always miss) before each test.
  vi.mocked(cacheGet).mockReset().mockResolvedValue(null);
  vi.mocked(cacheSet).mockReset().mockResolvedValue(undefined);
});

afterEach(() => vi.unstubAllGlobals());

// ---------------------------------------------------------------------------
// Test 1: Happy path - England & Wales
// ---------------------------------------------------------------------------
describe('fetchUkOpenContext', () => {
  it('happy path: England & Wales returns full data', async () => {
    const mockFetch = makeFetch({
      'flood-monitoring/id/floods': FLOOD_RESPONSE,
      'flood-monitoring/id/stations': STATION_RESPONSE,
      'open-meteo.com': METEO_RESPONSE,
      'carbonintensity.org.uk': GRID_RESPONSE,
    });
    vi.stubGlobal('fetch', mockFetch);

    const result = await fetchUkOpenContext({
      lat: 51.5,
      lng: -1.0,
      postcode: "SO14 1AA",
      isEnglandOrWales: true,
    });

    expect(result.floods.availableInRegion).toBe(true);
    expect(result.floods.liveReachable).toBe(true);
    expect(result.floods.activeCount).toBe(1);
    expect(result.floods.rivers).toContain("River Test");
    expect(result.floods.stationsCount).toBe(2);
    expect(result.ground.soilMoistureM3).toBe(0.3);
    expect(result.ground.soilMoisturePct).toBe(30);
    expect(result.ground.wetnessLabel).toBe("Moist soil");
    expect(result.ground.rainMm).toBe(2.5);
    expect(result.grid.intensityGco2).toBe(150);
    expect(result.grid.cleanEnergyPct).toBe(60);
    expect(result.grid.regionName).toBe("South England");
    expect(result.sourcesUsed).toContain("Environment Agency Flood Monitoring API");
  });

  // -------------------------------------------------------------------------
  // Test 2: EA failure, Open-Meteo + Carbon Intensity succeed (never fakes 0 alerts)
  // -------------------------------------------------------------------------
  it('EA failure degrades gracefully without faking 0 alerts; ground and grid still resolve', async () => {
    const mockFetch = vi.fn((url: string) => {
      if (url.includes('environment.data.gov.uk')) {
        return Promise.reject(new Error('timeout'));
      }
      if (url.includes('open-meteo.com')) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve(METEO_RESPONSE) });
      }
      if (url.includes('carbonintensity.org.uk')) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve(GRID_RESPONSE) });
      }
      return Promise.resolve({ ok: false, json: () => Promise.resolve({}) });
    });
    vi.stubGlobal('fetch', mockFetch);

    const result = await fetchUkOpenContext({
      lat: 51.5,
      lng: -1.0,
      postcode: "SO15 2AB",
      isEnglandOrWales: true,
      country: "England",
    });

    expect(result.floods.liveReachable).toBe(false);
    expect(result.floods.activeCount).toBeNull();
    expect(result.ground.soilMoistureM3).toBe(0.3);
    expect(typeof result.grid.intensityGco2).toBe('number');
  });

  // -------------------------------------------------------------------------
  // Test 3: Scotland/NI & Wales boundary honesty (EA is England-only)
  // -------------------------------------------------------------------------
  it('Scotland/NI: floods unavailable, EA never called', async () => {
    const mockFetch = makeFetch({
      'open-meteo.com': METEO_RESPONSE,
      'carbonintensity.org.uk': GRID_RESPONSE,
    });
    vi.stubGlobal('fetch', mockFetch);

    const result = await fetchUkOpenContext({
      lat: 55.86,
      lng: -4.25,
      postcode: "G2 1DH",
      isEnglandOrWales: false,
      country: "Scotland",
    });

    expect(result.floods.availableInRegion).toBe(false);
    expect(result.floods.activeCount).toBeNull();
    expect(result.floods.rivers).toHaveLength(0);
    expect(result.floods.note).toMatch(/SEPA|Scotland/i);
    expect(mockFetch).not.toHaveBeenCalledWith(
      expect.stringContaining('environment.data.gov.uk'),
      expect.anything()
    );
  });

  it('Wales: skips England-only EA API and labels NRW Wales honestly', async () => {
    const mockFetch = makeFetch({
      'open-meteo.com': METEO_RESPONSE,
      'carbonintensity.org.uk': GRID_RESPONSE,
    });
    vi.stubGlobal('fetch', mockFetch);

    const result = await fetchUkOpenContext({
      lat: 51.486,
      lng: -3.168,
      postcode: "CF24 4AJ",
      isEnglandOrWales: true,
      country: "Wales",
    });

    expect(result.floods.availableInRegion).toBe(false);
    expect(result.floods.severityLabel).toBe("NRW Wales");
    expect(mockFetch).not.toHaveBeenCalledWith(
      expect.stringContaining('environment.data.gov.uk'),
      expect.anything()
    );
  });

  // -------------------------------------------------------------------------
  // Test 4: Cache hit skips duplicate HTTP calls
  // -------------------------------------------------------------------------
  it('cache hit prevents second round of HTTP calls', async () => {
    const mockFetch = makeFetch({
      'flood-monitoring/id/floods': FLOOD_RESPONSE,
      'flood-monitoring/id/stations': STATION_RESPONSE,
      'open-meteo.com': METEO_RESPONSE,
      'carbonintensity.org.uk': GRID_RESPONSE,
    });
    vi.stubGlobal('fetch', mockFetch);

    // cacheGet returns null on first call (cache miss), then the stored value.
    let storedValue: unknown = null;
    vi.mocked(cacheGet).mockImplementation(() => Promise.resolve(storedValue as never));
    vi.mocked(cacheSet).mockImplementation((_key, value) => {
      storedValue = value;
      return Promise.resolve();
    });

    const params = {
      lat: 51.5,
      lng: -1.0,
      postcode: "SO16 3CD",
      isEnglandOrWales: true as const,
    };

    // First call - cache miss, makes HTTP requests
    await fetchUkOpenContext(params);
    const callsAfterFirst = mockFetch.mock.calls.length;

    // Second call - cache hit, should not make any more HTTP requests
    await fetchUkOpenContext(params);
    const callsAfterSecond = mockFetch.mock.calls.length;

    expect(callsAfterSecond).toBe(callsAfterFirst);
  });
});

// ---------------------------------------------------------------------------
// Failure surfacing (regression: live L15 3JA once reported soil 0% /
// "Dry ground" while Open-Meteo said 38% "Soggy").
// ---------------------------------------------------------------------------
describe('fetchUkOpenContext failure surfacing', () => {
  it('Open-Meteo failure surfaces nulls + available:false, and is not cached', async () => {
    const mockFetch = vi.fn((url: string) => {
      if (url.includes('open-meteo.com')) {
        return Promise.reject(new Error('timeout'));
      }
      if (url.includes('flood-monitoring/id/floods')) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve(FLOOD_RESPONSE) });
      }
      if (url.includes('flood-monitoring/id/stations')) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve(STATION_RESPONSE) });
      }
      if (url.includes('carbonintensity.org.uk')) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve(GRID_RESPONSE) });
      }
      return Promise.resolve({ ok: false, json: () => Promise.resolve({}) });
    });
    vi.stubGlobal('fetch', mockFetch);

    const result = await fetchUkOpenContext({
      lat: 53.43,
      lng: -2.96,
      postcode: "L15 3JA",
      isEnglandOrWales: true,
    });

    expect(result.ground.available).toBe(false);
    expect(result.ground.soilMoistureM3).toBeNull();
    expect(result.ground.soilMoisturePct).toBeNull();
    expect(result.ground.rainMm).toBeNull();
    expect(result.ground.windKmh).toBeNull();
    expect(result.ground.wetnessLabel).toBe("Unavailable");
    // A failed fetch must not poison the whole-context cache with nulls.
    // (The EA last-good flood cache is a separate key and IS written when
    // the EA feed itself succeeded, so the assertion targets the uk-ctx key.)
    expect(cacheSet).not.toHaveBeenCalledWith(
      expect.stringContaining("uk-ctx-v4:"),
      expect.anything(),
      expect.anything(),
    );
  });

  it('soil moisture falls back to the hourly series when current is missing', async () => {
    const mockFetch = makeFetch({
      'flood-monitoring/id/floods': FLOOD_RESPONSE,
      'flood-monitoring/id/stations': STATION_RESPONSE,
      'open-meteo.com': {
        current: { rain: 0, wind_speed_10m: 6 },
        hourly: { soil_moisture_0_to_1cm: [0.38, 0.37] },
      },
      'carbonintensity.org.uk': GRID_RESPONSE,
    });
    vi.stubGlobal('fetch', mockFetch);

    const result = await fetchUkOpenContext({
      lat: 53.43,
      lng: -2.96,
      postcode: "L15 3JB",
      isEnglandOrWales: true,
    });

    expect(result.ground.available).toBe(true);
    expect(result.ground.soilMoistureM3).toBe(0.38);
    expect(result.ground.soilMoisturePct).toBe(38);
    expect(result.ground.wetnessLabel).toBe("Moist soil");
  });
});

// ---------------------------------------------------------------------------
// Loop 1: nearest EA gauge by haversine distance (not first label in list
// order), EA last-good flood cache, and the single flood-label source.
// ---------------------------------------------------------------------------
describe('haversine nearest station', () => {
  it('Bridge Trafford is ~19 km from L15 3JA, not next door', async () => {
    const { haversineKm } = await import('../uk-open-data');
    const d = haversineKm(53.393, -2.934, 53.234132, -2.827991);
    expect(d).toBeGreaterThan(18);
    expect(d).toBeLessThan(20.5);
    expect(haversineKm(53.393, -2.934, 53.393, -2.934)).toBe(0);
  });

  it('picks the genuinely nearest gauge when the first label is farther', async () => {
    const mockFetch = makeFetch({
      'flood-monitoring/id/floods': FLOOD_RESPONSE,
      'flood-monitoring/id/stations': {
        items: [
          { label: "Bridge Trafford", lat: 53.234132, long: -2.827991 },
          { label: "Liverpool Docks", lat: 53.4, long: -2.99 },
        ],
      },
      'open-meteo.com': METEO_RESPONSE,
      'carbonintensity.org.uk': GRID_RESPONSE,
    });
    vi.stubGlobal('fetch', mockFetch);

    const result = await fetchUkOpenContext({
      lat: 53.393,
      lng: -2.934,
      postcode: "L15 3JA",
      isEnglandOrWales: true,
      country: "England",
    });

    expect(result.floods.nearestStationName).toBe("Liverpool Docks");
  });

  it('falls back to the first label when no station carries coordinates', async () => {
    const mockFetch = makeFetch({
      'flood-monitoring/id/floods': FLOOD_RESPONSE,
      'flood-monitoring/id/stations': {
        items: [{ label: "Station A" }, { label: "Station B" }],
      },
      'open-meteo.com': METEO_RESPONSE,
      'carbonintensity.org.uk': GRID_RESPONSE,
    });
    vi.stubGlobal('fetch', mockFetch);

    const result = await fetchUkOpenContext({
      lat: 51.5,
      lng: -1.0,
      postcode: "SO14 1AA",
      isEnglandOrWales: true,
    });

    expect(result.floods.nearestStationName).toBe("Station A");
  });
});

describe('EA last-good flood cache', () => {
  const LAST_GOOD_FLOODS = {
    availableInRegion: true,
    liveReachable: true,
    activeCount: 1,
    severityLabel: "Flood Alert",
    areas: ["area-1"],
    stationsCount: 2,
    nearestStationName: "Station A",
    rivers: ["River Test"],
    note: "Live Environment Agency flood-monitoring feed (England).",
  };

  it('serves the last good reading labelled stale when the live feed fails', async () => {
    const mockFetch = vi.fn((url: string) => {
      if (url.includes('environment.data.gov.uk')) {
        return Promise.reject(new Error('timeout'));
      }
      if (url.includes('open-meteo.com')) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve(METEO_RESPONSE) });
      }
      if (url.includes('carbonintensity.org.uk')) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve(GRID_RESPONSE) });
      }
      return Promise.resolve({ ok: false, json: () => Promise.resolve({}) });
    });
    vi.stubGlobal('fetch', mockFetch);
    vi.mocked(cacheGet).mockImplementation((key: string) =>
      key.includes('lastgood')
        ? Promise.resolve({ floods: LAST_GOOD_FLOODS, fetchedAt: "2026-12-03T10:30:00.000Z" } as never)
        : Promise.resolve(null),
    );

    const result = await fetchUkOpenContext({
      lat: 51.5,
      lng: -1.0,
      postcode: "SO14 1AA",
      isEnglandOrWales: true,
      country: "England",
    });

    expect(result.floods.liveReachable).toBe(false);
    expect(result.floods.stale).toBe(true);
    expect(result.floods.activeCount).toBe(1);
    expect(result.floods.lastUpdated).toBe("2026-12-03T10:30:00.000Z");
    expect(result.floods.note).toContain("Last updated 10:30");
    expect(result.floods.note).toContain("not a live zero");
    expect(result.sourcesUsed).not.toContain("Environment Agency Flood Monitoring API");
  });

  it('stores each live EA reading for 24h and serves no stale data when none exists', async () => {
    const mockFetch = makeFetch({
      'flood-monitoring/id/floods': FLOOD_RESPONSE,
      'flood-monitoring/id/stations': STATION_RESPONSE,
      'open-meteo.com': METEO_RESPONSE,
      'carbonintensity.org.uk': GRID_RESPONSE,
    });
    vi.stubGlobal('fetch', mockFetch);

    await fetchUkOpenContext({
      lat: 51.5,
      lng: -1.0,
      postcode: "SO14 1AA",
      isEnglandOrWales: true,
    });

    expect(cacheSet).toHaveBeenCalledWith(
      expect.stringContaining('lastgood'),
      expect.objectContaining({ fetchedAt: expect.any(String) }),
      86400,
    );
  });

  it('EA failure with no last-good reading stays honestly offline', async () => {
    const mockFetch = vi.fn((url: string) => {
      if (url.includes('environment.data.gov.uk')) {
        return Promise.reject(new Error('timeout'));
      }
      if (url.includes('open-meteo.com')) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve(METEO_RESPONSE) });
      }
      if (url.includes('carbonintensity.org.uk')) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve(GRID_RESPONSE) });
      }
      return Promise.resolve({ ok: false, json: () => Promise.resolve({}) });
    });
    vi.stubGlobal('fetch', mockFetch);

    const result = await fetchUkOpenContext({
      lat: 51.5,
      lng: -1.0,
      postcode: "SO15 2AB",
      isEnglandOrWales: true,
      country: "England",
    });

    expect(result.floods.liveReachable).toBe(false);
    expect(result.floods.activeCount).toBeNull();
    expect(result.floods.stale).toBeFalsy();
    expect(result.floods.severityLabel).toBe("Feed unavailable");
  });
});

describe('describeFloods single source of truth', () => {
  it('labels live, stale, offline and out-of-region floods honestly', async () => {
    const { describeFloods } = await import('../uk-open-data');
    const base = {
      availableInRegion: true,
      liveReachable: true,
      activeCount: 0,
      severityLabel: "None",
      areas: [],
      stationsCount: 2,
      nearestStationName: "Station A",
      rivers: ["River Test"],
      note: "",
    };
    expect(describeFloods(base).tileLabel).toBe("0 Alerts");
    expect(describeFloods(base).csvLabel).toBe("0 EA Alerts");
    expect(describeFloods({ ...base, activeCount: 2 }).tileLabel).toBe("2 Alerts");
    const stale = {
      ...base,
      liveReachable: false,
      activeCount: 1,
      stale: true,
      lastUpdated: "2026-12-03T10:30:00.000Z",
    };
    expect(describeFloods(stale).tileLabel).toBe("1 Alerts");
    expect(describeFloods(stale).tileSubline).toBe("Last updated 10:30");
    expect(describeFloods(stale).csvLabel).toContain("last updated 10:30");
    const offline = { ...base, liveReachable: false, activeCount: null };
    expect(describeFloods(offline).tileLabel).toBe("EA Offline");
    expect(describeFloods(offline).csvLabel).toBe("EA Feed Unavailable");
    const regional = {
      ...base,
      availableInRegion: false,
      liveReachable: false,
      activeCount: null,
      severityLabel: "NRW Wales",
    };
    expect(describeFloods(regional).tileLabel).toBe("NRW Wales");
    expect(describeFloods(regional).tileSubline).toBe("Regional");
  });
});
