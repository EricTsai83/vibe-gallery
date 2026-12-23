import { collection } from "./catalog";
import { htmlProjects } from "./works";
import details from "./work-details.json";

export function liveSites() {
  return collection(htmlProjects("public/works"), details);
}
