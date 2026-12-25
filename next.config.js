/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,

  /**
   * The workload form, recommendation, cost comparison and elasticity simulator
   * now live as sections of the single Cloud Analysis Workspace (/workspace).
   * These permanent redirects keep every old link working — deep links jump
   * straight to the relevant section of the workspace.
   */
  async redirects() {
    return [
      { source: "/workload", destination: "/workspace#workload", permanent: true },
      {
        source: "/recommendations",
        destination: "/workspace#recommendation",
        permanent: true,
      },
      { source: "/cost-comparison", destination: "/workspace#cost", permanent: true },
      { source: "/elasticity", destination: "/workspace#elasticity", permanent: true },
      { source: "/how-we-decide", destination: "/how-it-works", permanent: true },
    ];
  },
};

module.exports = nextConfig;
