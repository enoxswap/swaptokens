// Validates token.json. Run locally:  npm i && npm run validate
//
// Structure checks (JSON syntax, schema, checksum, duplicates) run on EVERY entry.
// On-chain + logo checks run only on entries that are NEW in this PR
// (compared with origin/main) so CI stays fast as the list grows.
//
// Env:
//   BASE_REF=origin/main   compare against this ref (CI sets it)
//   CHECK_ALL=1            run on-chain + logo checks on every entry
//   SKIP_ONCHAIN=1         skip RPC + logo checks (offline)
//   RPC_56 / RPC_8453 / RPC_137 / RPC_42161
//                          override the RPCs of a chain (comma-separated URLs)

import { readFileSync } from "node:fs";
import { execSync } from "node:child_process";
import {
  createPublicClient,
  defineChain,
  fallback,
  getAddress,
  http,
  isAddress,
  parseAbi,
} from "viem";
import { arbitrum, base, bsc, polygon } from "viem/chains";

const FILE = "token.json";
const MAX_NEW_PER_PR = 1;
const MAX_LOGO_BYTES = 100 * 1024;
const ZERO = "0x0000000000000000000000000000000000000000";

// PulseChain is not in viem's bundled chain list, so define it.
const pulsechain = defineChain({
  id: 369,
  name: "PulseChain",
  nativeCurrency: { name: "Pulse", symbol: "PLS", decimals: 18 },
  rpcUrls: { default: { http: ["https://rpc.pulsechain.com"] } },
  blockExplorers: { default: { name: "PulseScan", url: "https://scan.pulsechain.com" } },
});

// Supported chains. Several RPCs each: the next one is tried if one fails.
const CHAINS = {
  56: {
    name: "BNB Chain",
    chain: bsc,
    rpcs: [
      "https://bsc-dataseed.binance.org",
      "https://bsc-dataseed1.defibit.io",
      "https://bsc.drpc.org",
      "https://1rpc.io/bnb",
    ],
  },
  8453: {
    name: "Base",
    chain: base,
    rpcs: [
      "https://mainnet.base.org",
      "https://base.drpc.org",
      "https://1rpc.io/base",
      "https://base.gateway.tenderly.co",
    ],
  },
  137: {
    name: "Polygon",
    chain: polygon,
    rpcs: [
      "https://polygon.drpc.org",
      "https://1rpc.io/matic",
      "https://polygon.gateway.tenderly.co",
      "https://polygon-public.nodies.app",
    ],
  },
  42161: {
    name: "Arbitrum One",
    chain: arbitrum,
    rpcs: [
      "https://arb1.arbitrum.io/rpc",
      "https://arbitrum.drpc.org",
      "https://1rpc.io/arb",
      "https://arbitrum.gateway.tenderly.co",
    ],
  },
  369: {
    name: "PulseChain",
    chain: pulsechain,
    rpcs: [
      "https://rpc.pulsechain.com",
      "https://pulsechain-rpc.publicnode.com",
      "https://rpc-pulsechain.g4mm4.io",
    ],
  },
};
const ALLOWED_CHAINS = Object.keys(CHAINS).map(Number);

const errors = [];
const fail = (t, msg) => errors.push(`${t?.symbol ?? "?"} (${t?.address ?? "?"}): ${msg}`);

// ── 0. Is the file valid JSON? ─────────────────────────────────────────────
let raw;
try {
  raw = readFileSync(FILE, "utf8");
} catch (e) {
  console.error(`❌ Cannot read ${FILE}: ${e.message}`);
  process.exit(1);
}

let list;
try {
  list = JSON.parse(raw);
} catch (e) {
  // Point at the exact line/column of the mistake whenever the engine tells us.
  let where = "";
  const pos = /position (\d+)/.exec(e.message)?.[1];
  const lc = /line (\d+) column (\d+)/.exec(e.message);
  if (lc) {
    where = ` (line ${lc[1]}, column ${lc[2]})`;
  } else if (pos !== undefined) {
    const before = raw.slice(0, Number(pos));
    const line = before.split("\n").length;
    const col = Number(pos) - before.lastIndexOf("\n");
    where = ` (line ${line}, column ${col})`;
  }
  console.error(`❌ ${FILE} is not valid JSON${where}: ${e.message}`);
  console.error("   Common causes: a missing or extra comma, a missing quote, or a trailing comma after the last item.");
  process.exit(1);
}

if (list === null || typeof list !== "object" || Array.isArray(list)) {
  console.error(`❌ ${FILE} must be a JSON object with a "tokens" array`);
  process.exit(1);
}
if (!Array.isArray(list.tokens)) {
  console.error(`❌ ${FILE} must have a "tokens" array`);
  process.exit(1);
}

// ── 1. Structure ───────────────────────────────────────────────────────────
const seen = new Set();
for (const t of list.tokens) {
  if (t === null || typeof t !== "object" || Array.isArray(t)) {
    errors.push(`every entry in "tokens" must be an object, found: ${JSON.stringify(t)}`);
    continue;
  }
  const allowed = ["chainId", "address", "name", "symbol", "decimals", "logoURI"];
  for (const k of Object.keys(t)) if (!allowed.includes(k)) fail(t, `unknown field "${k}"`);
  for (const k of allowed) if (t[k] === undefined || t[k] === "") fail(t, `missing "${k}"`);

  if (!Number.isInteger(t.chainId) || !ALLOWED_CHAINS.includes(t.chainId))
    fail(t, `chainId must be one of ${ALLOWED_CHAINS.join(", ")} (BNB Chain, Base, Polygon, Arbitrum One, PulseChain)`);

  if (typeof t.address !== "string" || !isAddress(t.address, { strict: false })) {
    fail(t, "address is not a valid address");
  } else {
    if (t.address === ZERO) fail(t, "zero address not allowed");
    if (getAddress(t.address) !== t.address)
      fail(t, `address is not checksummed — use ${getAddress(t.address)}`);
    const key = `${t.chainId}:${t.address.toLowerCase()}`;
    if (seen.has(key)) fail(t, "duplicate address on the same chain");
    seen.add(key);
  }

  if (typeof t.name !== "string" || t.name.length < 1 || t.name.length > 40)
    fail(t, "name must be 1–40 characters");
  if (typeof t.symbol !== "string" || !/^[A-Za-z0-9]{2,11}$/.test(t.symbol))
    fail(t, "symbol must be 2–11 letters/digits, no spaces");
  if (!Number.isInteger(t.decimals) || t.decimals < 0 || t.decimals > 18)
    fail(t, "decimals must be an integer 0–18");
  if (typeof t.logoURI !== "string" || !/^https:\/\//.test(t.logoURI))
    fail(t, "logoURI must be an https URL");
}

// ── 2. Which entries are new? ──────────────────────────────────────────────
const keyOf = (t) => `${t.chainId}:${String(t.address).toLowerCase()}`;

function newEntries() {
  if (process.env.CHECK_ALL) return list.tokens;
  const baseRef = process.env.BASE_REF;
  if (!baseRef) return list.tokens;
  try {
    const old = JSON.parse(execSync(`git show ${baseRef}:${FILE}`, { encoding: "utf8" }));
    const oldKeys = new Set(old.tokens.map(keyOf));
    return list.tokens.filter((t) => !oldKeys.has(keyOf(t)));
  } catch {
    return list.tokens;
  }
}
const added = newEntries();
if (process.env.BASE_REF && !process.env.CHECK_ALL && added.length > MAX_NEW_PER_PR)
  errors.push(`This PR adds ${added.length} tokens — one token per PR please.`);

// ── 3. On-chain + logo checks (new entries only) ───────────────────────────
if (!process.env.SKIP_ONCHAIN && errors.length === 0) {
  const abi = parseAbi([
    "function decimals() view returns (uint8)",
    "function symbol() view returns (string)",
    "function name() view returns (string)",
  ]);

  const clients = {};
  const clientFor = (chainId) => {
    if (!clients[chainId]) {
      const cfg = CHAINS[chainId];
      const urls = process.env[`RPC_${chainId}`]?.split(",").map((s) => s.trim()).filter(Boolean) ?? cfg.rpcs;
      clients[chainId] = createPublicClient({
        chain: cfg.chain,
        transport: fallback(urls.map((u) => http(u, { timeout: 8_000, retryCount: 1 }))),
      });
    }
    return clients[chainId];
  };

  for (const t of added) {
    const cfg = CHAINS[t.chainId];
    try {
      const client = clientFor(t.chainId);
      const code = await client.getCode({ address: t.address });
      if (!code || code === "0x") {
        fail(t, `no contract code at this address on ${cfg.name}`);
        continue;
      }
      const decimals = await client.readContract({ address: t.address, abi, functionName: "decimals" });
      if (Number(decimals) !== t.decimals)
        fail(t, `decimals mismatch — on-chain is ${decimals}, file says ${t.decimals}`);

      // symbol/name: warn only (some tokens return bytes32 or differ in casing)
      try {
        const sym = await client.readContract({ address: t.address, abi, functionName: "symbol" });
        if (sym !== t.symbol) console.warn(`⚠ ${t.symbol}: on-chain symbol is "${sym}"`);
      } catch {}
    } catch (e) {
      fail(t, `on-chain read failed on ${cfg.name}: ${e.shortMessage ?? e.message}`);
    }

    try {
      const res = await fetch(t.logoURI, { redirect: "follow" });
      if (!res.ok) fail(t, `logoURI returned HTTP ${res.status}`);
      else {
        const type = res.headers.get("content-type") ?? "";
        if (!/^image\/(png|svg\+xml|webp|jpeg)/.test(type)) fail(t, `logoURI is not an image (${type})`);
        const buf = await res.arrayBuffer();
        if (buf.byteLength > MAX_LOGO_BYTES)
          fail(t, `logo is ${(buf.byteLength / 1024).toFixed(0)} KB — max 100 KB`);
      }
    } catch (e) {
      fail(t, `logoURI unreachable: ${e.message}`);
    }
  }
}

// ── Result ─────────────────────────────────────────────────────────────────
if (errors.length) {
  console.error("❌ Validation failed:\n" + errors.map((e) => "  • " + e).join("\n"));
  process.exit(1);
}
console.log(
  `✅ ${FILE} is valid JSON — ${list.tokens.length} tokens OK` +
    (added.length && process.env.BASE_REF ? ` (${added.length} new checked on-chain)` : ""),
);
