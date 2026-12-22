import type { RequestHandler } from "express";
export function createListingPhotoHandler(thumbnails: {
  get(photo: string, width: number): Promise<string>;
}): RequestHandler {
  return async (req, res) => {
    const photo = typeof req.query.file === "string" ? req.query.file : "";
    const width = Number(req.query.width || 960);
    if (
      !/^\/uploads\/floor-plans\/[a-zA-Z0-9_-][a-zA-Z0-9._-]*\.(jpe?g|png|webp|gif)$/i.test(
        photo,
      ) ||
      ![480, 960, 1600].includes(width)
    )
      return void res.status(400).json({ error: "Invalid photo request." });
    const unavailable = () => {
      if (!res.headersSent) res.setHeader("Cache-Control", "no-store");
      if (!res.headersSent)
        res.status(404).json({ error: "Photo unavailable." });
    };
    try {
      const file = await thumbnails.get(photo, width);
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Cache-Control", "public, max-age=86400");
      // The path comes only from the thumbnail service, never from a request path.
      // Generated files live in .thumbnails; sendFile otherwise blocks dotfolders.
      res.type("image/webp").sendFile(file, { dotfiles: "allow" }, (error) => {
        if (error) unavailable();
      });
    } catch {
      unavailable();
    }
  };
}
