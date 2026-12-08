import { expect, test, type Page } from "@playwright/test";

test("the revamp hero retains its content without motion or a relief download", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const reliefRequests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("hero-relief.glb"))
      reliefRequests.push(request.url());
  });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Riska Amelia" }),
  ).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: "About", exact: true }),
  ).toBeFocused();
  await page.getByRole("link", { name: "Explore my world" }).click();
  await expect(page).toHaveURL(/#explore$/);
  await expect(page.locator("canvas")).toHaveCount(0);
  expect(reliefRequests).toEqual([]);
});

test("selected work remains reachable from the mobile hero", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Riska Amelia" }),
  ).toBeVisible();
  await page.screenshot({ path: "test-results/revamp-mobile.png" });
  await page.getByRole("link", { name: "Selected work" }).click();
  await expect(page).toHaveURL(/\/projects$/);
});

test("a device without WebGL keeps the hero poster and semantic navigation", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "WebGL2RenderingContext", {
      value: undefined,
    });
  });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Riska Amelia" }),
  ).toBeVisible();
  await expect
    .poll(() =>
      page
        .locator(".revamp-poster")
        .evaluate((poster) =>
          poster instanceof HTMLImageElement ? poster.naturalWidth : 0,
        ),
    )
    .toBeGreaterThan(0);
  await expect(page.locator("canvas")).toHaveCount(0);
});

test("desktop renders a single relief canvas after loading its poster", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  await page.goto("/");
  await expect(page.locator(".revamp-canvas")).toHaveAttribute(
    "data-ready",
    "true",
    { timeout: 15000 },
  );
  await expect(page.locator("canvas")).toHaveCount(1);
  await expect(
    page.getByRole("button", { name: "Camera debugger" }),
  ).toHaveCount(0);
  const posterRequest = requests.findIndex((url) => url.includes("shot-01."));
  expect(posterRequest).toBeGreaterThanOrEqual(0);
  expect(
    requests.findIndex((url) => url.includes("hero-relief.glb")),
  ).toBeGreaterThan(posterRequest);
  const assets = await page.evaluate(() =>
    performance
      .getEntriesByType("resource")
      .filter(
        (entry): entry is PerformanceResourceTiming =>
          entry instanceof PerformanceResourceTiming,
      )
      .filter(
        ({ name }) =>
          name.includes("shot-01.") || name.includes("hero-relief.glb"),
      )
      .map(({ name, startTime, responseEnd, encodedBodySize }) => ({
        file: new URL(name).pathname,
        startTime,
        responseEnd,
        encodedBodySize,
      })),
  );
  await testInfo.attach("hero-asset-timings", {
    body: JSON.stringify(assets, null, 2),
    contentType: "application/json",
  });
  await page.screenshot({ path: "test-results/revamp-desktop.png" });
  await page.mouse.wheel(0, 350);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(300);
  await page.waitForFunction(() => Math.abs(scrollY - 350) < 1);
  await page.screenshot({ path: "test-results/revamp-dolly.png" });
  await page.mouse.wheel(0, -350);
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
});

test("published routes serve the hero at home and retain links to the garden", async ({
  page,
  request,
}) => {
  expect((await request.get("/revamp")).status()).toBe(404);
  expect((await request.get("/revamp/camera-path.json")).ok()).toBe(true);
  await page.goto("/about");
  const portrait = page.getByRole("img", {
    name: "Painted portrait of Riska Amelia with her cat",
  });
  await expect(portrait).toBeVisible();
  await expect(portrait).toHaveJSProperty("complete", true);
  await page.screenshot({ path: "test-results/revamp-about.png" });
  await page.getByRole("link", { name: "Back to the person" }).click();
  await expect(page).toHaveURL(/\/garden#about$/);
});

test("the reduced-motion studio keeps project, writing and contact links on touch screens", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/#contact");
  const studio = page.locator("#explore");
  await expect(
    studio.getByRole("heading", { name: "Contact me" }),
  ).toBeInViewport();
  await expect(studio.locator("canvas")).toHaveCount(0);
  await expect(studio.getByRole("link", { name: "Projects" })).toHaveAttribute(
    "href",
    "/projects",
  );
  await studio.getByRole("link", { name: "Writing", exact: true }).click();
  await expect(page).toHaveURL(/\/writing$/);
  await page
    .locator('a[href="/writing/bullmq-job-queues-nodejs"]')
    .first()
    .click();
  await expect(page).toHaveURL(/\/writing\/bullmq-job-queues-nodejs$/);
});

async function scrollStudio(page: Page, progress: number) {
  await page.locator("#explore").evaluate((view, value) => {
    window.scrollTo({
      top:
        window.scrollY +
        view.getBoundingClientRect().top +
        (view.clientHeight - window.innerHeight) * value,
      behavior: "instant",
    });
  }, progress);
}

test("the 3D walkthrough opens the door and reaches interactive studio objects", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const model = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === "/revamp/painted-studio.glb",
  );
  await page.goto("/#explore");
  await page
    .locator("#explore")
    .evaluate((view) => view.scrollIntoView({ behavior: "instant" }));
  const response = await model;
  expect(response.ok()).toBe(true);
  const bytes = await response.body();
  const geometry = JSON.parse(
    bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString(),
  );
  expect(geometry.nodes.map(({ name }: { name: string }) => name)).toEqual(
    expect.arrayContaining([
      "DoorHinge",
      "WindowHingeLeft",
      "WindowHingeRight",
      "Water-lily pond beyond the window",
      "Floating lily pad",
      "Hall wall",
      "Gallery back wall",
      "Writing desktop",
      "Cottage climbing rose",
      "Flowers spilling from cottage window boxes",
      "Front pond lily leaf",
      "Layered weeping willow canopy",
      "Amber porch lamp",
      "Hall console vase",
      "Beaded arch molding",
      "Plaster wall above arch",
      "Woven hall runner",
      "Parchment sconce shade",
      "Writing table porcelain vase",
      "Painted canvas on easel",
      "Gallery sideboard body",
      "Smooth barrel vault",
      "Circular trim around the pendant mount",
      "Gallery cornice joining both side walls",
      "Small painted landscape above gallery",
      "Display stand porcelain bouquet",
      "Studio opal glass pendant",
      "Ivy winding down the bookcase",
      "Antique brass table lamp base",
      "Dappled window light on the studio floor",
      "Studio sage panel rail",
      "Gallery oak skirting",
      "Painter worktable top",
      "Studio bookcase backing",
    ]),
  );
  expect(geometry.nodes.map(({ name }: { name: string }) => name)).not.toEqual(
    expect.arrayContaining(["Studio beam"]),
  );
  expect(
    geometry.nodes.map(({ name }: { name: string }) => name),
  ).not.toContain("Antique gilt vault medallion");
  expect(geometry.images.map(({ name }: { name: string }) => name)).toEqual(
    expect.arrayContaining([
      "Weathered eaves",
      "Painted grass",
      "Painted door",
      "Hall plaster",
      "Painted oak",
      "Book left",
      "Book right",
    ]),
  );
  const world = page.locator("[data-studio-world]");
  const scene = page.locator("#explore");
  await expect(world).toHaveAttribute("data-ready", "true");
  await scrollStudio(page, 0.66);
  const projects = scene.getByRole("link", { name: "Projects", exact: true });
  await expect(projects).toHaveCount(1);
  await expect(projects).toHaveAttribute("href", "/projects");
  await expect(world.getByRole("link", { name: "Projects" })).toBeVisible();
  await expect(scene.getByRole("button", { name: "CMS OPENDATA" })).toHaveCount(
    0,
  );
  await page.screenshot({ path: "test-results/studio-3d-gallery.png" });
  await projects.click();
  await expect(page).toHaveURL(/\/projects$/);
  await page.goto("/#explore");
  await page.getByRole("button", { name: "Writing desk", exact: true }).click();
  const book = world.getByRole("link", { name: "Read my writing" });
  await expect(book).toBeVisible();
  await page.screenshot({ path: "test-results/studio-3d-writing-desk.png" });
  await scrollStudio(page, 0.83);
  await expect(book).toBeInViewport({ ratio: 0.95 });
  await book.click();
  await expect(page).toHaveURL(/\/writing$/);
  await page.goto("/#explore");
  await page.getByRole("button", { name: "Beyond the window" }).click();
  const contact = page.getByRole("link", { name: "Get in touch" });
  await expect(contact).toBeVisible();
  await page.screenshot({ path: "test-results/studio-3d-outlook.png" });
  await page.getByRole("button", { name: "Writing desk", exact: true }).click();
  await expect(book).toBeVisible();
  await expect(contact).toHaveCount(0);
  await page.getByRole("button", { name: "Entrance", exact: true }).click();
  await expect(book).toHaveCount(0);
  await expect
    .poll(() =>
      page
        .locator("#explore")
        .evaluate((view) => Math.abs(view.getBoundingClientRect().top)),
    )
    .toBeLessThan(2);
  await expect(world).toHaveAttribute("data-ready", "true");
  await expect(page.locator("#explore img")).toHaveCount(0);
  await expect(world.locator("canvas")).toBeVisible();
  await page.screenshot({ path: "test-results/studio-3d-entrance.png" });

  await scrollStudio(page, 0.335);
  await page.screenshot({ path: "test-results/studio-3d-hall.png" });
  await scrollStudio(page, 0.515);
  await page.screenshot({ path: "test-results/studio-3d-room.png" });

  await scrollStudio(page, 0.939);
  await page.screenshot({ path: "test-results/studio-3d-lake.png" });
  await contact.click();
  await expect(page).toHaveURL(/#contact$/);
  await expect(
    page.getByRole("heading", { name: "Contact me" }),
  ).toBeInViewport();
  await expect(page.getByRole("link", { name: "Say hello" })).toHaveAttribute(
    "href",
    /^mailto:/,
  );
  await expect(world.locator("canvas")).toBeInViewport({ ratio: 0.99 });
  await expect(page.locator("main > :last-child")).toHaveAttribute(
    "id",
    "explore",
  );
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollHeight - innerHeight - scrollY,
      ),
    )
    .toBeLessThan(2);
  await page.screenshot({
    path: "test-results/studio-contact.png",
    animations: "disabled",
  });
});

test("the studio remains interactive when an older model lacks window hinges", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route(/\/painted-studio\.glb(?:\?|$)/, async (route) => {
    const response = await route.fetch();
    const body = await response.body();
    for (const name of ["WindowHingeLeft", "WindowHingeRight"]) {
      const offset = body.indexOf(name);
      if (offset < 0) throw new Error(`Missing fixture node ${name}`);
      body.write("Legacy", offset, "ascii");
    }
    await route.fulfill({ response, body });
  });

  await page.goto("/#explore");
  await scrollStudio(page, 0.66);
  await expect(
    page.locator("#explore").getByRole("link", { name: "Projects" }),
  ).toBeVisible();
  await expect(page.locator("[data-studio-world]")).toHaveAttribute(
    "data-ready",
    "true",
  );
  expect(errors).toEqual([]);
});

for (const [device, viewport] of [
  ["phone", { width: 320, height: 568 }],
  ["tablet", { width: 820, height: 1180 }],
] as const) {
  test(`the ${device} walkthrough keeps its stops and contact reachable by touch`, async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport,
      isMobile: true,
      hasTouch: true,
    });
    const page = await context.newPage();
    try {
      await page.goto("/#explore");
      const stops = page.getByRole("navigation", {
        name: "Studio walkthrough",
      });
      const projectStop = stops.getByRole("button", { name: "Project wall" });
      await projectStop.tap();
      await expect(projectStop).toHaveAttribute("aria-current", "step");
      await expect(
        page
          .locator("#explore")
          .getByRole("link", { name: "Projects", exact: true }),
      ).toBeInViewport({ ratio: 1 });

      await stops.getByRole("button", { name: "Writing desk" }).tap();
      await expect(
        page.getByRole("link", { name: "Read my writing" }),
      ).toBeInViewport({ ratio: 1 });
      await stops.getByRole("button", { name: "Beyond the window" }).tap();
      await page.getByRole("link", { name: "Get in touch" }).tap();

      const contact = page.getByRole("region", { name: "Contact me" });
      await expect(contact.getByRole("heading")).toBeInViewport({ ratio: 1 });
      await expect(
        contact.getByRole("link", { name: "Back to the garden" }),
      ).toBeInViewport({ ratio: 1 });
      const buttons = await stops.getByRole("button").evaluateAll((elements) =>
        elements.map((element) => {
          const { left, right, top, height } = element.getBoundingClientRect();
          return { left, right, top, height };
        }),
      );
      expect(
        buttons.every(
          ({ left, right, top, height }) =>
            left >= 0 &&
            right <= viewport.width &&
            top === buttons[0].top &&
            height >= 44,
        ),
      ).toBe(true);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(viewport.width);
    } finally {
      await context.close();
    }
  });
}
