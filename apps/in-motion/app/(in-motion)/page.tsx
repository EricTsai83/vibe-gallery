import type { Metadata } from "next";
import Home from "./home";
import { htmlProjects } from "./works";

export const metadata: Metadata = {
  title: "Eric Tsai · A Journey Through Three Worlds",
  description:
    "Selected work by Eric Tsai, a full-stack developer building web apps and AI tools in Taipei, Taiwan.",
};

export default function Page() {
  return <Home works={htmlProjects("public/works")} />;
}
