// Validates token.json. Run locally:  npm i && npm run validate
//
// Structure checks (schema, checksum, duplicates) run on EVERY entry.
// On-chain + logo checks run only on entries that are NEW in this PR
// (compared with origin/main) so CI stays fast as the list grows.
//
// Env:
//   BASE_REF=origin/main   compare against this ref (CI sets it)
//   CHECK_ALL=1            run on-chain + logo checks on every entry
//   SKIP_ONCHAIN=1         skip RPC + logo checks (offline)

import { readFileSync } from "node:fs";
import { execSync } from "node:child_process";
import { createPublicClient, http, getAddress, isAddress, parseAbi } from "viem";
import { bsc } from "viem/chains";

const FILE = "token.json";
const ALLOWED_CHAINS = [56];
const MAX_NEW_PER_PR = 1;
const MAX_LOGO_BYTES = 100 * 1024;
const ZERO = "0x0000000000000000000000000000000000000000";

const errors = [];
const fail = (t, msg) => errors.push(`${t?.symbol ?? "?"} (${t?.address ?? "?"}): ${msg}`);

let list;
try {
  list = JSON.parse(readFileSync(FILE, "utf8"));
} catch (e) {
  console.error(`❌ ${FILE} is not valid JSON: ${e.message}`);
  process.exit(1);
}
if (!Array.isArray(list.tokens)) {
  console.error(`❌ ${FILE} must have a "tokens" array`);
  process.exit(1);
}

// ── 1. Structure ───────────────────────────────────────────────────────────
const seen = new Set();
for (const t of list.tokens) {
  const allowed = ["chainId", "address", "name", "symbol", "decimals", "logoURI"];
  for (const k of Object.keys(t)) if (!allowed.includes(k)) fail(t, `unknown field "${k}"`);
  for (const k of allowed) if (t[k] === undefined || t[k] === "") fail(t, `missing "${k}"`);

  if (!ALLOWED_CHAINS.includes(t.chainId)) fail(t, `chainId must be one of ${ALLOWED_CHAINS}`);

  if (!isAddress(t.address, { strict: false })) {
    fail(t, "address is not a valid address");
  } else {
    if (t.address === ZERO) fail(t, "zero address not allowed");
    if (getAddress(t.address) !== t.address)
      fail(t, `address is not checksummed — use ${getAddress(t.address)}`);
    const key = `${t.chainId}:${t.address.toLowerCase()}`;
    if (seen.has(key)) fail(t, "duplicate address");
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
function newEntries() {
  if (process.env.CHECK_ALL) return list.tokens;
  const base = process.env.BASE_REF;
  if (!base) return list.tokens;
  try {
    const old = JSON.parse(execSync(`git show ${base}:${FILE}`, { encoding: "utf8" }));
    const oldKeys = new Set(old.tokens.map((t) => `${t.chainId}:${String(t.address).toLowerCase()}`));
    return list.tokens.filter((t) => !oldKeys.has(`${t.chainId}:${String(t.address).toLowerCase()}`));
  } catch {
    return list.tokens;
  }
}
const added = newEntries();
if (process.env.BASE_REF && !process.env.CHECK_ALL && added.length > MAX_NEW_PER_PR)
  errors.push(`This PR adds ${added.length} tokens — one token per PR please.`);

// ── 3. On-chain + logo checks (new entries only) ───────────────────────────
if (!process.env.SKIP_ONCHAIN && errors.length === 0) {
  const client = createPublicClient({
    chain: bsc,
    transport: http(process.env.BSC_RPC || "https://bsc-rpc.publicnode.com"),
  });
  const abi = parseAbi([
    "function decimals() view returns (uint8)",
    "function symbol() view returns (string)",
    "function name() view returns (string)",
  ]);

  for (const t of added) {
    try {
      const code = await client.getCode({ address: t.address });
      if (!code || code === "0x") {
        fail(t, "no contract code at this address on BNB Chain");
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
      fail(t, `on-chain read failed: ${e.shortMessage ?? e.message}`);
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
console.log(`✅ ${list.tokens.length} tokens valid` + (added.length && process.env.BASE_REF ? ` (${added.length} new checked on-chain)` : ""));
