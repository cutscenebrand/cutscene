import * as dotenv from "dotenv";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { db } from "../src/server/db";

dotenv.config();

async function createAdmin() {
  const adminPhone = process.env.ADMIN_PHONE;
  const adminPassword = process.env.ADMIN_PASSWORD;
  const adminName = process.env.ADMIN_NAME || "Admin";

  if (!adminPhone || !adminPassword) {
    console.error("❌ ERROR: ADMIN_PHONE and ADMIN_PASSWORD environment variables are required.");
    console.error("Please run this script as:");
    console.error("  ADMIN_PHONE=your_phone ADMIN_PASSWORD=your_password npm run create-admin");
    process.exit(1);
  }

  try {
    console.log(`🎬 Checking if admin with phone ${adminPhone} already exists...`);
    const checkResult = await db.execute({
      sql: "SELECT * FROM users WHERE phone = ?",
      args: [adminPhone]
    });

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(adminPassword, salt);

    if (checkResult.rows.length > 0) {
      console.log(`ℹ️ Admin user with phone ${adminPhone} already exists. Updating password...`);
      await db.execute({
        sql: "UPDATE users SET password = ?, name = ?, role = 'admin' WHERE phone = ?",
        args: [hashedPassword, adminName, adminPhone]
      });
      console.log("✅ Admin password updated successfully!");
    } else {
      console.log(`🌱 Creating a new admin user: ${adminName} (${adminPhone})...`);
      const id = crypto.randomUUID();
      await db.execute({
        sql: "INSERT INTO users (id, phone, password, name, role) VALUES (?, ?, ?, ?, ?)",
        args: [id, adminPhone, hashedPassword, adminName, "admin"]
      });
      console.log("✅ Admin account created successfully!");
    }
  } catch (error) {
    console.error("❌ Error creating admin user:", error);
    process.exit(1);
  }
}

createAdmin();
