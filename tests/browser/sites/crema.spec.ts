import { expect, test } from "@playwright/test";
import { open } from "../open-site";

test("Crema opens a recipe and adds a print issue", async ({ page }) => {
  const site = await open(page, "crema");
  await site.getByRole("link", { name: "Recipes" }).click();
  await site.getByText("The kitchen moka").click();
  await expect(site.getByRole("dialog")).toContainText("15 g");
  await site.getByLabel("Close", { exact: true }).click();
  await site.getByText("Add to bag · $22").click();
  await expect(site.getByRole("dialog")).toContainText("Crema No. 14");
});
