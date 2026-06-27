const http = require('http');
const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');

const PORT = 3000;
const DB_FILE = path.join(__dirname, 'colleges.db');
const PUBLIC_DIR = path.join(__dirname, 'public');

// Initialize SQLite Database
const db = new DatabaseSync(DB_FILE);

// Create colleges table if not exists
db.exec(`
  CREATE TABLE IF NOT EXISTS colleges (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    academics REAL NOT NULL,      -- 1 to 10
    fees REAL NOT NULL,           -- Annual fees in INR
    roi REAL NOT NULL,            -- 1 to 10 (calculated or input)
    campus_life REAL NOT NULL,    -- 1 to 10
    placement_rate REAL NOT NULL, -- Placement % (0 to 100)
    average_package REAL NOT NULL, -- Average annual package in INR
    accreditations TEXT,          -- NAAC, UGC, approvals
    key_placements TEXT,          -- Placements, alumni network
    special_features TEXT,        -- Gen AI, Specializations, etc.
    offline_fees REAL,            -- Total program fee for offline
    offline_eligibility TEXT,     -- Competitive entrance requirements
    offline_key_edge TEXT         -- On-campus characteristics
  )
`);

// Create users table if not exists
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    password TEXT NOT NULL
  )
`);

// Helper to check if database is empty and seed it
const seedDatabase = () => {
  // Clear any existing entries to keep only the requested colleges
  db.exec("DELETE FROM colleges");

  const insertStmt = db.prepare(`
    INSERT INTO colleges (name, academics, fees, roi, campus_life, placement_rate, average_package, accreditations, key_placements, special_features, offline_fees, offline_eligibility, offline_key_edge)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  // Indian colleges with accurate metrics in INR (Total Fees, Earning Package in INR per year)
  const initialColleges = [
    [
      "NMIMS (Narsee Monjee) Online", 
      9.8, 200000, 9.5, 9.2, 94.0, 1400000,
      "UGC & DEB Approved, NAAC A+ Grade, Category-I Autonomy, NIRF Top Ranked B-School",
      "100% Placement Assistance, 4-tier Career Services, Mock Interviews, Physical Center access",
      "15+ Specializations (Core & Advanced), Gen AI Integration (25+ AI Tools), International Certifications (Harvard, MIT, etc.)",
      2700000,
      "CAT / XAT / NMAT entrance exams mandatory + 50%+ in graduation degree",
      "India's top business school ranking, Mumbai on-campus corporate network, rigid physical exam schedule"
    ],
    [
      "DY Patil University Online", 
      9.2, 189400, 8.8, 8.5, 90.0, 950000,
      "UGC & DEB Approved, NAAC A++ Grade (3.64 CGPA), NIRF Ranking (Top 100), AIU, AICTE, WES Approvals",
      "Placement Assistance Community, Virtual Internships with Paid Stipends, Alumni Network (1.5 Lakh+ members)",
      "15 Specializations, Gen AI Integration (25+ AI Tools), International Certifications (Harvard, MIT, etc.), 30/70 Assessment",
      1900000,
      "Competitive entrance exam + high academic records + group discussion & interview",
      "Physical campus in Navi Mumbai, classroom team-building, premium physical infrastructure"
    ],
    [
      "Sandeep University Online", 
      8.2, 208000, 8.5, 8.0, 84.0, 600000,
      "UGC Approved, DEB Approval, ISO Certified",
      "Placement Assistance Community, Mock Interviews, Career Planner Support, virtual industry prep",
      "Mobile App LMS, e-books & Virtual Classrooms, Self-paced learning, Counseling Fee: ₹1,000",
      400000,
      "Graduation degree from recognized university, merit-based selection",
      "Sprawling engineering and tech campus in Nashik, daily classroom attendance, local Nashik industry hub"
    ],
    [
      "MIT Pune (MITSDE) Online",
      8.6, 96000, 9.0, 7.8, 82.0, 550000,
      "UGC & DEB Approved, NAAC Accredited University, AIU Recognized degrees, Equivalency to regular mode",
      "Placement Assistance provided, industry-relevant specializations for working professionals",
      "4 MBA variants (Executive, PGDM, PGDM Executive, PGDBA), 10+ Specializations (IT, SCM, Materials Management, Infrastructure), 30/70 Assessment",
      1100000,
      "Graduation degree with min 60% + CAT / XAT / MAT / CMAT entrance test + MIT-WPU CET",
      "CAT-accepting high-prestige regular campus, dual specialization options, physical Pune placements"
    ],
    [
      "Sikkim Manipal University Online",
      9.0, 110000, 8.9, 8.2, 88.0, 680000,
      "UGC & DEB Approved, NAAC A+ Grade (3.28 CGPA), IIRF Ranked #1 Online University",
      "Degrees valid for UPSC/Govt jobs, Online Manipal platform support, Placement Prep",
      "Dual Specializations (Marketing mandatory), recorded + live sessions, PPTs & digital e-books",
      677000,
      "Bachelor's degree with 50%+ marks, Sikkim Manipal SMIT entrance selection",
      "Gangtok physical campus experience, Manipal brand equity, regular on-campus networking"
    ],
    [
      "Amity University Online",
      9.4, 199000, 8.6, 8.8, 91.0, 850000,
      "UGC & DEB Approved, NAAC A+ Grade, WASC (USA) & WES (Canada/USA) International Accreditations",
      "Placement assistance, 150+ recruiter tie-ups, Resume writing, mock interviews, soft skills training",
      "Single/Dual Specialization options, 24/7 LMS access, Live online sessions + recorded lecture archives, Zero-Cost EMI options",
      1200000,
      "Graduation degree with min 50% + Amity entrance screening or CAT / MAT score",
      "Noida state-of-the-art giant physical campus, global student exchange, high-end campus sports and labs"
    ]
  ];

  for (const college of initialColleges) {
    insertStmt.run(...college);
  }
  console.log("Database seeded with 6 Indian online colleges (with offline data) in INR.");

  // Seed default admin user
  const userSelect = db.prepare("SELECT COUNT(*) as count FROM users");
  const userResult = userSelect.get();
  if (userResult.count === 0) {
    const insertUser = db.prepare("INSERT INTO users (id, password) VALUES (?, ?)");
    insertUser.run("admin", "admin123");
    console.log("Database seeded with default admin user (ID: admin, Password: admin123).");
  }
};
seedDatabase();

// MIME types for static file serving
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

// Helper for parsing JSON request body
const parseJsonBody = (req) => {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk.toString();
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(body));
      } catch (err) {
        reject(err);
      }
    });
  });
};

// Helper to verify authorization token
const checkAuth = (req) => {
  const authHeader = req.headers['authorization'];
  if (!authHeader) return false;
  const token = authHeader.replace('Bearer ', '');
  return token === 'admin-session-token';
};

// HTTP Server Listener
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const pathname = url.pathname;
  const method = req.method;

  console.log(`[${method}] ${pathname}`);

  // API Endpoints - Login
  if (pathname === '/api/login' && method === 'POST') {
    res.setHeader('Content-Type', 'application/json');
    try {
      const body = await parseJsonBody(req);
      const { username, password } = body;
      
      if (!username || !password) {
        res.writeHead(400);
        res.end(JSON.stringify({ error: "Username and password are required" }));
        return;
      }

      const stmt = db.prepare("SELECT * FROM users WHERE id = ? AND password = ?");
      const user = stmt.get(username, password);

      if (user) {
        res.writeHead(200);
        res.end(JSON.stringify({ success: true, token: 'admin-session-token', username: user.id }));
      } else {
        res.writeHead(401);
        res.end(JSON.stringify({ error: "Invalid Username or Password" }));
      }
      return;
    } catch (err) {
      console.error("Login Error:", err);
      res.writeHead(500);
      res.end(JSON.stringify({ error: "Internal Server Error" }));
      return;
    }
  }

  // API Endpoints - Colleges
  if (pathname.startsWith('/api/colleges')) {
    res.setHeader('Content-Type', 'application/json');

    try {
      // GET /api/colleges (Public read access)
      if (method === 'GET' && pathname === '/api/colleges') {
        const stmt = db.prepare("SELECT * FROM colleges");
        const list = stmt.all();
        res.writeHead(200);
        res.end(JSON.stringify(list));
        return;
      }

      // POST /api/colleges (Admin only)
      if (method === 'POST' && pathname === '/api/colleges') {
        if (!checkAuth(req)) {
          res.writeHead(401);
          res.end(JSON.stringify({ error: "Unauthorized. Admin credentials required." }));
          return;
        }

        const body = await parseJsonBody(req);
        const { name, academics, fees, roi, campus_life, placement_rate, average_package, accreditations, key_placements, special_features, offline_fees, offline_eligibility, offline_key_edge } = body;

        // Validation
        if (!name || academics == null || fees == null || roi == null || campus_life == null || placement_rate == null || average_package == null) {
          res.writeHead(400);
          res.end(JSON.stringify({ error: "Missing required fields" }));
          return;
        }

        const stmt = db.prepare(`
          INSERT INTO colleges (name, academics, fees, roi, campus_life, placement_rate, average_package, accreditations, key_placements, special_features, offline_fees, offline_eligibility, offline_key_edge)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          RETURNING *
        `);
        const result = stmt.get(
          name, 
          Number(academics), 
          Number(fees), 
          Number(roi), 
          Number(campus_life), 
          Number(placement_rate), 
          Number(average_package),
          accreditations || "",
          key_placements || "",
          special_features || "",
          offline_fees ? Number(offline_fees) : null,
          offline_eligibility || "",
          offline_key_edge || ""
        );
        
        res.writeHead(201);
        res.end(JSON.stringify(result));
        return;
      }

      // PUT /api/colleges/:id (Admin only)
      const putMatch = pathname.match(/^\/api\/colleges\/(\d+)$/);
      if (method === 'PUT' && putMatch) {
        if (!checkAuth(req)) {
          res.writeHead(401);
          res.end(JSON.stringify({ error: "Unauthorized. Admin credentials required." }));
          return;
        }

        const id = parseInt(putMatch[1]);
        const body = await parseJsonBody(req);
        const { name, academics, fees, roi, campus_life, placement_rate, average_package, accreditations, key_placements, special_features, offline_fees, offline_eligibility, offline_key_edge } = body;

        const checkStmt = db.prepare("SELECT id FROM colleges WHERE id = ?");
        if (!checkStmt.get(id)) {
          res.writeHead(404);
          res.end(JSON.stringify({ error: "College not found" }));
          return;
        }

        const stmt = db.prepare(`
          UPDATE colleges 
          SET name = ?, academics = ?, fees = ?, roi = ?, campus_life = ?, placement_rate = ?, average_package = ?, accreditations = ?, key_placements = ?, special_features = ?, offline_fees = ?, offline_eligibility = ?, offline_key_edge = ?
          WHERE id = ?
          RETURNING *
        `);
        const result = stmt.get(
          name, 
          Number(academics), 
          Number(fees), 
          Number(roi), 
          Number(campus_life), 
          Number(placement_rate), 
          Number(average_package),
          accreditations || "",
          key_placements || "",
          special_features || "",
          offline_fees ? Number(offline_fees) : null,
          offline_eligibility || "",
          offline_key_edge || "",
          id
        );

        res.writeHead(200);
        res.end(JSON.stringify(result));
        return;
      }

      // DELETE /api/colleges/:id (Admin only)
      const deleteMatch = pathname.match(/^\/api\/colleges\/(\d+)$/);
      if (method === 'DELETE' && deleteMatch) {
        if (!checkAuth(req)) {
          res.writeHead(401);
          res.end(JSON.stringify({ error: "Unauthorized. Admin credentials required." }));
          return;
        }

        const id = parseInt(deleteMatch[1]);
        const checkStmt = db.prepare("SELECT id FROM colleges WHERE id = ?");
        if (!checkStmt.get(id)) {
          res.writeHead(404);
          res.end(JSON.stringify({ error: "College not found" }));
          return;
        }

        const stmt = db.prepare("DELETE FROM colleges WHERE id = ?");
        stmt.run(id);
        
        res.writeHead(200);
        res.end(JSON.stringify({ success: true, message: `College ${id} deleted` }));
        return;
      }

      // Fallback for unmatched API routes
      res.writeHead(404);
      res.end(JSON.stringify({ error: "API Route not found" }));
      return;
    } catch (err) {
      console.error("API Error:", err);
      res.writeHead(500);
      res.end(JSON.stringify({ error: "Internal Server Error", details: err.message }));
      return;
    }
  }

  // Static File Serving
  let filePath = path.join(PUBLIC_DIR, pathname === '/' ? 'index.html' : pathname);

  // Prevent Directory Traversal / Path escapes
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403, { 'Content-Type': 'text/plain' });
    res.end('403 Forbidden');
    return;
  }

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      // Return index.html for Single Page App routing fallback or 404
      const fallbackPath = path.join(PUBLIC_DIR, 'index.html');
      fs.stat(fallbackPath, (fallbackErr, fallbackStats) => {
        if (fallbackErr || !fallbackStats.isFile()) {
          res.writeHead(404, { 'Content-Type': 'text/plain' });
          res.end('404 Not Found');
          return;
        }
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        fs.createReadStream(fallbackPath).pipe(res);
      });
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    res.writeHead(200, { 'Content-Type': contentType });
    fs.createReadStream(filePath).pipe(res);
  });
});

server.listen(PORT, () => {
  console.log(`==================================================`);
  console.log(`   College Radar Chart Comparison Server Running  `);
  console.log(`   Local URL: http://localhost:${PORT}             `);
  console.log(`   Database File: ${DB_FILE}                       `);
  console.log(`==================================================`);
});
