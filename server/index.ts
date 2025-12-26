import dotenv from "dotenv";
import express from "express";
import pool from "./db.js";

dotenv.config();

const app = express();
const port = process.env.PORT ? Number(process.env.PORT) : 3001;

app.get("/health", async (_req, res) => {
  try {
    const result = await pool.query("SELECT now() as now");
    res.json({ status: "ok", databaseTime: result.rows[0]?.now });
  } catch (error) {
    res.status(500).json({ status: "error", message: "Database unavailable" });
  }
});

app.listen(port, () => {
  console.log(`Server listening on port ${port}`);
});
