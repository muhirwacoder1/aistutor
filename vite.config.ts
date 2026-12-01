import {defineConfig} from "vite";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins:[tailwindcss()],
  build:{rolldownOptions:{output:{
    // Tesseract addresses language packs by language code, relative to langPath.
    assetFileNames:asset=>asset.names.includes("eng.traineddata.gz")
      ?"assets/ocr-v1/eng.traineddata.gz":"assets/[name]-[hash][extname]",
  }}},
});
