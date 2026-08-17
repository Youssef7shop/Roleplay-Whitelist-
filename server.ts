import express, { Request, Response, NextFunction } from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { getAuth } from "firebase-admin/auth";
import { getApps, initializeApp } from "firebase-admin/app";
import firebaseConfig from "./firebase-applet-config.json";
import { db } from "./src/db/index.ts";
import { users, whitelistRequests } from "./src/db/schema.ts";
import { eq, desc } from "drizzle-orm";
import cors from "cors";

if (!getApps().length) {
  initializeApp({
    projectId: firebaseConfig.projectId,
  });
}
const adminAuth = getAuth();

const app = express();
app.use(express.json());
app.use(cors());

// Auth Middleware
export interface AuthRequest extends Request {
  user?: any;
}
const requireAuth = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({ error: "Unauthorized: Missing token" });
    return;
  }
  const token = authHeader.split("Bearer ")[1];
  try {
    const decodedToken = await adminAuth.verifyIdToken(token);
    req.user = decodedToken;
    next();
  } catch (error) {
    res.status(401).json({ error: "Unauthorized: Invalid token" });
    return;
  }
};

const requireAdmin = async (req: AuthRequest, res: Response, next: NextFunction) => {
  await requireAuth(req, res, async () => {
    try {
      const userRecord = await db.query.users.findFirst({
        where: eq(users.googleId, req.user.uid),
      });
      if (userRecord?.role !== "admin") {
        res.status(403).json({ error: "Forbidden: Admins only" });
        return;
      }
      next();
    } catch (e) {
      res.status(500).json({ error: "Internal Server Error" });
    }
  });
};

// --- API ROUTES ---

// Sync user
app.post("/api/auth/sync", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { uid, email, name } = req.user;
    const existing = await db.query.users.findFirst({
      where: eq(users.googleId, uid),
    });
    
    if (!existing) {
      // First user is admin just for testing convenience
      const count = await db.select().from(users);
      const role = count.length === 0 ? "admin" : "player";
      
      const [newUser] = await db.insert(users).values({
        googleId: uid,
        email: email || "",
        displayName: name || "Player",
        role,
      }).returning();
      res.json(newUser);
      return;
    }
    
    res.json(existing);
  } catch (error) {
    console.error("Sync error:", error);
    res.status(500).json({ error: "Failed to sync user" });
  }
});

// Get player data (including whitelist status)
app.get("/api/me", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const userRecord = await db.query.users.findFirst({
      where: eq(users.googleId, req.user.uid),
    });
    if (!userRecord) {
      res.status(404).json({ error: "User not found" });
      return;
    }
    const request = await db.query.whitelistRequests.findFirst({
      where: eq(whitelistRequests.userId, userRecord.id),
      orderBy: [desc(whitelistRequests.submittedAt)],
    });
    res.json({ user: userRecord, request });
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch user data" });
  }
});

// Submit whitelist request
app.post("/api/whitelist", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const userRecord = await db.query.users.findFirst({
      where: eq(users.googleId, req.user.uid),
    });
    if (!userRecord) {
      res.status(404).json({ error: "User not found" });
      return;
    }
    
    const data = req.body;
    
    // Simple validation
    if (!data.ign || !data.ingameAge || !data.role || !data.backstory || !data.reason || !data.roleplayScenario || !data.rulesAccepted) {
       res.status(400).json({ error: "Missing required fields" });
       return;
    }
    
    const newRequest = await db.insert(whitelistRequests).values({
      userId: userRecord.id,
      ign: data.ign,
      ingameAge: parseInt(data.ingameAge),
      realAge: data.realAge ? parseInt(data.realAge) : null,
      role: data.role,
      backstory: data.backstory,
      reason: data.reason,
      roleplayScenario: data.roleplayScenario,
      roleSpecificAnswers: data.roleSpecificAnswers || {},
      rulesAccepted: data.rulesAccepted,
    }).returning();
    
    res.json(newRequest[0]);
  } catch (error) {
    console.error("Whitelist submit error:", error);
    res.status(500).json({ error: "Failed to submit request" });
  }
});

// Admin: Get all requests
app.get("/api/admin/whitelist", requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const allRequests = await db.select({
      request: whitelistRequests,
      user: users,
    }).from(whitelistRequests).leftJoin(users, eq(whitelistRequests.userId, users.id)).orderBy(desc(whitelistRequests.submittedAt));
    
    res.json(allRequests.map(row => ({
      ...row.request,
      user: row.user,
    })));
  } catch (error) {
    console.error("Admin fetch error:", error);
    res.status(500).json({ error: "Failed to fetch requests" });
  }
});

// Admin: Review request
app.post("/api/admin/whitelist/:id/review", requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const adminRecord = await db.query.users.findFirst({
      where: eq(users.googleId, req.user.uid),
    });
    
    const { id } = req.params;
    const { status, rejectionReason } = req.body;
    
    if (status !== "accepted" && status !== "rejected") {
      res.status(400).json({ error: "Invalid status" });
      return;
    }
    
    const whitelistId = status === "accepted" ? `WL-${Math.floor(1000 + Math.random() * 9000)}` : null;
    
    const [updated] = await db.update(whitelistRequests)
      .set({
        status,
        rejectionReason: status === "rejected" ? rejectionReason : null,
        whitelistId,
        reviewedAt: new Date(),
        reviewedBy: adminRecord!.id,
      })
      .where(eq(whitelistRequests.id, id))
      .returning();
      
    res.json(updated);
  } catch (error) {
    console.error("Admin review error:", error);
    res.status(500).json({ error: "Failed to review request" });
  }
});

async function startServer() {
  const PORT = 3000;
  
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*all", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer();
