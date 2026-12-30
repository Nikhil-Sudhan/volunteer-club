import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";

const PHOTO = "public/images/feed/tree-planting-3x2-560.webp";
const PASS = "test-only-pass-1";
let run = "";
test.beforeEach(({}, info) => void (run = info.project.name));

const mail = async (to: string, n = 1): Promise<string> => {
  for (let i = 0; i < 60; i++) {
    const got = (await (await fetch(`http://127.0.0.1:2526/?to=${encodeURIComponent(to)}`)).json()) as { raw: string }[];
    if (got.length >= n) return got[got.length - 1].raw;
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`No email to ${to}`);
};
const codeIn = (raw: string) => /Subject: (\d{6})/.exec(raw)![1];
const sql = async (text: string) => (await (await fetch("http://127.0.0.1:2526/sql", { method: "POST", body: text })).json()) as any[];
const yearsAgo = (n: number) => `${new Date().getFullYear() - n}-01-01`;
const toast = (p: Page, text: string | RegExp) => expect(p.locator("[role=status] p").filter({ hasText: text }).first()).toBeVisible();

let ip = 0;
async function person(browser: Browser, extra = {}): Promise<Page> {
  const info = test.info();
  const { viewport, isMobile, hasTouch, geolocation, permissions, baseURL } = info.project.use;
  const ctx: BrowserContext = await browser.newContext({ reducedMotion: "reduce", viewport, isMobile, hasTouch, geolocation, permissions, baseURL, extraHTTPHeaders: { "x-forwarded-for": `10.${info.workerIndex}.${ip++}.1` }, ...extra });
  const p = await ctx.newPage();
  p.on("pageerror", (e) => { throw e; });
  return p;
}
async function join(p: Page, handle: string, o: { name?: string; as?: "person" | "pro" | "org"; age?: number; from?: string } = {}) {
  const h = `${handle}.${run}`, email = `${h}@example.com`, as = o.as ?? "person";
  if (!o.from) await p.goto(`/join?as=${as}`);
  if (as === "org") await p.getByLabel("Organisation name").fill(o.name ?? handle);
  await p.getByLabel(as === "org" ? "Your name (account owner)" : "Your name").fill(as === "org" ? "Owner" : (o.name ?? handle));
  await p.getByLabel("Username").fill(h);
  await p.getByLabel("Email").fill(email);
  await p.getByLabel("Password").fill(PASS);
  if (as !== "org") await p.getByLabel("Date of birth").fill(yearsAgo(o.age ?? 30));
  await p.getByLabel("City", { exact: true }).fill("Pune");
  if (as === "pro") { await p.getByLabel("Your field").selectOption("legal"); await p.getByLabel("Your profession").fill("Advocate"); }
  if (as === "org") await p.getByLabel("I'm 18 or older and allowed").check();
  await p.getByLabel("The details I've given are true.").check();
  await p.getByLabel(/I agree to the/).check();
  await p.getByRole("button", { name: "Create my account" }).click();
  if ((o.age ?? 30) >= 18) {
    await p.getByLabel("6-digit code").fill(codeIn(await mail(email)));
    await p.getByRole("button", { name: "Verify" }).click();
    await expect(p).not.toHaveURL(/\/join/);
  }
  return h;
}
/** The time in India `minutes` from now, for the form's date and time boxes. */
const india = (minutes: number) => {
  const d = new Date(Date.now() + minutes * 60_000 + 5.5 * 3600_000).toISOString();
  return { date: d.slice(0, 10), time: d.slice(11, 16) };
};
async function publish(p: Page, title: string, o: { online?: boolean; manual?: boolean; max?: number; age?: string; in?: number; photo?: boolean; campaign?: boolean } = {}) {
  await p.goto("/organise/new");
  if (o.online) await p.getByText("Online task").click();
  if (o.campaign) await p.getByText("Ongoing campaign").click();
  const next = () => p.getByRole("button", { name: "Continue" }).click();
  await next();
  await p.getByLabel("Title").fill(title);
  await p.getByLabel("What's it about?").fill("A real test of the whole platform, from end to end.");
  await p.getByLabel("What will volunteers do?").fill("Sort books\nTalk to visitors");
  if (o.photo) { await p.locator("input[data-file]").setInputFiles(PHOTO); await expect(p.getByRole("button", { name: "Change photo" })).toBeEnabled(); }
  await next();
  const at = india(o.in ?? -10);
  if (o.campaign) await p.getByLabel("When does it run?").fill("Every day, 7 am");
  else { await p.getByLabel("Date").fill(at.date); await p.getByLabel("Start time").fill(at.time); }
  await p.getByLabel("How long does it take?").fill("3 hours");
  if (!o.online) { await p.getByLabel("Venue name and address").fill("Test hall"); await p.getByLabel("City", { exact: true }).fill("Pune"); }
  await next();
  await p.getByLabel("How many volunteers do you need?").fill(String(Math.min(o.max ?? 5, 5)));
  await p.getByLabel("Maximum people allowed").fill(String(o.max ?? 5));
  if (o.age) await p.getByLabel("Who can join?").selectOption(o.age);
  if (o.manual) await p.getByText("I approve each person").click();
  await next();
  await expect(p.getByRole("heading", { name: title })).toBeVisible();
  await p.getByLabel(/I'll look after volunteers/).check();
  await p.getByRole("button", { name: "Publish" }).click();
  await expect(p.getByRole("heading", { name: "Your post is live." })).toBeVisible();
  const href = await p.getByRole("link", { name: "See your post" }).getAttribute("href");
  return href!;
}
const imIn = (p: Page) => p.getByRole("button", { name: "I'm in", exact: true }).click();
const act = (p: Page, name: string) => p.getByRole("button", { name, exact: true }).click();

test("sign-up, sign-out, sign-in, wrong password, reset and delete", async ({ browser }) => {
  const p = await person(browser);
  await p.goto("/join");
  await p.getByRole("button", { name: "Continue", exact: true }).click();
  await p.getByRole("button", { name: "Create my account" }).click();
  await expect(p.getByText("Enter your name.")).toBeVisible();
  await expect(p.getByText("Tick both boxes to continue.")).toBeVisible();
  await p.getByLabel("Username").fill("bloodline.pune");
  await expect(p.getByText("That one's taken. Try another.")).toBeVisible();
  const h = await join(p, "asha", { name: "Asha Rao" });
  await expect(p.getByRole("heading", { name: "Asha Rao" })).toBeVisible();
  await expect(p.getByText("Welcome to the Club, Asha Rao.")).toBeVisible();
  await p.goto("/me?tab=profile");
  await p.getByLabel("About you").fill("Weekend tree planter.");
  await p.getByText("Environment", { exact: false }).first().click();
  await act(p, "Save");
  await toast(p, "Profile saved.");
  await p.goto(`/@${h}`);
  await expect(p.getByText("Weekend tree planter.")).toBeVisible();
  await p.goto("/me?tab=profile");
  await act(p, "Sign out");
  await expect(p).toHaveURL("/");
  await p.goto("/me");
  await expect(p).toHaveURL(/sign-in/);
  await p.getByLabel("Email").fill(`${h}@example.com`);
  await p.getByLabel("Password").fill("not-the-one");
  await act(p, "Sign in");
  await expect(p.getByText("That email and password don't match.")).toBeVisible();
  await p.getByRole("link", { name: "Forgot your password?" }).click();
  await expect(p.getByRole("heading", { name: "Forgot your password?" })).toBeVisible();
  await p.getByLabel("Email").fill(`${h}@example.com`);
  await act(p, "Send me a code");
  await p.getByLabel("6-digit code").fill("000000");
  await p.getByLabel("New password").fill(`${PASS}-new`);
  await act(p, "Change my password");
  await expect(p.getByText("That code isn't right.")).toBeVisible();
  await p.getByLabel("6-digit code").fill(codeIn(await mail(`${h}@example.com`, 2)));
  await act(p, "Change my password");
  await expect(p).toHaveURL(/\/me/);
  await p.goto("/me?tab=profile");
  await act(p, "Delete your account");
  await p.getByLabel("Your password").fill(`${PASS}-new`);
  await act(p, "Delete for good");
  await expect(p).toHaveURL("/");
  expect((await p.goto(`/@${h}`))!.status()).toBe(404);
});

test("an event from post to certificate", async ({ browser }) => {
  const [host, vol, out] = [await person(browser), await person(browser), await person(browser)];
  const h = await join(host, "hari", { name: "Hari Host" });
  const url = await publish(host, `Library day ${run}`, { manual: true, photo: true });
  // Signed out, "I'm in" leads to joining and then back to the event.
  await vol.goto(url);
  await expect(vol.locator("img[src^='/api/files/']").first()).toBeVisible();
  await imIn(vol);
  await expect(vol).toHaveURL(/\/join\?next=/);
  await act(vol, "Continue");
  const vh = await join(vol, "vani", { name: "Vani Volunteer", from: "event" });
  await expect(vol).toHaveURL(new RegExp(url));
  await imIn(vol);
  await expect(vol.getByRole("button", { name: "Request sent" })).toBeVisible();
  await expect(vol.getByRole("link", { name: "Open the group chat" })).toHaveCount(0);
  await host.goto(`${url}/manage`);
  await act(host, "Let them in");
  await toast(host, "Confirmed.");
  // Chat, both ways.
  await vol.goto(`${url}/chat`);
  await vol.getByLabel("Message").fill("See you there!");
  await act(vol, "Send");
  await host.goto(`${url}/chat`);
  await expect(host.getByText("See you there!")).toBeVisible();
  await host.getByLabel("Message").fill("Gate 2 is open.");
  await act(host, "Send");
  await expect(vol.getByText("Gate 2 is open.")).toBeVisible();
  // Outsiders can't get in.
  await join(out, "omar");
  expect((await out.goto(`${url}/manage`))!.status()).toBe(404);
  await out.goto(`${url}/chat`);
  await expect(out.getByText("The group chat opens once you're confirmed.")).toBeVisible();
  expect((await out.request.get(`/api/chat/${url.split("/").pop()}`)).status()).toBe(403);
  // The host pins the venue; check-in works only close by.
  await host.goto(`${url}/manage`);
  await act(host, "I'm at the venue, pin it");
  await toast(host, "Venue pinned.");
  await vol.context().setGeolocation({ latitude: 18.6, longitude: 73.9 });
  await vol.goto(url);
  await vol.locator("input[data-file]").setInputFiles(PHOTO);
  await toast(vol, /You look about .* km away/);
  await vol.context().setGeolocation({ latitude: 18.5206, longitude: 73.857 });
  await vol.locator("input[data-file]").setInputFiles(PHOTO);
  await expect(vol.getByText("✓ You're checked in")).toBeVisible();
  await host.goto(`${url}/manage`);
  const photo = await host.getByAltText("Check-in photo from Vani Volunteer").getAttribute("src");
  expect((await host.request.get(photo!)).status()).toBe(200);
  expect((await out.request.get(photo!)).status()).toBe(404);
  await host.getByLabel("Hours for Vani Volunteer").fill("4");
  await act(host, "Save");
  await toast(host, "Hours saved.");
  await act(host, "Sign the certificate");
  await toast(host, "Signed and sent.");
  await host.getByLabel("What did you get done?").fill("sorted 300 books");
  await host.getByLabel("Results").fill("300 books sorted\n12 new readers");
  await act(host, "Wrap it up");
  await host.getByRole("link", { name: "See the highlight" }).click();
  await expect(host.getByText("300 books sorted")).toBeVisible();
  await host.goto("/highlights");
  await expect(host.getByRole("link", { name: `Library day ${run}` })).toBeVisible();
  // It's all on the volunteer's profile, and the certificate opens for anyone.
  await vol.goto(`/@${vh}`);
  await expect(vol.getByText("Showed up for")).toBeVisible();
  await expect(vol.locator("dl").first()).toContainText("4Hours given");
  const cert = await vol.getByRole("link", { name: /signed by Hari Host/ }).getAttribute("href");
  const guest = await person(browser);
  await guest.goto(cert!);
  await expect(guest.getByRole("heading", { name: "Vani Volunteer" })).toBeVisible();
  await expect(guest.getByText("4 hours")).toBeVisible();
  await expect(guest.getByLabel("QR code that opens this page").locator("svg")).toBeVisible();
  await host.goto(`/@${h}`);
  await expect(host.getByText("Nothing live right now.")).toBeVisible();
});

test("waiting list, online link, comments and reports", async ({ browser }) => {
  const [host, a, b, admin] = [await person(browser), await person(browser), await person(browser), await person(browser)];
  await join(host, "hema");
  await join(a, "anil", { name: "Anil" });
  await join(b, "bina", { name: "Bina" });
  const url = await publish(host, `Online tutoring ${run}`, { online: true, max: 1 });
  await host.goto(`${url}/manage`);
  await host.getByLabel("Joining link").fill("https://meet.example.com/abc");
  await act(host, "Save");
  await toast(host, "Link saved.");
  await a.goto(url);
  await expect(a.getByText("The joining link is shared once you're confirmed.")).toBeVisible();
  expect(await a.content()).not.toContain("meet.example.com");
  await imIn(a);
  await expect(a.getByRole("link", { name: "https://meet.example.com/abc" })).toBeVisible();
  await b.goto(url);
  await imIn(b);
  await expect(b.getByRole("button", { name: "On the waiting list" })).toBeVisible();
  expect(await b.content()).not.toContain("meet.example.com");
  await a.getByRole("button", { name: /You're in/ }).click();
  await toast(a, "You're out.");
  await b.goto("/me");
  await expect(b.getByText("A place opened up.")).toBeVisible();
  await b.goto(url);
  await act(b, "Log my hours");
  await expect(b.getByText("✓ You're checked in")).toBeVisible();
  await a.goto(url);
  await a.getByLabel("Ask a question or leave a comment").fill("Is <b>Hindi</b> fine?");
  await act(a, "Post");
  await expect(a.getByRole("listitem").getByText("Is <b>Hindi</b> fine?")).toBeVisible();
  await host.goto(url);
  await host.getByRole("button", { name: /^Hide/ }).click();
  await expect(host.getByText("No questions yet.")).toBeVisible();
  await a.getByRole("button", { name: "Report this post" }).click();
  await a.getByLabel("What's wrong with this post?").fill("This looks like an advert.");
  await act(a, "Send report");
  await toast(a, "Thanks.");
  await join(admin, "admin");
  await admin.goto("/admin");
  const row = admin.getByRole("listitem").filter({ hasText: `Online tutoring ${run}` });
  await row.getByRole("button", { name: "Take the post down" }).click();
  await row.getByRole("button", { name: "Yes, take it down" }).click();
  await toast(admin, "Post taken down.");
  expect((await a.goto(url))!.status()).toBe(404);
  expect((await a.goto("/admin"))!.status()).toBe(404);
});

test("under-18s need a parent", async ({ browser }) => {
  const [host, kid, parent, small] = [await person(browser), await person(browser), await person(browser), await person(browser)];
  await join(small, "tiny", { age: 9 });
  await expect(small.getByText("Accounts start at age 12.")).toBeVisible();
  const h = await join(kid, "kabir", { name: "Kabir", age: 15 });
  await kid.getByLabel("Parent or guardian's email").fill(`${h}@example.com`);
  await act(kid, "Send the code to my parent");
  await expect(kid.getByText("It must be different from yours.")).toBeVisible();
  await kid.getByLabel("Parent or guardian's email").fill(`parent.${run}@example.com`);
  await act(kid, "Send the code to my parent");
  await kid.getByLabel("6-digit code").fill(codeIn(await mail(`parent.${run}@example.com`)));
  await act(kid, "Verify");
  await expect(kid).toHaveURL(/\/me/);
  await join(host, "hina");
  const adults = await publish(host, `Night patrol ${run}`, { age: "18" });
  const open = await publish(host, `Park clean-up ${run}`, { age: "all", in: 600 });
  await kid.goto(adults);
  await imIn(kid);
  await toast(kid, "This one is for people 18 and older.");
  await kid.goto(open);
  await imIn(kid);
  await expect(kid.getByRole("button", { name: "Waiting for a parent" })).toBeVisible();
  const link = /http:\/\/localhost:3100(\/approve\/[\w-]+)/.exec(await mail(`parent.${run}@example.com`, 2))![1];
  await parent.goto(link);
  await expect(parent.getByRole("heading", { name: "Can Kabir go?" })).toBeVisible();
  await act(parent, "Yes, Kabir can go");
  await expect(parent.getByText("Done. Kabir is in.")).toBeVisible();
  await parent.goto(link);
  await expect(parent.getByText("This link has been used")).toBeVisible();
  await kid.goto(open);
  await expect(kid.getByRole("button", { name: /You're in/ })).toBeVisible();
  await expect(kid.getByText("Opens an hour before the start.")).toBeVisible();
  // Hosting is for adults, and under-18s stay out of search.
  await kid.goto("/organise/new");
  await parent.goto(`/explore?q=@${h}`);
  await expect(parent.getByRole("heading", { name: "People and organisations" })).toHaveCount(0);
});

test("professionals: badge, sessions, thank-yous", async ({ browser }) => {
  const [pro, asker, admin] = [await person(browser), await person(browser), await person(browser)];
  const h = await join(pro, "priya", { name: "Adv. Priya", as: "pro" });
  await pro.goto("/me?tab=verify");
  await pro.locator("input[data-file]").setInputFiles(PHOTO);
  await expect(pro.getByText("✓ tree-planting-3x2-560.webp")).toBeVisible();
  await act(pro, "Send for checking");
  await expect(pro.getByText("A person on our team is checking it.")).toBeVisible();
  await join(admin, "reviewer");
  const [file] = await sql(`select f.id from files f join users u on u.id = f.owner_id where u.handle = '${h}'`);
  expect((await admin.request.get(`/api/files/${file.id}`)).status()).toBe(404);
  await sql(`update users set verified = true where handle = '${h}'`);
  await pro.goto("/me?tab=sessions");
  await pro.getByLabel("What can you help with?").fill(`Rent rules explained ${run}`);
  await pro.getByLabel("When", { exact: true }).fill("Sundays, 11 am");
  await pro.getByLabel("How long").fill("30 minutes each");
  await pro.getByLabel("Slots").fill("2");
  await act(pro, "Open the session");
  await toast(pro, "Your session is open for requests.");
  await join(asker, "arun", { name: "Arun" });
  await asker.goto("/skills?tab=get&field=legal");
  const card = asker.getByRole("article").filter({ hasText: `Rent rules explained ${run}` });
  await card.getByRole("button", { name: "Request a slot" }).click();
  await card.getByLabel(/What do you need/).fill("My landlord kept the deposit.");
  await card.getByRole("button", { name: "Send request" }).click();
  await expect(card.getByText("1 of 2 slots left")).toBeVisible();
  await pro.goto("/me?tab=sessions");
  await pro.getByLabel("Call link").fill("not a link");
  await act(pro, "Confirm");
  await toast(pro, "Add the call link.");
  await pro.getByLabel("Call link").fill("https://meet.example.com/rent");
  await act(pro, "Confirm");
  await toast(pro, "Confirmed.");
  await asker.goto("/me");
  await expect(asker.getByText("Join the call: https://meet.example.com/rent")).toBeVisible();
  await act(pro, "We've had the session");
  await expect(pro.getByText("Done", { exact: true })).toBeVisible();
  await asker.reload();
  await asker.getByLabel("Leave a short thank-you").fill("So clear, thank you!");
  await act(asker, "Send");
  await expect(asker.getByText("You said: “So clear, thank you!”")).toBeVisible();
  await act(pro, "Get your certificate");
  await toast(pro, "Your certificate is ready");
  await asker.goto(`/@${h}`);
  await expect(asker.getByText("“So clear, thank you!”")).toBeVisible();
  await asker.getByRole("link", { name: /signed by The Volunteer Club/ }).click();
  await expect(asker.getByText("30 minutes").or(asker.getByText("0.5 hours")).first()).toBeVisible();
});

test("the team desk checks badges", async ({ browser }) => {
  const [org, admin] = [await person(browser), await person(browser)];
  const h = await join(org, "badge", { name: `Badge Trust ${run}`, as: "org" });
  await org.goto("/me?tab=verify");
  await org.locator("input[data-file]").setInputFiles(PHOTO);
  await act(org, "Send for checking");
  await expect(org.getByText("A person on our team is checking it.")).toBeVisible();
  await join(admin, "desk");
  await admin.goto("/admin");
  const row = admin.getByRole("listitem").filter({ hasText: `Badge Trust ${run}` });
  await row.getByRole("button", { name: "Verify", exact: true }).click();
  await row.getByRole("button", { name: "Yes, verify them" }).click();
  await toast(admin, "Verified.");
  expect(await sql(`select 1 from files f join users u on u.id = f.owner_id where u.handle = '${h}'`)).toHaveLength(0);
  await org.goto(`/@${h}`);
  await expect(org.getByText("✓ Verified organisation")).toBeVisible();
});

test("organisations: team, crew and calling off", async ({ browser }) => {
  const [org, mate, fan] = [await person(browser), await person(browser), await person(browser)];
  const h = await join(org, "greens", { name: `Greens ${run}`, as: "org" });
  const mh = await join(mate, "mona", { name: "Mona" });
  const fh = await join(fan, "farid", { name: "Farid" });
  const url = await publish(org, `Seed drive ${run}`, { campaign: true });
  await org.goto("/me?tab=crew");
  await org.getByLabel("Add someone by their @handle").fill(`@${mh}`);
  await act(org, "Add");
  await toast(org, "Added to your team.");
  await fan.goto(`/@${h}`);
  await fan.getByRole("button", { name: "Join their crew" }).click();
  await expect(fan.getByRole("button", { name: "You're in their crew" })).toBeVisible();
  await fan.goto(`/@${mh}`);
  await fan.getByRole("button", { name: "Add to crew" }).click();
  await expect(fan.getByRole("button", { name: "Request sent" })).toBeVisible();
  await mate.goto("/me?tab=crew");
  await act(mate, "Add to crew");
  await expect(mate.getByRole("button", { name: "Add to crew", exact: true })).toHaveCount(0);
  await mate.goto(`/@${fh}`);
  await expect(mate.getByRole("button", { name: "You're in their crew" })).toBeVisible();
  await fan.goto(url);
  await imIn(fan);
  await expect(fan.getByRole("button", { name: /You're in/ })).toBeVisible();
  await mate.goto("/me?tab=hosting");
  await mate.getByRole("link", { name: `Seed drive ${run}` }).click();
  await expect(mate.getByText("Farid", { exact: true })).toBeVisible();
  await act(mate, "Call this off");
  await act(mate, "Yes, call it off");
  await expect(mate.getByText("Called off", { exact: true })).toBeVisible();
  await fan.goto("/me");
  await expect(fan.getByText(`“Seed drive ${run}” has been called off by the organiser.`)).toBeVisible();
  await fan.goto("/explore");
  await expect(fan.getByRole("link", { name: `Seed drive ${run}` })).toHaveCount(0);
});

test("finding things, and every page fits the screen", async ({ browser }) => {
  const p = await person(browser);
  const errors: string[] = [];
  p.on("console", (m) => m.type() === "error" && !/404/.test(m.text()) && errors.push(m.text()));
  await p.goto("/");
  await act(p, "Use my location");
  await expect(p.getByText("Near Pune")).toBeVisible();
  await p.goto("/explore");
  await p.getByRole("searchbox", { name: "Search causes, places or @handles" }).fill("@bloodline");
  await expect(p.getByRole("heading", { name: "People and organisations" })).toBeVisible();
  await act(p, "Clear filters");
  await p.getByRole("combobox", { name: "Cause" }).selectOption("health");
  await expect(p.getByRole("link", { name: "Blood donation camp" })).toBeVisible();
  await act(p, "Clear filters");
  await p.getByRole("combobox", { name: "Where" }).fill("jaip");
  await p.getByRole("listbox").getByRole("option").first().click();
  await expect(p.getByRole("article").first()).toContainText(/Jaipur|Online|India/);
  for (const url of ["/", "/explore", "/highlights", "/highlights/blood-camp-kothrud", "/events/blood-donation-camp-pune", "/organise", "/organise/new", "/skills", "/join?as=pro", "/sign-in", "/forgot", "/@bloodline.pune", "/terms", "/nope"]) {
    await p.goto(url);
    expect(await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${url} scrolls sideways`).toBeLessThanOrEqual(0);
  }
  expect(errors).toEqual([]);
});

test("a lost connection says so, and trying again works", async ({ browser }) => {
  const p = await person(browser);
  await join(p, "nisha");
  await p.goto("/events/blood-donation-camp-pune");
  const box = p.getByLabel("Ask a question or leave a comment");
  await box.fill(`Is parking free? ${run}`);
  await p.context().setOffline(true);
  await act(p, "Post");
  await toast(p, "That didn't go through.");
  await expect(box).toHaveValue(`Is parking free? ${run}`);
  await p.context().setOffline(false);
  await act(p, "Post");
  await expect(p.getByRole("listitem").getByText(`Is parking free? ${run}`)).toBeVisible();
});

test("samples say they are demos, and real ones don't", async ({ browser }) => {
  const p = await person(browser);
  await p.goto("/events/blood-donation-camp-pune");
  await expect(p.getByRole("note")).toContainText("This event isn't real.");
  await p.goto("/@bloodline.pune");
  await expect(p.getByRole("note")).toContainText("This isn't a real person or organisation.");
  await p.goto("/highlights/blood-camp-kothrud");
  await expect(p.getByRole("note")).toContainText("This didn't really happen.");
  await p.goto("/explore?q=blood");
  await expect(p.getByRole("article").filter({ hasText: "Blood donation camp" }).getByText("Demo", { exact: true })).toBeVisible();
  const h = await join(p, "real");
  await p.goto(`/@${h}`);
  await expect(p.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(p.getByRole("note")).toHaveCount(0);
});

test("the headline keeps its lines, and signing in is one tap away", async ({ browser }) => {
  for (const width of [320, 390, 768, 1024, 1440]) {
    const p = await (await browser.newContext({ viewport: { width, height: 800 }, reducedMotion: "no-preference" })).newPage();
    await p.addInitScript(() => {
      const seen = ((window as any).lines = new Set<number>());
      const look = () => { const h = document.querySelector("h1"); if (h) seen.add(h.offsetHeight); requestAnimationFrame(look); };
      look();
    });
    await p.goto("/");
    await expect(p.getByRole("banner").getByRole("link", { name: "Sign in" })).toBeInViewport({ ratio: 1 });
    const name = await p.getByRole("banner").getByText("by ISHER FOUNDATION").boundingBox(), button = await p.getByRole("banner").getByRole("link", { name: "Sign in" }).boundingBox();
    expect(name!.x + name!.width, `logo clears the button at ${width}px`).toBeLessThan(button!.x);
    await p.waitForTimeout(1800);
    expect(await p.evaluate(() => (window as any).lines.size), `headline at ${width}px`).toBe(1);
    await p.context().close();
  }
});

test("joining with Google: details, no code, and the account is saved", async ({ browser }) => {
  const p = await person(browser);
  const h = `gita.${run}`, email = `${h}@example.com`, id = `google-${run}`;
  // What the app stores once Google has confirmed who someone is.
  await sql(`insert into pending (id, purpose, email, payload, expires_at) values ('${id}', 'google', '${email}', '{"uid":"uid-${run}","email":"${email}","name":"Gita Rao"}'::jsonb, now() + interval '1 hour')`);
  await p.context().addCookies([{ name: "tvc_google", value: id, url: "http://localhost:3100" }]);
  await p.goto("/join?google=1");
  if (await p.getByRole("button", { name: "Continue", exact: true }).isVisible()) await act(p, "Continue");
  await expect(p.getByText(`You're signed in to Google as ${email}.`)).toBeVisible();
  await expect(p.getByLabel("Your name")).toHaveValue("Gita Rao");
  await expect(p.getByLabel("Password")).toHaveCount(0);
  await p.getByLabel("Username").fill(h);
  await p.getByLabel("Date of birth").fill(yearsAgo(30));
  await p.getByLabel("City", { exact: true }).fill("Pune");
  await p.getByLabel("The details I've given are true.").check();
  await p.getByLabel(/I agree to the/).check();
  await act(p, "Create my account");
  await expect(p).not.toHaveURL(/\/join/);
  await p.goto("/me");
  await expect(p.getByRole("heading", { level: 1 })).toContainText("Gita Rao");
  expect(await sql(`select google_uid, email_verified from users where handle = '${h}'`)).toEqual([{ google_uid: `uid-${run}`, email_verified: true }]);
  expect(await sql(`select 1 from pending where id = '${id}'`)).toHaveLength(0);
});
