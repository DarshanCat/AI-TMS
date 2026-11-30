import path from "path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  outputFileTracingRoot: path.join(__dirname),
  allowedDevOrigins: ["localhost", "127.0.0.1", "192.168.0.119"],
};

export default nextConfig;
