# ClaimOracle — a natural-language oracle Intelligent Contract (with tutorial)

An Intelligent Contract for GenLayer that settles a plain-English yes/no **claim**
from a live web page: anyone opens a claim and allow-lists the domains that may
settle it, backers take the YES or NO side, and `resolve` points the contract at
one evidence page. Every validator renders that page and an LLM reads it, the
protocol reaches consensus, and the contract pays the winning side — with **no
privileged oracle operator**.

It is built as a teaching example, so it also demonstrates the security rules that
make a web-reading, LLM-judging contract safe to hold money:

1. **The LLM extracts, the contract computes** — the model may only return a 3-way
   label; the contract turns that into the outcome and computes every payout.
2. **The contract owns the trust boundary** — evidence must come from an
   author-allow-listed domain, checked before the model runs.
3. **The judge prompt is hardened** — the page is wrapped as untrusted data.
4. **Validators re-derive, not trust** — each re-runs the classification and
   compares the label, so a dishonest leader is rejected.

## Layout

```
contracts/claim_oracle.py     the Intelligent Contract
tests/test_claim_oracle.py    9 gltest direct-mode tests (offline, free)
tests/conftest.py             LLM-mock shim for genlayer-test 0.30.2 + v0.4 runner
deploy/studio_demo.cjs        deploy to Studio and run the flow against the real web
deploy/studio-demo.json       a recorded live run
tutorial/README.md            step-by-step tutorial / blog post
```

## Run the tests

```bash
pip install genlayer-test==0.30.2
gltest tests/ -q          # 9 passed
```

## Deploy and run live on Studio

```bash
npm i genlayer-js ethers
KEYSTORE=keystore.json KEYSTORE_PASS_FILE=pass.txt node deploy/studio_demo.cjs
```

Recorded deployment: `0x7C92612e907bf77B7297D79F2dB9eD7BA3FE1D3a` on GenLayer
Studio ([explorer](https://explorer-studio.genlayer.com/address/0x7C92612e907bf77B7297D79F2dB9eD7BA3FE1D3a)).
The node fetched `en.wikipedia.org/wiki/Python_(programming_language)`, the LLM
judged "Is Python a high-level programming language?" → **YES**, and the single
YES backer collected the pot of 2.

## The tutorial

[`tutorial/README.md`](tutorial/README.md) walks the contract from an empty file
to this live run: the anatomy of an Intelligent Contract, the leader/validator
non-determinism model, the four security rules (each tied to the test that proves
it), the fixed-stake market, testing in direct mode, and deployment. Read it top to
bottom, or read it next to `contracts/claim_oracle.py`.

## License

MIT (see [LICENSE](LICENSE)).
