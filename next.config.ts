import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Force the pdfjs worker into the Vercel deployment bundle — output file
  // tracing won't detect it automatically because it's never statically imported.
  outputFileTracingIncludes: {
    "**": ["./node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs"],
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
    ],
  },
};

export default nextConfig;
