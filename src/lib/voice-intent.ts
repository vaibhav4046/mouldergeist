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
  z.object({ type: z.literal("scan_postcode"), postcode: z.string().min(2).max(12) }),
  z.object({ type: z.literal("set_temp"), tempC: z.number().min(12).max(22) }),
  z.object({ type: z.literal("set_rh"), rhPct: z.number().min(40).max(85) }),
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

  // Ignore pure identity/social questions so they never hijack the UI
  const isCompanionChat =
    /\b(what(?:'s| is) your name|who are you|how are you|tell me about yourself|good (?:morning|afternoon|evening)|nice to meet)\b/.test(
      lower,
    );
  if (isCompanionChat) return null;

  // 1. Full UK postcode
  const postcodeMatch = message.match(
    /\b([A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2})\b/i
  );
  if (postcodeMatch) {
    return { type: "scan_postcode", postcode: postcodeMatch[1].toUpperCase() };
  }

  // 2. City names (explicit navigation/check phrases or short standalone city requests)
  const wordCount = lower.trim().split(/\s+/).filter(Boolean).length;
  for (const [city, postcode] of Object.entries(CITY_POSTCODES)) {
    const cityRe = new RegExp(`\\b${city}\\b`, "i");
    if (
      cityRe.test(lower) &&
      (wordCount <= 4 ||
        /\b(scan|check|show|fly|jump|go to|open|look at|search|postcode|street|in)\b/.test(lower))
    ) {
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

  // 7. Tabs (require clear tab intent so phrases like "that's right" or "why are you called..." never hijack)
  if (/\btriage\b|priority list/.test(lower)) return { type: "open_tab", tab: "triage" };
  if (
    /\b(open|show|explain)\s+(?:me\s+)?(?:the\s+)?(?:physics|why)\b|\bwhy mould\b|\bphysics tab\b/.test(
      lower,
    )
  ) {
    return { type: "open_tab", tab: "physics" };
  }
  if (/\b(open|show|run)\s+(?:me\s+)?(?:the\s+)?(?:fix|plan|upgrade)\b|\bfix[- ]it plan\b/.test(lower)) {
    return { type: "open_tab", tab: "autoresearch" };
  }
  if (/\b(open|show)\s+(?:me\s+)?(?:my\s+|the\s+)?(?:rights|letter|legal|grants)\b|\bawaab\b|\bnotice letter\b/.test(lower)) {
    return { type: "open_tab", tab: "legal" };
  }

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

export function buildActionReply(action: VoiceAction | null, userMessage = ""): string {
  if (!action) {
    const lower = userMessage.toLowerCase();
    if (/your name|who are you|about yourself/.test(lower)) {
      return "I'm the Archivist, stitched together in the spirit of Mary Shelley's 1818 workshop from nine British public ledgers. Think of me as your lantern-bearing companion for cold walls and damp rooms.";
    }
    if (/how are you|you doing|you okay/.test(lower)) {
      return "My brass barometer is ticking merrily and my stitches are holding firm, thank you for asking. How is your home feeling tonight?";
    }
    if (/^(hi|hello|hey|good morning|good afternoon|good evening|namaste|hola|bonjour|salam)\b/.test(lower.trim())) {
      return "Good evening, friend. The Archivist is here at your side, stitched together to help with cold walls, damp corners, or simply a quiet word. What shall we look at?";
    }
    if (/\b(thanks|thank you|cheers|shukriya|gracias|merci)\b/.test(lower)) {
      return "Always my pleasure, companion. Whenever the damp creeps near a cold wall, I'll keep the lantern lit for you.";
    }
    return "I'm right here beside you. Speak in any language, ask about cold walls or damp corners, or name any UK postcode and we'll fly there together.";
  }
  switch (action.type) {
    case "scan_postcode":
      return `Sweeping our lantern over to ${action.postcode} on the satellite atlas now.`;
    case "set_temp":
      return `Turning the hearth down to ${action.tempC} degrees. Watch how those cold masonry corners respond right before our eyes.`;
    case "set_rh":
      return `Setting indoor air moisture to ${action.rhPct} percent across every roof on the street.`;
    case "set_role":
      return `Shifting our ledger to ${action.role === "tenant" ? "Renter" : action.role === "landlord" ? "Landlord" : "Council"} perspective.`;
    case "open_tab":
      return action.tab === "triage"
        ? "Opening the Council street priority triage ledger for you."
        : action.tab === "physics"
          ? "Opening the wall physics plate so we can see how cold that corner runs."
          : action.tab === "legal"
            ? "Opening your nation's housing rights, grants, and printable inspection letter."
            : "Opening the Fix-It Plan to compare the most sensible damp upgrades.";
    case "run_fix_plan":
      return "Firing up the workshop ratchet to find the kindest damp upgrades under your budget cap.";
    case "switch_view":
      return "Adjusting the atlas camera tilt for you now.";
    case "roam_next_street":
      return "Drifting down to the next street block and stitching neighbouring roofs into our atlas.";
    case "start_tutorial":
      return "Lighting the lantern for our quick four-step walkthrough.";
  }
}
