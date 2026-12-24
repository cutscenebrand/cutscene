import * as dotenv from "dotenv";
import * as fs from "fs";
import * as path from "path";
import { db, initDb } from "../src/server/db";

dotenv.config();

// Helper to extract drive ID and build thumbnail link
function getDirectDriveLink(url: string, size: string = 'w800'): string {
  if (!url) return "";
  if (url.includes('drive.google.com/thumbnail')) {
    if (url.includes('sz=')) {
        return url.replace(/sz=[^&]+/, `sz=${size}`);
    }
    return `${url}&sz=${size}`;
  }
  let fileId = "";
  const driveFileRegex = /\/file\/d\/([^\/?]+)/;
  const driveIdMatch = url.match(driveFileRegex);
  if (driveIdMatch && driveIdMatch[1]) {
    fileId = driveIdMatch[1];
  } else {
    const driveUcRegex = /[?&]id=([^&]+)/;
    const driveUcMatch = url.match(driveUcRegex);
    if (url.includes('drive.google.com') && driveUcMatch && driveUcMatch[1]) {
      fileId = driveUcMatch[1];
    }
  }
  if (!fileId && (url.includes('lh3.googleusercontent.com/u/0/d/') || url.includes('lh3.google.com/u/0/d/'))) {
    const lhMatch = /\/d\/([^\/=]+)/;
    const match = url.match(lhMatch);
    if (match && match[1]) fileId = match[1];
  }
  if (fileId) {
    return `https://drive.google.com/thumbnail?id=${fileId}&sz=${size}`;
  }
  return url;
}

const __dirname = process.cwd();
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

async function downloadAndSaveImage(url: string): Promise<string> {
  if (!url) return "";
  if (!url.includes("drive.google.com") && !url.includes("googleusercontent.com")) {
    return url; // already migrated or not Google Drive
  }

  const directUrl = getDirectDriveLink(url, "w1000");
  console.log(`📥 Downloading Drive image from: ${directUrl}`);
  try {
    const res = await fetch(directUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/58.0.3029.110 Safari/537.3'
      }
    });
    if (!res.ok) {
      throw new Error(`HTTP Error ${res.status}: ${res.statusText}`);
    }
    const buffer = await res.arrayBuffer();
    const filename = `migrated-${Date.now()}-${Math.random().toString(36).substring(2, 8)}.jpg`;
    const filepath = path.join(uploadsDir, filename);
    await fs.promises.writeFile(filepath, Buffer.from(buffer));
    console.log(`✅ Saved migrated image to: /uploads/${filename}`);
    return `/uploads/${filename}`;
  } catch (err: any) {
    console.error(`❌ Failed to download ${url}:`, err.message);
    return url; // Keep original URL if download fails
  }
}

async function runMigration() {
  console.log("🎬 Connecting to database for product image migration...");
  await initDb();

  try {
    // 1. Migrate Products
    console.log("🎬 Fetching all products...");
    const productsRes = await db.execute("SELECT id, title, image_main, image_trailer, images, colors FROM products");
    console.log(`📊 Found ${productsRes.rows.length} products to check.`);

    for (const prod of productsRes.rows) {
      console.log(`🎬 Checking product: ${prod.title} (ID: ${prod.id})...`);
      let updatedMain = prod.image_main as string;
      let updatedTrailer = prod.image_trailer as string;
      let updatedColors = prod.colors as string;
      let updatedImagesArr: string[] = [];

      if (prod.image_main && (prod.image_main.includes("drive.google.com") || prod.image_main.includes("googleusercontent.com"))) {
        updatedMain = await downloadAndSaveImage(prod.image_main);
      }

      if (prod.image_trailer && (prod.image_trailer.includes("drive.google.com") || prod.image_trailer.includes("googleusercontent.com"))) {
        updatedTrailer = await downloadAndSaveImage(prod.image_trailer);
      }

      if (prod.images) {
        try {
          const parsed = JSON.parse(prod.images);
          if (Array.isArray(parsed)) {
            for (const imgUrl of parsed) {
              if (imgUrl.includes("drive.google.com") || imgUrl.includes("googleusercontent.com")) {
                const mig = await downloadAndSaveImage(imgUrl);
                updatedImagesArr.push(mig);
              } else {
                updatedImagesArr.push(imgUrl);
              }
            }
          }
        } catch (e) {
          if (prod.images.includes("drive.google.com") || prod.images.includes("googleusercontent.com")) {
            const mig = await downloadAndSaveImage(prod.images);
            updatedImagesArr.push(mig);
          } else {
            updatedImagesArr.push(prod.images);
          }
        }
      }

      if (prod.colors) {
        try {
          const parsedColors = JSON.parse(prod.colors);
          if (Array.isArray(parsedColors)) {
            let colorsChanged = false;
            for (const col of parsedColors) {
              if (col.image && (col.image.includes("drive.google.com") || col.image.includes("googleusercontent.com"))) {
                col.image = await downloadAndSaveImage(col.image);
                colorsChanged = true;
              }
              if (col.secondaryImage && (col.secondaryImage.includes("drive.google.com") || col.secondaryImage.includes("googleusercontent.com"))) {
                col.secondaryImage = await downloadAndSaveImage(col.secondaryImage);
                colorsChanged = true;
              }
            }
            if (colorsChanged) {
              updatedColors = JSON.stringify(parsedColors);
            }
          }
        } catch (e) {
          console.warn(`⚠️ Failed to parse colors JSON for product ${prod.title}`);
        }
      }

      const currentImagesStr = prod.images || "[]";
      const newImagesStr = JSON.stringify(updatedImagesArr);

      if (updatedMain !== prod.image_main || updatedTrailer !== prod.image_trailer || newImagesStr !== currentImagesStr || updatedColors !== prod.colors) {
        console.log(`💾 Updating product database fields for ID: ${prod.id}`);
        await db.execute({
          sql: "UPDATE products SET image_main = ?, image_trailer = ?, images = ?, colors = ? WHERE id = ?",
          args: [updatedMain, updatedTrailer, newImagesStr, updatedColors, prod.id]
        });
      }
    }

    // 2. Migrate Collections
    console.log("🎬 Fetching all collections...");
    const colRes = await db.execute("SELECT id, name, poster_url FROM collections");
    console.log(`📊 Found ${colRes.rows.length} collections to check.`);

    for (const col of colRes.rows) {
      if (col.poster_url && (col.poster_url.includes("drive.google.com") || col.poster_url.includes("googleusercontent.com"))) {
        console.log(`🎬 Checking collection: ${col.name}...`);
        const updatedPoster = await downloadAndSaveImage(col.poster_url);
        if (updatedPoster !== col.poster_url) {
          await db.execute({
            sql: "UPDATE collections SET poster_url = ? WHERE id = ?",
            args: [updatedPoster, col.id]
          });
        }
      }
    }

    // 3. Migrate static-data.json
    const staticDataPath = path.join(__dirname, 'public', 'static-data.json');
    if (fs.existsSync(staticDataPath)) {
      console.log("🎬 Migrating public/static-data.json content in sync...");
      let staticContent = fs.readFileSync(staticDataPath, 'utf-8');
      
      // Update database items first
      const allProducts = await db.execute("SELECT * FROM products");
      const allCollections = await db.execute("SELECT * FROM collections");
      
      try {
        const parsedBackup = JSON.parse(staticContent);
        if (parsedBackup.products && Array.isArray(parsedBackup.products)) {
          parsedBackup.products = allProducts.rows;
        }
        if (parsedBackup.collections && Array.isArray(parsedBackup.collections)) {
          parsedBackup.collections = allCollections.rows;
        }
        fs.writeFileSync(staticDataPath, JSON.stringify(parsedBackup, null, 2), 'utf-8');
        console.log("🎉 Successfully synchronized and updated public/static-data.json!");
      } catch (backupErr) {
        console.error("⚠️ Failed to parse or write static-data.json backup:", backupErr);
      }
    }

    console.log("🎉 Image migration completed successfully!");
  } catch (error) {
    console.error("❌ Migration error:", error);
  }
  process.exit(0);
}

runMigration();
