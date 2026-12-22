import { pool } from '../db.js';
import { getInventorySectionFilters, InventorySection } from './inventoryQueryFilters.js';

export const buildInventoryQuery = (section?: InventorySection) => {
  const { sectionFilter, recencyFilter } = getInventorySectionFilters(section);

  return `
    SELECT
      p.property_id                 AS "id",

      p.property_builder            AS "propertyBuilder",
      p.property_class              AS "propertyClass",
      p.building_type               AS "buildingType",
      p.model                       AS "model",
      p.listing_notes               AS "listingNotes",
      p.property_style              AS "propertyStyle",

      p.community                   AS "community",
      p.address                     AS "address",
      p.block_lot                   AS "blockLot",
      p.legal_plan                  AS "legalPlan",

      p.year_built                  AS "yearBuilt",
      p.beds                        AS "beds",
      p.baths                       AS "baths",
      p.size                        AS "size",
      p.floors                      AS "floors",
      p.den_level                   AS "denLevel",
      p.zero_lot_line               AS "zeroLotLine",

      p.basement                    AS "basement",
      p.basement_dev                AS "basementDevelopment",
      p.separate_entrance           AS "separateEntrance",

      p.garage_type                 AS "garageType",
      p.landscaped                  AS "landscaped",

      p.occupancy                   AS "occupancy",
      p.condo_fees                  AS "condoFees",
      p.c_dom                       AS "cDom",
      COALESCE(NULLIF(TRIM(p.possession), ''), NULLIF(TRIM(p.possession_buildbase), '')) AS "possession",
      COALESCE(
        schools.jr_high_school,
        p.jr_high_school
      )                             AS "jrHighSchool",
      COALESCE(
        schools.sr_high_school,
        p.sr_high_school
      )                             AS "srHighSchool",
      p.flooring                    AS "flooring",
      p.interiors                   AS "interiors",
      p.appliances_included         AS "appliancesIncluded",
      COALESCE(
        p.floor_plan_url,
        md.floor_plan_pdf_path,
        md.floor_plan_url
      )                             AS "floorPlanUrl",
      md.tour_3d_url                AS "tour3dUrl",
      COALESCE(md.photo_paths, '[]'::jsonb) AS "floorPlanPhotos",
      p.added_date                  AS "addedDate",
      p.is_our_inventory            AS "isOurInventory",

      t.dom                         AS "dom",
      t.status                      AS "status",
      t.list_price                  AS "listPrice",
      t.previous_list_price         AS "previousListPrice",
      (
        SELECT COALESCE(
          json_agg(
            json_build_object(
              'price', history.list_price,
              'date', history.updated_on,
              'status', history.status
            ) ORDER BY history.updated_on ASC, history.transaction_id ASC
          ),
          '[]'::json
        )
        FROM transactions history
        WHERE history.property_id = p.property_id
          AND history.list_price IS NOT NULL
          AND history.list_price > 0
      )                             AS "priceHistory",
      t.sold_price                  AS "soldPrice",
      t.updated_on                  AS "lastTransactionUpdate",
      t.sold_date                   AS "soldDate"

    FROM properties p
    JOIN LATERAL (
      SELECT
        latest.status,
        latest.dom,
        latest.list_price,
        (
          SELECT previous.list_price
          FROM transactions previous
          WHERE previous.property_id = latest.property_id
            AND previous.transaction_id <> latest.transaction_id
            AND previous.list_price IS NOT NULL
          ORDER BY previous.updated_on ASC, previous.transaction_id ASC
          LIMIT 1
        ) AS previous_list_price,
        latest.sold_price,
        latest.sold_date,
        latest.updated_on
      FROM transactions latest
      WHERE latest.property_id = p.property_id
      ORDER BY latest.updated_on DESC, latest.transaction_id DESC
      LIMIT 1
    ) t ON true
    LEFT JOIN LATERAL (
      SELECT
        string_agg(school_name, ', ' ORDER BY school_name) FILTER (WHERE school_type = 'jr_high') AS jr_high_school,
        string_agg(school_name, ', ' ORDER BY school_name) FILTER (WHERE school_type = 'sr_high') AS sr_high_school
      FROM community_schools
      WHERE LOWER(TRIM(community)) = LOWER(TRIM(p.community))
    ) schools ON true
    LEFT JOIN floor_plans md
      ON LOWER(TRIM(p.model)) = LOWER(TRIM(md.model_type))

    WHERE
      p.is_hidden IS NOT TRUE
      ${recencyFilter}
      ${sectionFilter}
  `;
};

export const fetchActiveInventory = async (
  section?: InventorySection
) => {
  const { rows } = await pool.query(buildInventoryQuery(section));

  return rows;
};
