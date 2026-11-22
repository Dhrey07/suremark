import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["pg"],
  poweredByHeader: false,
  agentRules: false,
  async redirects() {
    return [
      { source: "/organization", destination: "/app/organization", permanent: false },
      { source: "/organization/:path*", destination: "/app/organization/:path*", permanent: false },
      { source: "/app/team", destination: "/app/organization/members", permanent: false },
      // Platform administration moved to /admin; /platform is now the public platform page.
      { source: "/platform/login", destination: "/admin/login", permanent: false },
      { source: "/platform/provision", destination: "/admin/provision", permanent: false },
      { source: "/platform/:section(dashboard|manufacturers|products|investigations|issuance|settings)", destination: "/admin", permanent: false },
    ];
  },
  async rewrites() {
    return [{ source: "/admin/login", destination: "/platform-auth" }];
  },
};

export default nextConfig;
