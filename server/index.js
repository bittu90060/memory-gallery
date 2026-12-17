import "dotenv/config";
import express from "express";
import mongoose from "mongoose";
import { google } from "googleapis";
import { OAuth2Client } from "google-auth-library";
import jwt from "jsonwebtoken";
import cookieParser from "cookie-parser";
import multer from "multer";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { pipeline } from "node:stream/promises";

// ==========================================
// ENVIRONMENT VARIABLES
// ==========================================

const e = process.env;

for (const k of [
  "MONGODB_URI",
  "JWT_SECRET",
  "GOOGLE_CLIENT_ID",
  "GOOGLE_CLIENT_SECRET",
  "GOOGLE_DRIVE_REFRESH_TOKEN",
  "GOOGLE_DRIVE_FOLDER_ID",
  "ADMIN_EMAIL",
  "APP_ORIGIN",
]) {
  if (!e[k]) {
    throw Error(`Missing ${k}`);
  }
}

if (e.JWT_SECRET.length < 32) {
  throw Error("JWT_SECRET must be at least 32 characters");
}

// ==========================================
// DATABASE CONNECTION
// ==========================================

await mongoose.connect(e.MONGODB_URI);

console.log("MongoDB connected successfully");

// ==========================================
// USER MODEL
// ==========================================

const User = mongoose.model(
  "User",
  new mongoose.Schema({
    sub: {
      type: String,
      unique: true,
      required: true,
    },
    email: String,
    name: String,
    picture: String,
    lastLogin: Date,
  }),
);

// ==========================================
// FILE MODEL
// ==========================================

const File = mongoose.model(
  "File",
  new mongoose.Schema(
    {
      driveId: {
        type: String,
        unique: true,
      },
      name: String,
      mime: String,
      size: Number,
      owner: String,
      email: String,
      uploader: String,
    },
    {
      timestamps: true,
    },
  ),
);

// ==========================================
// GOOGLE DRIVE CONFIGURATION
// ==========================================

const oauth = new google.auth.OAuth2(
  e.GOOGLE_CLIENT_ID,
  e.GOOGLE_CLIENT_SECRET,
);

oauth.setCredentials({
  refresh_token: e.GOOGLE_DRIVE_REFRESH_TOKEN,
});

const drive = google.drive({
  version: "v3",
  auth: oauth,
});

const verifier = new OAuth2Client(
  e.GOOGLE_CLIENT_ID,
);

// ==========================================
// ADMIN CONFIGURATION
// ==========================================

const adminEmail = e.ADMIN_EMAIL
  .trim()
  .toLowerCase();

const isAdmin = (user) => {
  return Boolean(
    adminEmail &&
    user?.email?.trim().toLowerCase() === adminEmail
  );
};

// ==========================================
// EXPRESS APP
// ==========================================

const app = express();

if (e.NODE_ENV === "production") {
  app.set("trust proxy", 1);
}

// ==========================================
// SECURITY MIDDLEWARE
// ==========================================

app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginOpenerPolicy: {
      policy: "same-origin-allow-popups",
    },
  }),
);

app.use(express.json({ limit: "32kb" }));

app.use(cookieParser());

app.use(
  "/api",
  rateLimit({
    windowMs: 60000,
    limit: 300,
  }),
);

// ==========================================
// ORIGIN PROTECTION
// ==========================================

app.use("/api", (req, res, next) => {
  if (
    !["GET", "HEAD", "OPTIONS"].includes(req.method) &&
    req.get("origin") !== e.APP_ORIGIN
  ) {
    return res.status(403).json({
      error: "Invalid origin",
    });
  }

  next();
});

// ==========================================
// ASYNC ERROR HANDLER
// ==========================================

const wrap = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

// ==========================================
// COOKIE CONFIGURATION
// ==========================================

const cookie = {
  httpOnly: true,
  secure: e.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
};

// ==========================================
// AUTHENTICATION MIDDLEWARE
// ALL VERIFIED GOOGLE USERS ALLOWED
// ==========================================

const auth = wrap(async (req, res, next) => {
  let p;

  try {
    p = jwt.verify(
      req.cookies.session,
      e.JWT_SECRET,
      {
        algorithms: ["HS256"],
      },
    );
  } catch {
    return res.status(401).json({
      error: "Sign in required",
    });
  }

  req.user = await User.findOne({
    sub: p.sub,
  });

  if (!req.user) {
    return res.status(401).json({
      error: "User not found. Please sign in again.",
    });
  }

  next();
});

// ==========================================
// ADMIN MIDDLEWARE
// ONLY ADMIN_EMAIL ACCOUNT
// ==========================================

const admin = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      error: "Sign in required",
    });
  }

  if (!isAdmin(req.user)) {
    return res.status(403).json({
      error: "Admin only",
    });
  }

  next();
};

// ==========================================
// USER PROFILE
// ==========================================

const profile = (u) => ({
  name: u.name,
  email: u.email,
  picture: u.picture,
  admin: isAdmin(u),
});

// ==========================================
// HEALTH CHECK
// ==========================================

app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    message: "Memory Gallery server is running",
  });
});

// ==========================================
// PUBLIC CONFIGURATION
// ==========================================

app.get("/api/config", (req, res) => {
  res.json({
    clientId: e.GOOGLE_CLIENT_ID,
    maxMB: Number(e.MAX_UPLOAD_MB || 100),
  });
});

// ==========================================
// GOOGLE LOGIN
// ==========================================

app.post(
  "/api/login",

  rateLimit({
    windowMs: 60000,
    limit: 15,
  }),

  wrap(async (req, res) => {
    let p;

    try {
      p = (
        await verifier.verifyIdToken({
          idToken: req.body.credential,
          audience: e.GOOGLE_CLIENT_ID,
        })
      ).getPayload();
    } catch {
      return res.status(401).json({
        error: "Invalid Google sign-in",
      });
    }

    const email = p?.email?.trim().toLowerCase();

    if (!p?.sub || !email || !p.email_verified) {
      return res.status(403).json({
        error: "Please use a verified Google account",
      });
    }

    const u = await User.findOneAndUpdate(
      {
        sub: p.sub,
      },
      {
        $set: {
          email,
          name: p.name || email,
          picture: p.picture,
          lastLogin: new Date(),
        },
      },
      {
        upsert: true,
        new: true,
      },
    );

    const token = jwt.sign(
      {
        sub: u.sub,
      },
      e.JWT_SECRET,
      {
        algorithm: "HS256",
        expiresIn: "8h",
      },
    );

    res
      .cookie("session", token, {
        ...cookie,
        maxAge: 28800000,
      })
      .json(profile(u));
  }),
);

// ==========================================
// LOGOUT
// ==========================================

app.post("/api/logout", (req, res) => {
  res
    .clearCookie("session", cookie)
    .json({
      ok: true,
    });
});

// ==========================================
// CURRENT USER
// ==========================================

app.get("/api/me", auth, (req, res) => {
  res.json(profile(req.user));
});

// ==========================================
// ALLOWED FILE TYPES
// ==========================================

const types = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "video/mp4",
  "video/webm",
  "video/quicktime",
  "application/pdf",
]);

// ==========================================
// MULTER CONFIGURATION
// ==========================================

const upload = multer({
  dest: os.tmpdir(),

  limits: {
    fileSize:
      Number(e.MAX_UPLOAD_MB || 100) *
      1024 *
      1024,

    files: 1,
  },

  fileFilter: (req, f, cb) => {
    if (!types.has(f.mimetype)) {
      const error = new Error("Unsupported file type");
      error.status = 400;
      return cb(error);
    }

    cb(null, true);
  },
});

// ==========================================
// UPLOAD FILE TO GOOGLE DRIVE
// ==========================================

app.post(
  "/api/files",

  auth,

  upload.single("file"),

  wrap(async (req, res) => {
    if (!req.file) {
      return res.status(400).json({
        error: "Choose a file",
      });
    }

    const f = req.file;

    let id;

    try {
      const name = path
        .basename(f.originalname)
        .slice(0, 200);

      const r = await drive.files.create({
        requestBody: {
          name,
          parents: [
            e.GOOGLE_DRIVE_FOLDER_ID,
          ],
        },

        media: {
          mimeType: f.mimetype,
          body: fs.createReadStream(f.path),
        },

        fields: "id",
      });

      id = r.data.id;

      const doc = await File.create({
        driveId: id,
        name,
        mime: f.mimetype,
        size: f.size,
        owner: req.user.sub,
        email: req.user.email,
        uploader: req.user.name,
      });

      res.status(201).json({
        id: doc.id,
        message: "File uploaded successfully",
      });
    } catch (err) {
      if (id) {
        await drive.files
          .delete({
            fileId: id,
          })
          .catch(() => {});
      }

      throw err;
    } finally {
      await fs.promises
        .unlink(f.path)
        .catch(() => {});
    }
  }),
);

// ==========================================
// GET SHARED GALLERY / MY UPLOADS
// ==========================================

app.get(
  "/api/files",

  auth,

  wrap(async (req, res) => {
    const q =
      req.query.mine === "1"
        ? {
            owner: req.user.sub,
          }
        : {};

    const files = await File.find(q)
      .sort({
        createdAt: -1,
      })
      .limit(500)
      .select(
        "name mime size uploader owner createdAt",
      );

    res.json(files);
  }),
);

// ==========================================
// FILE PREVIEW AND DOWNLOAD
// ==========================================

app.get(
  "/api/files/:id/content",

  auth,

  wrap(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.sendStatus(404);
    }

    const f = await File.findById(
      req.params.id,
    );

    if (!f) {
      return res.sendStatus(404);
    }

    const range = req.get("range");

    const r = await drive.files.get(
      {
        fileId: f.driveId,
        alt: "media",
      },
      {
        responseType: "stream",
        headers: range
          ? {
              Range: range,
            }
          : {},
      },
    );

    res.status(r.status);

    res.set("Content-Type", f.mime);

    res.set(
      "Cache-Control",
      "private, no-store",
    );

    for (const k of [
      "content-range",
      "content-length",
      "accept-ranges",
    ]) {
      if (r.headers[k]) {
        res.set(k, String(r.headers[k]));
      }
    }

    if (
      req.query.download === "1" ||
      f.mime === "application/pdf"
    ) {
      res.attachment(f.name);
    }

    await pipeline(r.data, res);
  }),
);

// ==========================================
// ADMIN DASHBOARD
// ==========================================

app.get(
  "/api/admin",

  auth,

  admin,

  wrap(async (req, res) => {
    const users = await User.find()
      .select("name email lastLogin")
      .sort({
        lastLogin: -1,
      });

    const files = await File.find()
      .select("-driveId -owner")
      .sort({
        createdAt: -1,
      })
      .limit(500);

    res.json({
      users,
      files,
    });
  }),
);

// ==========================================
// DELETE FILE - ADMIN ONLY
// ==========================================

app.delete(
  "/api/files/:id",

  auth,

  admin,

  wrap(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.sendStatus(404);
    }

    const f = await File.findById(
      req.params.id,
    );

    if (!f) {
      return res.sendStatus(404);
    }

    await drive.files.update({
      fileId: f.driveId,

      requestBody: {
        trashed: true,
      },
    });

    await f.deleteOne();

    res.json({
      ok: true,
      message: "File deleted successfully",
    });
  }),
);

// ==========================================
// API NOT FOUND
// ==========================================

app.use("/api", (req, res) => {
  res.status(404).json({
    error: "Not found",
  });
});

// ==========================================
// PRODUCTION FRONTEND
// ==========================================

if (e.NODE_ENV === "production") {
  const root = path.resolve("../client/dist");

  app.use(express.static(root));

  app.get(/.*/, (req, res) => {
    res.sendFile(
      path.join(root, "index.html"),
    );
  });
}

// ==========================================
// GLOBAL ERROR HANDLER
// ==========================================

app.use((err, req, res, next) => {
  console.error("Server error:", err.message);

  if (res.headersSent) {
    return next(err);
  }

  const status =
    err instanceof multer.MulterError ||
    err.status === 400
      ? 400
      : 500;

  res.status(status).json({
    error:
      status === 400
        ? err.message
        : "Request failed. Check server configuration or file type.",
  });
});

// ==========================================
// START SERVER
// ==========================================

const PORT = Number(e.PORT || 5000);

app.listen(PORT, () => {
  console.log("==============================");
  console.log("Memory Gallery Server Ready");
  console.log(`Server: http://localhost:${PORT}`);
  console.log("Google Login: Enabled");
  console.log("Admin Access: Restricted");
  console.log("==============================");
});