import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Produces a self-contained server in .next/standalone for the Docker image
  output: "standalone",
  // Node-only libraries: keep them out of the bundle and load them from node_modules at runtime
  serverExternalPackages: ["pg", "nodemailer", "ldapts", "@node-saml/node-saml"],
  poweredByHeader: false,
};

export default nextConfig;
