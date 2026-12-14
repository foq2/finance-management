/** @type {import('next').NextConfig} */
const apiGatewayUrl =
  process.env.API_GATEWAY_URL ||
  `http://localhost:${process.env.API_GATEWAY_PORT || 3000}`;

const nextConfig = {
  async rewrites() {
    return [
      {
        source: "/gateway/:path*",
        destination: `${apiGatewayUrl}/:path*`,
      },
    ];
  },
};

export default nextConfig;
