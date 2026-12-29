import type { NextConfig } from "next";

const privateCache = [{ key: "Cache-Control", value: "private, no-store" }];
const nextConfig: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ["@node-rs/argon2", "pg", "nodemailer"],
  async redirects() {
    return [
      { source: "/client/dashboard", destination: "/", permanent: false },
      { source: "/livreur/dashboard", destination: "/livreur/commandes", permanent: false },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'" },
        ],
      },
      ...["/", "/manifest.webmanifest", "/commerces/:path*", "/paniers/:path*", "/commandes/:path*", "/:legal(conditions|confidentialite)",
        "/api/:path*", "/admin/:path*", "/account/:path*", "/onboarding", "/:space(client|provider|livreur)/:path*", "/:page(login|register|forgot-password|reset-password|verify-email)"].map(
        (source) => ({ source, headers: privateCache }),
      ),
      ...["/", "/account/location", "/paniers/:slug", "/provider/dashboard"].map((source) => ({
        source,
        headers: [
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
          { key: "Referrer-Policy", value: "strict-origin" },
        ],
      })),
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] },
    ];
  },
};

export default nextConfig;
