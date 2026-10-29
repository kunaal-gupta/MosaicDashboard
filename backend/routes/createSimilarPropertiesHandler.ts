import type { RequestHandler } from "express";
import type { Pool } from "pg";
import { fetchSimilarProperties } from "../services/similarProperties.js";
export function createSimilarPropertiesHandler(pool: Pool): RequestHandler {
  return async (req, res) => {
    const id = String(req.params.propertyId || "");
    if (
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        id,
      )
    )
      return void res.status(400).json({ error: "Invalid property ID." });
    try {
      const matches = await fetchSimilarProperties(pool, id);
      if (!matches)
        return void res.status(404).json({ error: "Property not found." });
      res.setHeader("Cache-Control", "no-store");
      res.json({ matches });
    } catch (error) {
      console.error("Similar properties unavailable", error);
      res
        .status(500)
        .json({ error: "Similar properties are temporarily unavailable." });
    }
  };
}
