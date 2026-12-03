// src/lib/uk-grants.ts
// Indicative, nation-gated UK public retrofit grant signposting.
// Information only: eligibility is always subject to official scheme checks.

import type { PersonaRole } from "@/lib/types";

export interface UkGrantScheme {
  id: string;
  name: string;
  nation: "England" | "Wales" | "Scotland" | "Northern Ireland" | "England & Wales";
  fundingSummary: string;
  fitLevel: "strong" | "possible";
  whyRelevant: string;
  officialUrl: string;
}

const LOW_EPC_BANDS = new Set(["D", "E", "F", "G"]);

export function assessUkGrants(params: {
  country: string;
  epcBand: string;
  imdDecile?: number;
  role: PersonaRole;
  cleanEnergyPct?: number | null;
}): UkGrantScheme[] {
  const country = params.country.trim().toLowerCase();
  const band = params.epcBand.trim().toUpperCase();
  const isLowEpc = LOW_EPC_BANDS.has(band);
  const imdPriority = typeof params.imdDecile === "number" && params.imdDecile <= 2;
  const schemes: UkGrantScheme[] = [];

  if (country === "england") {
    if (isLowEpc || imdPriority) {
      schemes.push({
        id: "warm-homes-local-grant",
        name: "Warm Homes: Local Grant (England)",
        nation: "England",
        fundingSummary: "Up to £15,000 fabric + £15,000 low-carbon heating (indicative)",
        fitLevel: isLowEpc && imdPriority ? "strong" : "possible",
        whyRelevant:
          isLowEpc && imdPriority
            ? `Postcode sits in England IMD Decile ${params.imdDecile} (eligible low-income postcode route) with EPC Band ${band}.`
            : `Indicative match for private low-income households in EPC Band ${band} homes delivered via local councils.`,
        officialUrl: "https://www.gov.uk/apply-warm-homes-local-grant",
      });
    }

    if (params.role === "council" || isLowEpc) {
      schemes.push({
        id: "warm-homes-social-housing",
        name: "Warm Homes: Social Housing Fund (Wave 3)",
        nation: "England",
        fundingSummary: "Co-funded retrofit support for social landlords (EPC D-G)",
        fitLevel: params.role === "council" && isLowEpc ? "strong" : "possible",
        whyRelevant:
          "Supports registered providers and councils upgrading cold solid-wall stock alongside Awaab's Law Phase 2.",
        officialUrl: "https://www.gov.uk/government/collections/warm-homes-social-housing-fund",
      });
    }

    schemes.push({
      id: "boiler-upgrade-scheme-eng",
      name: "Boiler Upgrade Scheme (BUS)",
      nation: "England & Wales",
      fundingSummary: "£7,500 towards an air-source or ground-source heat pump",
      fitLevel:
        typeof params.cleanEnergyPct === "number" && params.cleanEnergyPct >= 50
          ? "strong"
          : "possible",
      whyRelevant:
        typeof params.cleanEnergyPct === "number"
          ? `Regional grid is ${Math.round(params.cleanEnergyPct)}% clean power right now; pair with fabric insulation first.`
          : "Available for eligible property owners replacing fossil heating after insulation.",
      officialUrl: "https://www.gov.uk/apply-boiler-upgrade-scheme",
    });

    return schemes;
  }

  if (country === "wales") {
    schemes.push({
      id: "warm-homes-nest-wales",
      name: "Welsh Government Warm Homes Nest",
      nation: "Wales",
      fundingSummary: "Free home energy upgrades for eligible Welsh households",
      fitLevel: isLowEpc || imdPriority ? "strong" : "possible",
      whyRelevant: isLowEpc
        ? `EPC Band ${band} home in Wales; Nest offers free advice and eligible fabric/heating upgrades.`
        : "Welsh Government advice and support service for damp, draughty, or hard-to-heat homes.",
      officialUrl: "https://www.gov.wales/get-help-energy-efficiency-your-home-nest",
    });
    if (params.role === "council" || isLowEpc) {
      schemes.push({
        id: "wales-optimised-retrofit",
        name: "Welsh Government Optimised RetroFit Programme (ORP)",
        nation: "Wales",
        fundingSummary: "Whole-house fabric and decarbonisation funding for Welsh social housing",
        fitLevel: params.role === "council" && isLowEpc ? "strong" : "possible",
        whyRelevant:
          "Supports Welsh local authorities and registered social landlords upgrading cold solid-stone and brick stock.",
        officialUrl: "https://www.gov.wales/optimised-retrofit-programme",
      });
    }
    schemes.push({
      id: "boiler-upgrade-scheme-wales",
      name: "Boiler Upgrade Scheme (England & Wales)",
      nation: "England & Wales",
      fundingSummary: "£7,500 towards an air-source or ground-source heat pump",
      fitLevel:
        typeof params.cleanEnergyPct === "number" && params.cleanEnergyPct >= 50
          ? "strong"
          : "possible",
      whyRelevant:
        typeof params.cleanEnergyPct === "number"
          ? `Regional grid is ${Math.round(params.cleanEnergyPct)}% clean power right now; applies in Wales alongside England.`
          : "Applies in Wales as well as England for eligible owners switching from fossil heating.",
      officialUrl: "https://www.gov.uk/apply-boiler-upgrade-scheme",
    });
    return schemes;
  }

  if (country === "scotland") {
    schemes.push({
      id: "home-energy-scotland",
      name: "Home Energy Scotland Grant and Loan",
      nation: "Scotland",
      fundingSummary: "Grants up to £7,500 (+£1,500 rural uplift) plus interest-free loan",
      fitLevel: "strong",
      whyRelevant:
        "Scottish Government retrofit funding programme covering heat pumps, solid-wall insulation, and ventilation.",
      officialUrl: "https://www.homeenergyscotland.org/home-energy-scotland-grant-loan",
    });
    return schemes;
  }

  if (country === "northern ireland") {
    schemes.push({
      id: "ni-affordable-warmth",
      name: "Northern Ireland Energy Efficiency Support (NI Direct)",
      nation: "Northern Ireland",
      fundingSummary: "Means-tested insulation and heating support via NIHE / councils",
      fitLevel: "possible",
      whyRelevant: "Northern Ireland maintains separate housing efficiency programmes administered locally.",
      officialUrl: "https://www.nidirect.gov.uk/articles/energy-efficiency-grants-and-schemes",
    });
  }

  return schemes;
}
