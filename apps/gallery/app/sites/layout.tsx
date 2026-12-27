import { liveSites } from "../live-sites";
import SiteViewer from "./switcher";

export const metadata = { icons: { icon: "/gallery/mark.svg" } };

export default function WorkLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <SiteViewer
        sites={liveSites().map(({ name, href, source, themeColor }) => ({
          name,
          href,
          source,
          themeColor,
        }))}
      />
      {children}
    </>
  );
}
