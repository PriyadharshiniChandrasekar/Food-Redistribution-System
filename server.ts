import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import cors from "cors";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import Database from "better-sqlite3";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const db = new Database(process.env.DATABASE_PATH || "food_redistribution.db");
const JWT_SECRET = process.env.JWT_SECRET || "default_secret";

// Initialize Database
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    role TEXT NOT NULL, -- 'donor', 'volunteer', 'admin'
    status TEXT DEFAULT 'approved', -- 'pending', 'approved', 'rejected'
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS food_donations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    donor_id INTEGER NOT NULL,
    food_name TEXT NOT NULL,
    food_type TEXT NOT NULL,
    quantity TEXT NOT NULL,
    expiry_time DATETIME NOT NULL,
    pickup_location TEXT NOT NULL,
    lat REAL,
    lng REAL,
    image_url TEXT,
    pickup_time DATETIME,
    status TEXT DEFAULT 'available', -- 'available', 'claimed', 'picked_up', 'delivered'
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (donor_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS pickup_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    donation_id INTEGER NOT NULL,
    volunteer_id INTEGER NOT NULL,
    status TEXT DEFAULT 'pending', -- 'pending', 'picked_up', 'delivered'
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (donation_id) REFERENCES food_donations(id),
    FOREIGN KEY (volunteer_id) REFERENCES users(id)
  );
`);

// Seed Admin if not exists
const adminExists = db.prepare("SELECT * FROM users WHERE role = 'admin'").get();
if (!adminExists) {
  const hashedPassword = bcrypt.hashSync("admin123", 10);
  db.prepare("INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)").run(
    "System Admin",
    "admin@foodshare.com",
    hashedPassword,
    "admin"
  );
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(cors());
  app.use(express.json());

  // --- Auth Middleware ---
  const authenticateToken = (req: any, res: any, next: any) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    if (!token) return res.sendStatus(401);

    jwt.verify(token, JWT_SECRET, (err: any, user: any) => {
      if (err) return res.sendStatus(403);
      req.user = user;
      next();
    });
  };

  // --- Auth Routes ---
  app.post("/api/auth/register", (req, res) => {
    const { name, email, password, role } = req.body;
    try {
      const hashedPassword = bcrypt.hashSync(password, 10);
      const status = role === 'donor' ? 'approved' : 'pending'; // Volunteers might need approval
      const result = db.prepare("INSERT INTO users (name, email, password, role, status) VALUES (?, ?, ?, ?, ?)").run(
        name, email, hashedPassword, role, status
      );
      res.status(201).json({ id: result.lastInsertRowid });
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  app.post("/api/auth/login", (req, res) => {
    const { email, password } = req.body;
    const user: any = db.prepare("SELECT * FROM users WHERE email = ?").get(email);
    if (!user || !bcrypt.compareSync(password, user.password)) {
      return res.status(401).json({ error: "Invalid credentials" });
    }
    if (user.status !== 'approved') {
      return res.status(403).json({ error: "Account pending approval" });
    }
    const token = jwt.sign({ id: user.id, role: user.role, name: user.name }, JWT_SECRET);
    res.json({ token, user: { id: user.id, name: user.name, role: user.role } });
  });

  // --- Donor Routes ---
  app.post("/api/donations", authenticateToken, (req: any, res) => {
    if (req.user.role !== 'donor') return res.sendStatus(403);
    const { food_name, food_type, quantity, expiry_time, pickup_location, lat, lng, image_url, pickup_time } = req.body;
    const result = db.prepare(`
      INSERT INTO food_donations (donor_id, food_name, food_type, quantity, expiry_time, pickup_location, lat, lng, image_url, pickup_time)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(req.user.id, food_name, food_type, quantity, expiry_time, pickup_location, lat, lng, image_url, pickup_time);
    res.status(201).json({ id: result.lastInsertRowid });
  });

  app.get("/api/donations/my", authenticateToken, (req: any, res) => {
    if (req.user.role !== 'donor') return res.sendStatus(403);
    const donations = db.prepare("SELECT * FROM food_donations WHERE donor_id = ? ORDER BY created_at DESC").all(req.user.id);
    res.json(donations);
  });

  // --- Volunteer Routes ---
  app.get("/api/donations/available", authenticateToken, (req: any, res) => {
    const donations = db.prepare("SELECT d.*, u.name as donor_name FROM food_donations d JOIN users u ON d.donor_id = u.id WHERE d.status = 'available' ORDER BY created_at DESC").all();
    res.json(donations);
  });

  app.post("/api/donations/:id/claim", authenticateToken, (req: any, res) => {
    if (req.user.role !== 'volunteer') return res.sendStatus(403);
    const donationId = req.params.id;
    
    const tx = db.transaction(() => {
      const donation: any = db.prepare("SELECT * FROM food_donations WHERE id = ?").get(donationId);
      if (!donation || donation.status !== 'available') throw new Error("Donation not available");
      
      db.prepare("UPDATE food_donations SET status = 'claimed' WHERE id = ?").run(donationId);
      db.prepare("INSERT INTO pickup_requests (donation_id, volunteer_id, status) VALUES (?, ?, 'pending')").run(donationId, req.user.id);
    });

    try {
      tx();
      res.json({ message: "Donation claimed successfully" });
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  app.get("/api/donations/my-pickups", authenticateToken, (req: any, res) => {
    if (req.user.role !== 'volunteer') return res.sendStatus(403);
    const pickups = db.prepare(`
      SELECT p.*, d.food_name, d.quantity, d.pickup_location, d.status as donation_status, u.name as donor_name
      FROM pickup_requests p
      JOIN food_donations d ON p.donation_id = d.id
      JOIN users u ON d.donor_id = u.id
      WHERE p.volunteer_id = ?
      ORDER BY p.updated_at DESC
    `).all(req.user.id);
    res.json(pickups);
  });

  app.patch("/api/pickups/:id/status", authenticateToken, (req: any, res) => {
    const { status } = req.body; // 'picked_up', 'delivered'
    const pickupId = req.params.id;
    
    const tx = db.transaction(() => {
      db.prepare("UPDATE pickup_requests SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(status, pickupId);
      const pickup: any = db.prepare("SELECT donation_id FROM pickup_requests WHERE id = ?").get(pickupId);
      db.prepare("UPDATE food_donations SET status = ? WHERE id = ?").run(status, pickup.donation_id);
    });

    try {
      tx();
      res.json({ message: "Status updated" });
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  // --- Admin Routes ---
  app.get("/api/admin/stats", authenticateToken, (req: any, res) => {
    if (req.user.role !== 'admin') return res.sendStatus(403);
    const totalDonations = db.prepare("SELECT COUNT(*) as count FROM food_donations").get() as any;
    const totalDelivered = db.prepare("SELECT COUNT(*) as count FROM food_donations WHERE status = 'delivered'").get() as any;
    const activeDonors = db.prepare("SELECT COUNT(*) as count FROM users WHERE role = 'donor'").get() as any;
    const activeVolunteers = db.prepare("SELECT COUNT(*) as count FROM users WHERE role = 'volunteer'").get() as any;
    
    res.json({
      totalDonations: totalDonations.count,
      totalDelivered: totalDelivered.count,
      activeDonors: activeDonors.count,
      activeVolunteers: activeVolunteers.count
    });
  });

  app.get("/api/admin/users", authenticateToken, (req: any, res) => {
    if (req.user.role !== 'admin') return res.sendStatus(403);
    const users = db.prepare("SELECT id, name, email, role, status, created_at FROM users WHERE role != 'admin'").all();
    res.json(users);
  });

  app.patch("/api/admin/users/:id/status", authenticateToken, (req: any, res) => {
    if (req.user.role !== 'admin') return res.sendStatus(403);
    const { status } = req.body;
    db.prepare("UPDATE users SET status = ? WHERE id = ?").run(status, req.params.id);
    res.json({ message: "User status updated" });
  });

  // --- AI Suggestion Route ---
  app.get("/api/ai/suggestions", authenticateToken, async (req: any, res) => {
    try {
      const donations = db.prepare(`
        SELECT food_name, food_type, quantity, pickup_location, created_at, status
        FROM food_donations
        LIMIT 50
      `).all();

      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
      const model = ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Based on the following historical food donation data, predict which areas or types of food might need more attention for redistribution. Provide 3-4 actionable insights.
        Data: ${JSON.stringify(donations)}`,
        config: {
          systemInstruction: "You are an expert in food logistics and waste reduction. Provide concise, data-driven insights."
        }
      });

      const response = await model;
      res.json({ suggestions: response.text });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // --- Vite Integration ---
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
