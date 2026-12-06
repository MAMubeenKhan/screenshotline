---
title: Closed a billing bypass on /take
description: A demo flag read from the caller's own query string let anyone render without a key, a quota or metering. It was fixed the day it was found, and the free tier gained three layers of abuse limits.
date: 2026-09-11T13:00:00Z
---

`/take?url=...&demo=true` rendered with no key, no quota check and no metering,
because the handler read the demo flag from the caller's query string rather
than from the route. It was publicly reachable.

Fixed by reading the flag only from the route's own forced options. A
privileged mode that can be requested is a parameter, not a mode.

The same change added the free-tier limits: three signups per IP per day, 30
free renders per target domain per minute, and a global budget of rendering
time shared by all free and demo traffic. The smoke suite runs with billing
off, which is why no test caught this, so a separate suite now boots with
billing on.
