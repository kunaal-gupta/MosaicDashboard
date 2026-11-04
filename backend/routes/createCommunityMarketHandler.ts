import type {RequestHandler} from 'express';
import type {Pool} from 'pg';
import {resolveCommunityName} from '../services/communityMatcher.js';

// Aggregate market facts only: never return addresses, MLS numbers or property IDs.
// Current summaries use the latest transaction; trends retain each recorded sale.
// Repeated sync snapshots of the same property and sale date count once.
export const COMMUNITY_MARKET_QUERY = `
WITH homes AS (
 SELECT p.size,p.beds,p.garage_type,p.building_type,p.property_builder, t.* FROM properties p
 JOIN LATERAL (
  SELECT status,list_price,sold_price,sold_date,dom FROM transactions
  WHERE property_id=p.property_id ORDER BY updated_on DESC,transaction_id DESC LIMIT 1
 ) t ON true
 WHERE p.is_hidden IS NOT TRUE AND p.community=ANY($1::text[])
), recorded_sales AS (
 SELECT DISTINCT ON (p.property_id, t.sold_date::date)
  p.size, p.beds, p.baths, t.dom, t.sold_price, t.sold_date
 FROM properties p
 JOIN transactions t ON t.property_id=p.property_id
 WHERE p.is_hidden IS NOT TRUE AND p.community=ANY($1::text[])
  AND lower(trim(t.status))='sold' AND t.sold_date IS NOT NULL
 ORDER BY p.property_id,t.sold_date::date,t.updated_on DESC,t.transaction_id DESC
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
   CROSS JOIN LATERAL (VALUES ('beds',COALESCE(beds::text || ' bedrooms','Unspecified')),('buildingType',COALESCE(NULLIF(trim(building_type),''),'Unspecified')),('propertyBuilder',COALESCE(NULLIF(trim(property_builder),''),'Unspecified')),
    ('garageType',COALESCE(NULLIF(trim(garage_type),''),'Unspecified')),
    ('floorArea',CASE WHEN size IS NULL OR size<=0 THEN 'Unspecified'
      WHEN size<1500 THEN 'Under 1,500 sq. ft.'
      WHEN size<2000 THEN '1,500–1,999 sq. ft.'
      WHEN size<2500 THEN '2,000–2,499 sq. ft.'
      ELSE '2,500+ sq. ft.' END)) dims(dimension,name)
   WHERE lower(status) IN ('active','pending','sold') GROUP BY dimension,name
  ) grouped GROUP BY dimension
 ) dimensions) AS mix
FROM homes`;
export function createCommunityMarketHandler(pool:Pool):RequestHandler {
 return async(req,res)=>{
  const community=req.query.community;
  if(typeof community!=='string'||!community.trim()||community.length>150) {
   res.status(400).json({error:'A valid community is required.'});return;
  }
  try {
   const names=await pool.query<{community:string}>('SELECT DISTINCT community FROM properties WHERE is_hidden IS NOT TRUE AND community IS NOT NULL');
   const canonical=resolveCommunityName(community);
   const matches=names.rows.filter(row=>resolveCommunityName(row.community)===canonical).map(row=>row.community);
   const {rows}=await pool.query(COMMUNITY_MARKET_QUERY,[matches]);
   res.setHeader('Cache-Control','public, max-age=60');
   res.json(rows[0]);
  }catch(error){console.error('Community market summary failed',error);res.status(503).json({error:'Community market data is temporarily unavailable. Please retry.'});}
 };
}
