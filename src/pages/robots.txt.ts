export function GET() {
  return new Response(
    "User-agent: *\nAllow: /\nSitemap: " +
      new URL(
        "sitemap.xml",
        import.meta.env.PUBLIC_SITE_URL || "http://localhost:4321/",
      ),
  );
}
