import { z } from "zod";

export type VoiceAction =
  | { type: "scan_postcode"; postcode: string }
  | { type: "set_temp"; tempC: number }
  | { type: "set_rh"; rhPct: number }
  | { type: "set_role"; role: "tenant" | "landlord" | "council" }
  | { type: "open_tab"; tab: "physics" | "autoresearch" | "legal" | "triage" }
  | { type: "run_fix_plan" }
  | { type: "switch_view"; view: "three" | "geo" }
  | { type: "roam_next_street" }
  | { type: "start_tutorial" };

export const VoiceActionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("scan_postcode"), postcode: z.string() }),
  z.object({ type: z.literal("set_temp"), tempC: z.number() }),
  z.object({ type: z.literal("set_rh"), rhPct: z.number() }),
  z.object({
    type: z.literal("set_role"),
    role: z.enum(["tenant", "landlord", "council"]),
  }),
  z.object({
    type: z.literal("open_tab"),
    tab: z.enum(["physics", "autoresearch", "legal", "triage"]),
  }),
  z.object({ type: z.literal("run_fix_plan") }),
  z.object({
    type: z.literal("switch_view"),
    view: z.enum(["three", "geo"]),
  }),
  z.object({ type: z.literal("roam_next_street") }),
  z.object({ type: z.literal("start_tutorial") }),
]);

const CITY_POSTCODES: Record<string, string> = {
  liverpool: "L15 3JA",
  manchester: "M14 6PR",
  leeds: "LS6 1AB",
  london: "E1 4AA",
  bristol: "BS2 8XJ",
  cardiff: "CF24 4AJ",
  edinburgh: "EH1 1YZ",
};

export function parseDeterministicIntent(message: string): VoiceAction | null {
  const lower = message.toLowerCase();

  // 1. Full UK postcode
  const postcodeMatch = message.match(
    /\b([A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2})\b/i
  );
  if (postcodeMatch) {
    return { type: "scan_postcode", postcode: postcodeMatch[1].toUpperCase() };
  }

  // 2. City names
  for (const [city, postcode] of Object.entries(CITY_POSTCODES)) {
    if (lower.includes(city)) {
      return { type: "scan_postcode", postcode };
    }
  }

  // 3. Temperature
  const tempMatch =
    lower.match(
      /(?:drop temp|turn heating down|(?:set |change )?temp(?:erature)?\s+(?:to\s+)?|to\s+)(\d+)\s*deg/
    ) ??
    lower.match(/(\d+)\s*deg/) ??
    lower.match(/(?:drop temp to|turn heating down to|temp(?:erature)? to)\s+(\d+)/);
  if (tempMatch) {
    const raw = parseInt(tempMatch[1], 10);
    return { type: "set_temp", tempC: Math.min(22, Math.max(12, raw)) };
  }
  const degMatch = lower.match(/\b(\d+)\s+degrees?\b/);
  if (
    degMatch &&
    (lower.includes("degree") ||
      lower.includes("temp") ||
      lower.includes("heating"))
  ) {
    const raw = parseInt(degMatch[1], 10);
    return { type: "set_temp", tempC: Math.min(22, Math.max(12, raw)) };
  }

  // 4. Humidity
  const rhMatch =
    lower.match(/(\d+)\s*%\s*hum/) ?? lower.match(/hum(?:idity)?\s+(?:to\s+)?(\d+)/);
  if (rhMatch) {
    const raw = parseInt(rhMatch[1], 10);
    return { type: "set_rh", rhPct: Math.min(85, Math.max(40, raw)) };
  }

  // 5. Roles
  if (/\b(renter|tenant|household)\b/.test(lower)) return { type: "set_role", role: "tenant" };
  if (/\b(landlord|owner)\b/.test(lower)) return { type: "set_role", role: "landlord" };
  if (/\b(council|inspector|government)\b/.test(lower))
    return { type: "set_role", role: "council" };

  // 6. Fix plan
  if (/build fix plan|cheapest upgrade|fix mould/.test(lower))
    return { type: "run_fix_plan" };

  // 7. Tabs
  if (/\btriage\b|priority list/.test(lower)) return { type: "open_tab", tab: "triage" };
  if (/\bwhy\b|\bphysics\b/.test(lower)) return { type: "open_tab", tab: "physics" };
  if (/\bfix\b|\bplan\b|\bupgrade\b/.test(lower))
    return { type: "open_tab", tab: "autoresearch" };
  if (/\brights?\b|\bletter\b|\blegal\b|\bgrants?\b/.test(lower))
    return { type: "open_tab", tab: "legal" };

  // 8. View switching
  if (/geo map|satellite/.test(lower)) return { type: "switch_view", view: "geo" };
  if (/3d street|3d/.test(lower)) return { type: "switch_view", view: "three" };

  // 9. Roam
  if (/next street|explore|walk north|\broam\b/.test(lower))
    return { type: "roam_next_street" };

  // 10. Tutorial
  if (/\btour\b|\btutorial\b|help me start/.test(lower))
    return { type: "start_tutorial" };

  return null;
}

export function buildActionReply(action: VoiceAction | null): string {
  if (!action) {
    return "Ask me to jump to any UK city or postcode, lower the heating, build a fix-it plan, or start the guided tour.";
  }
  switch (action.type) {
    case "scan_postcode":
      return `Flying over to ${action.postcode} on the real satellite map now.`;
    case "set_temp":
      return `Setting indoor warmth to ${action.tempC}°C. Watch how cold external walls react in real time.`;
    case "set_rh":
      return `Updating indoor humidity to ${action.rhPct}% across every house on the street.`;
    case "set_role":
      return `Switched view to ${action.role === "tenant" ? "Renter" : action.role === "landlord" ? "Landlord" : "Council"} mode.`;
    case "open_tab":
      return action.tab === "triage"
        ? "Opening the Council street priority triage list."
        : action.tab === "physics"
          ? "Opening the plain-English breakdown of why mould forms on this home."
          : action.tab === "legal"
            ? "Opening your statutory timeline, grants, and printable letter."
            : "Opening the Fix-It Plan to compare the cheapest damp upgrades.";
    case "run_fix_plan":
      return "Running the Fix-It planner to find the most affordable upgrades under your cap.";
    case "switch_view":
      return "Keeping the live UK satellite map active. Use 3D Terrain or Gothic Dusk in the top bar.";
    case "roam_next_street":
      return "Drifting down to the next street block and streaming neighbouring EPC homes.";
    case "start_tutorial":
      return "Starting the quick 4-step walkthrough. I will guide you step by step.";
  }
}
