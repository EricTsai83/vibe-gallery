import "./switcher.css";
import { liveSites } from "../live-sites";
import Switcher from "./switcher";

export const metadata = { icons: { icon: "/gallery/mark.svg" } };

export default function WorkLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <Switcher
        sites={liveSites().map(
          ({ name, href, compact, cover, format, category }) => ({
            name,
            href,
            compact,
            cover,
            format,
            category,
          }),
        )}
      />
      {children}
    </>
  );
}
