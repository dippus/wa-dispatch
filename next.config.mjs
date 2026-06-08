/** @type {import("next").NextConfig} */
const nextConfig = {
  serverExternalPackages: ["baileys", "pino", "@hapi/boom"],
  experimental: {
    proxyClientMaxBodySize: "25mb",
  },
};

export default nextConfig;
