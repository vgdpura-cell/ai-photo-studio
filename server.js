import express from "express";
import multer from "multer";
import cors from "cors";
import OpenAI, { toFile } from "openai";
import rateLimit from "express-rate-limit";

const app = express();

const ai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

app.use(cors({
  origin: process.env.ALLOWED_ORIGIN
}));

app.use("/api", rateLimit({
  windowMs: 60000,
  limit: 5
}));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = [
      "image/jpeg",
      "image/png",
      "image/webp"
    ];
    cb(
      allowed.includes(file.mimetype)
        ? null
        : new Error("Only JPG, PNG and WebP allowed"),
      allowed.includes(file.mimetype)
    );
  }
});

app.get("/", (req, res) => {
  res.send("AI Photo Studio Server Running");
});

app.get("/health", (req, res) => {
  res.json({ ok: true });
});

app.post(
  "/api/generate",
  upload.single("image"),
  async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({
          error: "Upload a photo first"
        });
      }

      const prompt = (req.body.prompt || "").trim();

      if (!prompt || prompt.length > 4000) {
        return res.status(400).json({
          error: "Enter a valid prompt"
        });
      }

      const image = await toFile(
        req.file.buffer,
        req.file.originalname || "photo.png",
        { type: req.file.mimetype }
      );

      const result = await ai.images.edit({
        model: process.env.OPENAI_IMAGE_MODEL || "gpt-image-2.6-flare",
        image: image,
        prompt: prompt,
        quality: "high",
        size: "1024x1024",
        output_format: "png"
      });

      const generated = result.data?.[0]?.b64_json;

      if (!generated) {
        throw new Error("No image returned");
      }

      res.json({
        image_base64: generated,
        mime_type: "image/png"
      });

    } catch (error) {
      console.error(error);

      res.status(500).json({
        error: error.message || "Image generation failed"
      });
    }
  }
);

app.listen(process.env.PORT || 3000, () => {
  console.log("AI Photo Studio is running");
});
