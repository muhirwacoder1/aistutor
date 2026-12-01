import {defineConfig} from "vite";
import {trialPreview} from "./scripts/trial-preview.ts";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins:[tailwindcss(),trialPreview()],
  build:{rolldownOptions:{output:{
    // Tesseract addresses language packs by language code, relative to langPath.
    assetFileNames:asset=>asset.names.includes("eng.traineddata.gz")
      ?"assets/ocr-v1/eng.traineddata.gz":"assets/[name]-[hash][extname]",
  }}},
});
