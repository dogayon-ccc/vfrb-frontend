import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// Unit and component tests only (Playwright keeps tests/e2e). No PWA or Tailwind plugins needed here.
export default defineConfig({
  plugins: [react()],
  test: { environment: 'jsdom', globals: false, include: ['src/**/*.test.{ts,tsx}'], setupFiles: ['tests/unit/setup.ts'], css: false },
});
