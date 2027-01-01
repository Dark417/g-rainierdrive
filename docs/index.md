# Docs Index

> Design and planning docs only. Generated output (play-test reports, evaluator verdicts, F9 reports) lives in `reports/` and `debug/`, never here. Not auto-loaded: read this index first, then only the docs the task touches.
> Precedence on conflict: Requirements, then Design Doc, then Roadmap (phase numbering), then Tasks.

## Docs

| Doc | Read when |
|---|---|
| [Requirements](Requirements.md) | Deciding what the player sees and does: functional requirements F1 to F12, non-functional requirements, out of scope, open assumptions |
| [Roadmap](Roadmap.md) | Planning or starting a phase: high-level tasks per phase P0 to P12 (13 phases): all of WA + OR drivable by P9, then polish, on foot, paraglider; where it differs from the Design Doc |
| [Design Doc](Design%20Doc.md) | Before any code work: directory rules, engine / game split, module contracts (section 4), frame rate, cars, scenery (open data; Google optional), feedback loop with the playtester agent, AI workflow |
| [Tasks](Tasks.md) | Building P0 or P1: one task per commit, shared data shapes. Section 2 (P0, done) and section 3 (P1) follow Design Doc v2; sections 0, 1.2 and 1.3 are still v1 and lose to section 3 on conflict |
| [Project Study](project-study.md) | Setting up the autonomous loop, tests, or writing the GDD / feel spec: research findings specific to this game |
| [Developer Guide](Developer%20Guide.md) | Finding your way around: directory layout, how each AI tool loads the rules, run and test commands, URL parameters |
| [Dev Loop](Dev%20Loop.md) | Starting or resuming a phase (`开工 P<n>`): the loop every agent follows: roles, steps 0 to 6, task order, stop conditions, when to ask the user |
| [Decisions](decisions.md) | Before changing something a past decision covers: one row per decision, newest on top |
| [P10 Plan (proposal)](proposals/P10%20Plan.md) | Planning P10 polish: features F1 to F5 (approved 2026-12-14), F6 soft road edges and F7 far backdrop (proposed, cards C10 to C15 open), acceptance checks, order and lanes, and the check of today's far scenery |
| [Detail Plan (proposal)](proposals/Detail%20Plan.md) | Planning the "small island" level of visual detail: light first, kit and generator, hero zones, vertical slice at the Space Needle, cards D1 to D7 (open) |
| [P11 Plan (proposal)](proposals/P11%20Plan.md) | Planning the on-foot phase: what is ready, features F1 to F4 with acceptance checks, cards W1 to W6 (open) |
| [P12 Plan (proposal)](proposals/P12%20Plan.md) | Planning the paraglider phase: computed flight times per mountain, real terrain at Rainier, features F1 to F5, cards G1 to G6 (open) |
| [P13 Plan (proposal)](proposals/P13%20Plan.md) | Planning the street detail phase (Detail Plan S2, S3): what fits on the streets by the road data, features F1 to F5 with checks, cards S1 to S8 (open) |
| [P14 Plan (proposal)](proposals/P14%20Plan.md) | After looking at the P13 pictures: more hero zones (Downtown + Pike Place, SeaTac, Paradise) or stop; features F1 to F4, cards Z0 to Z5 (approved 2026-12-29: Z0 = A, Z1 = A, Z2 = A, Z3 = B, Z4 = A, Z5 = B; tasks in `Tasks.md` section 17) |
| [P16 Plan (proposal)](proposals/P16%20Plan.md) | After P15: choosing what comes next: land the open stack, the towns on the road to Rainier, or living streets (lights, people crossing); cards N0 to N4 (open) |
