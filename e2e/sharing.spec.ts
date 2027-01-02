import { expect, test } from "@playwright/test";

import { SITE } from "../lib/site";

test("every page can be found, and has a title, a description and a picture for when it’s shared", async ({
  request,
}) => {
  const map = await (await request.get("/sitemap.xml")).text();
  const pages = [...map.matchAll(/<loc>(.+?)<\/loc>/g)].map((m) => m[1].replace(SITE, "") || "/");
  expect(pages).toContain("/");
  for (const path of pages) {
    const html = await (await request.get(path)).text();
    expect(html, path).not.toContain("noindex");
    for (const tag of ["og:title", "og:description"]) {
      expect(html, `${path} ${tag}`).toContain(`property="${tag}"`);
    }
    const picture = /property="og:image" content="([^"]+)"/.exec(html)?.[1] ?? "";
    expect(picture, path).toContain(SITE);
    const got = await request.get(picture.replace(SITE, ""));
    expect(got.headers()["content-type"], path).toBe("image/png");
  }
});
