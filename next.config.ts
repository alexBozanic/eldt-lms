import type { NextConfig } from "next";

const ancestors = process.env.ALLOWED_FRAME_ANCESTORS ?? "*";

const nextConfig: NextConfig = {
  turbopack: {
    root: ".",
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "Content-Security-Policy",
            value: `frame-ancestors ${ancestors};`,
          },
        ],
      },
    ];
  },
};

export default nextConfig;
