# Community property map

The shared InventoryDetail map uses home-shaped listing pins and screen-space numbered groups for nearby/shared locations. Groups retain every listing and open an address list (five per page); individual homes open their details, including the listing callback. Group positions remain on an actual member location, never invented offset lot positions. Zoom separates nearby addresses while exact duplicates stay grouped. Coordinates and cached source items are not mutated.

Properties use valid supplied coordinates, then Google address lookup biased around the community, without the former Edmonton-only locality restriction. Chérot uses St. Albert; Cambrian uses Sherwood Park. Supplied community-centre coordinates are re-geocoded rather than accepted as exact lots. At most three lookups run concurrently, with progressive results. Precisely matched rooftop/interpolated addresses and approximate route/area results are differentiated. Unresolved construction addresses use a labelled approximate community location; unknown future lots are never fabricated. Invalid/distant results are rejected. The v4 cache separates prior ambiguous results, retains address matches for 30 days, and rechecks approximate matches after 15 minutes. Storage failure does not prevent display.

Boundary lookup retains City of Edmonton's official neighbourhood geometry. Starling South additionally checks Starling; Woodhaven checks Edgemont, explicitly labelling these as parent neighbourhoods. Other communities (including Chérot and Cambrian) can use Google's returned local viewport as a lighter, explicitly approximate area extent, not an exact or surveyed neighbourhood outline. Wrong/distant or excessively large extents are rejected. If neither source resolves, show boundary unavailable. Exact missing subdivision polygons still require verified municipal/developer geometry; do not describe viewport rectangles as official boundaries. Source descriptions remain visible beneath the map. No unverified polygon coordinates are bundled.

Nearby places use the existing Places API (New): schools, restaurants, shopping malls, hospitals, and recreation facilities (community centres/sports complexes/swimming pools). Category-colored pictograms match the interactive legend and markers; hospital crosses and home icons avoid the H/P ambiguity. Search returns up to 20 nearest results per category within the displayed radius, not an exhaustive directory. Category failures are visible rather than silently counted as zero; other successful categories remain usable. Places deduplicate by ID. The map opens focused on homes/area, with separate reset and fit-nearby controls; amenity results do not repeatedly reset a user's viewport.

The main header's Communities dropdown lists alphabetically scoped inventory communities and links to `/inventory?community=...&view=tiles`, on desktop and mobile. Ordinary clicks use existing SPA navigation, and modified clicks retain normal link behavior.

Validation uses pure map grouping/location tests plus mocked Google Maps/Places browser fixtures and the real App dropdown flow. The managed environment only allows package/GitHub network destinations; live municipal/Google responses were not fetched or verified, and no API key was read or printed. Runtime availability depends on the configured Maps and Places APIs.

## Amenities within the outline

Community maps classify amenity coordinates against the loaded Polygon/MultiPolygon, including polygon holes and separate islands. All returned saved points inside the outline are shown before any outside results; nearby outside points are visible by default, can be toggled off, and are limited to the nearest 20 per category. The legend reports inside and nearby counts separately. Parent-neighbourhood and approximate outlines use the label Inside shown area rather than claiming an exact subdivision boundary. Coordinates never move to make an amenity appear inside.

Saved-place reads no longer discard points after the nearest 50 in each category. They return the catalogue community's cached points within the requested radius, with an overall 5,000-point response safety limit and a truncation flag. This prevents closer outside points from hiding known inside amenities. The existing Google Places fallback remains limited by its provider result count and coverage is not exhaustive.

The initial/reset viewport fits the community outline alone (or property locations when no outline exists), with tight padding. Nearby places and outlying property coordinates do not widen that initial view. Fit nearby places explicitly reveals the nearby layer and fits the displayed amenities. Native wheel zoom and pointer dragging are enabled without requiring a modifier key.

## Nearby layer and navigation density

Nearby places are visible by default and use the same 8 km radius as the saved coverage table. Inside and nearby counts remain separate, every returned inside point is retained, and the outside display remains bounded to the closest 20 per category. The initial/reset viewport still fits the region; Fit nearby places reveals outlying amenities. Hiding nearby places remains available.

The header measures its intrinsic navigation/account/brand width and switches to the compact menu before controls collide. It rechecks resize, logo loading, font readiness, role/module changes and count changes. The Communities menu uses nonwrapping text and a custom chevron and sorts by listing count descending, with alphabetical ties.

Inventory and analytics Map Search share compact horizontal property tiles retaining the gallery, status, price, bed/bath/area data, favorite and property navigation. At desktop size, three fit vertically beside the map. Community tile pages default to six records in three desktop columns (two rows), with independent list and tile page-size preferences. A shared compact results toolbar replaces the separate pagination and sort rows; table sorting remains available in list view.

## Community profiles

Community profile URLs (`/inventory?community=…&view=tiles&profile=1`, and analytics equivalents), opened from the header Communities menu, include current scoped inventory metrics and recorded monthly sold medians. History uses dated Radar sales available to the current account; it is not a complete regional market history. Property showcases hide this profile so their media remain the focus. Existing list/tile/map controls and deep links remain in use, and the Communities dropdown preserves the current view and dashboard while dropping community-specific filters.

An always-visible profile map uses the existing boundary, amenity and property-pin implementation. Community photographs first try geotagged Wikimedia Commons media within 1.5 km, with author and open-licence credits, then a matching nearby Google Places neighbourhood result. Nearby Commons images are explicitly labelled as nearby. Photos are not persisted and the section stays hidden without suitable images. They never substitute property interior photographs for neighbourhood photographs.

Cherot is outside the Edmonton boundary dataset. It now queries an exact-name OpenStreetMap polygon before using the labelled Google viewport fallback; other non-Edmonton communities skip the irrelevant Edmonton query. Polygon responses must stay near the configured community location. If no polygon or viewport is provided, the map continues to explicitly report that the boundary is unavailable rather than inventing an outline.

## Buyer exploration panels

The profile includes interactive monthly median-price and sales-count charts, history-period selection, clickable price distributions, bedroom/budget shortlists, and bedroom/type/builder mix charts. The mix can fall back to recorded sold homes when there is no active or pending inventory; this is labelled explicitly. Zero recorded days on market remain valid. Metric hover/focus explanations describe source coverage and missing values.

The builder directory deduplicates homes by property ID, with current inventory taking precedence over historical snapshots. It filters model/interior collections by builder and house type, and matches model names against the existing public catalogue with builder qualification. All named interior options remain accessible, including empty-photo options. Showing catalogue designs does not assert current availability. All matching floor plans are listed as selection buttons; one photo carousel is mounted at a time and loads near the viewport.

The nearby directory lists saved OSM places within 8 km, with category counts, address/name search, straight-line distances and Google Maps directions links. All saved places matching the selected category/search are shown as compact tags, without Show more controls. Existing map filters and live fallback remain available.

Profiles are deliberately opt-in via the header's `profile=1` link; standard Inventory/Analytics community views retain their original listing screens. Embedded results have a constrained width and an inset border, and retain profile mode through layout changes. The header Admin entry is available to Agent/Admin/SuperAdmin and uses the existing role-authorized AdminPanel sections; Invite client remains in Invite Centre rather than the header.

Home search suggestions open upward when there is more room above, size their scroll area to the viewport, and are no longer clipped by the landing page container. The search input itself does not move.

## Showcase layout and shared Maps runtime

Community profiles use a continuous single-page layout: overview metrics, market insights and full history, model galleries, compact nearby-place rows, map, and embedded listings. Navigation links scroll to mounted sections. No content is gated by tabs, disclosures or Show more controls. The overview shortcut cards and their disclaimer line have been removed. Listing layouts still preserve the selected list/tile/map route view. The typography follows the property showcase's existing brand font tokens and title scale. Metric cards provide one-line hover/focus/tap feedback rather than explanatory paragraphs.

Model photo collections are grouped once per builder/model, with all interior groups supplied to the existing full-width ListingGallery. Interior tabs, thumbnail strips, photo counters and full-screen viewing are reused. Empty interior tabs retain a way back to All photos. Model heading and View model links open `/models?model=…` in a new tab. A single selected model gallery is shown, with buttons for switching floor plans. Interior tabs, counts and model links update with the selection.

Nearby places use separate category panels and compact coloured name tags. Recorded junior/senior-high assignments are separated from saved nearby schools of unknown level. School eligibility is not inferred. Each tag links to Google Maps, with its address and straight-line distance available on hover/focus. Category/search filters and further saved results remain available.

All map views and community-photo lookup now use `useGoogleMapsApi`, with one stable useJsApiLoader configuration (`marker` and `places`). Mixing prior useLoadScript library sets could replace the Maps SDK while old Map instances were still mounted, causing duplicate-SDK, setMap and geocoder failures. Google text-search photo requests use a circle LocationBias (`center` and `radius`), not an unsupported bare lat/lng. A Places 403 is still an external API/key/billing restriction; optional photo failures do not block community profiles. Reload once after updating to discard any previously duplicated scripts.

Inventory and Analytics drawing previews are imperative and coalesced to one write per animation frame. Both rectangle and polygon pointer previews avoid React updates until the user commits a vertex/shape. Analytics map-search result cards omit photo galleries entirely.

## URL and hosted-status diagnostics

Unknown paths, malformed view/empty detail parameters, invalid community/property links and unmatched model links now show Invalid URL without automatic Home redirection. Property deep links wait for inventory/analytics loading and distinguish a fetch failure from a missing listing. Valid model-to-property deep links are retained. Recovery buttons navigate only after the user chooses them.

The hosted amenity status panel no longer renders unavailable coverage as 0 communities. It distinguishes HTTP 401/403, missing routes/HTML frontend fallbacks, backend unavailability and database initialization errors, and displays the endpoint/status with a relevant resolution. Refresh errors are separate from status polling, so a later status refresh does not erase a failed action. Server status responses expose safe diagnostic codes rather than database credentials or SQL details. A status response from the current backend always contains the community catalogue even before a successful import: an empty community table with a failed status request is not evidence that OpenStreetMap returned no places.

Announcements are mounted again on Home and main application pages. They refresh every 30 seconds while visible and on focus/visibility changes; transient fetch errors retain displayed announcements. Popup IDs are tracked within a page visit to prevent refresh polling from reopening the same always-frequency popup repeatedly. The announcement drawer trigger sits below the page content at the lower-right rather than covering a banner's dismiss control.

Community metrics match the listing showcase: neutral backgrounds, small emerald icons, compact values and brief hover/tap hints. The community-only styling removes visible borders while retaining keyboard focus outlines and geographic map boundaries. Nearby categories use tight label-and-tag rows; native tooltips and accessible labels retain addresses and distances without creating horizontal overflow.

## Floor-plan selection and current listings

Builders and home types use compact bullet lists with counts and the existing click-to-filter behaviour. The introductory builder paragraph is removed. Floor-plan buttons select a single builder-qualified gallery, reset image/interior selection when switching models, and retain new-tab model links. Duplicate model names show their builder to disambiguate. A one-model result does not show redundant selection controls.

Standalone community inventory map views include the same saved-place directory below the map, including category/search filters, school names, tags, directions and counts. Their directory IDs are unique so a profile containing its own nearby section can also embed a map result view.

Community counts, discovery filters, dropdown ordering and overview-map pins include both Active and Pending homes, so pending-only communities remain visible. Active/Pending card totals stay separate. Community budget comparisons, home mix and shortlists cover both statuses, with status labels on shortlist homes; existing active-home summary medians remain unchanged.
