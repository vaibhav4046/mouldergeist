import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

const OUT_DIR = path.resolve("public/assets/mascot");
const SHEET_PATH = path.join(OUT_DIR, "mouldergeist-sheet.png");

const SPRITES = [
  { name: "calm.png", index: 0 },
  { name: "warn.png", index: 1 },
  { name: "breach.png", index: 2 },
];

async function run() {
  mkdirSync(OUT_DIR, { recursive: true });
  if (!existsSync(SHEET_PATH)) {
    console.log(`slice-mascot: ${SHEET_PATH} not present; skipping (SVG fallback active).`);
    return;
  }

  const meta = await sharp(SHEET_PATH).metadata();
  const width = meta.width ?? 0;
  const height = meta.height ?? 0;
  if (!width || !height) {
    throw new Error("Could not read mouldergeist-sheet.png dimensions.");
  }

  const thirdW = Math.floor(width / 3);
  const cropSide = Math.min(thirdW, height);
  const top = Math.max(0, Math.floor((height - cropSide) / 2));

  for (const sprite of SPRITES) {
    const leftBase = sprite.index * thirdW;
    const left = Math.max(0, Math.min(width - cropSide, leftBase + Math.floor((thirdW - cropSide) / 2)));
    const dest = path.join(OUT_DIR, sprite.name);
    await sharp(SHEET_PATH)
      .extract({ left, top, width: cropSide, height: cropSide })
      .resize(512, 512, { fit: "cover" })
      .png()
      .toFile(dest);
    console.log(`slice-mascot: wrote ${dest} (512x512)`);
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
