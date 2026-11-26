# Adding your token to EnoxSwap

EnoxSwap loads tokens from a public community list hosted on GitHub:

> **<https://github.com/enoxswap/swaptokens>** — file: `token.json`

If your token is in that file, it shows up in the swap picker for **every** EnoxSwap user automatically. To get listed, open a pull request.

> Don't want to wait? Any user can paste your contract address into the **token picker → "Looking up token on BNB Chain…"** panel and tap **Import**. The token will be saved in their browser only.

---

## 1. Fork the repo

1. Go to <https://github.com/enoxswap/swaptokens>.
2. Click **Fork** (top-right).
3. Clone your fork locally, or edit `token.json` directly on github.com.

## 2. Add your token entry

Open `token.json` and add a new object inside the `"tokens"` array. Each entry must follow this exact schema:

```json
{
  "chainId": 56,
  "address": "0xYourTokenContractAddressHere",
  "name": "Your Token Name",
  "symbol": "TICKER",
  "decimals": 18,
  "logoURI": "https://yourdomain.com/path/to/logo.png"
}
```

### Field rules

| Field     | Required | Rules                                                                                        |
| --------- | -------- | -------------------------------------------------------------------------------------------- |
| `chainId` | yes      | Must be `56` (BNB Smart Chain mainnet).                                                      |
| `address` | yes      | Checksummed BEP-20 contract address. Must be unique in the file.                             |
| `name`    | yes      | Full token name. Max 40 chars.                                                               |
| `symbol`  | yes      | Ticker symbol. 2–11 uppercase letters/digits. No spaces.                                     |
| `decimals`| yes      | Integer 0–18. **Must match** the value returned by your token's `decimals()` function.       |
| `logoURI` | yes      | Direct https URL to a square PNG/SVG, ideally 128×128, max 100 KB. Must allow hot-linking.   |

### Logo guidelines

- **Square**, transparent background preferred.
- **128×128 PNG** is the sweet spot. SVG works too.
- Host on a stable URL (your own CDN, GitHub raw, IPFS gateway). **Do not** link to a temporary URL.
- We recommend the BscScan token image: `https://bscscan.com/token/images/<symbol>_32.png` if your project is verified there.

## 3. Open a Pull Request

1. Commit your change:
   ```bash
   git add token.json
   git commit -m "Add $TICKER token"
   git push
   ```
2. On your fork, click **Contribute → Open pull request**.
3. In the PR description, include:
   - Project website
   - BscScan link to the verified contract
   - Twitter / Telegram / Discord
   - Brief description (one paragraph)

A maintainer will review and merge. Once merged, your token appears in the EnoxSwap picker on the next page load (the list is fetched fresh on each visit).

## 4. Submission checklist

Before opening the PR, double-check:

- [ ] Contract is **verified on BscScan**.
- [ ] `decimals` matches the on-chain value exactly.
- [ ] `address` is checksummed (`getAddress(...)` from viem/ethers).
- [ ] `logoURI` returns a 200 OK on a public network (test in incognito).
- [ ] No duplicate of an existing entry.
- [ ] JSON is valid (run `cat token.json | jq .` locally).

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
+    "chainId": 56,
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

Open an issue on the `swaptokens` repo or message us on X at @enoxswap.
