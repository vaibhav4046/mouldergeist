export type PersonaRole = "tenant" | "landlord" | "council";

export type MascotState = "calm" | "warn" | "breach";

export interface PostcodeInfo {
  query: string;
  normalized: string;
  latitude: number;
  longitude: number;
  country: string;
  adminDistrict: string;
  region: string;
  adminWard?: string;
  isEnglandOrWales: boolean;
}

export interface RawEpcSearchRow {
  certificateNumber: string;
  addressLine1?: string;
  addressLine2?: string;
  addressLine3?: string;
  addressLine4?: string;
  postcode?: string;
  postTown?: string;
  council?: string;
  constituency?: string;
  currentEnergyEfficiencyBand?: string;
  registrationDate?: string;
  lodgementDate?: string;
  uprn?: string | number | null;
  schemaType?: string;
}

export interface FabricAudit {
  assumedFields: string[];
  riskFlags: string[];
  dataConfidence: "measured" | "partially-assumed" | "heavily-assumed";
}

export interface EpcProperty {
  certificateNumber: string;
  uprn: string;
  label: string;
  postcode: string;
  postTown: string;
  council: string;
  registrationDate: string;
  currentBand: string;
  currentScore: number;
  potentialBand: string;
  potentialScore: number;
  totalFloorAreaSqm: number | null;
  walls: string;
  roofs: string;
  floors: string;
  windows: string;
  heating: string;
  enriched: boolean;
  audit: FabricAudit;
  dataSource: "live-mhclg" | "cached-snapshot";
}

export interface HourlyWeatherPoint {
  time: string;
  tempC: number;
  rhPct: number;
  dewPointC: number;
  precipitationMm: number;
}

export interface WeatherSnapshot {
  latitude: number;
  longitude: number;
  fetchedAt: string;
  current: {
    tempC: number;
    rhPct: number;
    dewPointC: number;
    precipitationMm: number;
    windSpeedKmh: number;
    surfacePressureHpa: number;
  };
  hourly: HourlyWeatherPoint[];
  dataSource: "live-open-meteo" | "cached-fallback";
}

export interface IndoorAssumptions {
  indoorTempC: number;
  indoorRhPct: number;
}

export interface HourlySurfacePoint {
  time: string;
  outdoorTempC: number;
  surfaceTempC: number;
  surfaceRhPct: number;
  rhCritPct: number;
}

export interface VttAssessment {
  wallUValue: number;
  surfaceTempC: number;
  indoorDewPointC: number;
  surfaceRhPct: number;
  rhCritPct: number;
  vttIndex: number;
  hauntScore: number;
  mascotState: MascotState;
  physicalDrivers: string[];
  hourlyTrajectory: HourlySurfacePoint[];
}

export interface AwaabDeadlines {
  reportedAtIso: string;
  emergency24hIso: string;
  investigation10wdIso: string;
  writtenSummary3wdIso: string;
  safetyWork5wdIso: string;
  preventativeStart5wdIso: string;
  preventativeBackstop12wIso: string;
  statutoryStatusNote: string;
}

export interface Mees2030Assessment {
  currentBand: string;
  currentScore: number;
  targetScore: number;
  compliant2030: boolean;
  effectiveCapGBP: number;
  priorSpendSinceOct2025GBP: number;
  remainingCapGBP: number;
  deadlineDate: string;
  maxProposedPenaltyGBP: number;
  exemptionNote: string;
}

export interface RadarProperty {
  property: EpcProperty;
  latitude: number;
  longitude: number;
  vtt: VttAssessment;
  mees: Mees2030Assessment;
}


export interface NearbyStreamResponse {
  fetchedAt: string;
  activePostcode: PostcodeInfo | null;
  discoveredPostcodes: string[];
  properties: RadarProperty[];
  weather: WeatherSnapshot;
}
export interface RadarResponse {
  fetchedAt: string;
  postcode: PostcodeInfo;
  weather: WeatherSnapshot;
  assumptions: IndoorAssumptions;
  epcDataSource: "live-mhclg" | "cached-snapshot" | "outside-ew-scope" | "none-found";
  radiusExpansionNote?: string;
  properties: RadarProperty[];
  awaabPreview: AwaabDeadlines;
  kpis: {
    scannedCount: number;
    avgEpcScore: number | null;
    avgEpcBand: string;
    belowCPercent: number;
    criticalMouldCount: number;
    assumedFabricRatePct: number;
  };
}

export interface AutoresearchIntervention {
  id: string;
  name: string;
  costGBP: number;
  newWallUValue?: number;
  deltaRhPct?: number;
  deltaIndoorTempC?: number;
  deltaEpcScore: number;
  summary: string;
}

export interface AutoresearchIteration {
  iteration: number;
  interventionId: string;
  interventionName: string;
  proposalRationale: string;
  costGBP: number;
  cumulativeCostGBP: number;
  beforeHaunt: number;
  afterHaunt: number;
  deltaHaunt: number;
  beforeVtt: number;
  afterVtt: number;
  deltaVtt: number;
  beforeEpc: number;
  afterEpc: number;
  deltaEpc: number;
  decision: "KEEP" | "DISCARD";
  reason: string;
}

export interface AutoresearchResult {
  reasoner: "groq/qwen3.8-27b" | "deterministic-fallback";
  budgetCapGBP: number;
  baseline: {
    hauntScore: number;
    vttIndex: number;
    epcScore: number;
    wallUValue: number;
  };
  finalState: {
    hauntScore: number;
    vttIndex: number;
    epcScore: number;
    wallUValue: number;
    totalSpendGBP: number;
    compliant2030: boolean;
  };
  iterations: AutoresearchIteration[];
  keptInterventions: AutoresearchIntervention[];
}
