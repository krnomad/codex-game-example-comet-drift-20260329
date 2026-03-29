const { defineConfig } = require("@playwright/test");

module.exports = defineConfig({
  testDir: "./tests",
  use: {
    baseURL: "http://127.0.0.1:4284",
    headless: true,
    viewport: { width: 1280, height: 920 }
  },
  webServer: {
    command: "python3 -m http.server 4284 --bind 127.0.0.1",
    port: 4284,
    reuseExistingServer: !process.env.CI
  }
});
