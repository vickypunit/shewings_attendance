/** Runs as a Node server (needed for the secure server-side session and API proxy). */
const backendApiUrl = process.env.BACKEND_API_URL?.replace(/\/+$/, "");

const nextConfig = {
  reactStrictMode: true,
  images: { unoptimized: true },
  async rewrites() {
    return backendApiUrl
      ? [{ source: "/api-proxy/:path*", destination: `${backendApiUrl}/:path*` }]
      : [];
  },
};
export default nextConfig;
