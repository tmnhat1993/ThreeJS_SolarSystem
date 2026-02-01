import { defineConfig } from "vite";

export default defineConfig({
  root: ".",
  publicDir: "public",
  // Production: GitHub Pages tại https://tmnhat1993.github.io/ThreeJS_SolarSystem/dist/
  // Dev: base "/" để chạy local bình thường
  base: process.env.NODE_ENV === "production" ? "/ThreeJS_SolarSystem/dist/" : "/",
});
