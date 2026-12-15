export function GET() {
  return new Response(
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>' +
      (import.meta.env.PUBLIC_SITE_URL || "http://localhost:4321/") +
      "</loc></url></urlset>",
    { headers: { "Content-Type": "application/xml" } },
  );
}
