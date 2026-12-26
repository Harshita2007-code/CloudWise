
/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,

  // Embed the Git commit hash during the Netlify build.
  env: {
    CLOUDWISE_COMMIT:
      process.env.COMMIT_REF ||
      process.env.GIT_COMMIT_SHA ||
      process.env.VERCEL_GIT_COMMIT_SHA ||
      "unknown",
  },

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
