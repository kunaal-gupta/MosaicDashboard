# Similar property recommendations

`GET /api/inventory/:propertyId/similar` returns up to nine ranked matches. It uses the same visible, owned Radar inventory and latest-transaction ordering as inventory listings, and only recommends rows whose latest status is Active. The viewed property is excluded. Hidden and external properties are not recommendation sources or valid targets. No inventory data is changed and no photo blobs are loaded by the ranking query.

Weights total 100 points:

| Criterion | Points |
| --- | ---: |
| Community / location | 20 |
| Building type, style and property class | 20 (10 / 7 / 3) |
| Current listing price | 20 |
| Beds / baths | 15 (8 / 7) |
| Living area | 10 |
| Garage capacity / attachment | 10 (6 / 4) |
| Builder | 5 |

Exact matches receive full credit. Community aliases use the existing community resolver; nearby communities receive distance-based partial credit using the shared Radar map coordinates. Type/style and garage aliases normalize common equivalents. Price and area comparisons decrease linearly to zero at 40% variation from the viewed home. Bedroom similarity decreases to zero at a 2.5-bedroom difference and bathroom similarity at a two-bathroom difference. Garage capacity allows partial credit for one-space variation, with separate attachment comparison. Builder names recognize Rohit and Happy Planet Homes variants.

An attribute missing on the viewed home is excluded, and weights are normalized across its known attributes. Available type/style and bed/bath subfields retain their full category weight. A missing candidate attribute receives neutral half credit instead of zero or a fabricated match. With no comparable target attributes the neutral score is 50. Ranking uses unrounded precision before evidence coverage and stable property ID; the public API score is rounded to 0–100. This prevents a rounded near-match from preceding a true exact match. Results are the closest available active inventory, not a guarantee that nine highly comparable homes exist.

Both listing showcase implementations mount the shared carousel after the address row. It shows three tiles on desktop, two on tablet and one on mobile, advances every five seconds, pauses on hover/focus or hidden/offscreen pages, supports manual arrows and explicit pause/play, and respects reduced-motion preferences. Cards show listing status, the available builder logo and the listing’s interior name rather than the numerical match score. Cards open existing inventory deep links. Photo lookup and optimized thumbnails reuse Radar’s exact builder/model/interior matching and existing preload queue. Missing photos/attributes, API errors, retries and empty inventory are handled within this section.

Verification includes pure scoring/weight tests, a disposable PostgreSQL route test covering latest statuses and hidden/external exclusion, and browser checks for layout, navigation, automatic sliding, pauses, reduced motion and error/empty states.
