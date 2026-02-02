import { NextRequest, NextResponse } from "next/server";

/**
 * Image proxy route for SAP Commerce media
 * 
 * This route proxies image requests to SAP Commerce, adding the required
 * Cloudflare Access headers that browsers cannot send directly.
 */

const baseUrl = process.env.SAP_COMMERCE_BASE_URL || "";
const cfAccessClientId = process.env.CF_ACCESS_CLIENT_ID || "";
const cfAccessClientSecret = process.env.CF_ACCESS_CLIENT_SECRET || "";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const { path } = await params;
  
  if (!baseUrl) {
    return new NextResponse("SAP Commerce not configured", { status: 500 });
  }

  // Reconstruct the media path
  const mediaPath = "/" + path.join("/");
  
  // Get query string (for context parameter used by SAP)
  const searchParams = request.nextUrl.searchParams;
  const queryString = searchParams.toString();
  const fullUrl = `${baseUrl}${mediaPath}${queryString ? `?${queryString}` : ""}`;

  try {
    // Build headers for SAP Commerce request
    const headers: HeadersInit = {
      "Accept": "image/*",
    };

    // Add Cloudflare Access headers if configured
    if (cfAccessClientId && cfAccessClientSecret) {
      headers["CF-Access-Client-Id"] = cfAccessClientId;
      headers["CF-Access-Client-Secret"] = cfAccessClientSecret;
    }

    const response = await fetch(fullUrl, {
      headers,
      // Cache the upstream response
      next: { revalidate: 86400 }, // Cache for 24 hours
    });

    if (!response.ok) {
      console.error(`Failed to fetch image: ${response.status} ${response.statusText} - ${fullUrl}`);
      return new NextResponse("Image not found", { status: response.status });
    }

    // Get the image data
    const imageBuffer = await response.arrayBuffer();
    const contentType = response.headers.get("content-type") || "image/jpeg";

    // Return the image with caching headers
    return new NextResponse(imageBuffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800",
      },
    });
  } catch (error) {
    console.error("Error proxying image:", error);
    return new NextResponse("Failed to fetch image", { status: 500 });
  }
}
