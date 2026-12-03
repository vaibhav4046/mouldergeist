# Requirements: haunted map

> **Status: Superseded early seed draft.** Authoritative shipped specification lives in `.kiro/specs/mouldergeist/`, `.kiro/specs/first-place-hardening/`, and `.kiro/specs/championship-50-of-50/`.

## Introduction

The main screen: a dark, interactive map of the UK, a search box, and a panel where Dewey shows the result for a chosen place.

## Requirement 1 - Weather data

1. WHEN a place is selected THE SYSTEM SHALL request hourly outdoor temperature and relative humidity for the last ten heating seasons (October to March) for that location.
2. THE SYSTEM SHALL cache responses on the server keyed by rounded coordinates so that repeat requests make no upstream call.
3. IF the weather provider fails THEN THE SYSTEM SHALL load a bundled demo place and say so on screen.
4. WHERE weather-derived output is shown THE SYSTEM SHALL show the provider attribution link.

## Requirement 2 - Map

1. THE SYSTEM SHALL show a map of the UK that can be panned and zoomed by mouse, touch and keyboard.
2. THE SYSTEM SHALL colour each English local authority by its modelled damp rate and show a legend with the dataset name, year and licence.
3. THE SYSTEM SHALL state that the damp layer covers England only.
4. THE SYSTEM SHALL NOT use colour alone to convey the damp rate; hovering or focusing an area SHALL show the figure as text.
5. IF WebGL is unavailable THEN THE SYSTEM SHALL offer a list of places instead of the map.

## Requirement 3 - Search

1. WHEN a valid UK postcode is entered THE SYSTEM SHALL move the map to it and open the home panel.
2. IF the postcode is invalid THEN THE SYSTEM SHALL say so in text next to the field and keep focus in the field.
3. THE SYSTEM SHALL NOT store or log the postcode on the server.

## Requirement 4 - Home panel

1. WHEN results are ready THE SYSTEM SHALL show Dewey in the state matching the peak mould index band.
2. THE SYSTEM SHALL expose each Dewey state's text equivalent to assistive technology and announce state changes politely.
3. THE SYSTEM SHALL show the cause split as a labelled bar with percentages and a link to the method.
4. THE SYSTEM SHALL show the banner text from `legal-tone.md`.
5. THE SYSTEM SHALL show the building profile and scenario in use, each editable.
6. WHERE the place is outside England and Wales THE SYSTEM SHALL explain that building data is unavailable and use a manual profile.

## Requirement 5 - What-if controls

1. WHEN a slider changes THE SYSTEM SHALL re-run the engine and update Dewey and the figures within 200 ms.
2. THE SYSTEM SHALL label each control with who can usually act on it: "you" or "your landlord".
3. THE SYSTEM SHALL offer a reset to the original assumptions.

## Requirement 6 - Séance (should)

1. WHEN Séance is started THE SYSTEM SHALL replay the worst winter in about 20 seconds with pause and scrub controls.
2. WHILE reduced motion is requested THE SYSTEM SHALL show a static step chart instead.

## Requirement 7 - EPC pre-fill (should)

1. WHEN a postcode in England or Wales is searched THE SYSTEM SHALL request building traits through a server route that holds the key.
2. THE SYSTEM SHALL render building traits only and SHALL NOT render full addresses.
3. IF no certificate is found THEN THE SYSTEM SHALL fall back to the manual profile picker.

## GTA Open-World Roaming & Live Nearby Postcode Chunk Streaming

### REQ-NPC-1: Reverse-geocode postcode discovery
Given GPS coordinates, the backend discovers up to 6 nearby UK postcodes within 400 m using Postcodes.io bulk lookup and returns the closest as `activePostcode`.

### REQ-NPC-2: Scotland / NI boundary honesty
When `activePostcode.isEnglandOrWales` is false, `properties` MUST be empty and `discoveredPostcodes` MUST be empty. No fabricated or placeholder EPC records are returned.

### REQ-NPC-3: Graceful fallback
When Postcodes.io returns no results (empty area, sea, restricted zone), the endpoint returns `activePostcode: null`, `properties: []`, and live weather for the coordinates.

### REQ-NPC-4: Exclusion filter
Clients may pass `exclude=PC1+1AA,PC2+2BB` to suppress already-rendered postcodes from the response.

### REQ-NPC-5: Adjacent postcode enrichment on initial radar load
For England & Wales postcodes, `/api/radar` also fetches EPCs for up to 2 adjacent postcodes to open the 3D skyline with multi-block coverage. Total `properties` is capped at 24.
