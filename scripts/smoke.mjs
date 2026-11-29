import { io } from "socket.io-client";

const URL = process.env.API_URL ?? "http://localhost:4000";
const socket = io(URL, { transports: ["websocket"] });
let seq = 0;
const pending = new Map();

socket.on("response", (msg) => {
  const entry = pending.get(msg.reqId);
  if (!entry) return;
  pending.delete(msg.reqId);
  if (msg.error) entry.reject(new Error(msg.error));
  else entry.resolve(msg.data);
});

function req(command, payload) {
  const reqId = `smoke-${++seq}`;
  return new Promise((resolve, reject) => {
    pending.set(reqId, { resolve, reject });
    socket.emit("request", { command, payload, reqId });
    setTimeout(() => {
      if (pending.has(reqId)) {
        pending.delete(reqId);
        reject(new Error(`${command}: timeout`));
      }
    }, 8000);
  });
}

const results = [];
async function check(name, fn) {
  try {
    const value = await fn();
    results.push({ name, ok: true, info: value });
    console.log(`PASS ${name}${value !== undefined ? ` — ${value}` : ""}`);
  } catch (e) {
    results.push({ name, ok: false, info: e.message });
    console.log(`FAIL ${name} — ${e.message}`);
  }
}

function count(list, label) {
  if (!Array.isArray(list)) throw new Error(`${label}: not an array`);
  return `${list.length} ${label}`;
}

await new Promise((resolve, reject) => {
  socket.once("connect", resolve);
  socket.once("connect_error", reject);
});

let token = "";
let me = null;
const email = process.env.SMOKE_EMAIL ?? "vip@wolf.local";

await check("auth login", async () => {
  const res = await req("auth login", { email, password: "password123" });
  token = res.token;
  me = res.user;
  socket.auth = { token };
  socket.disconnect().connect();
  await new Promise((r) => socket.once("connect", r));
  return `${me.nickname} (${me.vipTier}) credits=${me.credits}`;
});

await check("user get", async () => {
  const u = await req("user get");
  if (u.id !== me.id) throw new Error("id mismatch");
  return `${u.nickname} lv${u.level}`;
});

let channels = [];
await check("channel list", async () => {
  channels = await req("channel list", {});
  return count(channels, "channels");
});

let channel = null;
await check("channel get", async () => {
  channel = await req("channel get", { id: channels[0].id });
  return `${channel.name} members=${channel.memberCount}`;
});

await check("channel join", async () => {
  const res = await req("channel join", { id: channel.id });
  return `ok=${res.ok}`;
});

await check("message list", async () => {
  const list = await req("message list", { channelId: channel.id });
  return count(list, "messages");
});

await check("message send", async () => {
  const m = await req("message send", { channelId: channel.id, body: "smoke test ping" });
  return `${m.senderNickname}: ${m.body}`;
});

await check("stage get", async () => {
  const s = await req("stage get", { channelId: channel.id });
  return `${s.seats.filter(Boolean).length} seated, ${s.queue.length} queued`;
});

await check("stage join", async () => {
  const s = await req("stage join", { channelId: channel.id });
  return `seated=${Boolean(s.seated)} queue=${s.queuePosition ?? 0}`;
});

await check("stage leave", async () => {
  const s = await req("stage leave", { channelId: channel.id });
  return `seated=${Boolean(s.seated)}`;
});

await check("reaction send", async () => {
  const res = await req("reaction send", { channelId: channel.id, emoji: "🔥" });
  return `ok=${res.ok}`;
});

await check("channel members", async () => {
  const list = await req("channel members", { id: channel.id });
  return count(list, "members");
});

await check("channel kpis", async () => {
  const k = await req("channel kpis", { id: channel.id });
  return `members=${k.memberCount} msgs=${k.messageCount} vip%=${k.vipConversionRate}`;
});

let charms = [];
await check("gift catalog", async () => {
  charms = await req("gift catalog");
  return count(charms, "charms");
});

await check("gift send", async () => {
  const target = channels.map((c) => c.owner).find((o) => o && o.id !== me.id) ?? { id: "u-luna" };
  const res = await req("gift send", { toUserId: target.id, charmId: charms[0].id, channelId: channel.id });
  return `${res.charm.name} -> ${target.nickname ?? target.id}; credits=${res.credits}`;
});

await check("gift leaderboard", async () => {
  const b = await req("gift leaderboard", { period: "week" });
  return `gifters=${b.topGifters.length} receivers=${b.topReceivers.length} total=${b.totalCredits}`;
});

await check("gift recent", async () => {
  const list = await req("gift recent");
  return count(list, "gifts");
});

await check("follow add", async () => {
  const target = channels.map((c) => c.owner).find((o) => o && o.id !== me.id);
  const res = await req("follow add", { userId: target.id });
  return `following=${res.isFollowing} followers=${res.followers}`;
});

await check("follow list", async () => {
  const list = await req("follow list", { userId: me.id });
  return count(list, "following");
});

await check("contact add", async () => {
  const target = channels.map((c) => c.owner).find((o) => o && o.id !== me.id);
  const res = await req("contact add", { userId: target.id });
  return `ok=${res.ok ?? true}`;
});

await check("contact list", async () => {
  const list = await req("contact list");
  return count(list, "contacts");
});

await check("contact suggestions", async () => {
  const list = await req("contact suggestions");
  return count(list, "suggestions");
});

await check("mission categories", async () => {
  const list = await req("mission categories");
  return count(list, "categories");
});

await check("mission list", async () => {
  const list = await req("mission list", {});
  return count(list, "missions");
});

await check("mission summary", async () => {
  const s = await req("mission summary");
  return `claimed=${s.claimed}/${s.total} streak=${s.streak}`;
});

await check("store credit list", async () => {
  const list = await req("store credit list");
  return count(list, "packages");
});

let products = [];
await check("store product list", async () => {
  products = await req("store product list");
  return count(products, "products");
});

await check("store purchase credits", async () => {
  const packs = await req("store credit list");
  const res = await req("store purchase credits", { packageId: packs[0].id });
  return `+${res.credits} credits -> ${res.user.credits}`;
});

await check("store purchase product", async () => {
  const unowned = products.find((p) => !p.owned);
  if (!unowned) return "all owned";
  const res = await req("store purchase product", { productId: unowned.id });
  return `${res.item.name} (${res.item.kind}); balance=${res.user.credits}`;
});

await check("user inventory", async () => {
  const list = await req("user inventory");
  return count(list, "items");
});

await check("user equip item", async () => {
  const inv = await req("user inventory");
  const item = inv[0];
  if (!item) return "nothing to equip";
  const res = await req("user equip item", { itemId: item.itemId });
  return `${item.name} equipped=${res.items.find((i) => i.itemId === item.itemId)?.equipped}`;
});

await check("leaderboard reputation", async () => {
  const list = await req("leaderboard top", { metric: "reputation" });
  return `${list.length} rows; #1 ${list[0]?.nickname} ${list[0]?.value}`;
});

for (const metric of ["gifts", "followers", "messages"]) {
  await check(`leaderboard ${metric}`, async () => {
    const list = await req("leaderboard top", { metric, period: metric === "gifts" ? "week" : undefined });
    return `${list.length} rows; #1 ${list[0]?.nickname ?? "-"}`;
  });
}

await check("event list", async () => {
  const list = await req("event list");
  return count(list, "events");
});

await check("event join", async () => {
  const list = await req("event list");
  const target = list.find((e) => e.channelId) ?? list[0];
  const res = await req("event join", { id: target.id });
  return `channelId=${res.channelId}`;
});

await check("experience build list", async () => {
  const list = await req("experience build list");
  return count(list, "experiences");
});

await check("experience build", async () => {
  const list = await req("experience build list");
  const res = await req("experience build", { experienceId: list[0].id, buildType: "release", contextType: "global" });
  return `ok=${res.ok ?? true}`;
});

await check("search all", async () => {
  const res = await req("search all", { q: "night" });
  return `channels=${res.channels.length} users=${res.users.length} events=${res.events.length}`;
});

await check("notification list", async () => {
  const res = await req("notification list");
  return count(res.items, "notifications");
});

await check("banner get", async () => {
  const res = await req("banner get");
  return `"${res.message}"`;
});

await check("admin stats", async () => {
  const s = await req("admin stats");
  return `users=${s.users} channels=${s.channels} msgs=${s.messages} gifts=${s.gifts} credits=${s.creditsCirculating}`;
});

await check("admin dashboard update message", async () => {
  const res = await req("admin dashboard update message", { message: "Smoke test banner — ignore." });
  return `ok=${res.ok}`;
});

await check("presence online", async () => {
  const res = await req("presence online");
  return `${res.count} online`;
});

await check("user upgrade vip", async () => {
  const res = await req("user upgrade vip", { tier: "premium" });
  return `${res.user.vipTier}; balance=${res.user.credits}`;
});

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
if (failed.length) {
  console.log("FAILURES:", failed.map((f) => `${f.name}: ${f.info}`).join(" | "));
  process.exitCode = 1;
}
socket.close();
setTimeout(() => process.exit(process.exitCode ?? 0), 250);
