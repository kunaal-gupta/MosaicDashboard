import { pool } from '../db.js';
import { findHomeOnLot } from '../services/homeAddress.js';

export type DBProperty = {
  property_id: string;
  community: string;
  address: string;
  property_builder: string | null;
  year_built: number | null;
  property_class: string | null;
  building_type: string | null;
  property_style: string | null;
  model: string | null;
  block_lot: string | null;
  legal_plan: string;
  occupancy: string | null;
  condo_fees: number | null;
  c_dom: number | null;
  dom: number | null;
  flooring: string | null;
  interiors: string | null;
  appliances_included: boolean | null;
  jr_high_school: string | null;
  sr_high_school: string | null;
  garage_type: string | null;
  beds: number | null;
  baths: number | null;
  size: number | null;
  floors: number | null;
  basement: string | null;
  basement_dev: string | null;
  separate_entrance: boolean | null;
  possession: string | null;
  possession_buildbase?: string | null;
  landscaped: string | null;
  den_level: string | null;
  zero_lot_line: boolean | null;
  floor_plan_url: string | null;
  added_date?: string | null;
  is_our_inventory: boolean | null;
  listing_notes?: string | null;
};

export const PropertyRepo = {
  async getAllWithLastTransaction(includeHidden = false) {
    const { rows } = await pool.query(`
      SELECT
        p.property_id AS "id",
        p.community AS "community",
        p.address AS "address",
        p.property_builder AS "propertyBuilder",
        p.year_built AS "yearBuilt",
        p.property_class AS "propertyClass",
        p.building_type AS "buildingType",
        p.property_style AS "propertyStyle",
        p.model AS "model",
        p.block_lot AS "blockLot",
        p.legal_plan AS "legalPlan",
        p.occupancy AS "occupancy",
        p.condo_fees AS "condoFees",
        p.c_dom AS "cDom",
        p.dom AS "dom",
        p.flooring AS "flooring",
        p.interiors AS "interiors",
        p.appliances_included AS "appliancesIncluded",
        COALESCE(schools.jr_high_school, p.jr_high_school) AS "jrHighSchool",
        COALESCE(schools.sr_high_school, p.sr_high_school) AS "srHighSchool",
        p.garage_type AS "garageType",
        p.beds AS "beds",
        p.baths AS "baths",
        p.size AS "size",
        p.floors AS "floors",
        p.basement AS "basement",
        p.basement_dev AS "basementDevelopment",
        p.separate_entrance AS "separateEntrance",
        p.possession AS "possession",
        p.possession_buildbase AS "possessionBuildbase",
        p.landscaped AS "landscaped",
        p.den_level AS "denLevel",
        p.zero_lot_line AS "zeroLotLine",
        p.floor_plan_url AS "floorPlanUrl",
        p.added_date AS "addedDate",
        p.is_our_inventory AS "isOurInventory",
        p.listing_notes AS "listingNotes",
        p.is_hidden AS "isHidden",
        t.transaction_id AS "lastTransactionId",
        t.status AS "lastTransactionStatus",
        t.updated_on AS "lastTransactionUpdate",
        t.list_price AS "listPrice",
        t.previous_list_price AS "previousListPrice",
        t.sold_price AS "soldPrice",
        t.sold_date AS "soldDate"
      FROM properties p
      LEFT JOIN LATERAL (
        SELECT
          latest.transaction_id,
          latest.status,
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
      WHERE (${includeHidden} OR p.is_hidden IS NOT TRUE)
      ORDER BY p.added_date DESC NULLS LAST, p.property_id ASC;
    `);

    return rows;
  },

  async getById(id: string) {
    const { rows } = await pool.query(
      `
        SELECT
          property_id,
          community,
          address,
          property_builder,
          year_built,
          property_class,
          building_type,
          property_style,
          model,
          block_lot,
          legal_plan,
          occupancy,
          condo_fees,
          c_dom,
          dom,
          flooring,
          interiors,
          appliances_included,
          jr_high_school,
          sr_high_school,
          garage_type,
          beds,
          baths,
          size,
          floors,
          basement,
          basement_dev,
          separate_entrance,
          possession,
          possession_buildbase,
          landscaped,
          den_level,
          zero_lot_line,
          floor_plan_url,
          added_date,
          is_our_inventory,
          listing_notes
        FROM properties
        WHERE property_id = $1;
      `,
      [id]
    );
    return rows[0] ?? null;
  },

  async getByIdentity(
    community: string,
    blockLot: string,
    legalPlan: string | null | undefined,
    isOurInventory: boolean,
    address: string,
    excludeId: string | null = null
  ) {
    const { rows } = await pool.query(
      `
        SELECT property_id, address
        FROM properties
        WHERE property_id IS DISTINCT FROM $5::uuid
          AND LOWER(TRIM(community)) = LOWER(TRIM($1))
          AND LOWER(TRIM(block_lot)) = LOWER(TRIM($2))
          AND (
            ($4::boolean IS TRUE AND is_our_inventory IS TRUE)
            OR ($4::boolean IS FALSE AND is_our_inventory IS NOT TRUE)
          )
          AND (
            $4::boolean IS TRUE
            OR LOWER(TRIM(COALESCE(legal_plan, ''))) = LOWER(TRIM(COALESCE($3, '')))
          );
      `,
      [community, blockLot, legalPlan ?? '', isOurInventory, excludeId]
    );
    // Different inventory homes can share a lot, so the address has to match too.
    return (isOurInventory ? rows.find(home => findHomeOnLot([home], address)) : rows[0]) ?? null;
  },

  async getWithLastTransaction(id: string) {
    const { rows } = await pool.query(
      `
      SELECT
        p.property_id AS "id",
        p.community AS "community",
        p.address AS "address",
        p.property_builder AS "propertyBuilder",
        p.year_built AS "yearBuilt",
        p.property_class AS "propertyClass",
        p.building_type AS "buildingType",
        p.property_style AS "propertyStyle",
        p.model AS "model",
        p.block_lot AS "blockLot",
        p.legal_plan AS "legalPlan",
        p.occupancy AS "occupancy",
        p.condo_fees AS "condoFees",
        p.c_dom AS "cDom",
        p.dom AS "dom",
        p.flooring AS "flooring",
        p.interiors AS "interiors",
        p.appliances_included AS "appliancesIncluded",
        COALESCE(schools.jr_high_school, p.jr_high_school) AS "jrHighSchool",
        COALESCE(schools.sr_high_school, p.sr_high_school) AS "srHighSchool",
        p.garage_type AS "garageType",
        p.beds AS "beds",
        p.baths AS "baths",
        p.size AS "size",
        p.floors AS "floors",
        p.basement AS "basement",
        p.basement_dev AS "basementDevelopment",
        p.separate_entrance AS "separateEntrance",
        p.possession AS "possession",
        p.possession_buildbase AS "possessionBuildbase",
        p.landscaped AS "landscaped",
        p.den_level AS "denLevel",
        p.zero_lot_line AS "zeroLotLine",
        p.floor_plan_url AS "floorPlanUrl",
        p.added_date AS "addedDate",
        p.is_our_inventory AS "isOurInventory",
        p.listing_notes AS "listingNotes",
        p.is_hidden AS "isHidden",
        t.transaction_id AS "lastTransactionId",
        t.status AS "lastTransactionStatus",
        t.updated_on AS "lastTransactionUpdate",
        t.list_price AS "listPrice",
        t.previous_list_price AS "previousListPrice",
        t.sold_price AS "soldPrice",
        t.sold_date AS "soldDate"
      FROM properties p
      LEFT JOIN LATERAL (
        SELECT
          latest.transaction_id,
          latest.status,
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
      WHERE p.property_id = $1
        AND p.is_hidden IS NOT TRUE;
      `,
      [id]
    );
    return rows[0] ?? null;
  },

  async create(payload: DBProperty) {
    const { rows } = await pool.query(
      `
      INSERT INTO properties (
        property_id,
        community,
        address,
        property_builder,
        year_built,
        property_class,
        building_type,
        property_style,
        model,
        block_lot,
        legal_plan,
        occupancy,
        condo_fees,
        c_dom,
        dom,
        flooring,
        interiors,
        appliances_included,
        jr_high_school,
        sr_high_school,
        garage_type,
        beds,
        baths,
        size,
        floors,
        basement,
        basement_dev,
        separate_entrance,
        possession,
        landscaped,
        den_level,
        zero_lot_line,
        floor_plan_url,
        added_date,
        is_our_inventory,
        possession_buildbase,
        listing_notes
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29,$30,$31,$32,$33,$34,$35,$36,$37)
      RETURNING *;
      `,
      [
        payload.property_id,
        payload.community,
        payload.address,
        payload.property_builder,
        payload.year_built,
        payload.property_class,
        payload.building_type,
        payload.property_style,
        payload.model,
        payload.block_lot,
        payload.legal_plan,
        payload.occupancy,
        payload.condo_fees,
        payload.c_dom,
        payload.dom,
        payload.flooring,
        payload.interiors,
        payload.appliances_included,
        payload.jr_high_school,
        payload.sr_high_school,
        payload.garage_type,
        payload.beds,
        payload.baths,
        payload.size,
        payload.floors,
        payload.basement,
        payload.basement_dev,
        payload.separate_entrance,
        payload.possession,
        payload.landscaped,
        payload.den_level,
        payload.zero_lot_line,
        payload.floor_plan_url,
        payload.added_date,
        payload.is_our_inventory,
        payload.possession_buildbase ?? null,
        payload.listing_notes ?? null
      ]
    );
    return rows[0];
  },

  async update(payload: DBProperty) {
    const { rows } = await pool.query(
      `
      UPDATE properties
      SET
        community = $2,
        address = $3,
        property_builder = $4,
        year_built = $5,
        property_class = $6,
        building_type = $7,
        property_style = $8,
        model = $9,
        block_lot = $10,
        legal_plan = $11,
        occupancy = $12,
        condo_fees = $13,
        c_dom = $14,
        dom = $15,
        flooring = $16,
        interiors = $17,
        appliances_included = $18,
        jr_high_school = $19,
        sr_high_school = $20,
        garage_type = $21,
        beds = $22,
        baths = $23,
        size = $24,
        floors = $25,
        basement = $26,
        basement_dev = $27,
        separate_entrance = $28,
        possession = $29,
        landscaped = $30,
        den_level = $31,
        zero_lot_line = $32,
        floor_plan_url = $33,
        added_date = $34,
        is_our_inventory = $35,
        possession_buildbase = $36,
        listing_notes = $37
      WHERE property_id = $1
      RETURNING *;
      `,
      [
        payload.property_id,
        payload.community,
        payload.address,
        payload.property_builder,
        payload.year_built,
        payload.property_class,
        payload.building_type,
        payload.property_style,
        payload.model,
        payload.block_lot,
        payload.legal_plan,
        payload.occupancy,
        payload.condo_fees,
        payload.c_dom,
        payload.dom,
        payload.flooring,
        payload.interiors,
        payload.appliances_included,
        payload.jr_high_school,
        payload.sr_high_school,
        payload.garage_type,
        payload.beds,
        payload.baths,
        payload.size,
        payload.floors,
        payload.basement,
        payload.basement_dev,
        payload.separate_entrance,
        payload.possession,
        payload.landscaped,
        payload.den_level,
        payload.zero_lot_line,
        payload.floor_plan_url,
        payload.added_date,
        payload.is_our_inventory,
        payload.possession_buildbase ?? null,
        payload.listing_notes ?? null
      ]
    );
    return rows[0];
  },

  async delete(id: string) {
    await pool.query(`DELETE FROM properties WHERE property_id = $1;`, [id]);
  },

  async exists(id: string) {
    const { rows } = await pool.query(
      `SELECT 1 FROM properties WHERE property_id = $1;`,
      [id]
    );
    return rows.length > 0;
  }
};
