import BlogPostPage, { generateMetadata as blogMetadata } from "@/app/blog/[slug]/page";
const params = { slug: "lead-generation-agents" };
export function generateMetadata() { return blogMetadata({ params: Promise.resolve(params) }); }
export default function Page() { return <BlogPostPage params={Promise.resolve(params)} />; }
