# Adding your token to EnoxSwap

EnoxSwap loads tokens from a public community list hosted on GitHub:

> **<https://github.com/enoxswap/swaptokens>** — file: `token.json`

If your token is in that file, it shows up in the swap picker for **every** EnoxSwap user automatically. To get listed, use **<https://listing.enoxswap.com>** (no GitHub account needed) or open a pull request yourself.

Supported networks: **BNB Chain, Base, Polygon, Arbitrum One and PulseChain**.

> Don't want to wait? Any user can paste your contract address into the **token picker → "Looking up token…"** panel and tap **Import**. The token will be saved in their browser only.

---

## ⚡ Easiest way: no GitHub needed

Go to **<https://listing.enoxswap.com>**, pick your network, paste your contract address and submit.

- The page reads your token's name, symbol and decimals directly from the contract.
- You only need a direct link to your logo (square PNG/SVG, max 100 KB).
- We open the pull request for you and run the same automatic checks. A maintainer then reviews and merges it.

Prefer to do it yourself, or know your way around GitHub? Follow the manual steps below.

---

## Manual method

## 1. Fork the repo

1. Go to <https://github.com/enoxswap/swaptokens>.
2. Click **Fork** (top-right).
3. Clone your fork locally, or edit `token.json` directly on github.com.

## 2. Add your token entry

Open `token.json` and add a new object inside the `"tokens"` array. Each entry must follow this exact schema:

```json
{
  "chainId": 8453,
  "address": "0xYourTokenContractAddressHere",
  "name": "Your Token Name",
  "symbol": "TICKER",
  "decimals": 18,
  "logoURI": "https://yourdomain.com/path/to/logo.png"
}
```

### Supported chains

| Network      | `chainId` | Block explorer                |
| ------------ | --------- | ----------------------------- |
| BNB Chain    | `56`      | <https://bscscan.com>         |
| Base         | `8453`    | <https://basescan.org>        |
| Polygon      | `137`     | <https://polygonscan.com>     |
| Arbitrum One | `42161`   | <https://arbiscan.io>         |
| PulseChain   | `369`     | <https://scan.pulsechain.com> |

The same token on two chains needs **two entries** (one per `chainId`), submitted in two separate PRs.

### Field rules

| Field     | Required | Rules                                                                                      |
| --------- | -------- | ------------------------------------------------------------------------------------------ |
| `chainId` | yes      | One of `56`, `8453`, `137`, `42161`, `369` (see the table above).                          |
| `address` | yes      | Checksummed ERC-20 contract address on that chain. Unique per chain.                       |
| `name`    | yes      | Full token name. Max 40 chars.                                                             |
| `symbol`  | yes      | Ticker symbol. 2–11 letters/digits. No spaces.                                             |
| `decimals`| yes      | Integer 0–18. **Must match** the value returned by your token's `decimals()` function.     |
| `logoURI` | yes      | Direct https URL to a square PNG/SVG, ideally 128×128, max 100 KB. Must allow hot-linking. |

### Logo guidelines

- **Square**, transparent background preferred.
- **128×128 PNG** is the sweet spot. SVG works too.
- Host on a stable URL (your own CDN, GitHub raw, IPFS gateway). **Do not** link to a temporary URL.

## 3. Check your change locally (optional)

```bash
npm install
npm run validate
```

The validator tells you if `token.json` is **valid JSON** (and points to the line and column of the mistake if it isn't), checks every field, the address checksum and duplicates, and reads your token on-chain to confirm it exists and that `decimals` matches. The same check runs automatically on every pull request.

## 4. Open a Pull Request

1. Commit your change:
   ```bash
   git add token.json
   git commit -m "Add $TICKER token"
   git push
   ```
2. On your fork, click **Contribute → Open pull request**.
3. In the PR description, include:
   - Network (BNB Chain, Base, Polygon, Arbitrum One or PulseChain)
   - Project website
   - Block explorer link to the verified contract
   - Twitter / Telegram / Discord
   - Brief description (one paragraph)

A maintainer will review and merge. Once merged, your token appears in the EnoxSwap picker on the next page load (the list is fetched fresh on each visit).

## 5. Submission checklist

Before opening the PR, double-check:

- [ ] Contract is **verified on the block explorer** of its network.
- [ ] `chainId` matches the network where the contract lives.
- [ ] `decimals` matches the on-chain value exactly.
- [ ] `address` is checksummed (`getAddress(...)` from viem/ethers).
- [ ] `logoURI` returns a 200 OK on a public network (test in incognito).
- [ ] No duplicate of an existing entry.
- [ ] `npm run validate` passes (or `cat token.json | jq .` shows no error).

## Example PR

```diff
   {
     "chainId": 56,
     "address": "0x55d398326f99059fF775485246999027B3197955",
     "name": "Tether USD",
     "symbol": "USDT",
     "decimals": 18,
     "logoURI": "https://tokens.pancakeswap.finance/images/0x55d398326f99059fF775485246999027B3197955.png"
+  },
+  {
+    "chainId": 8453,
+    "address": "0xMyContractAddress",
+    "name": "My Token",
+    "symbol": "MTK",
+    "decimals": 18,
+    "logoURI": "https://mytoken.example/logo.png"
   }
 ]
```

## Listing rules

- One token per PR. If you have multiple, open multiple PRs.
- No memecoins of obvious scams, honeypots, or rug-pulled projects.
- The maintainers reserve the right to reject any submission without explanation.
- Listing a token here does **not** imply endorsement. EnoxSwap is non-custodial; users are responsible for verifying tokens before trading.

## Questions?

Submit your token at <https://listing.enoxswap.com>, open an issue on the `swaptokens` repo, or message us on X at @enoxswap.
