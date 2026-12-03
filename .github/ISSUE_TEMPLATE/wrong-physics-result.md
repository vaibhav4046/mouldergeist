---
name: Wrong physics result
about: The mould-risk engine returns a number that does not match the physics
title: "[physics] "
labels: ["physics", "engine"]
---

## Inputs

<!-- Wall description, indoor temperature and RH, outdoor temperature and RH, hourly forecast if any. Paste the exact inputs. -->

## What the engine returned

<!-- surfaceTempC, surfaceRhPct, rhCritPct, vttIndex, hauntScore. -->

## What the physics says it should be

<!-- Show the working: the ISO 13788 closed form in docs/validation.md, or the cited standard (BRE SAP 10.2, BS EN ISO 13788:2012, Hukka & Viitanen 1999). -->

## Failing check

<!-- A property from src/lib/__tests__/physics.pbt.test.ts or a case for src/lib/__tests__/validation-sweep.test.ts that captures this, if you have one. -->
