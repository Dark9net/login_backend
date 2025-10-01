import express from "express";
import session from "express-session";
import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import mysql from "mysql2/promise";
import dotenv from "dotenv";
import cors from "cors";
import bodyParser from "body-parser";
import bcrypt from "bcrypt";
import nodemailer from "nodemailer";
import jwt from "jsonwebtoken";
import cookieParser from "cookie-parser";


dotenv.config();
const app = express();
app.use(cors({ origin: "http://localhost:3000", credentials: true }));
app.use(bodyParser.json());
app.use(cookieParser());

// generate JWT secret key
const generateToken = (user) => {
  return jwt.sign(
    { id: user.user_id, email: user.email },
    process.env.JWT_SECRET,
    { expiresIn: "1d" } // expires in 1 day
  );
};

// MySQL connection
const db = mysql.createPool({
  host: process.env.db_host || "localhost",
  user: process.env.db_username,
  password: process.env.db_password,
  database: process.env.db_name,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

const saltRounds = 10;

// db.query = util.promisify(db.query).bind(db);

db.query('SELECT 1')
  .then(() => console.log('Connected to MySQL database.'))
  .catch(err => console.error('Failed to connect to MySQL:', err.message));

  // nodemailer
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

app.use(
  session({
    secret: process.env.google_auth_secret,
    resave: false,
    saveUninitialized: false,
  })
);

app.use(passport.initialize());
app.use(passport.session());

// generate otp
const generateOTP = () => Math.floor(100000 + Math.random() * 900000).toString();

// Passport config
passport.use(
  new GoogleStrategy(
    {
      clientID: process.env.google_client_id,
      clientSecret: process.env.google_auth_secret,
      callbackURL: "http://localhost:5000/auth/google/callback",
    },
    async (accessToken, refreshToken, profile, done) => {
      try {
        // Check if user exists
        const [rows] = await db.execute("SELECT * FROM users WHERE google_id = ?", [
          profile.id,
        ]);

        if (rows.length > 0) {
          return done(null, rows[0]);
        } else {
          // Insert new user
          const [result] = await db.execute(
            "INSERT INTO users (google_id, email, name) VALUES (?, ?, ?)",
            [profile.id, profile.emails[0].value, profile.displayName]
          );
          return done(null, { id: result.insertId, ...profile });
        }
      } catch (err) {
        return done(err, null);
      }
    }
  )
);

passport.serializeUser((user, done) => {
  done(null, user.id || user.google_id);
});

passport.deserializeUser(async (id, done) => {
  const [rows] = await db.execute("SELECT * FROM users WHERE id = ? OR google_id = ?", [
    id,
    id,
  ]);
  done(null, rows[0]);
});

// Routes
app.get(
  "/auth/google",
  passport.authenticate("google", { scope: ["profile", "email"] })
);

app.get(
  "/auth/google/callback",
  passport.authenticate("google", { failureRedirect: "/loginuser" }),
  (req, res) => {
    // Redirect to frontend after successful login
    res.redirect("http://localhost:3000/");
  }
);

// Send OTP
app.post("/api/send-otp", async (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ success: false, message: "Email is required" });

  const otp = generateOTP();

  try {
    const expiry = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes from now
    const expiryString = expiry.toISOString().slice(0, 19).replace("T", " "); // "YYYY-MM-DD HH:MM:SS"

    await db.query("DELETE FROM password_resets WHERE email = ?", [email]);

    await db.query(
      "INSERT INTO password_resets (email, otp, otp_expiry) VALUES (?, ?, ?)",
      [email, otp, expiryString]
    );

    await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to: email,
      subject: "Password Reset OTP - Milk Dairy",
      html: `<h2>Your OTP: ${otp}</h2><p>Valid for 10 minutes.</p>`,
    });

    res.json({ success: true, message: "OTP sent to email" });
  } catch (err) {
    console.error("Send OTP error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

// Verify OTP & Save User
app.post("/api/verify-otp", async (req, res) => {
  const { email, otp, userData } = req.body;

  if (!email || !otp || !userData?.password) {
    return res.status(400).json({ success: false, message: "Missing required fields" });
  }

  try {
    const [rows] = await db.query(
      "SELECT * FROM password_resets WHERE email = ? AND otp = ? ORDER BY id DESC LIMIT 1",
      [email, otp]
    );

    if (rows.length === 0) {
      return res.json({ success: false, message: "Invalid OTP" });
    }

    const record = rows[0];

    // Compare created_at + 10 minutes with current time
    const createdAt = new Date(record.created_at);
    const expiryTime = new Date(createdAt.getTime() + 10 * 60 * 1000);
    const now = new Date();

    if (now > expiryTime) {
      await db.query("DELETE FROM password_resets WHERE email = ?", [email]);
      return res.json({ success: false, message: "OTP expired. Please request a new one." });
    }

    // Prevent duplicate account creation
    const [existingUser] = await db.query("SELECT user_id FROM users WHERE email = ?", [email]);
    if (existingUser.length > 0) {
      return res.json({ success: false, message: "Account already exists. Please log in." });
    }

    const hashedPassword = await bcrypt.hash(userData.password, saltRounds);

    const fullName = `${userData.firstName} ${userData.lastName}`;
    const [result] = await db.query(
      "INSERT INTO users (name, email, password_hash, is_verified) VALUES (?, ?, ?, ?)",
      [fullName, email, hashedPassword, true]
    );

    await db.query("DELETE FROM password_resets WHERE email = ?", [email]);

    const token = jwt.sign(
      { userId: result.insertId, email },
      process.env.JWT_SECRET || "a2f5ffc8e18959c0642c1326e667fabc",
      { expiresIn: "1d" }
    );

    res.json({
      success: true,
      message: "User verified & account created successfully",
      token,
    });
  } catch (err) {
    console.error("Verify OTP error:", err);
    res.status(500).json({ success: false, message: "Failed to verify OTP" });
  }
});

// signin user
app.post("/api/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: "Email and password are required" });
    }

    // Find the user
    const [users] = await db.execute("SELECT * FROM users WHERE email = ?", [email]);
    if (users.length === 0) {
      return res.status(401).json({ success: false, message: "Invalid email or password" });
    }
    const user = users[0];

    const [failedAttempts] = await db.execute(
      `SELECT COUNT(*) as failCount 
       FROM login_attempts 
       WHERE user_id = ? 
       AND status = 'failed' 
       AND attempted_at >= (NOW() - INTERVAL 10 MINUTE)`,
      [user.user_id]
    );

    if (failedAttempts[0].failCount >= 3) {
      return res.status(403).json({
        success: false,
        message: "Too many failed login attempts. Please try again after 10 minutes.",
      });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);

    if (!isMatch) {
      await db.execute(
        "INSERT INTO login_attempts (user_id, ip_address, status) VALUES (?, ?, 'failed')",
        [user.user_id, req.ip]
      );

      return res.status(401).json({ success: false, message: "Invalid email or password" });
    }

    await db.execute("DELETE FROM login_attempts WHERE user_id = ?", [user.user_id]);

    await db.execute(
      "INSERT INTO login_attempts (user_id, ip_address, status) VALUES (?, ?, 'success')",
      [user.user_id, req.ip]
    );

    // Generate JWT
    const token = generateToken(user);

    res.cookie("auth_token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: 24 * 60 * 60 * 1000, // 1 day
    });

    res.json({
      success: true,
      message: "Login successful",
      user: { id: user.user_id, email: user.email, full_name: user.full_name },
    });
  } catch (err) {
    console.error("Signin error:", err.message);
    res.status(500).json({ success: false, message: "Server error" });
  }
});


// Forgot password send OTP
app.post("/api/forgot-password/send-otp", async (req, res) => {
  try {
    const { email } = req.body;

    if (!email)
      return res.status(400).json({ success: false, message: "Email required" });

    const [rows] = await db.query("SELECT * FROM users WHERE email = ?", [
      email,
    ]);

    if (rows.length === 0)
      return res
        .status(404)
        .json({ success: false, message: "User not found" });

    const otp = generateOTP();
    const expiry = new Date(Date.now() + 10 * 60 * 1000);

    await db.query("DELETE FROM password_resets WHERE email = ?", [email]);

    await db.query(
      "INSERT INTO password_resets (email, otp, otp_expiry) VALUES (?, ?, ?)",
      [email, otp, expiry]
    );

    // Send email
    await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to: email,
      subject: "Password Reset OTP - Milk Dairy",
      html: `<h2>Your OTP: ${otp}</h2><p>Valid for 10 minutes.</p>`,
    });

    res.json({ success: true, message: "OTP sent to email" });
  } catch (err) {
    console.error("Send OTP error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

// verify otp when forgot password
app.post("/api/forgot-password/verify-otp", async (req, res) => {
  try {
    const { email, otp } = req.body;

    const [rows] = await db.query(
      "SELECT * FROM password_resets WHERE email = ? AND otp = ?",
      [email, otp]
    );

    if (rows.length === 0)
      return res.status(400).json({ success: false, message: "Invalid OTP" });

    const reset = rows[0];
    if (new Date() > reset.otp_expiry)
      return res
        .status(400)
        .json({ success: false, message: "OTP expired. Request new one." });

    await db.query(
      "UPDATE password_resets SET verified = TRUE WHERE id = ?",
      [reset.id]
    );

    res.json({ success: true, message: "OTP verified" });
  } catch (err) {
    console.error("Verify OTP error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

// reset password for forgot password
app.post("/api/forgot-password/reset-password", async (req, res) => {
  try {
    const { email, otp, newPassword } = req.body;

    const [rows] = await db.query(
      "SELECT * FROM password_resets WHERE email = ? AND otp = ? AND verified = TRUE",
      [email, otp]
    );

    if (rows.length === 0)
      return res.status(400).json({ success: false, message: "Invalid OTP" });

    const reset = rows[0];
    if (new Date() > reset.otp_expiry)
      return res
        .status(400)
        .json({ success: false, message: "OTP expired. Start again." });

    const hashed = await bcrypt.hash(newPassword, saltRounds);
    await db.query("UPDATE users SET password_hash = ? WHERE email = ?", [
      hashed,
      email,
    ]);

    await db.query("DELETE FROM password_resets WHERE email = ?", [email]);

    res.json({ success: true, message: "Password reset successful" });
  } catch (err) {
    console.error("Reset password error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
});



















app.get("/logout", (req, res) => {
  req.logout(() => {
    res.redirect("/");
  });
});

app.listen(5000, () => {
  console.log("Server running on http://localhost:5000");
});
