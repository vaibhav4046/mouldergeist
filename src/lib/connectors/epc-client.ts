import type { EpcProperty, FabricAudit, RawEpcSearchRow } from "@/lib/types";

const MHCLG_BASE = "https://api.get-energy-performance-data.communities.gov.uk";
const CERT_CACHE_TTL_MS = 15 * 60 * 1000;
const DEFAULT_MAX_ENRICHED = 6;
const CONCURRENCY = 6;

const MAX_CERT_CACHE = 500;
const certCache = new Map<string, { expiresAt: number; data: EpcProperty }>();

function setCertCache(key: string, data: EpcProperty): void {
  if (certCache.has(key)) {
    certCache.delete(key);
  } else if (certCache.size >= MAX_CERT_CACHE) {
    const oldest = certCache.keys().next().value;
    if (oldest !== undefined) certCache.delete(oldest);
  }
  certCache.set(key, { expiresAt: Date.now() + CERT_CACHE_TTL_MS, data });
}

const BAND_DEFAULT_SCORE: Record<string, number> = {
  A: 94,
  B: 84,
  C: 72,
  D: 60,
  E: 46,
  F: 30,
  G: 14,
};

function normalizeAddressKey(row: RawEpcSearchRow): string {
  return [row.addressLine1, row.addressLine2, row.addressLine3, row.postcode]
    .filter(Boolean)
    .join(" ")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

/**
 * Deduplicates raw MHCLG EPC search rows by UPRN (or normalized address fallback),
 * retaining the single entry with the most recent `registrationDate` (ties broken by
 * `lodgementDate` descending, then `certificateNumber`).
 */
export function deduplicateByLatestRegistration(rows: RawEpcSearchRow[]): RawEpcSearchRow[] {
  const byKey = new Map<string, RawEpcSearchRow>();

  for (const row of rows) {
    const uprnStr = row.uprn !== null && row.uprn !== undefined ? String(row.uprn).trim() : "";
    const key = uprnStr && uprnStr !== "0" ? `uprn:${uprnStr}` : `addr:${normalizeAddressKey(row)}`;
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, row);
      continue;
    }

    const currDate = Date.parse(row.registrationDate ?? "") || 0;
    const prevDate = Date.parse(existing.registrationDate ?? "") || 0;
    if (currDate > prevDate) {
      byKey.set(key, row);
      continue;
    }
    if (currDate === prevDate) {
      const currLodge = Date.parse(row.lodgementDate ?? "") || 0;
      const prevLodge = Date.parse(existing.lodgementDate ?? "") || 0;
      if (currLodge > prevLodge) {
        byKey.set(key, row);
      } else if (currLodge === prevLodge && row.certificateNumber > existing.certificateNumber) {
        byKey.set(key, row);
      }
    }
  }

  return [...byKey.values()];
}

/**
 * Inspects EPC fabric strings for assumed values or cold-surface risk markers.
 */
export function auditAssumedFabric(traits: {
  walls: string;
  roofs: string;
  floors: string;
  windows: string;
  heating: string;
}): FabricAudit {
  const entries: Array<[string, string]> = [
    ["Walls", traits.walls],
    ["Roof", traits.roofs],
    ["Floor", traits.floors],
    ["Windows", traits.windows],
    ["Heating", traits.heating],
  ];

  const assumedFields: string[] = [];
  const riskFlags: string[] = [];

  for (const [label, value] of entries) {
    const lower = (value ?? "").toLowerCase();
    if (!lower || lower.includes("assumed") || lower.includes("no description")) {
      assumedFields.push(label);
    }
    if (lower.includes("no insulation")) {
      riskFlags.push(`${label}: uninsulated`);
    }
    if (
      lower.includes("solid brick") ||
      lower.includes("system built") ||
      lower.includes("sandstone") ||
      lower.includes("granite") ||
      lower.includes("solid stone") ||
      /\bcob\b/.test(lower)
    ) {
      riskFlags.push(`${label}: low thermal mass/bridge risk`);
    }
    if (lower.includes("single glazed")) {
      riskFlags.push(`${label}: single glazing`);
    }
  }

  const dataConfidence: FabricAudit["dataConfidence"] =
    assumedFields.length >= 2
      ? "heavily-assumed"
      : assumedFields.length === 1
        ? "partially-assumed"
        : "measured";

  return { assumedFields, riskFlags, dataConfidence };
}

function readDescValue(node: unknown): string {
  if (!node) return "";
  if (Array.isArray(node)) {
    return readDescValue(node[0]);
  }
  if (typeof node === "object") {
    const obj = node as Record<string, unknown>;
    if (typeof obj.value === "string") return obj.value;
    if (obj.description) return readDescValue(obj.description);
  }
  if (typeof node === "string") return node;
  return "";
}

function mapCertificateData(
  certNo: string,
  d: Record<string, unknown>,
  fallbackRow?: RawEpcSearchRow,
  dataSource: EpcProperty["dataSource"] = "live-mhclg",
): EpcProperty {
  const walls = readDescValue(d.walls) || "Unknown wall construction (assumed)";
  const roofs = readDescValue(d.roofs) || "Unknown roof insulation (assumed)";
  const floors = readDescValue(d.floors) || "Unknown floor insulation (assumed)";
  const windows = readDescValue(d.window) || "Unknown glazing";
  const heating = readDescValue(d.main_heating) || "Mains heating system";

  const band = String(
    d.current_energy_efficiency_band ?? fallbackRow?.currentEnergyEfficiencyBand ?? "D",
  )
    .trim()
    .toUpperCase();
  const score =
    typeof d.energy_rating_current === "number"
      ? d.energy_rating_current
      : (BAND_DEFAULT_SCORE[band] ?? 55);
  const potentialBand = String(d.potential_energy_efficiency_band ?? "C")
    .trim()
    .toUpperCase();
  const potentialScore =
    typeof d.energy_rating_potential === "number"
      ? d.energy_rating_potential
      : Math.max(score, 72);

  const label =
    [d.address_line_1 ?? fallbackRow?.addressLine1, d.address_line_2 ?? fallbackRow?.addressLine2]
      .filter((x) => typeof x === "string" && x.trim().length > 0)
      .join(", ") || `Certificate ${certNo.slice(-6)}`;

  const tenure = typeof d.tenure === "string" && d.tenure.trim() ? d.tenure.trim() : undefined;

  return {
    certificateNumber: certNo,
    uprn: String(d.uprn ?? fallbackRow?.uprn ?? certNo),
    label,
    postcode: String(d.postcode ?? fallbackRow?.postcode ?? ""),
    postTown: String(d.post_town ?? fallbackRow?.postTown ?? ""),
    council: String(fallbackRow?.council ?? ""),
    registrationDate: String(d.registration_date ?? fallbackRow?.registrationDate ?? ""),
    currentBand: band,
    currentScore: score,
    potentialBand,
    potentialScore,
    totalFloorAreaSqm: typeof d.total_floor_area === "number" ? d.total_floor_area : null,
    walls,
    roofs,
    floors,
    windows,
    heating,
    ...(tenure ? { tenure } : {}),
    enriched: true,
    audit: auditAssumedFabric({ walls, roofs, floors, windows, heating }),
    dataSource,
  };
}

function buildSummaryProperty(row: RawEpcSearchRow): EpcProperty {
  const band = (row.currentEnergyEfficiencyBand ?? "D").toUpperCase();
  const score = BAND_DEFAULT_SCORE[band] ?? 55;
  const walls = "Archetype unverified until certificate inspection (assumed)";
  const roofs = "Archetype loft depth pending certificate check (assumed)";
  const floors = "Archetype floor pending certificate check (assumed)";
  const windows = "Glazing pending certificate check";
  const heating = "Heating pending certificate check";
  const label =
    [row.addressLine1, row.addressLine2].filter(Boolean).join(", ") ||
    `Certificate ${row.certificateNumber.slice(-6)}`;

  return {
    certificateNumber: row.certificateNumber,
    uprn: String(row.uprn ?? row.certificateNumber),
    label,
    postcode: row.postcode ?? "",
    postTown: row.postTown ?? "",
    council: row.council ?? "",
    registrationDate: row.registrationDate ?? "",
    currentBand: band,
    currentScore: score,
    potentialBand: "C",
    potentialScore: Math.max(score + 12, 72),
    totalFloorAreaSqm: null,
    walls,
    roofs,
    floors,
    windows,
    heating,
    enriched: false,
    audit: auditAssumedFabric({ walls, roofs, floors, windows, heating }),
    dataSource: "live-mhclg",
  };
}

export async function fetchSingleCertificate(
  certificateNumber: string,
  fallbackRow?: RawEpcSearchRow,
  timeoutMs = 3000,
): Promise<EpcProperty | null> {
  const cached = certCache.get(certificateNumber);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const key = process.env.EPC_API_KEY?.trim();
  if (!key) return null;

  try {
    const res = await fetch(
      `${MHCLG_BASE}/api/certificate?certificate_number=${encodeURIComponent(certificateNumber)}`,
      {
        headers: {
          Authorization: `Bearer ${key}`,
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(timeoutMs),
      },
    );
    if (!res.ok) return null;
    const json = (await res.json()) as { data?: Record<string, unknown> };
    if (!json.data || typeof json.data !== "object") return null;
    const mapped = mapCertificateData(certificateNumber, json.data, fallbackRow, "live-mhclg");
    setCertCache(certificateNumber, mapped);
    return mapped;
  } catch {
    return null;
  }
}

const SNAPSHOT_FALLBACKS: Record<string, EpcProperty[]> = {
  "L15 3JA": [
    mapCertificateData(
      "4409-0829-4000-0148-3202",
      {
        uprn: 38140473,
        postcode: "L15 3JA",
        post_town: "LIVERPOOL",
        current_energy_efficiency_band: "C",
        energy_rating_current: 73,
        potential_energy_efficiency_band: "B",
        energy_rating_potential: 87,
        total_floor_area: 127,
        registration_date: "2021-01-11",
        walls: [{ description: { value: "Solid brick, as built, no insulation (assumed)" } }],
        roofs: [{ description: { value: "Pitched, 270 mm loft insulation" } }],
        floors: [{ description: { value: "Suspended, no insulation (assumed)" } }],
        window: { description: { value: "Fully double glazed" } },
        main_heating: { description: { value: "Boiler and radiators, mains gas" } },
      },
      { certificateNumber: "4409-0829-4000-0148-3202", addressLine1: "L15 3JA Victorian Terrace A", council: "Liverpool" },
      "cached-snapshot",
    ),
    mapCertificateData(
      "0131-2865-7668-2590-4661",
      {
        uprn: 38282357,
        postcode: "L15 3JA",
        post_town: "LIVERPOOL",
        current_energy_efficiency_band: "E",
        energy_rating_current: 53,
        potential_energy_efficiency_band: "C",
        energy_rating_potential: 73,
        total_floor_area: 118,
        registration_date: "2020-07-14",
        walls: [{ description: { value: "Solid brick, as built, no insulation (assumed)" } }],
        roofs: [{ description: { value: "Pitched, 200 mm loft insulation" } }],
        floors: [{ description: { value: "Solid, no insulation (assumed)" } }],
        window: { description: { value: "Fully double glazed" } },
        main_heating: { description: { value: "Electric storage heaters" } },
      },
      { certificateNumber: "0131-2865-7668-2590-4661", addressLine1: "L15 3JA Victorian Terrace B", council: "Liverpool" },
      "cached-snapshot",
    ),
  ],
  "L7 4JW": [
    mapCertificateData(
      "snapshot-l7-4jw-1",
      {
        uprn: 38000001,
        postcode: "L7 4JW",
        post_town: "LIVERPOOL",
        current_energy_efficiency_band: "E",
        energy_rating_current: 49,
        potential_energy_efficiency_band: "C",
        energy_rating_potential: 76,
        total_floor_area: 92,
        registration_date: "2022-03-10",
        walls: [{ description: { value: "Solid brick, as built, no insulation (assumed)" } }],
        roofs: [{ description: { value: "Pitched, 100 mm loft insulation" } }],
        floors: [{ description: { value: "Suspended, no insulation (assumed)" } }],
        window: { description: { value: "Partial double glazing" } },
        main_heating: { description: { value: "Boiler and radiators, mains gas" } },
      },
      { certificateNumber: "snapshot-l7-4jw-1", addressLine1: "L7 4JW Student Terrace", council: "Liverpool" },
      "cached-snapshot",
    ),
  ],
  "CF24 4AJ": [
    mapCertificateData(
      "1900-3002-0722-1597-3263",
      {
        uprn: 100100029447,
        postcode: "CF24 4AJ",
        post_town: "CARDIFF",
        current_energy_efficiency_band: "C",
        energy_rating_current: 75,
        potential_energy_efficiency_band: "C",
        energy_rating_potential: 80,
        total_floor_area: 140,
        registration_date: "2026-02-13",
        walls: [{ description: { value: "Sandstone, as built, no insulation (assumed)" } }],
        roofs: [{ description: { value: "Pitched, 200 mm loft insulation" } }],
        floors: [{ description: { value: "Suspended, no insulation (assumed)" } }],
        window: { description: { value: "Fully double glazed" } },
        main_heating: { description: { value: "Boiler and radiators, mains gas" } },
      },
      { certificateNumber: "1900-3002-0722-1597-3263", addressLine1: "CF24 4AJ Cathays Terrace", council: "Cardiff" },
      "cached-snapshot",
    ),
  ],
};

export async function fetchEpcForPostcode(
  normalizedPostcode: string,
  isEnglandOrWales: boolean,
  options?: { maxEnriched?: number; timeoutMs?: number },
): Promise<{
  properties: EpcProperty[];
  source: "live-mhclg" | "cached-snapshot" | "outside-ew-scope" | "none-found";
}> {
  if (!isEnglandOrWales) {
    return { properties: [], source: "outside-ew-scope" };
  }

  const key = process.env.EPC_API_KEY?.trim();
  if (!key) {
    const snap = SNAPSHOT_FALLBACKS[normalizedPostcode];
    return snap
      ? { properties: snap, source: "cached-snapshot" }
      : { properties: [], source: "none-found" };
  }

  const maxEnriched = options?.maxEnriched ?? DEFAULT_MAX_ENRICHED;
  const timeoutMs = options?.timeoutMs ?? 4500;

  try {
    const res = await fetch(
      `${MHCLG_BASE}/api/domestic/search?postcode=${encodeURIComponent(normalizedPostcode)}&page_size=40`,
      {
        headers: {
          Authorization: `Bearer ${key}`,
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(timeoutMs),
      },
    );

    if (res.status === 404) {
      return { properties: [], source: "none-found" };
    }

    if (!res.ok) {
      const snap = SNAPSHOT_FALLBACKS[normalizedPostcode];
      return snap
        ? { properties: snap, source: "cached-snapshot" }
        : { properties: [], source: "none-found" };
    }

    const json = (await res.json()) as { data?: unknown };
    const rawRows = Array.isArray(json.data) ? (json.data as RawEpcSearchRow[]) : [];
    if (rawRows.length === 0) {
      return { properties: [], source: "none-found" };
    }

    const deduped = deduplicateByLatestRegistration(rawRows);
    const toEnrich = deduped.slice(0, maxEnriched);
    const remaining = deduped.slice(maxEnriched).map(buildSummaryProperty);

    const enriched: EpcProperty[] = [];
    for (let i = 0; i < toEnrich.length; i += CONCURRENCY) {
      const batch = toEnrich.slice(i, i + CONCURRENCY);
      const settled = await Promise.all(
        batch.map(async (row) => {
          const full = await fetchSingleCertificate(
            row.certificateNumber,
            row,
            Math.min(2500, timeoutMs),
          );
          return full ?? buildSummaryProperty(row);
        }),
      );
      enriched.push(...settled);
    }

    return { properties: [...enriched, ...remaining], source: "live-mhclg" };
  } catch {
    const snap = SNAPSHOT_FALLBACKS[normalizedPostcode];
    return snap
      ? { properties: snap, source: "cached-snapshot" }
      : { properties: [], source: "none-found" };
  }
}
