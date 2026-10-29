import type { RequestHandler } from "express";
import type { UserDTO } from "../services/userService.js";
type ProfileService = {
  getById(id: string): Promise<UserDTO | null>;
  update(id: string, payload: unknown): Promise<UserDTO>;
};
export function createSelfProfileHandler(
  service: ProfileService,
): RequestHandler {
  return async (req, res) => {
    if (!["Agent", "Admin", "SuperAdmin"].includes(req.user?.role || ""))
      return void res.sendStatus(403);
    try {
      const existing = await service.getById(req.user!.id);
      if (!existing) return void res.sendStatus(404);
      const fields = [
        "name",
        "phone",
        "company",
        "title",
        "location",
        "licenseNumber",
        "licenseExpiry",
        "professionalRole",
      ];
      const changes: Record<string, unknown> = {};
      for (const field of fields) {
        if (req.body[field] !== undefined) {
          if (
            typeof req.body[field] !== "string" ||
            req.body[field].length > 500
          )
            return void res
              .status(400)
              .json({ message: "Invalid profile field" });
          changes[field] = req.body[field].trim();
        }
      }
      if (changes.name === "")
        return void res.status(400).json({ message: "Name is required" });
      const files = req.files as Express.Multer.File[] | undefined;
      for (const field of ["profilePhoto", "companyBanner"]) {
        const file = files?.find((item) => item.fieldname === field);
        if (file) changes[field] = `/uploads/users/${file.filename}`;
      }
      const saved = await service.update(req.user!.id, {
        ...existing,
        ...changes,
      });
      const { notes: _notes, ...profile } = saved;
      res.json(profile);
    } catch (error) {
      console.error("Profile update failed", error);
      res.status(500).json({ message: "Unable to save your profile" });
    }
  };
}
