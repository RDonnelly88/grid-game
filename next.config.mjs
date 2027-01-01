/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    // TypeScript 7 (the native compiler) doesn't expose the legacy compiler API
    // Next's bundled type-checker expects, so route Next through the TS CLI.
    useTypeScriptCli: true,
  },
  // Where it was before it had a name
  redirects: async () => [
    {
      source: "/:path*",
      has: [{ type: "host", value: "grid-game-sepia.vercel.app" }],
      destination: "https://wattstheprice.vercel.app/:path*",
      permanent: true,
    },
  ],
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      ],
    },
  ],
};
export default nextConfig;
