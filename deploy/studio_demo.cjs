// Deploy ClaimOracle to GenLayer Studio and run the end-to-end flow live:
// open a claim, two accounts back opposite sides, resolve it from a real web
// page (the Studio node renders the page and its LLM judges it), then the
// winner claims the pot. Writes deploy/studio-demo.json.
//
//   NODE_PATH=/root/genlayer-clarke/deployer/node_modules node deploy/studio_demo.cjs
//
// The deployer/author account comes from an encrypted keystore; point to it with
//   KEYSTORE=/path/to/keystore.json  KEYSTORE_PASS_FILE=/path/to/pass.txt
// (or set PRIVATE_KEY=0x... directly). The opposing backer is a fresh throwaway
// account. Both are funded with Studio test GEN via sim_fundAccount.
const fs = require("fs");
const { Wallet } = require("ethers");
const { createClient, createAccount } = require("genlayer-js");
const { studionet } = require("genlayer-js/chains");

const CODE = fs.readFileSync(__dirname + "/../contracts/claim_oracle.py", "utf8");
const CLAIM = "py-lang-2026";
const QUESTION = "Is Python a high-level programming language?";
const DOMAIN = "en.wikipedia.org";
const EVIDENCE = "https://en.wikipedia.org/wiki/Python_(programming_language)";

async function clientFor(pk) {
  const account = createAccount(pk);
  const client = createClient({ chain: studionet, account });
  try {
    await client.request({ method: "sim_fundAccount", params: [account.address, 1000] });
  } catch (e) {
    console.log("fund note:", (e.shortMessage || e.message).slice(0, 120));
  }
  return { account, client };
}

async function send(client, fn, args) {
  const est = await client.estimateTransactionFees({
    leaderTimeunitsAllocation: 100n,
    validatorTimeunitsAllocation: 200n,
  });
  const hash = await client.writeContract({
    address: ADDR,
    functionName: fn,
    args,
    leaderOnly: false,
    fees: { distribution: est.distribution, feeValue: est.feeValue },
  });
  const r = await client.waitForTransactionReceipt({ hash, status: "ACCEPTED", retries: 120, interval: 5000 });
  console.log(`  ${fn}(${JSON.stringify(args)}) -> ${r?.statusName || r?.status}  ${hash}`);
  return { hash, receipt: r };
}

let ADDR;

(async () => {
  let ownerPk = process.env.PRIVATE_KEY;
  if (!ownerPk) {
    const ks = process.env.KEYSTORE;
    const passFile = process.env.KEYSTORE_PASS_FILE;
    if (!ks || !passFile) {
      throw new Error("set PRIVATE_KEY, or KEYSTORE and KEYSTORE_PASS_FILE");
    }
    ownerPk = (await Wallet.fromEncryptedJson(
      fs.readFileSync(ks, "utf8"),
      fs.readFileSync(passFile, "utf8").trim()
    )).privateKey;
  }
  const { account: owner, client: A } = await clientFor(ownerPk);
  const { account: bob, client: B } = await clientFor(Wallet.createRandom().privateKey);
  console.log("author/yes-backer", owner.address);
  console.log("no-backer        ", bob.address);

  // deploy
  const est = await A.estimateTransactionFees({ leaderTimeunitsAllocation: 100n, validatorTimeunitsAllocation: 200n });
  const dtx = await A.deployContract({ code: CODE, args: [], leaderOnly: false, fees: { distribution: est.distribution, feeValue: est.feeValue } });
  const drcpt = await A.waitForTransactionReceipt({ hash: dtx, status: "ACCEPTED", retries: 120, interval: 5000 });
  ADDR = drcpt?.data?.contract_address || drcpt?.txDataDecoded?.contractAddress || drcpt?.recipient;
  console.log("deployed at", ADDR, dtx);

  // flow
  await send(A, "open_claim", [CLAIM, QUESTION, DOMAIN]);
  await send(A, "back", [CLAIM, "yes"]);   // owner backs YES
  await send(B, "back", [CLAIM, "no"]);    // bob backs NO
  await send(A, "resolve", [CLAIM, EVIDENCE]);  // node renders the page + LLM judges

  const claim = await A.readContract({ address: ADDR, functionName: "get_claim", args: [CLAIM] });
  console.log("claim after resolve:", JSON.stringify(claim));
  await send(A, "claim_winnings", [CLAIM]);  // YES won -> owner takes the pot
  const bal = await A.readContract({ address: ADDR, functionName: "balance_of", args: [owner.address] });
  console.log("owner credit:", String(bal));

  fs.writeFileSync(__dirname + "/studio-demo.json", JSON.stringify({
    network: "studionet", contract: ADDR, deploy_tx: dtx,
    author: owner.address, no_backer: bob.address,
    claim_id: CLAIM, question: QUESTION, evidence: EVIDENCE,
    outcome: claim, owner_credit: String(bal),
  }, (k, v) => (typeof v === "bigint" ? v.toString() : v), 2));
  console.log("wrote deploy/studio-demo.json");
})().catch((e) => { console.error("ERR", e.shortMessage || e.message); process.exit(1); });
