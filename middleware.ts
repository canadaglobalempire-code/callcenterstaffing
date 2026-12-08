import { NextResponse, type NextRequest } from 'next/server';

// Dead WordPress / theme-demo URLs from the old site: answer 410 Gone so
// search engines drop them. Real redirects live in next.config.mjs and run first.
const GONE =
  /^\/(wp-[^/]*(\/.*)?|xmlrpc\.php|feed(\/.*)?|comments\/feed(\/.*)?|portfolio-item(\/.*)?|\d{4}(\/\d{2}(\/.*)?)?)\/?$/;

export function middleware(req: NextRequest) {
  if (GONE.test(req.nextUrl.pathname)) {
    return new NextResponse(null, { status: 410 });
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    '/:wp(wp-[^/]+)',
    '/:wp(wp-[^/]+)/:path*',
    '/xmlrpc.php',
    '/feed',
    '/feed/:path*',
    '/comments/feed/:path*',
    '/portfolio-item/:path*',
    '/:y(\\d{4})',
    '/:y(\\d{4})/:m(\\d{2})/:path*',
  ],
};
