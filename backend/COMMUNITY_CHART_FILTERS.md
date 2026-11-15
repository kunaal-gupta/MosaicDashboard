# Community chart filters

Bars and donut/legend entries select multiple months, price categories, bedroom counts, floor-area bands and garages. Recorded home mix also supports home type and builder selection. Clicking an existing selection removes it. Applied filters appear above the charts, with individual remove controls and Clear all. Switching Count/% or chart tabs preserves filters; switching community resets them.

Filters apply to chart aggregates and the historical sales table only. Community summary metrics, the map and property tiles retain their unfiltered data. Values within a dimension combine with OR; different dimensions combine with AND.

`GET /api/inventory/community-market` accepts a bounded, validated `filters` JSON query parameter. SQL uses bound parameters and returns aggregate data only. Attribute selections match stored property attributes. Historical months use deduplicated recorded sales; price bands use sold prices for sale history and latest sold/list prices for current home profiles. Budget bars count priced active/pending Radar inventory. Selecting a sold month therefore may leave no matching current inventory in the budget chart.

Unfiltered dimension labels remain available with zero counts when excluded, so users can extend a selection without clearing it first. Pale month bars retain the unfiltered timeline as a selectable reference. Missing attributes remain Unspecified. No schema migration is required.

Validation: run the frontend and backend builds. Run `node --import tsx --test tests/communityChartFilters.test.ts`; set `ADMIN_NOTIFICATION_TEST_DATABASE_URL` to a dedicated disposable test database to run `tests/communityMarket.test.ts` against PostgreSQL. That test uses temporary fixture tables inside a rolled-back transaction.
