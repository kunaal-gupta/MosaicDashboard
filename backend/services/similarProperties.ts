import type { Pool } from "pg";
import {
  rankSimilarProperties,
  type SimilarityProperty,
} from "./propertySimilarity.js";
export interface SimilarListing extends SimilarityProperty {
  address: string;
  model: string | null;
  interiors: string | null;
  status: string;
}
export async function fetchSimilarProperties(pool: Pool, id: string) {
  const { rows } = await pool.query<SimilarListing>(
    `SELECT p.property_id AS id,p.address,p.community,p.model,p.interiors,p.property_builder AS "propertyBuilder",p.property_class AS "propertyClass",p.building_type AS "buildingType",p.property_style AS "propertyStyle",p.beds,p.baths,p.size,p.garage_type AS "garageType",t.list_price AS "listPrice",t.status
 FROM public.properties p LEFT JOIN LATERAL (SELECT list_price,status FROM public.transactions WHERE property_id=p.property_id ORDER BY updated_on DESC,transaction_id DESC LIMIT 1) t ON true
 WHERE p.is_hidden IS NOT TRUE AND p.is_our_inventory IS TRUE AND (p.property_id=$1 OR LOWER(TRIM(t.status))='active')`,
    [id],
  );
  const target = rows.find((row) => row.id.toLowerCase() === id.toLowerCase());
  if (!target) return null;
  return rankSimilarProperties(
    target,
    rows.filter((row) => String(row.status).trim().toLowerCase() === "active"),
    9,
  );
}
