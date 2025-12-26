import dotenv from "dotenv";
import express from "express";
import pool from "./db.js";

dotenv.config();

const app = express();
const port = process.env.PORT ? Number(process.env.PORT) : 3001;

app.use(express.json());
app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", process.env.CORS_ORIGIN || "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") {
    res.sendStatus(204);
    return;
  }
  next();
});

const ensureUserSchema = async () => {
  await pool.query("CREATE EXTENSION IF NOT EXISTS pgcrypto;");
  await pool.query(
    `CREATE TABLE IF NOT EXISTS public.users (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT,
      full_name TEXT NOT NULL,
      phone_number TEXT,
      company TEXT,
      brokerage_name TEXT,
      access_role TEXT NOT NULL,
      professional_role TEXT,
      status TEXT NOT NULL DEFAULT 'Active',
      job_title TEXT,
      location TEXT,
      license_number TEXT,
      license_expiry DATE,
      profile_photo TEXT,
      partner_id TEXT,
      persona TEXT,
      internal_notes TEXT CHECK (char_length(internal_notes) <= 500),
      last_active TIMESTAMP,
      created_at TIMESTAMP DEFAULT now(),
      updated_at TIMESTAMP DEFAULT now()
    );`
  );
  await pool.query("ALTER TABLE public.users ADD COLUMN IF NOT EXISTS profile_photo TEXT;");
  await pool.query("ALTER TABLE public.users ADD COLUMN IF NOT EXISTS partner_id TEXT;");
  await pool.query("ALTER TABLE public.users ADD COLUMN IF NOT EXISTS persona TEXT;");
  await pool.query("ALTER TABLE public.users ALTER COLUMN license_number DROP NOT NULL;");
  await pool.query("ALTER TABLE public.users ALTER COLUMN password_hash DROP NOT NULL;");
};

const mapUserRow = (row: {
  id: string;
  email: string;
  password_hash: string | null;
  full_name: string;
  phone_number: string | null;
  company: string | null;
  brokerage_name: string | null;
  access_role: string;
  professional_role: string | null;
  status: string;
  job_title: string | null;
  location: string | null;
  license_number: string | null;
  license_expiry: string | null;
  profile_photo: string | null;
  partner_id: string | null;
  persona: string | null;
  internal_notes: string | null;
  last_active: string | null;
}) => ({
  id: row.id,
  username: row.email,
  password: row.password_hash || "",
  name: row.full_name,
  email: row.email,
  role: row.access_role,
  status: row.status,
  lastActive: row.last_active ? new Date(row.last_active).toISOString() : "Never",
  phone: row.phone_number ?? "",
  company: row.company ?? "",
  professionalRole: row.professional_role ?? "",
  title: row.job_title ?? "",
  location: row.location ?? "",
  brokerageName: row.brokerage_name ?? "",
  licenseNumber: row.license_number ?? "",
  licenseExpiry: row.license_expiry ?? "",
  profilePhoto: row.profile_photo ?? "",
  partnerId: row.partner_id ?? "",
  persona: row.persona ?? "",
  notes: row.internal_notes ?? "",
});

app.get("/health", async (_req, res) => {
  try {
    const result = await pool.query("SELECT now() as now");
    res.json({ status: "ok", databaseTime: result.rows[0]?.now });
  } catch (error) {
    res.status(500).json({ status: "error", message: "Database unavailable" });
  }
});

app.get("/users", async (_req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, email, password_hash, full_name, phone_number, company, brokerage_name, access_role,
        professional_role, status, job_title, location, license_number, license_expiry, profile_photo, partner_id, persona,
        internal_notes, last_active
       FROM public.users
       ORDER BY created_at ASC`
    );
    res.json(result.rows.map(mapUserRow));
  } catch (error) {
    res.status(500).json({ message: "Failed to load users" });
  }
});

app.post("/users", async (req, res) => {
  const {
    email,
    password,
    name,
    phone,
    company,
    brokerageName,
    role,
    professionalRole,
    status,
    title,
    location,
    licenseNumber,
    licenseExpiry,
    profilePhoto,
    partnerId,
    persona,
    notes,
  } = req.body || {};

  if (!email || !name || !role) {
    res.status(400).json({ message: "Missing required user fields" });
    return;
  }

  try {
    const result = await pool.query(
      `INSERT INTO public.users (
        email, password_hash, full_name, phone_number, company, brokerage_name, access_role,
        professional_role, status, job_title, location, license_number, license_expiry, profile_photo, partner_id, persona,
        internal_notes, last_active
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)
      RETURNING id, email, password_hash, full_name, phone_number, company, brokerage_name, access_role,
        professional_role, status, job_title, location, license_number, license_expiry, profile_photo, partner_id, persona,
        internal_notes, last_active`,
      [
        email,
        password || null,
        name,
        phone || null,
        company || null,
        brokerageName || null,
        role,
        professionalRole || null,
        status || "Active",
        title || null,
        location || null,
        licenseNumber || null,
        licenseExpiry || null,
        profilePhoto || null,
        partnerId || null,
        persona || null,
        notes || null,
        null,
      ]
    );
    res.status(201).json(mapUserRow(result.rows[0]));
  } catch (error) {
    res.status(500).json({ message: "Failed to create user" });
  }
});

app.put("/users/:id", async (req, res) => {
  const { id } = req.params;
  const {
    email,
    password,
    name,
    phone,
    company,
    brokerageName,
    role,
    professionalRole,
    status,
    title,
    location,
    licenseNumber,
    licenseExpiry,
    profilePhoto,
    partnerId,
    persona,
    notes,
    lastActive,
  } = req.body || {};

  if (!email || !name || !role) {
    res.status(400).json({ message: "Missing required user fields" });
    return;
  }

  try {
    const result = await pool.query(
      `UPDATE public.users
       SET email = $1,
           password_hash = COALESCE($2, password_hash),
           full_name = $3,
           phone_number = $4,
           company = $5,
           brokerage_name = $6,
           access_role = $7,
           professional_role = $8,
           status = $9,
           job_title = $10,
           location = $11,
           license_number = $12,
           license_expiry = $13,
           profile_photo = $14,
           partner_id = $15,
           persona = $16,
           internal_notes = $17,
           last_active = $18,
           updated_at = now()
       WHERE id = $19
       RETURNING id, email, password_hash, full_name, phone_number, company, brokerage_name, access_role,
        professional_role, status, job_title, location, license_number, license_expiry, profile_photo, partner_id, persona,
        internal_notes, last_active`,
      [
        email,
        password || null,
        name,
        phone || null,
        company || null,
        brokerageName || null,
        role,
        professionalRole || null,
        status || "Active",
        title || null,
        location || null,
        licenseNumber || null,
        licenseExpiry || null,
        profilePhoto || null,
        partnerId || null,
        persona || null,
        notes || null,
        lastActive && lastActive !== "Never" ? lastActive : null,
        id,
      ]
    );
    if (!result.rows[0]) {
      res.status(404).json({ message: "User not found" });
      return;
    }
    res.json(mapUserRow(result.rows[0]));
  } catch (error) {
    res.status(500).json({ message: "Failed to update user" });
  }
});

app.delete("/users/:id", async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query("DELETE FROM public.users WHERE id = $1 RETURNING id", [id]);
    if (!result.rows[0]) {
      res.status(404).json({ message: "User not found" });
      return;
    }
    res.status(204).send();
  } catch (error) {
    res.status(500).json({ message: "Failed to delete user" });
  }
});

const start = async () => {
  try {
    await ensureUserSchema();
    app.listen(port, () => {
      console.log(`Server listening on port ${port}`);
    });
  } catch (error) {
    console.error("Failed to ensure user schema:", error);
    process.exit(1);
  }
};

start();
