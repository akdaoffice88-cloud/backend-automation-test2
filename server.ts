import express from "express";
import { createServer as createViteServer } from "vite";
import pkg from 'pg';
const { Pool } = pkg;
import crypto from "crypto";
import path from "path";
import { fileURLToPath } from "url";
import cors from "cors";
import dotenv from "dotenv";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Use DATABASE_URL if provided (Neon/Render), otherwise fallback to local SQLite
import Database from 'better-sqlite3';

const usePostgres = !!process.env.DATABASE_URL;

let pgPool: any;
let sqliteDb: any;

if (usePostgres) {
  pgPool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.NODE_ENV === "production" || process.env.DATABASE_URL?.includes("neon.tech") ? { rejectUnauthorized: false } : undefined
  });
} else {
  sqliteDb = new Database('database.sqlite');
  sqliteDb.pragma('journal_mode = WAL');
}

const pool = {
  query: async (text: string, params: any[] = []) => {
    // Remove double quotes around column names to support both SQLite and Postgres (which lowercases unquoted identifiers)
    const normalizedText = text.replace(/"([a-zA-Z]+)"/g, '$1');
    
    if (usePostgres) {
      return pgPool.query(normalizedText, params);
    } else {
      const hasPostgresParams = /\$\d+/.test(normalizedText);
      let sqliteText = normalizedText;
      let sqliteParams: any = params;

      if (hasPostgresParams) {
        sqliteText = normalizedText.replace(/\$(\d+)/g, '$p$1');
        const obj: any = {};
        if (Array.isArray(params)) {
          params.forEach((val, i) => {
            obj[`p${i + 1}`] = val === undefined ? null : val;
          });
        }
        sqliteParams = obj;
      }

      const isSelect = sqliteText.trim().toUpperCase().startsWith('SELECT') || 
                       sqliteText.trim().toUpperCase().startsWith('WITH') ||
                       sqliteText.toUpperCase().includes('RETURNING');
      
      try {
        if (sqliteText.trim().toUpperCase() === 'BEGIN' || sqliteText.trim().toUpperCase() === 'COMMIT' || sqliteText.trim().toUpperCase() === 'ROLLBACK') {
          sqliteDb.exec(sqliteText);
          return { rows: [], rowCount: 0 };
        }
        
        const stmt = sqliteDb.prepare(sqliteText);
        if (isSelect) {
          const rows = hasPostgresParams ? stmt.all(sqliteParams) : stmt.all(...(Array.isArray(params) ? params : []));
          return { rows, rowCount: rows.length };
        } else {
          const info = hasPostgresParams ? stmt.run(sqliteParams) : stmt.run(...(Array.isArray(params) ? params : []));
          return { rows: [], rowCount: info.changes };
        }
      } catch (err: any) {
        if (!err.message?.includes('UNIQUE constraint failed') && !err.message?.includes('duplicate column name')) {
          console.error("SQLite Error:", err.message, "\nQuery:", sqliteText, "\nParams:", hasPostgresParams ? sqliteParams : params);
        }
        throw err;
      }
    }
  },
  connect: async () => {
    if (usePostgres) {
      const client = await pgPool.connect();
      return {
        query: async (text: string, params: any[] = []) => {
          const normalizedText = text.replace(/"([a-zA-Z]+)"/g, '$1');
          return client.query(normalizedText, params);
        },
        release: () => client.release()
      };
    } else {
      return {
        query: async (text: string, params: any[] = []) => pool.query(text, params),
        release: () => {}
      };
    }
  }
};

// Initialize database tables
const initDB = async () => {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS branches (
        id VARCHAR(255) PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        code VARCHAR(255) NOT NULL UNIQUE
      );
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id VARCHAR(255) PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        email VARCHAR(255) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        role VARCHAR(50) NOT NULL,
        isActive INTEGER DEFAULT 1
      );
    `);

    // Create a mapping table for users and branches
    await pool.query(`
      CREATE TABLE IF NOT EXISTS user_branches (
        "userId" VARCHAR(255) REFERENCES users(id) ON DELETE CASCADE,
        "branchId" VARCHAR(255) REFERENCES branches(id) ON DELETE CASCADE,
        PRIMARY KEY ("userId", "branchId")
      );
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS bookings (
        id VARCHAR(255) PRIMARY KEY,
        tlBookingNumber VARCHAR(255) UNIQUE NOT NULL,
        customerId VARCHAR(255) NOT NULL,
        customerName VARCHAR(255) NOT NULL,
        customerPhone VARCHAR(255) NOT NULL,
        customerEmail VARCHAR(255),
        customerAddress TEXT,
        vehicleModel VARCHAR(255) NOT NULL,
        vehicleVariant VARCHAR(255) NOT NULL,
        vehicleColor VARCHAR(255) NOT NULL,
        vehicleVin VARCHAR(255),
        vehicleChassis VARCHAR(255),
        vehicleEngineNo VARCHAR(255),
        salesExec VARCHAR(255) NOT NULL,
        dseName VARCHAR(255) NOT NULL,
        tlName VARCHAR(255) NOT NULL,
        status VARCHAR(100) NOT NULL,
        bookingDate TIMESTAMP NOT NULL,
        expectedDelivery TIMESTAMP NOT NULL,
        retailDate TIMESTAMP,
        pendingReason TEXT,
        dmsNumber VARCHAR(255),
        invoiceNumber VARCHAR(255),
        financeReference VARCHAR(255),
        insurancePolicyNumber VARCHAR(255),
        rtoRegistrationNumber VARCHAR(255),
        enquiryNo VARCHAR(255),
        orderNum VARCHAR(255),
        locCd VARCHAR(255),
        cityDesc VARCHAR(255),
        modelDesc VARCHAR(255),
        fuelDesc VARCHAR(255),
        variantCd VARCHAR(255),
        variantDesc VARCHAR(255),
        colorCode VARCHAR(255),
        colorDesc VARCHAR(255),
        teamLeadName VARCHAR(255),
        salesManCd VARCHAR(255),
        empName VARCHAR(255),
        district VARCHAR(255),
        year INTEGER,
        month INTEGER
      );
    `);

    try {
      await pool.query('ALTER TABLE bookings ADD COLUMN teamLeadName VARCHAR(255)');
    } catch (e) { /* Ignore if column already exists */ }

    try {
      await pool.query('ALTER TABLE bookings ADD COLUMN salesExec VARCHAR(255)');
    } catch (e) { /* Ignore if column already exists */ }

    await pool.query(`
      CREATE TABLE IF NOT EXISTS stage_logs (
        id VARCHAR(255) PRIMARY KEY,
        bookingId VARCHAR(255) NOT NULL,
        stage VARCHAR(100) NOT NULL,
        updatedBy VARCHAR(255) NOT NULL,
        updatedAt TIMESTAMP NOT NULL,
        comments TEXT,
        metadata TEXT,
        FOREIGN KEY (bookingId) REFERENCES bookings (id) ON DELETE CASCADE
      );
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS historical_bookings (
        id VARCHAR(255) PRIMARY KEY,
        orderNum VARCHAR(255) UNIQUE NOT NULL,
        tlName VARCHAR(255) NOT NULL,
        dseName VARCHAR(255) NOT NULL,
        status VARCHAR(100) NOT NULL,
        bookingDate TIMESTAMP NOT NULL,
        retailDate TIMESTAMP,
        year INTEGER NOT NULL,
        month INTEGER NOT NULL,
        vehicleModel VARCHAR(255),
        locCd VARCHAR(255)
      );
    `);

    try {
      await pool.query('ALTER TABLE historical_bookings ADD COLUMN retailDate TIMESTAMP');
    } catch (e) { /* Ignore if column already exists */ }
    
    try {
      await pool.query('ALTER TABLE historical_bookings ADD COLUMN locCd VARCHAR(255)');
    } catch (e) { /* Ignore if column already exists */ }

    await pool.query(`
      CREATE TABLE IF NOT EXISTS retail_data (
        id VARCHAR(255) PRIMARY KEY,
        orderNum VARCHAR(255) NOT NULL,
        locCd VARCHAR(255),
        chassis VARCHAR(255),
        engine VARCHAR(255),
        invNo VARCHAR(255),
        vin VARCHAR(255),
        UNIQUE(orderNum, locCd)
      );
    `);

    // Add indexes for performance
    await pool.query('CREATE INDEX IF NOT EXISTS idx_bookings_orderNum ON bookings(orderNum)');
    await pool.query('CREATE INDEX IF NOT EXISTS idx_bookings_tlBookingNumber ON bookings(tlBookingNumber)');
    await pool.query('CREATE INDEX IF NOT EXISTS idx_bookings_locCd ON bookings(locCd)');
    await pool.query('CREATE INDEX IF NOT EXISTS idx_bookings_status ON bookings(status)');
    await pool.query('CREATE INDEX IF NOT EXISTS idx_stage_logs_bookingId ON stage_logs(bookingId)');
    await pool.query('CREATE INDEX IF NOT EXISTS idx_retail_data_orderNum ON retail_data(orderNum)');
    await pool.query('CREATE INDEX IF NOT EXISTS idx_historical_bookings_orderNum ON historical_bookings(orderNum)');

    // Seed initial users if empty
    const userCountRes = await pool.query("SELECT count(*) as count FROM users");
    if (parseInt(userCountRes.rows[0].count) === 0) {
      const initialUsers = [
        { id: "U1", name: "Admin User", email: "admin@autoflow.com", password: "password", role: "Admin", isActive: 1 },
        { id: "U10", name: "DMS User", email: "dms@autoflow.com", password: "password", role: "DMS", isActive: 1 },
        { id: "U4", name: "Cashier User", email: "cashier@autoflow.com", password: "password", role: "Cashier", isActive: 1 },
        { id: "U5", name: "Finance User", email: "finance@autoflow.com", password: "password", role: "Finance", isActive: 1 },
        { id: "U6", name: "Insurance User", email: "insurance@autoflow.com", password: "password", role: "Insurance", isActive: 1 },
        { id: "U7", name: "RTO User", email: "rto@autoflow.com", password: "password", role: "RTO", isActive: 1 },
        { id: "U8", name: "Delivery User", email: "delivery@autoflow.com", password: "password", role: "Delivery", isActive: 1 },
        { id: "U9", name: "PSF User", email: "psf@autoflow.com", password: "password", role: "PSF", isActive: 1 },
        { id: "U11", name: "CCM User", email: "ccm@autoflow.com", password: "password", role: "CCM", isActive: 1 },
        { id: "U12", name: "Accounts User", email: "accounts@autoflow.com", password: "password", role: "Accounts", isActive: 1 },
        { id: "U13", name: "Bank User", email: "bank@autoflow.com", password: "password", role: "Bank", isActive: 1 },
      ];
      for (const u of initialUsers) {
        await pool.query(
          "INSERT INTO users (id, name, email, password, role, isActive) VALUES ($1, $2, $3, $4, $5, $6)",
          [u.id, u.name, u.email, u.password, u.role, u.isActive]
        );
      }
    } else {
      // Migration: Ensure DMS User exists
      const dmsUserRes = await pool.query("SELECT id FROM users WHERE email = $1", ["dms@autoflow.com"]);
      if (dmsUserRes.rows.length === 0) {
        await pool.query(
          "INSERT INTO users (id, name, email, password, role, isActive) VALUES ($1, $2, $3, $4, $5, $6)",
          ["U10", "DMS User", "dms@autoflow.com", "password", "DMS", 1]
        );
      }
    }
  } catch (error) {
    console.error("Database initialization error:", error);
  }
};

initDB();

async function startServer() {
  
function parseCSVDate(dateStr: any): string | null {
  if (!dateStr) return null;
  let s = String(dateStr).trim();
  if (s === '') return null;
  
  // If it's already an ISO string or contains time, try parsing directly first
  if (s.includes('T') || s.includes(':')) {
    const d = new Date(s);
    if (!isNaN(d.getTime())) return d.toISOString();
  }
  
  const parts = s.split(/[-/ ]/);
  if (parts.length === 3) {
    const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const monthIndex = monthNames.findIndex(m => m.toLowerCase() === parts[1].toLowerCase());
    
    if (monthIndex !== -1) {
       let year = parts[2];
       if (year.length === 2) year = `20${year}`;
       s = `${year}-${String(monthIndex + 1).padStart(2, '0')}-${parts[0].padStart(2, '0')}T00:00:00.000Z`;
    } else if (parts[0].length === 4) {
       s = `${parts[0]}-${parts[1].padStart(2, '0')}-${parts[2].padStart(2, '0')}T00:00:00.000Z`;
    } else if (parseInt(parts[0]) > 12) {
       let year = parts[2];
       if (year.length === 2) year = `20${year}`;
       s = `${year}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}T00:00:00.000Z`;
    } else if (parseInt(parts[1]) > 12) {
       let year = parts[2];
       if (year.length === 2) year = `20${year}`;
       s = `${year}-${parts[0].padStart(2, '0')}-${parts[1].padStart(2, '0')}T00:00:00.000Z`;
    } else {
       // Default to DD-MM-YYYY if ambiguous
       let year = parts[2];
       if (year.length === 2) year = `20${year}`;
       s = `${year}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}T00:00:00.000Z`;
    }
  }
  
  const d = new Date(s);
  if (!isNaN(d.getTime())) {
    return d.toISOString();
  }
  return null;
}

const app = express();
  const PORT = 3000;

  app.use(cors());
  app.use(express.json({ limit: "50mb" }));

  // Middleware to check role
  const checkRole = (roles: string[]) => {
    return (req: express.Request, res: express.Response, next: express.NextFunction) => {
      const userRole = req.headers["x-user-role"] as string;
      if (!userRole || !roles.includes(userRole)) {
        return res.status(403).json({ error: "Forbidden" });
      }
      next();
    };
  };

  // Auth API
  app.post("/api/login", async (req, res) => {
    const { email, password } = req.body;
    try {
      const branchesJsonQuery = usePostgres 
        ? `(SELECT COALESCE(json_agg(json_build_object('id', b.id, 'name', b.name, 'code', b.code)), '[]') 
            FROM user_branches ub 
            JOIN branches b ON ub."branchId" = b.id 
            WHERE ub."userId" = u.id)`
        : `(SELECT json_group_array(json_object('id', b.id, 'name', b.name, 'code', b.code)) 
            FROM user_branches ub 
            JOIN branches b ON ub."branchId" = b.id 
            WHERE ub."userId" = u.id)`;

      const query = `
        SELECT u.*, 
               ${branchesJsonQuery} as branches_json
        FROM users u 
        WHERE u.email = $1 AND u.password = $2 AND u.isActive = 1
      `;
      const userRes = await pool.query(query, [email, password]);
      const user = userRes.rows[0];
      if (user) {
        let branches = [];
        try {
          if (user.branches_json) {
             if (typeof user.branches_json === 'string') {
               branches = JSON.parse(user.branches_json);
               if (typeof branches === 'string') branches = JSON.parse(branches);
             } else if (Array.isArray(user.branches_json)) {
               branches = user.branches_json;
             }
          }
        } catch(e) {}
        
        res.json({ 
          ...user, 
          isActive: !!(user.isActive || user.isactive),
          branchIds: branches.map((b: any) => b.id),
          branches: branches
        });
      } else {
        res.status(401).json({ error: "Invalid credentials" });
      }
    } catch (e) {
      console.error("Login error:", e);
      res.status(500).json({ error: "Database error" });
    }
  });

  // Users API - Admin only
  app.get("/api/branches", checkRole(["Admin"]), async (req, res) => {
    try {
      const branchesRes = await pool.query("SELECT * FROM branches");
      res.json(branchesRes.rows);
    } catch (e) {
      console.error("Fetch branches error:", e);
      res.status(500).json({ error: "Database error" });
    }
  });

  app.get("/api/locations", checkRole(["Admin"]), async (req, res) => {
    try {
      const result = await pool.query(`
        SELECT DISTINCT locCd as code 
        FROM bookings 
        WHERE locCd IS NOT NULL AND locCd != ''
        UNION
        SELECT DISTINCT locCd as code 
        FROM historical_bookings 
        WHERE locCd IS NOT NULL AND locCd != ''
        ORDER BY code
      `);
      res.json(result.rows);
    } catch (e) {
      console.error("Fetch locations error:", e);
      res.status(500).json({ error: "Database error" });
    }
  });

  app.post("/api/branches", checkRole(["Admin"]), async (req, res) => {
    const { id, name, code } = req.body;
    try {
      // Check if code already exists
      const existingCode = await pool.query("SELECT * FROM branches WHERE code = $1", [code]);
      if (existingCode.rows.length > 0) {
        return res.status(400).json({ error: `Branch with code '${code}' already exists.` });
      }

      await pool.query(
        "INSERT INTO branches (id, name, code) VALUES ($1, $2, $3)",
        [id, name, code]
      );
      res.status(201).json({ id, name, code });
    } catch (e: any) {
      console.error("Error adding branch:", e);
      // If it's a unique constraint error from the DB (e.g. name), we catch it here
      if (e.message?.includes('UNIQUE') || e.message?.includes('duplicate key')) {
         return res.status(400).json({ error: "A branch with this name already exists." });
      }
      res.status(400).json({ error: e.message || "Failed to add branch" });
    }
  });

  app.patch("/api/branches/:id", checkRole(["Admin"]), async (req, res) => {
    const { id } = req.params;
    const { name, code } = req.body;
    try {
      // Check if code already exists for a DIFFERENT branch
      const existingCode = await pool.query("SELECT * FROM branches WHERE code = $1 AND id != $2", [code, id]);
      if (existingCode.rows.length > 0) {
        return res.status(400).json({ error: `Branch with code '${code}' already exists.` });
      }

      await pool.query(
        "UPDATE branches SET name = $1, code = $2 WHERE id = $3",
        [name, code, id]
      );
      res.json({ success: true });
    } catch (e: any) {
      console.error("Error updating branch:", e);
      if (e.message?.includes('UNIQUE') || e.message?.includes('duplicate key')) {
         return res.status(400).json({ error: "A branch with this name already exists." });
      }
      res.status(400).json({ error: e.message || "Failed to update branch" });
    }
  });

  app.delete("/api/branches/:id", checkRole(["Admin"]), async (req, res) => {
    try {
      await pool.query("DELETE FROM branches WHERE id = $1", [req.params.id]);
      res.json({ success: true });
    } catch (e) {
      res.status(500).json({ error: "Database error" });
    }
  });

  app.get("/api/users", checkRole(["Admin"]), async (req, res) => {
    try {
      const userEmail = req.headers["x-user-email"] as string;
      let branchIdsFilter: string[] = [];
      
      if (userEmail) {
        const userRes = await pool.query('SELECT id FROM users WHERE email = $1', [userEmail]);
        if (userRes.rows.length > 0) {
          const userId = userRes.rows[0].id;
          const branchesRes = await pool.query('SELECT "branchId" FROM user_branches WHERE "userId" = $1', [userId]);
          branchIdsFilter = branchesRes.rows.map(r => r.branchId || r.branchid);
        }
      }

      const branchesJsonQuery = usePostgres 
        ? `(SELECT COALESCE(json_agg(json_build_object('id', b.id, 'name', b.name, 'code', b.code)), '[]') 
            FROM user_branches ub 
            JOIN branches b ON ub."branchId" = b.id 
            WHERE ub."userId" = u.id)`
        : `(SELECT json_group_array(json_object('id', b.id, 'name', b.name, 'code', b.code)) 
            FROM user_branches ub 
            JOIN branches b ON ub."branchId" = b.id 
            WHERE ub."userId" = u.id)`;

      let query = `
        SELECT u.*, 
               ${branchesJsonQuery} as branches_json
        FROM users u 
      `;
      const params: any[] = [];

      if (branchIdsFilter.length > 0) {
        if (usePostgres) {
          query += ` WHERE EXISTS (SELECT 1 FROM user_branches ub WHERE ub."userId" = u.id AND ub."branchId" = ANY($1))`;
          params.push(branchIdsFilter);
        } else {
          const placeholders = branchIdsFilter.map(() => '?').join(',');
          query += ` WHERE EXISTS (SELECT 1 FROM user_branches ub WHERE ub."userId" = u.id AND ub."branchId" IN (${placeholders}))`;
          params.push(...branchIdsFilter);
        }
      }

      const usersRes = await pool.query(query, params);
      res.json(usersRes.rows.map(u => {
        let branches = [];
        try {
          if (u.branches_json) {
             if (typeof u.branches_json === 'string') {
               branches = JSON.parse(u.branches_json);
               if (typeof branches === 'string') branches = JSON.parse(branches);
             } else if (Array.isArray(u.branches_json)) {
               branches = u.branches_json;
             }
          }
        } catch(e) {}
        
        return { 
          ...u, 
          isActive: !!(u.isActive || u.isactive),
          branchIds: branches.map((b: any) => b.id),
          branches: branches
        };
      }));
    } catch (e) {
      console.error("Fetch users error:", e);
      res.status(500).json({ error: "Database error" });
    }
  });

  app.post("/api/users", checkRole(["Admin"]), async (req, res) => {
    const { id, name, email, password, role, isActive } = req.body;
    let { branchIds } = req.body;
    
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      
      const userEmail = req.headers["x-user-email"] as string;
      if (userEmail) {
        const userRes = await client.query('SELECT id FROM users WHERE email = $1', [userEmail]);
        if (userRes.rows.length > 0) {
          const adminId = userRes.rows[0].id;
          const adminBranchesRes = await client.query('SELECT "branchId" FROM user_branches WHERE "userId" = $1', [adminId]);
          if (adminBranchesRes.rows.length > 0) {
            // Force branchIds to Admin's branches if they have specific branches assigned
            branchIds = adminBranchesRes.rows.map(r => r.branchId || r.branchid);
          }
        }
      }

      await client.query(
        'INSERT INTO users (id, name, email, password, role, isActive) VALUES ($1, $2, $3, $4, $5, $6)',
        [id, name, email, password, role, isActive ? 1 : 0]
      );
      
      if (branchIds && Array.isArray(branchIds)) {
        for (const branchId of branchIds) {
          await client.query(
            'INSERT INTO user_branches ("userId", "branchId") VALUES ($1, $2)',
            [id, branchId]
          );
        }
      }
      
      await client.query('COMMIT');
      res.status(201).json({ id, name, email, role, isActive, branchIds });
    } catch (e) {
      await client.query('ROLLBACK');
      res.status(400).json({ error: "Email already exists or invalid data" });
    } finally {
      client.release();
    }
  });

  app.patch("/api/users/:id", checkRole(["Admin"]), async (req, res) => {
    const { id } = req.params;
    const updates = req.body;
    const branchIds = updates.branchIds;
    
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      
      const userEmail = req.headers["x-user-email"] as string;
      let canUpdateBranches = true;
      if (userEmail) {
        const userRes = await client.query('SELECT id FROM users WHERE email = $1', [userEmail]);
        if (userRes.rows.length > 0) {
          const adminId = userRes.rows[0].id;
          const adminBranchesRes = await client.query('SELECT "branchId" FROM user_branches WHERE "userId" = $1', [adminId]);
          if (adminBranchesRes.rows.length > 0) {
            // Branch Admins cannot change branch assignments
            canUpdateBranches = false;
          }
        }
      }

      // Filter out invalid columns
      const validColumns = ["name", "email", "password", "role", "isActive"];
      const filteredUpdates: any = {};
      for (const key of validColumns) {
        if (updates[key] !== undefined) {
          if (key === "password" && updates[key] === "") {
            continue; // Skip empty password
          }
          filteredUpdates[key] = updates[key];
        }
      }
      
      if (Object.keys(filteredUpdates).length > 0) {
        const fields = Object.keys(filteredUpdates).map((k, i) => `${k} = $${i + 1}`).join(", ");
        const values = Object.values(filteredUpdates).map(v => typeof v === "boolean" ? (v ? 1 : 0) : v);
        await client.query(`UPDATE users SET ${fields} WHERE id = $${values.length + 1}`, [...values, id]);
      }
      
      if (canUpdateBranches && branchIds !== undefined) {
        // Delete existing branches
        await client.query('DELETE FROM user_branches WHERE "userId" = $1', [id]);
        
        // Insert new branches
        if (Array.isArray(branchIds)) {
          for (const branchId of branchIds) {
            await client.query(
              'INSERT INTO user_branches ("userId", "branchId") VALUES ($1, $2)',
              [id, branchId]
            );
          }
        }
      }
      
      await client.query('COMMIT');
      res.json({ success: true });
    } catch (e: any) {
      await client.query('ROLLBACK');
      if (e.message && e.message.includes('UNIQUE constraint failed')) {
        return res.status(400).json({ error: "Email already exists" });
      }
      console.error("Update user error:", e);
      res.status(500).json({ error: "Database error" });
    } finally {
      client.release();
    }
  });

  app.delete("/api/users/:id", checkRole(["Admin"]), async (req, res) => {
    try {
      const userEmail = req.headers["x-user-email"] as string;
      if (userEmail) {
        const adminRes = await pool.query('SELECT id FROM users WHERE email = $1', [userEmail]);
        if (adminRes.rows.length > 0) {
          const adminId = adminRes.rows[0].id;
          const adminBranchesRes = await pool.query('SELECT "branchId" FROM user_branches WHERE "userId" = $1', [adminId]);
          
          if (adminBranchesRes.rows.length > 0) {
            const adminBranchIds = adminBranchesRes.rows.map(r => r.branchId || r.branchid);
            // Check if the user to delete belongs to the same branch
            const targetUserRes = await pool.query('SELECT "branchId" FROM user_branches WHERE "userId" = $1', [req.params.id]);
            if (targetUserRes.rows.length > 0) {
              const targetBranchIds = targetUserRes.rows.map(r => r.branchId || r.branchid);
              // Check if there is any intersection between admin branches and target user branches
              const hasCommonBranch = targetBranchIds.some(id => adminBranchIds.includes(id));
              if (!hasCommonBranch) {
                return res.status(403).json({ error: "Forbidden: Cannot delete user from another branch" });
              }
            }
          }
        }
      }

      await pool.query("DELETE FROM users WHERE id = $1", [req.params.id]);
      res.json({ success: true });
    } catch (e) {
      res.status(500).json({ error: "Database error" });
    }
  });

  // Bookings API
  app.get("/api/bookings", async (req, res) => {
    try {
      const userRole = req.headers["x-user-role"] as string;
      const userEmail = req.headers["x-user-email"] as string;
      
      let bookingsQuery = "SELECT * FROM bookings";
      const params: any[] = [];
      
      if (userEmail) {
        // Get user's branches
        const userRes = await pool.query('SELECT id FROM users WHERE email = $1', [userEmail]);
        if (userRes.rows.length > 0) {
          const userId = userRes.rows[0].id;
          const branchesRes = await pool.query('SELECT "branchId" FROM user_branches WHERE "userId" = $1', [userId]);
          
          if (branchesRes.rows.length > 0) {
            const branchIds = branchesRes.rows.map(r => r.branchId || r.branchid);
            
            if (usePostgres) {
              const branchCodesRes = await pool.query('SELECT code FROM branches WHERE id = ANY($1)', [branchIds]);
              if (branchCodesRes.rows.length > 0) {
                const codes = branchCodesRes.rows.map(r => r.code);
                bookingsQuery = 'SELECT * FROM bookings WHERE locCd = ANY($1)';
                params.push(codes);
              }
            } else {
              const placeholders = branchIds.map(() => '?').join(',');
              const branchCodesRes = await pool.query(`SELECT code FROM branches WHERE id IN (${placeholders})`, branchIds);
              if (branchCodesRes.rows.length > 0) {
                const codes = branchCodesRes.rows.map(r => r.code);
                const codePlaceholders = codes.map(() => '?').join(',');
                bookingsQuery = `SELECT * FROM bookings WHERE locCd IN (${codePlaceholders})`;
                params.push(...codes);
              }
            }
          }
        }
      }

      const bookingsRes = await pool.query(bookingsQuery, params);
      const bookings = bookingsRes.rows;
      
      let logs = [];
      if (bookings.length > 0) {
        const bookingIds = bookings.map(b => b.id);
        if (usePostgres) {
          const logsRes = await pool.query("SELECT * FROM stage_logs WHERE bookingId = ANY($1)", [bookingIds]);
          logs = logsRes.rows;
        } else {
          const chunkSize = 100;
          for (let i = 0; i < bookingIds.length; i += chunkSize) {
            const chunk = bookingIds.slice(i, i + chunkSize);
            const placeholders = chunk.map(() => '?').join(',');
            const logsRes = await pool.query(`SELECT * FROM stage_logs WHERE bookingId IN (${placeholders})`, chunk);
            logs.push(...logsRes.rows);
          }
        }
      }
      
      const formattedBookings = bookings.map(b => ({
        id: b.id,
        tlBookingNumber: b.tlBookingNumber || b.tlbookingnumber,
        customerId: b.customerId || b.customerid,
        customer: {
          id: b.customerId || b.customerid,
          name: b.customerName || b.customername,
          phone: b.customerPhone || b.customerphone,
          email: b.customerEmail || b.customeremail,
          address: b.customerAddress || b.customeraddress
        },
        vehicle: {
          model: b.vehicleModel || b.vehiclemodel,
          variant: b.vehicleVariant || b.vehiclevariant,
          color: b.vehicleColor || b.vehiclecolor,
          vin: b.vehicleVin || b.vehiclevin,
          chassis: b.vehicleChassis || b.vehiclechassis,
          engineNo: b.vehicleEngineNo || b.vehicleengineno
        },
        salesExec: b.salesExec || b.salesexec,
        dseName: b.dseName || b.dsename,
        tlName: b.tlName || b.tlname,
        status: b.status,
        bookingDate: b.bookingDate || b.bookingdate,
        expectedDelivery: b.expectedDelivery || b.expecteddelivery,
        pendingReason: b.pendingReason || b.pendingreason,
        dmsNumber: b.dmsNumber || b.dmsnumber,
        invoiceNumber: b.invoiceNumber || b.invoicenumber,
        financeReference: b.financeReference || b.financereference,
        insurancePolicyNumber: b.insurancePolicyNumber || b.insurancepolicynumber,
        rtoRegistrationNumber: b.rtoRegistrationNumber || b.rtoregistrationnumber,
        enquiryNo: b.enquiryNo || b.enquiryno,
        orderNum: b.orderNum || b.ordernum,
        locCd: b.locCd || b.loccd,
        cityDesc: b.cityDesc || b.citydesc,
        modelDesc: b.modelDesc || b.modeldesc,
        fuelDesc: b.fuelDesc || b.fueldesc,
        variantCd: b.variantCd || b.variantcd,
        variantDesc: b.variantDesc || b.variantdesc,
        colorCode: b.colorCode || b.colorcode,
        colorDesc: b.colorDesc || b.colordesc,
        teamLeadName: b.teamLeadName || b.teamleadname,
        salesManCd: b.salesManCd || b.salesmancd,
        empName: b.empName || b.empname,
        district: b.district,
        retailDate: b.retailDate || b.retaildate,
        year: b.year,
        month: b.month,
        logs: logs.filter(l => l.bookingId === b.id || l.bookingid === b.id).map(l => ({
          ...l,
          bookingId: l.bookingId || l.bookingid,
          updatedBy: l.updatedBy || l.updatedby,
          updatedAt: l.updatedAt || l.updatedat,
          metadata: l.metadata ? JSON.parse(l.metadata) : undefined
        }))
      }));
      res.json(formattedBookings);
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: "Database error" });
    }
  });

  app.post("/api/bookings", checkRole(["Admin", "DMS"]), async (req, res) => {
    const bookings: any[] = Array.isArray(req.body) ? req.body : [req.body];
    
    const client = await pool.connect();
    try {
      const userEmail = req.headers["x-user-email"] as string;
      let adminBranchCodes: string[] = [];
      let allBranchCodes: string[] = [];
      
      const allBranchesRes = await client.query('SELECT code FROM branches');
      allBranchCodes = allBranchesRes.rows.map(r => r.code);

      if (userEmail) {
        const userRes = await client.query('SELECT id FROM users WHERE email = $1', [userEmail]);
        if (userRes.rows.length > 0) {
          const userId = userRes.rows[0].id;
          const branchesRes = await client.query('SELECT "branchId" FROM user_branches WHERE "userId" = $1', [userId]);
          if (branchesRes.rows.length > 0) {
            const branchIds = branchesRes.rows.map(r => r.branchId || r.branchid);
            if (usePostgres) {
              const branchCodesRes = await client.query('SELECT code FROM branches WHERE id = ANY($1)', [branchIds]);
              adminBranchCodes = branchCodesRes.rows.map(r => r.code);
            } else {
              const placeholders = branchIds.map(() => '?').join(',');
              const branchCodesRes = await client.query(`SELECT code FROM branches WHERE id IN (${placeholders})`, branchIds);
              adminBranchCodes = branchCodesRes.rows.map(r => r.code);
            }
          }
        }
      }

      await client.query('BEGIN');
      
      const chunkSize = 50;
      for (let i = 0; i < bookings.length; i += chunkSize) {
        const chunk = bookings.slice(i, i + chunkSize);
        await Promise.all(chunk.map(async (b) => {
        const bookingDate = parseCSVDate(b.bookingDate) || new Date().toISOString();
        const retailDateStr = b.retailDate || b.RetailDate || b['Retail Date'] || b.Inv_dt || b.inv_dt || b.INV_DT || b['Inv_dt'] || "";
        const retailDate = parseCSVDate(retailDateStr);
        const year = parseInt(bookingDate.substring(0, 4));
        const month = parseInt(bookingDate.substring(5, 7));
        // If user has multiple branches, we rely on the locCd from the booking data.
        // If they only have one branch, we can default to it if locCd is missing.
        let locCd = b.locCd || b.LocCd || b['Branch Code'] || (adminBranchCodes.length === 1 ? adminBranchCodes[0] : "");
        
        if (locCd) {
            const matchedCode = allBranchCodes.find(code => locCd === code || locCd.includes(code));
            if (matchedCode) {
                locCd = matchedCode;
            }
        }

        // Validate that the user is allowed to insert data for this locCd
        let isAuthorized = adminBranchCodes.length === 0; // Super Admin
        if (adminBranchCodes.length > 0 && locCd) {
           isAuthorized = adminBranchCodes.includes(locCd);
        }
        
        if (!isAuthorized && adminBranchCodes.length > 0) {
           console.warn(`User attempted to insert booking for unauthorized locCd: ${locCd}`);
           throw new Error(`Unauthorized branch code: ${locCd}`);
        }
        
        let tlBookingNumber = b.tlBookingNumber;
        if (locCd && tlBookingNumber && !tlBookingNumber.startsWith(locCd) && !tlBookingNumber.startsWith('TL-IMP-')) {
           // If it's just the order number, prefix it with locCd
           if (b.orderNum && tlBookingNumber === b.orderNum) {
             tlBookingNumber = `${locCd}-${b.orderNum}`;
           }
        }

        const insertBookingQuery = `
          INSERT INTO bookings (
            id, tlBookingNumber, customerId, customerName, customerPhone, customerEmail, customerAddress,
            vehicleModel, vehicleVariant, vehicleColor, vehicleVin, vehicleChassis, vehicleEngineNo,
            salesExec, dseName, tlName, status, bookingDate, expectedDelivery, retailDate, pendingReason,
            dmsNumber, invoiceNumber, financeReference, insurancePolicyNumber, rtoRegistrationNumber,
            enquiryNo, orderNum, locCd, cityDesc, modelDesc, fuelDesc, variantCd, variantDesc, colorCode, colorDesc, teamLeadName, salesManCd, empName, district,
            year, month
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28, $29, $30, $31, $32, $33, $34, $35, $36, $37, $38, $39, $40, $41, $42)
          ON CONFLICT(tlBookingNumber) DO UPDATE SET
            customerName=EXCLUDED.customerName, customerPhone=EXCLUDED.customerPhone,
            customerEmail=EXCLUDED.customerEmail, customerAddress=EXCLUDED.customerAddress,
            vehicleModel=EXCLUDED.vehicleModel, vehicleVariant=EXCLUDED.vehicleVariant,
            vehicleColor=EXCLUDED.vehicleColor, 
            vehicleVin=COALESCE(NULLIF(EXCLUDED.vehicleVin, ''), bookings.vehicleVin), 
            vehicleChassis=COALESCE(NULLIF(EXCLUDED.vehicleChassis, ''), bookings.vehicleChassis), 
            vehicleEngineNo=COALESCE(NULLIF(EXCLUDED.vehicleEngineNo, ''), bookings.vehicleEngineNo),
            salesExec=EXCLUDED.salesExec, dseName=EXCLUDED.dseName, tlName=EXCLUDED.tlName,
            status=EXCLUDED.status, bookingDate=EXCLUDED.bookingDate, expectedDelivery=EXCLUDED.expectedDelivery, retailDate=EXCLUDED.retailDate,
            pendingReason=EXCLUDED.pendingReason, dmsNumber=EXCLUDED.dmsNumber, 
            invoiceNumber=COALESCE(NULLIF(EXCLUDED.invoiceNumber, ''), bookings.invoiceNumber),
            financeReference=EXCLUDED.financeReference, insurancePolicyNumber=EXCLUDED.insurancePolicyNumber,
            rtoRegistrationNumber=EXCLUDED.rtoRegistrationNumber,
            enquiryNo=EXCLUDED.enquiryNo, orderNum=EXCLUDED.orderNum, locCd=EXCLUDED.locCd, cityDesc=EXCLUDED.cityDesc, modelDesc=EXCLUDED.modelDesc,
            fuelDesc=EXCLUDED.fuelDesc, variantCd=EXCLUDED.variantCd, variantDesc=EXCLUDED.variantDesc, colorCode=EXCLUDED.colorCode,
            colorDesc=EXCLUDED.colorDesc, teamLeadName=EXCLUDED.teamLeadName, salesManCd=EXCLUDED.salesManCd, empName=EXCLUDED.empName, district=EXCLUDED.district,
            year=EXCLUDED.year, month=EXCLUDED.month
          RETURNING id
        `;

        const bookingId = b.id || `BKG-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        const result = await client.query(insertBookingQuery, [
          bookingId, tlBookingNumber, b.customerId || `CUST-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`, b.customer?.name || b.customerName || 'Unknown', b.customer?.phone || 'Unknown', b.customer?.email || '', b.customer?.address || '',
          b.vehicle?.model || b.modelDesc || 'Unknown', b.vehicle?.variant || b.variantDesc || 'Unknown', b.vehicle?.color || b.colorDesc || 'Unknown', b.vehicle?.vin || '', b.vehicle?.chassis || '', b.vehicle?.engineNo || '',
          b.salesExec || '', b.dseName || '', b.tlName || b.teamLeadName || '', b.status, bookingDate, b.expectedDelivery || new Date().toISOString(), retailDate, b.pendingReason || null,
          b.dmsNumber || null, b.invoiceNumber || null, b.financeReference || null, b.insurancePolicyNumber || null, b.rtoRegistrationNumber || null,
          b.enquiryNo || null, b.orderNum || null, locCd || null, b.cityDesc || null, b.modelDesc || null, b.fuelDesc || null, b.variantCd || null, b.variantDesc || null, b.colorCode || null, b.colorDesc || null, b.teamLeadName || null, b.salesManCd || null, b.empName || null, b.district || null,
          year, month
        ]);
        
        if (!result.rows || result.rows.length === 0) {
          console.error("Failed to get ID after insert/update for booking:", tlBookingNumber);
          return;
        }
        const actualBookingId = result.rows[0].id;
        
        if (b.logs && b.logs.length > 0) {
          await client.query('DELETE FROM stage_logs WHERE bookingId = $1', [actualBookingId]);
          for (const log of b.logs) {
            await client.query(`
              INSERT INTO stage_logs (id, bookingId, stage, updatedBy, updatedAt, comments, metadata)
              VALUES ($1, $2, $3, $4, $5, $6, $7)
            `, [
              log.id || `LOG-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`, 
              actualBookingId, log.stage, log.updatedBy, log.updatedAt, log.comments, 
              log.metadata ? JSON.stringify(log.metadata) : null
            ]);
          }
        }
      }));
      }
      
      await client.query('COMMIT');
      res.status(201).json({ success: true });
    } catch (e) {
      await client.query('ROLLBACK');
      console.error(e);
      res.status(400).json({ error: "Failed to save bookings" });
    } finally {
      client.release();
    }
  });

  app.patch("/api/bookings/:id", async (req, res) => {
    const { id } = req.params;
    const updates = req.body;
    
    // Handle nested objects (customer, vehicle)
    const flatUpdates: any = {};
    if (updates.customer) {
      flatUpdates.customerName = updates.customer.name;
      flatUpdates.customerPhone = updates.customer.phone;
      flatUpdates.customerEmail = updates.customer.email;
      flatUpdates.customerAddress = updates.customer.address;
    }
    if (updates.vehicle) {
      flatUpdates.vehicleModel = updates.vehicle.model;
      flatUpdates.vehicleVariant = updates.vehicle.variant;
      flatUpdates.vehicleColor = updates.vehicle.color;
      flatUpdates.vehicleVin = updates.vehicle.vin;
      flatUpdates.vehicleChassis = updates.vehicle.chassis;
      flatUpdates.vehicleEngineNo = updates.vehicle.engineNo;
    }
    
    // Other fields
    const directFields = ["tlBookingNumber", "salesExec", "dseName", "tlName", "status", "bookingDate", "expectedDelivery", "pendingReason", "dmsNumber", "invoiceNumber", "financeReference", "insurancePolicyNumber", "rtoRegistrationNumber", "enquiryNo", "orderNum", "locCd", "cityDesc", "modelDesc", "fuelDesc", "variantCd", "variantDesc", "colorCode", "colorDesc", "teamLeadName", "salesManCd", "empName", "district"];
    directFields.forEach(f => {
      if (updates[f] !== undefined) {
        flatUpdates[f] = updates[f];
        if (f === "bookingDate" && updates[f]) {
          flatUpdates.year = parseInt(updates[f].substring(0, 4));
          flatUpdates.month = parseInt(updates[f].substring(5, 7));
        }
      }
    });

    const fields = Object.keys(flatUpdates).map((k, i) => `${k} = $${i + 1}`).join(", ");
    const values = Object.values(flatUpdates);
    
    if (fields) {
      try {
        await pool.query(`UPDATE bookings SET ${fields} WHERE id = $${values.length + 1}`, [...values, id]);
      } catch (e) {
        console.error(e);
        return res.status(500).json({ error: "Database error" });
      }
    }
    res.json({ success: true });
  });

  app.post("/api/bookings/:id/stage", async (req, res) => {
    const { id } = req.params;
    const { nextStage, log } = req.body;
    const role = req.headers["x-user-role"] as string;

    // Define role access in backend too
    const ALL_STAGES = ["DMS Booking Entry", "Payment Verification", "Finance Login", "Bank Processing", "Disposed", "Invoice Generation", "Maruti Suzuki Rewards", "Insurance Punching", "Warranty Punching", "Tally Invoice", "RTO Registration", "Delivery Process", "PSF", "Completed"];
    
    const ROLE_ACCESS: Record<string, string[]> = {
      Admin: ALL_STAGES,
      DMS: ["DMS Booking Entry", "Invoice Generation", "Warranty Punching"],
      Cashier: ["Payment Verification"],
      Finance: ["Finance Login", "Bank Processing", "Disposed"],
      Insurance: ["Insurance Punching"],
      RTO: ["RTO Registration"],
      Delivery: ["Delivery Process"],
      PSF: ["PSF"],
      CCM: ["Maruti Suzuki Rewards", "Delivery Process", "PSF"],
      Accounts: ["Tally Invoice"],
      Bank: ["Bank Processing"],
    };

    try {
      const bookingRes = await pool.query('SELECT status, orderNum, locCd, tlBookingNumber FROM bookings WHERE id = $1', [id]);
      const booking = bookingRes.rows[0];
      if (!booking) return res.status(404).json({ error: "Booking not found" });

      if (!ROLE_ACCESS[role] || !ROLE_ACCESS[role].includes(booking.status)) {
        return res.status(403).json({ error: "You don't have permission to update this stage" });
      }
      
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        
        // Update status and clear pending reason
        await client.query('UPDATE bookings SET status = $1, pendingReason = NULL WHERE id = $2', [nextStage, id]);
        
        // Set retailDate if moving to Completed or Delivery Process and retailDate is null
        if (nextStage === "Completed" || nextStage === "Delivery Process" || nextStage === "PSF Completed") {
          await client.query('UPDATE bookings SET retailDate = $1 WHERE id = $2 AND retailDate IS NULL', [new Date().toISOString(), id]);
        }
        
        const invoiceStageIndex = ALL_STAGES.indexOf("Invoice Generation");
        const nextStageIndex = ALL_STAGES.indexOf(nextStage);
        
        // If moving to Invoice Generation or later, try to fetch from retail_data
        if (nextStageIndex >= invoiceStageIndex) {
          const orderNumToMatch = String(booking.orderNum || booking.ordernum || "").trim();
          const tlBookingNumToMatch = String(booking.tlBookingNumber || booking.tlbookingnumber || "").trim();
          
          if (orderNumToMatch || tlBookingNumToMatch) {
            const retailMatchRes = await client.query(`
              SELECT * FROM retail_data 
              WHERE (TRIM(ordernum) = $1 AND $1 != '') OR (TRIM(ordernum) = $2 AND $2 != '')
              ORDER BY loccd DESC LIMIT 1
            `, [orderNumToMatch, tlBookingNumToMatch]);
            
            const retailMatch = retailMatchRes.rows[0];
            if (retailMatch) {
              await client.query('UPDATE bookings SET vehicleChassis = $1, vehicleEngineNo = $2, invoiceNumber = $3, vehicleVin = $4 WHERE id = $5',
                [retailMatch.chassis, retailMatch.engine, retailMatch.invno || retailMatch.invNo, retailMatch.vin, id]);
            }
          }
        }

        // Update metadata fields if present in log.metadata
        if (log.metadata) {
          const metadataFields = ["dmsNumber", "invoiceNumber", "financeReference", "insurancePolicyNumber", "rtoRegistrationNumber"];
          for (const f of metadataFields) {
            if (log.metadata[f] && String(log.metadata[f]).trim() !== "") {
              await client.query(`UPDATE bookings SET ${f} = $1 WHERE id = $2`, [log.metadata[f], id]);
            }
          }
        }

        await client.query(`
          INSERT INTO stage_logs (id, bookingId, stage, updatedBy, updatedAt, comments, metadata)
          VALUES ($1, $2, $3, $4, $5, $6, $7)
        `, [
          log.id, id, log.stage, log.updatedBy, log.updatedAt, log.comments,
          log.metadata ? JSON.stringify(log.metadata) : null
        ]);
        
        await client.query('COMMIT');
        res.json({ success: true });
      } catch (e) {
        await client.query('ROLLBACK');
        console.error(e);
        res.status(500).json({ error: "Database error" });
      } finally {
        client.release();
      }
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: "Database error" });
    }
  });

  app.post("/api/bookings/:id/pending-reason", async (req, res) => {
    const { id } = req.params;
    const { reason } = req.body;
    const role = req.headers["x-user-role"] as string;

    const ROLE_ACCESS: Record<string, string[]> = {
      Admin: ["DMS Booking Entry", "Payment Verification", "Finance Login", "Bank Processing", "Disposed", "Invoice Generation", "Maruti Suzuki Rewards", "Insurance Punching", "Warranty Punching", "Tally Invoice", "RTO Registration", "Delivery Process", "PSF", "Completed"],
      DMS: ["DMS Booking Entry", "Invoice Generation", "Warranty Punching"],
      Cashier: ["Payment Verification"],
      Finance: ["Finance Login", "Bank Processing", "Disposed"],
      Insurance: ["Insurance Punching"],
      RTO: ["RTO Registration"],
      Delivery: ["Delivery Process"],
      PSF: ["PSF"],
      CCM: ["Maruti Suzuki Rewards", "Delivery Process", "PSF"],
      Accounts: ["Tally Invoice"],
      Bank: ["Bank Processing"],
    };

    try {
      const bookingRes = await pool.query("SELECT status FROM bookings WHERE id = $1", [id]);
      const booking = bookingRes.rows[0];
      if (!booking) return res.status(404).json({ error: "Booking not found" });

      if (!ROLE_ACCESS[role] || !ROLE_ACCESS[role].includes(booking.status)) {
        return res.status(403).json({ error: "You don't have permission to update this stage" });
      }

      await pool.query('UPDATE bookings SET pendingReason = $1 WHERE id = $2', [reason || null, id]);
      res.json({ success: true });
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: "Database error" });
    }
  });

  app.post("/api/retail-data", checkRole(["Admin", "DMS"]), async (req, res) => {
    const retailData: any[] = Array.isArray(req.body) ? req.body : [req.body];
    
    const client = await pool.connect();
    try {
      const userEmail = req.headers["x-user-email"] as string;
      let adminBranchCodes: string[] = [];
      let allBranchCodes: string[] = [];
      
      const allBranchesRes = await client.query('SELECT code FROM branches');
      allBranchCodes = allBranchesRes.rows.map(r => r.code);

      if (userEmail) {
        const userRes = await client.query('SELECT id FROM users WHERE email = $1', [userEmail]);
        if (userRes.rows.length > 0) {
          const userId = userRes.rows[0].id;
          const branchesRes = await client.query('SELECT "branchId" FROM user_branches WHERE "userId" = $1', [userId]);
          if (branchesRes.rows.length > 0) {
            const branchIds = branchesRes.rows.map(r => r.branchId || r.branchid);
            if (usePostgres) {
              const branchCodesRes = await client.query('SELECT code FROM branches WHERE id = ANY($1)', [branchIds]);
              adminBranchCodes = branchCodesRes.rows.map(r => r.code);
            } else {
              const placeholders = branchIds.map(() => '?').join(',');
              const branchCodesRes = await client.query(`SELECT code FROM branches WHERE id IN (${placeholders})`, branchIds);
              adminBranchCodes = branchCodesRes.rows.map(r => r.code);
            }
          }
        }
      }

      await client.query('BEGIN');
      
      const chunkSize = 50;
      for (let i = 0; i < retailData.length; i += chunkSize) {
        const chunk = retailData.slice(i, i + chunkSize);
        await Promise.all(chunk.map(async (r) => {
        let locCd = r.locCd || r.LocCd || r['Branch Code'] || r.BRANCHCODE || r.LOCCD || (adminBranchCodes.length === 1 ? adminBranchCodes[0] : "");
        
        if (locCd) {
            const matchedCode = allBranchCodes.find(code => locCd === code || locCd.includes(code));
            if (matchedCode) {
                locCd = matchedCode;
            }
        }

        let isAuthorized = adminBranchCodes.length === 0; // Super Admin
        if (adminBranchCodes.length > 0 && locCd) {
           isAuthorized = adminBranchCodes.includes(locCd);
        }

        if (!isAuthorized && adminBranchCodes.length > 0) {
           throw new Error(`Unauthorized branch code: ${locCd}`);
        }
        const orderNumToMatch = String(r.orderNum || r.OrderNum || r['Order Number'] || r.ordernum || r.ORDERNUM || r.ORDERNUMBER || "").trim();
        
        const chassisVal = r.chassis || r.Chassis || r.CHASSIS || r.chasis || r.Chasis || r.CHASIS || "";
        const engineVal = r.engine || r.Engine || r.ENGINE || r['engine no'] || r['Engine No'] || r.engine_no || r.Engine_No || r.ENGINE_NO || r.ENGINENO || "";
        const invNoVal = r.invNo || r.InvNo || r['Invoice No'] || r.invno || r.inv_no || r.Inv_no || r.INV_NO || r['Invoice Number'] || r['Invoice No.'] || r.INVNO || r.INVOICENO || r.INVOICENUMBER || "";
        const vinVal = r.vin || r.Vin || r.VIN || "";
        
        await client.query(`
          INSERT INTO retail_data (id, ordernum, loccd, chassis, engine, invno, vin)
          VALUES ($1, $2, $3, $4, $5, $6, $7)
          ON CONFLICT(ordernum, loccd) DO UPDATE SET
            chassis=EXCLUDED.chassis, engine=EXCLUDED.engine, invno=EXCLUDED.invno, vin=EXCLUDED.vin
        `, [
          `RET-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          orderNumToMatch,
          locCd,
          chassisVal,
          engineVal,
          invNoVal,
          vinVal
        ]);

        // Update bookings with retail data
        const retailDateStr = r.retailDate || r.RetailDate || r['Retail Date'] || r.retaildate || r.RETAILDATE || r.Inv_dt || r.inv_dt || r.INV_DT || r['Inv_dt'] || r.INVDT || "";
        const retailDate = parseCSVDate(retailDateStr);
        
        if (orderNumToMatch) {
          if (retailDate) {
            await client.query(`
              UPDATE bookings 
              SET 
                vehicleChassis = COALESCE(NULLIF($1, ''), vehicleChassis), 
                vehicleEngineNo = COALESCE(NULLIF($2, ''), vehicleEngineNo), 
                invoiceNumber = COALESCE(NULLIF($3, ''), invoiceNumber), 
                vehicleVin = COALESCE(NULLIF($4, ''), vehicleVin), 
                retailDate = $5
              WHERE (TRIM(orderNum) = $6 OR TRIM(tlBookingNumber) = $7)
            `, [
              chassisVal, 
              engineVal, 
              invNoVal, 
              vinVal, 
              retailDate,
              orderNumToMatch, 
              orderNumToMatch
            ]);
          } else {
            await client.query(`
              UPDATE bookings 
              SET 
                vehicleChassis = COALESCE(NULLIF($1, ''), vehicleChassis), 
                vehicleEngineNo = COALESCE(NULLIF($2, ''), vehicleEngineNo), 
                invoiceNumber = COALESCE(NULLIF($3, ''), invoiceNumber), 
                vehicleVin = COALESCE(NULLIF($4, ''), vehicleVin)
              WHERE (TRIM(orderNum) = $5 OR TRIM(tlBookingNumber) = $6)
            `, [
              chassisVal, 
              engineVal, 
              invNoVal, 
              vinVal, 
              orderNumToMatch, 
              orderNumToMatch
            ]);
          }
        }
      }));
      }
      
      await client.query('COMMIT');
      res.status(201).json({ success: true });
    } catch (e) {
      await client.query('ROLLBACK');
      console.error(e);
      res.status(400).json({ error: "Failed to save retail data" });
    } finally {
      client.release();
    }
  });

  app.patch("/api/logs/:id", async (req, res) => {
    const { id } = req.params;
    const { comments, metadata } = req.body;
    const role = req.headers["x-user-role"] as string;

    if (!role) return res.status(403).json({ error: "Forbidden" });

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(
        'UPDATE stage_logs SET comments = $1, metadata = $2 WHERE id = $3',
        [comments, metadata ? JSON.stringify(metadata) : null, id]
      );
      
      if (metadata) {
        const logRes = await client.query('SELECT bookingId FROM stage_logs WHERE id = $1', [id]);
        if (logRes.rows.length > 0) {
          const bookingId = logRes.rows[0].bookingId || logRes.rows[0].bookingid;
          for (const f of Object.keys(metadata)) {
            if (['dmsNumber', 'invoiceNumber', 'financeReference', 'insurancePolicyNumber', 'rtoRegistrationNumber'].includes(f)) {
              if (metadata[f] && String(metadata[f]).trim() !== "") {
                await client.query(`UPDATE bookings SET ${f} = $1 WHERE id = $2`, [metadata[f], bookingId]);
              }
            }
          }
        }
      }
      
      await client.query('COMMIT');
      res.json({ success: true });
    } catch (e) {
      await client.query('ROLLBACK');
      console.error(e);
      res.status(400).json({ error: "Failed to update log" });
    } finally {
      client.release();
    }
  });

  app.delete("/api/bookings/:id", checkRole(["Admin", "DMS"]), async (req, res) => {
    const { id } = req.params;
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('DELETE FROM stage_logs WHERE bookingId = $1', [id]);
      const result = await client.query('DELETE FROM bookings WHERE id = $1', [id]);
      await client.query('COMMIT');
      
      if (result.rowCount === 0) {
        return res.status(404).json({ error: "Booking not found" });
      }
      res.json({ success: true });
    } catch (e) {
      await client.query('ROLLBACK');
      console.error(e);
      res.status(500).json({ error: "Failed to delete booking" });
    } finally {
      client.release();
    }
  });

  app.post("/api/bookings/bulk-delete", checkRole(["Admin", "DMS"]), async (req, res) => {
    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ error: "Invalid IDs" });
    }
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      
      if (usePostgres) {
        await client.query('DELETE FROM stage_logs WHERE bookingId = ANY($1)', [ids]);
        await client.query('DELETE FROM bookings WHERE id = ANY($1)', [ids]);
      } else {
        // SQLite doesn't support ANY($1), so we construct IN (?, ?, ...)
        const placeholders = ids.map(() => '?').join(',');
        await client.query(`DELETE FROM stage_logs WHERE bookingId IN (${placeholders})`, ids);
        await client.query(`DELETE FROM bookings WHERE id IN (${placeholders})`, ids);
      }
      
      await client.query('COMMIT');
      res.json({ success: true });
    } catch (e) {
      await client.query('ROLLBACK');
      console.error("Bulk delete error:", e);
      res.status(500).json({ error: "Failed to delete bookings" });
    } finally {
      client.release();
    }
  });

  app.get("/api/analytics", async (req, res) => {
    const { month, year, branchCode, tlName, dseName, model } = req.query;
    const userRole = req.headers["x-user-role"] as string;
    const userEmail = req.headers["x-user-email"] as string;
    
    let query = `
      SELECT 
        id,
        tlName, 
        teamLeadName,
        dseName, 
        salesExec,
        status, 
        year, 
        month,
        vehicleModel,
        orderNum,
        tlBookingNumber,
        bookingDate,
        retailDate,
        vehicleChassis,
        vehicleEngineNo,
        vehicleVin,
        invoiceNumber
      FROM bookings
      WHERE 1=1
    `;
    const params: any[] = [];
    let paramCount = 1;

    let adminBranchCodes: string[] = [];
    if (userEmail) {
      const userRes = await pool.query('SELECT id FROM users WHERE email = $1', [userEmail]);
      if (userRes.rows.length > 0) {
        const userId = userRes.rows[0].id;
        const branchesRes = await pool.query('SELECT "branchId" FROM user_branches WHERE "userId" = $1', [userId]);
        if (branchesRes.rows.length > 0) {
          const branchIds = branchesRes.rows.map(r => r.branchId || r.branchid);
          if (usePostgres) {
            const branchCodesRes = await pool.query('SELECT code FROM branches WHERE id = ANY($1)', [branchIds]);
            adminBranchCodes = branchCodesRes.rows.map(r => r.code);
          } else {
            const placeholders = branchIds.map(() => '?').join(',');
            const branchCodesRes = await pool.query(`SELECT code FROM branches WHERE id IN (${placeholders})`, branchIds);
            adminBranchCodes = branchCodesRes.rows.map(r => r.code);
          }
        }
      }
    }

    if (adminBranchCodes.length > 0) {
      if (branchCode && branchCode !== "ALL" && adminBranchCodes.includes(branchCode as string)) {
        query += ` AND locCd = $${paramCount}`;
        params.push(branchCode);
        paramCount++;
      } else {
        if (usePostgres) {
          query += ` AND locCd = ANY($${paramCount})`;
          params.push(adminBranchCodes);
          paramCount++;
        } else {
          const codePlaceholders = adminBranchCodes.map(() => {
            const p = `$${paramCount}`;
            paramCount++;
            return p;
          }).join(',');
          query += ` AND locCd IN (${codePlaceholders})`;
          params.push(...adminBranchCodes);
        }
      }
    } else {
      if (branchCode && branchCode !== "ALL") {
        query += ` AND locCd = $${paramCount}`;
        params.push(branchCode);
        paramCount++;
      }
    }

    if (year) {
      query += ` AND year = $${paramCount++}`;
      params.push(parseInt(year as string));
    }
    if (month) {
      query += ` AND month = $${paramCount++}`;
      params.push(parseInt(month as string));
    }
    if (tlName) {
      query += ` AND (tlName = $${paramCount} OR teamLeadName = $${paramCount})`;
      params.push(tlName);
      paramCount++;
    }
    if (dseName) {
      query += ` AND (dseName = $${paramCount} OR salesExec = $${paramCount})`;
      params.push(dseName);
      paramCount++;
    }
    if (model) {
      query += ` AND vehicleModel = $${paramCount++}`;
      params.push(model);
    }

    console.log("Analytics Query:", query);
    console.log("Analytics Params:", params);

    try {
      const currentDataRes = await pool.query(query, params);
      
      const currentBookings = currentDataRes.rows;
      const logsMap: Record<string, any> = {};
      
      if (currentBookings.length > 0) {
        const bookingIds = currentBookings.map(b => b.id);
        if (usePostgres) {
          const logsRes = await pool.query("SELECT bookingId, stage, updatedAt FROM stage_logs WHERE stage IN ('Completed', 'PSF Completed') AND bookingId = ANY($1)", [bookingIds]);
          logsRes.rows.forEach(l => {
            logsMap[l.bookingid || l.bookingId] = l;
          });
        } else {
          const chunkSize = 100;
          for (let i = 0; i < bookingIds.length; i += chunkSize) {
            const chunk = bookingIds.slice(i, i + chunkSize);
            const placeholders = chunk.map(() => '?').join(',');
            const logsRes = await pool.query(`SELECT bookingId, stage, updatedAt FROM stage_logs WHERE stage IN ('Completed', 'PSF Completed') AND bookingId IN (${placeholders})`, chunk);
            logsRes.rows.forEach(l => {
              logsMap[l.bookingid || l.bookingId] = l;
            });
          }
        }
      }

      const currentData = currentDataRes.rows.map(b => {
        const completedLog = logsMap[b.id];
        let tatDays = null;
        if (completedLog && (b.status === "Completed" || b.status === "PSF Completed")) {
          const start = new Date(b.bookingdate || b.bookingDate).getTime();
          const end = new Date(completedLog.updatedat || completedLog.updatedAt).getTime();
          const diffMs = end - start;
          if (diffMs >= 0) {
            tatDays = diffMs / (1000 * 60 * 60 * 24);
          }
        }

        const retailDate = b.retaildate || b.retailDate;
        let finalRetailDate = retailDate;
        if (!finalRetailDate && completedLog && (b.status === "Completed" || b.status === "PSF Completed")) {
          finalRetailDate = completedLog.updatedat || completedLog.updatedAt;
        }

        return {
          id: b.id,
          tlName: b.tlname || b.tlName,
          teamLeadName: b.teamleadname || b.teamLeadName,
          dseName: b.dsename || b.dseName,
          salesExec: b.salesexec || b.salesExec,
          status: b.status,
          year: b.year,
          month: b.month,
          vehicleModel: b.vehiclemodel || b.vehicleModel,
          orderNum: b.ordernum || b.orderNum,
          tlBookingNumber: b.tlbookingnumber || b.tlBookingNumber,
          bookingDate: b.bookingdate || b.bookingDate,
          retailDate: finalRetailDate,
          vehicleChassis: b.vehiclechassis || b.vehicleChassis,
          vehicleEngineNo: b.vehicleengineno || b.vehicleEngineNo,
          vehicleVin: b.vehiclevin || b.vehicleVin,
          invoiceNumber: b.invoicenumber || b.invoiceNumber,
          tatDays: tatDays
        };
      });

      // Fetch historical data for YoY comparison
      let historicalQuery = `
        SELECT 
          id,
          tlName, 
          dseName, 
          status, 
          year, 
          month,
          vehicleModel,
          orderNum,
          bookingDate,
          retailDate
        FROM historical_bookings
        WHERE 1=1
      `;
      const historicalParams: any[] = [];
      let histParamCount = 1;

      if (adminBranchCodes.length > 0) {
        if (branchCode && branchCode !== "ALL" && adminBranchCodes.includes(branchCode as string)) {
          historicalQuery += ` AND locCd = $${histParamCount++}`;
          historicalParams.push(branchCode);
        } else {
          if (usePostgres) {
            historicalQuery += ` AND locCd = ANY($${histParamCount++})`;
            historicalParams.push(adminBranchCodes);
          } else {
            const codePlaceholders = adminBranchCodes.map(() => {
              const p = `$${histParamCount}`;
              histParamCount++;
              return p;
            }).join(',');
            historicalQuery += ` AND locCd IN (${codePlaceholders})`;
            historicalParams.push(...adminBranchCodes);
          }
        }
      } else {
        if (branchCode && branchCode !== "ALL") {
          historicalQuery += ` AND locCd = $${histParamCount++}`;
          historicalParams.push(branchCode);
        }
      }

      if (year) {
        historicalQuery += ` AND year = $${histParamCount++}`;
        historicalParams.push(parseInt(year as string) - 1);
      }
      if (month) {
        historicalQuery += ` AND month = $${histParamCount++}`;
        historicalParams.push(parseInt(month as string));
      }
      if (tlName) {
        historicalQuery += ` AND tlName = $${histParamCount++}`;
        historicalParams.push(tlName);
      }
      if (dseName) {
        historicalQuery += ` AND dseName = $${histParamCount++}`;
        historicalParams.push(dseName);
      }
      if (model) {
        historicalQuery += ` AND vehicleModel = $${histParamCount++}`;
        historicalParams.push(model);
      }

      const historicalDataRes = await pool.query(historicalQuery, historicalParams);
      const historicalData = historicalDataRes.rows.map(b => {
        const completedLog = logsMap[b.id];
        const retailDate = b.retaildate || b.retailDate;
        let finalRetailDate = retailDate;
        if (!finalRetailDate && completedLog && (b.status === "Completed" || b.status === "PSF Completed")) {
          finalRetailDate = completedLog.updatedat || completedLog.updatedAt;
        }
        
        return {
          id: b.id,
          tlName: b.tlname || b.tlName,
          dseName: b.dsename || b.dseName,
          status: b.status,
          year: b.year,
          month: b.month,
          vehicleModel: b.vehiclemodel || b.vehicleModel,
          orderNum: b.ordernum || b.orderNum,
          bookingDate: b.bookingdate || b.bookingDate,
          retailDate: finalRetailDate
        };
      });

      res.json({ currentData, historicalData });
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: "Database error" });
    }
  });

  app.post("/api/historical-bookings", checkRole(["Admin"]), async (req, res) => {
    const bookings: any[] = Array.isArray(req.body) ? req.body : [req.body];
    const userEmail = req.headers["x-user-email"] as string;
    
    let adminBranchCodes: string[] = [];
    let allBranchCodes: string[] = [];
    
    try {
      const allBranchesRes = await pool.query('SELECT code FROM branches');
      allBranchCodes = allBranchesRes.rows.map(r => r.code);
    } catch (e) {
      console.error("Error fetching all branch codes:", e);
    }

    if (userEmail) {
      try {
        const adminRes = await pool.query('SELECT id FROM users WHERE email = $1', [userEmail]);
        if (adminRes.rows.length > 0) {
          const userId = adminRes.rows[0].id;
          const branchesRes = await pool.query('SELECT "branchId" FROM user_branches WHERE "userId" = $1', [userId]);
          if (branchesRes.rows.length > 0) {
            const branchIds = branchesRes.rows.map(r => r.branchId || r.branchid);
            if (usePostgres) {
              const branchCodesRes = await pool.query('SELECT code FROM branches WHERE id = ANY($1)', [branchIds]);
              adminBranchCodes = branchCodesRes.rows.map(r => r.code);
            } else {
              const placeholders = branchIds.map(() => '?').join(',');
              const branchCodesRes = await pool.query(`SELECT code FROM branches WHERE id IN (${placeholders})`, branchIds);
              adminBranchCodes = branchCodesRes.rows.map(r => r.code);
            }
          }
        }
      } catch (e) {
        console.error("Error fetching admin branch code:", e);
      }
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      
      for (const b of bookings) {
        const bookingDate = parseCSVDate(b.bookingDate || b.BookingDate) || new Date().toISOString();
        const retailDateStr = b.retailDate || b.RetailDate || b['Retail Date'] || b.Inv_dt || b.inv_dt || b.INV_DT || b['Inv_dt'] || "";
        const retailDate = parseCSVDate(retailDateStr);
        const year = b.year || parseInt(bookingDate.substring(0, 4));
        const month = b.month || parseInt(bookingDate.substring(5, 7));
        let locCd = b.locCd || b.LocCd || b['Branch Code'] || (adminBranchCodes.length === 1 ? adminBranchCodes[0] : "");
        
        if (locCd) {
            const matchedCode = allBranchCodes.find(code => locCd === code || locCd.includes(code));
            if (matchedCode) {
                locCd = matchedCode;
            }
        }

        let isAuthorized = adminBranchCodes.length === 0; // Super Admin
        if (adminBranchCodes.length > 0 && locCd) {
           isAuthorized = adminBranchCodes.includes(locCd);
        }

        if (!isAuthorized && adminBranchCodes.length > 0) {
           throw new Error(`Unauthorized branch code: ${locCd}`);
        }
        
        await client.query(`
          INSERT INTO historical_bookings (
            id, orderNum, tlName, dseName, status, bookingDate, retailDate, year, month, vehicleModel, locCd
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
          ON CONFLICT(orderNum) DO UPDATE SET
            tlName=EXCLUDED.tlName, dseName=EXCLUDED.dseName, status=EXCLUDED.status, 
            bookingDate=EXCLUDED.bookingDate, retailDate=EXCLUDED.retailDate, year=EXCLUDED.year, month=EXCLUDED.month, 
            vehicleModel=EXCLUDED.vehicleModel, locCd=EXCLUDED.locCd
        `, [
          b.id || `HIST-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          b.orderNum || b.OrderNum || b.tlBookingNumber || `HIST-ORD-${Date.now()}`,
          b.tlName || b.TEAM_LEAD_NAME || b.TeamLeadName || "Unknown",
          b.dseName || b.EMP_NAME || b.EmpName || "Unknown",
          b.status === "PSF Completed" ? "Completed" : (b.status || "Completed"),
          bookingDate,
          retailDate,
          year,
          month,
          b.vehicleModel || b.MODEL_DESC || b.ModelDesc || "Unknown",
          locCd
        ]);
      }
      
      await client.query('COMMIT');
      res.status(201).json({ success: true });
    } catch (e) {
      await client.query('ROLLBACK');
      console.error(e);
      res.status(400).json({ error: "Failed to save historical bookings" });
    } finally {
      client.release();
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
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
