import type { Pool } from "pg";
import { normalizeName } from "./base44SyncModel.js";
import { resolveModelMedia, type ListingMedia } from "./listingMedia.js";
export interface PublicModel {
  id: string;
  name: string;
  builders: string[];
  interiorNames: string[];
  beds: number | null;
  baths: number | null;
  size: number | null;
  startingPrice: number | null;
  condoFees: number | null;
  propertyClass: string | null;
  denLevel: string | null;
  sideEntry: boolean | null;
  landscaped: boolean | null;
  zeroLotLine: boolean | null;
  garage: string | null;
  buildingType: string | null;
  propertyStyle: string | null;
  flooring: string | null;
  basement: string | null;
  media: ListingMedia;
}
export function publicModel(row: any): PublicModel {
  const numeric = (value: unknown) =>
    value == null || value === "" || !Number.isFinite(Number(value))
      ? null
      : Number(value);
  return {
    id: row.floor_plan_id,
    name: row.model_type,
    builders: [],
    interiorNames: Array.isArray(row.interiors)
      ? [
          ...new Set<string>(
            row.interiors.flatMap((interior: unknown) => {
              if (
                !interior ||
                typeof interior !== "object" ||
                !("name" in interior) ||
                typeof interior.name !== "string"
              )
                return [];
              return interior.name.trim() ? [interior.name.trim()] : [];
            }),
          ),
        ]
      : [],
    beds: numeric(row.beds),
    baths: numeric(row.baths),
    size: numeric(row.size),
    startingPrice: numeric(row.starting_price),
    condoFees: numeric(row.condo_fees),
    propertyClass: row.property_class || null,
    denLevel: row.den_level || null,
    sideEntry: typeof row.side_entry === "boolean" ? row.side_entry : null,
    landscaped: typeof row.landscaped === "boolean" ? row.landscaped : null,
    zeroLotLine:
      typeof row.zero_lot_line === "boolean" ? row.zero_lot_line : null,
    garage: row.garage_type || null,
    buildingType: row.building_type || null,
    propertyStyle: row.property_style || null,
    flooring: row.flooring || null,
    basement: row.basement || null,
    media: resolveModelMedia([row], row.model_type),
  };
}
export async function fetchPublicModels(pool: Pool): Promise<PublicModel[]> {
  const { rows } = await pool.query(
    `SELECT floor_plan_id,model_type,builder,beds,baths,size,starting_price,condo_fees,property_class,den_level,side_entry,landscaped,zero_lot_line,garage_type,building_type,property_style,flooring,basement,photo_paths,interiors,tour_3d_url,floor_plan_url,floor_plan_pdf_path FROM public.floor_plans WHERE NOT hidden_from_models ORDER BY model_type, floor_plan_id`,
  );
  const { rows: properties } = await pool.query<{
    model: string;
    property_builder: string;
  }>(
    `SELECT DISTINCT model, property_builder FROM public.properties
     WHERE model IS NOT NULL AND NULLIF(TRIM(property_builder), '') IS NOT NULL`,
  );
  const builders = new Map<string, Set<string>>();
  for (const property of properties) {
    const key = normalizeName(property.model || "");
    if (!key || !property.property_builder?.trim()) continue;
    const names = builders.get(key) || new Set<string>();
    names.add(property.property_builder.trim());
    builders.set(key, names);
  }
  return rows.map((row) => ({
    ...publicModel(row),
    builders: row.builder?.trim() ? [row.builder.trim()] : [...(builders.get(normalizeName(row.model_type)) || [])].sort(),
  }));
}

export async function fetchPublicModelCount(pool: Pool): Promise<number> {
  const { rows } = await pool.query(
    "SELECT COUNT(*)::integer AS count FROM public.floor_plans WHERE NOT hidden_from_models",
  );
  return Number(rows[0]?.count || 0);
}
