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
        sites={liveSites().map(({ name, href }) => ({
          name,
          href,
        }))}
      />
      {children}
    </>
  );
}
