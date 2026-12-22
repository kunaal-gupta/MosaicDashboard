import { parseChartFilters } from '../shared/communityChartFilters.js';
import type {RequestHandler} from 'express';
import type {Pool} from 'pg';
import {resolveCommunityName} from '../services/communityMatcher.js';

// Aggregate market facts only: never return addresses, MLS numbers or property IDs.
// Current summaries use the latest transaction; trends retain each recorded sale.
// Repeated sync snapshots of the same property and sale date count once.
export const COMMUNITY_MARKET_QUERY = `
WITH filter_state AS (SELECT $2::jsonb AS f), property_labels AS (
 SELECT p.*, COALESCE(p.beds::text || ' bedrooms','Unspecified') AS bed_group,
 COALESCE(NULLIF(trim(p.garage_type),''),'Unspecified') AS garage_group,
 COALESCE(NULLIF(trim(p.building_type),''),'Unspecified') AS building_group,
 COALESCE(NULLIF(trim(p.property_builder),''),'Unspecified') AS builder_group,
 CASE WHEN p.size IS NULL OR p.size<=0 THEN 'Unspecified' WHEN p.size<1500 THEN 'Under 1,500 sq. ft.'
 WHEN p.size<2000 THEN '1,500–1,999 sq. ft.' WHEN p.size<2500 THEN '2,000–2,499 sq. ft.' ELSE '2,500+ sq. ft.' END AS area_group
 FROM properties p WHERE p.is_hidden IS NOT TRUE AND p.community=ANY($1::text[])
), selected_properties AS (
 SELECT p.* FROM property_labels p CROSS JOIN filter_state
 WHERE (COALESCE(jsonb_array_length(f->'beds'),0)=0 OR f->'beds' ? bed_group)
 AND (COALESCE(jsonb_array_length(f->'floorArea'),0)=0 OR f->'floorArea' ? area_group)
 AND (COALESCE(jsonb_array_length(f->'garageType'),0)=0 OR f->'garageType' ? garage_group)
 AND (COALESCE(jsonb_array_length(f->'buildingType'),0)=0 OR f->'buildingType' ? building_group)
 AND (COALESCE(jsonb_array_length(f->'propertyBuilder'),0)=0 OR f->'propertyBuilder' ? builder_group)
), sale_snapshots AS (
 SELECT DISTINCT ON (p.property_id,t.sold_date::date) p.property_id,p.size,p.beds,p.baths,t.dom,t.sold_price,t.sold_date
 FROM selected_properties p JOIN transactions t ON t.property_id=p.property_id
 WHERE lower(trim(t.status))='sold' AND t.sold_date IS NOT NULL
 ORDER BY p.property_id,t.sold_date::date,t.updated_on DESC,t.transaction_id DESC
), recorded_sales AS (
 SELECT s.* FROM sale_snapshots s CROSS JOIN filter_state
 WHERE (COALESCE(jsonb_array_length(f->'months'),0)=0 OR f->'months' ? to_char(s.sold_date,'YYYY-MM'))
 AND (COALESCE(jsonb_array_length(f->'prices'),0)=0 OR f->'prices' ? (
 CASE WHEN sold_price<=0 OR sold_price IS NULL THEN NULL WHEN sold_price<400000 THEN 'Under $400k' WHEN sold_price<500000 THEN '$400–499k'
 WHEN sold_price<600000 THEN '$500–599k' WHEN sold_price<800000 THEN '$600–799k' ELSE '$800k+' END))
), latest_homes AS (
 SELECT p.property_id,p.size,p.beds,p.garage_type,p.building_type,p.property_builder,p.is_our_inventory,
 p.bed_group,p.garage_group,p.building_group,p.builder_group,p.area_group,t.* FROM selected_properties p JOIN LATERAL (
  SELECT status,list_price,sold_price,sold_date,dom FROM transactions
  WHERE property_id=p.property_id ORDER BY updated_on DESC,transaction_id DESC LIMIT 1
 ) t ON true
), priced_homes AS (
 SELECT h.*,CASE WHEN lower(status)='sold' THEN sold_price ELSE list_price END AS filter_price FROM latest_homes h
), banded_homes AS (
 SELECT h.*,CASE WHEN filter_price<=0 OR filter_price IS NULL THEN NULL WHEN filter_price<400000 THEN 'Under $400k'
 WHEN filter_price<500000 THEN '$400–499k' WHEN filter_price<600000 THEN '$500–599k' WHEN filter_price<800000 THEN '$600–799k' ELSE '$800k+' END AS budget_band FROM priced_homes h
), homes AS (
 SELECT h.* FROM banded_homes h CROSS JOIN filter_state
 WHERE (COALESCE(jsonb_array_length(f->'prices'),0)=0 OR f->'prices' ? budget_band)
 AND (COALESCE(jsonb_array_length(f->'months'),0)=0 OR EXISTS(SELECT 1 FROM recorded_sales s WHERE s.property_id=h.property_id))
), months AS (
 SELECT to_char(sold_date,'YYYY-MM') AS key, count(*)::int AS count,
 percentile_cont(0.5) WITHIN GROUP (ORDER BY sold_price) FILTER(WHERE sold_price>0) AS price,
 percentile_cont(0.5) WITHIN GROUP (ORDER BY sold_price/size) FILTER(WHERE sold_price>0 AND size>0) AS "perFoot",
 percentile_cont(0.5) WITHIN GROUP (ORDER BY size) FILTER(WHERE size>0) AS area,
 percentile_cont(0.5) WITHIN GROUP (ORDER BY beds) FILTER(WHERE beds>=0) AS beds,
 percentile_cont(0.5) WITHIN GROUP (ORDER BY baths) FILTER(WHERE baths>=0) AS baths,
 percentile_cont(0.5) WITHIN GROUP (ORDER BY dom) FILTER(WHERE dom>=0) AS days,
 min(sold_price) FILTER(WHERE sold_price>0) AS "minPrice",
 max(sold_price) FILTER(WHERE sold_price>0) AS "maxPrice"
 FROM recorded_sales GROUP BY 1
)
SELECT
 count(*) FILTER(WHERE lower(status)='active')::int AS active,
 count(*) FILTER(WHERE lower(status)='pending')::int AS pending,
 count(*) FILTER(WHERE lower(status)='sold')::int AS sold,
 percentile_cont(0.5) WITHIN GROUP (ORDER BY list_price) FILTER(WHERE lower(status)='active' AND list_price>0) AS price,
 percentile_cont(0.5) WITHIN GROUP (ORDER BY size) FILTER(WHERE lower(status)='active' AND size>0) AS area,
 percentile_cont(0.5) WITHIN GROUP (ORDER BY dom) FILTER(WHERE lower(status)='sold' AND dom>=0) AS days,
 (SELECT COALESCE(json_agg(months ORDER BY key),'[]'::json) FROM months) AS months,
 (SELECT COALESCE(json_object_agg(dimension, groups),'{}'::json) FROM (
  SELECT dimension,json_agg(json_build_array(name,count) ORDER BY count DESC,name) AS groups FROM (
   SELECT dimension,name,count(*)::int AS count FROM homes
   CROSS JOIN LATERAL (VALUES ('beds',bed_group),('buildingType',building_group),('propertyBuilder',builder_group),('garageType',garage_group),('floorArea',area_group)) dims(dimension,name)
   WHERE lower(status) IN ('active','pending','sold') GROUP BY dimension,name
  ) grouped GROUP BY dimension
 ) dimensions) AS mix,
 (SELECT COALESCE(json_agg(budget),'[]'::json) FROM (
   SELECT budget_band AS label,count(*)::int AS count FROM homes
   WHERE is_our_inventory IS TRUE AND lower(status) IN ('active','pending') AND list_price>0 GROUP BY budget_band
 ) budget) AS budget
FROM homes`;
export function createCommunityMarketHandler(pool:Pool):RequestHandler {
 return async(req,res)=>{
  const community=req.query.community;
  if(typeof community!=='string'||!community.trim()||community.length>150) {
   res.status(400).json({error:'A valid community is required.'});return;
  }
  const filters=parseChartFilters(req.query.filters);
  if(!filters){res.status(400).json({error:'Invalid chart filters.'});return;}
  try {
   const names=await pool.query<{community:string}>('SELECT DISTINCT community FROM properties WHERE is_hidden IS NOT TRUE AND community IS NOT NULL');
   const canonical=resolveCommunityName(community);
   const matches=names.rows.filter(row=>resolveCommunityName(row.community)===canonical).map(row=>row.community);
   const {rows}=await pool.query(COMMUNITY_MARKET_QUERY,[matches,JSON.stringify(filters)]);
   res.setHeader('Cache-Control','public, max-age=60');
   res.json(rows[0]);
  }catch(error){console.error('Community market summary failed',error);res.status(503).json({error:'Community market data is temporarily unavailable. Please retry.'});}
 };
}
