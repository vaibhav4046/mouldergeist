# The problem, with sources

Use these in the README, the video and the write-up. Open each link and confirm the figure before you quote it. Figures marked (report) came from the earlier research report and were not re-opened on 1 Dec.

## Headline facts

| Claim | Figure | Source |
|-------|--------|--------|
| Damp is common in English homes | Damp problems in 6% of all homes, about 1.4 million households | English Housing Survey 2024 to 2025: perceptions and impacts of housing quality (gov.uk, published 9 July 2026) |
| Private renters have it worst | 11% of private renters, vs 4% of owner occupiers | Same report |
| Poor energy ratings go with damp | Renters in EPC D–G homes were 73% more likely to experience damp than A–C | Citizens Advice, "Damp, cold and full of mould" |
| Students are hit hard | Damp was the most common housing problem, at 30% (report) | Save the Student, National Student Accommodation Survey 2026 |
| Tenants get blamed | Guidance tells social landlords that damp and mould should not be dismissed as a tenant's "lifestyle choice" | Shelter England professional resources, summarising government guidance |
| Regulator view | "Spotlight on: Damp and Mould – It's not lifestyle", October 2021 (report) | Housing Ombudsman |
| The stakes | Awaab's Law followed the death of two-year-old Awaab Ishak, caused by long-term exposure to mould | Council and government pages on Awaab's Law |
| The law is moving | Consultation on extending Awaab's Law to private renting closes 18 Dec 2026 (report) | MHCLG consultation page |

## The gap in one paragraph

Mould is invisible at a summer viewing and undeniable by January. When it appears, the renter says "the flat is damp" and the landlord says "you dry clothes indoors". Neither has numbers. Sensor platforms exist, but landlords buy them and hold the data. EPC look-ups exist, but they give a label, not a cause. Nobody hands the renter an hour-by-hour physical explanation they can print.

## Data sources the app uses

| Data | Provider | Licence note | Coverage |
|------|----------|--------------|----------|
| Hourly temperature and relative humidity, historical | Open-Meteo Historical Weather API | CC BY 4.0; show the attribution link wherever data is displayed. Free tier is non-commercial, under 10,000 calls a day | Worldwide |
| Energy Performance Certificates | MHCLG EPC open data (API, registration required) | Address-level data is under a copyright notice that limits use. Read it. Show building traits, not addresses | England and Wales |
| Modelled damp rate by local authority | English Housing Survey: local authority housing stock condition modelling, 2024 (published 25 June 2026) | Open Government Licence v3.0. "Official statistics in development" | England |
| Local authority boundaries | ONS Open Geography Portal | OGL; confirm the exact attribution text | UK |
| Mould growth model | VTT model, Hukka & Viitanen (1999), "A mathematical model of mould growth on wooden material" | Cite the paper. If you reuse the `Oversites-io/vtt-mould-model` port, check its licence in the repo and disclose it | N/A |
| Moisture classes | BS 5250 and ISO 13788 internal humidity classes | Standards are paid documents. Cite them; do not reproduce tables. Use published secondary summaries for the numbers and cite those | N/A |

## Honest limits to state in the product

- The model was fitted on timber. On plaster and paint it is an indicator, not a prediction.
- Without a sensor, indoor conditions are assumed from scenarios. The app shows the assumption next to every result.
- The local authority damp layer is a modelled estimate for England only.
- An EPC can be up to ten years old and may be wrong.
