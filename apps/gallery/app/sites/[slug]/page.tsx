import { notFound } from "next/navigation";
import WorkFrame from "../../work-frame";
import { liveSites } from "../../live-sites";

export const dynamicParams = false;

export function generateStaticParams() {
  return liveSites()
    .filter((site) => site.source)
    .map((site) => ({
      slug: site.href.split("/")[2],
    }));
}

async function resolveSite({ params }: PageProps<"/sites/[slug]">) {
  const { slug } = await params;
  const site = liveSites().find((site) => site.href === `/sites/${slug}/`);
  if (!site?.source) notFound();
  return { ...site, source: site.source };
}

export async function generateMetadata(props: PageProps<"/sites/[slug]">) {
  return { title: (await resolveSite(props)).name + " · Vibe Gallery" };
}

export default async function StaticWork(props: PageProps<"/sites/[slug]">) {
  const site = await resolveSite(props);
  return (
    <div style={{ height: "100dvh" }}>
      <WorkFrame key={site.href} src={site.source} title={site.name} />
    </div>
  );
}
