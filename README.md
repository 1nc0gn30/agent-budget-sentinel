<div align="center">

# Agent Budget Sentinel

Zero-dependency spending guardrail, real-time token cost circuit breaker, and runaway loop interceptor for AI agents.

![version](https://img.shields.io/badge/version-2.8.1-blue?style=flat-square)
![license](https://img.shields.io/badge/license-MIT-green?style=flat-square)
![python](https://img.shields.io/badge/python-3.10%2B-yellow?style=flat-square)
![deps](https://img.shields.io/badge/deps-zero-lightgrey?style=flat-square)

</div>

![Agent Budget Sentinel Banner](public/assets/banner.png)

**Agent Budget Sentinel** (`agent-budget-sentinel`) is a zero-dependency Python 3.10+ spending guardrail, token-cost circuit breaker, SSRF-hardened inline LLM reverse proxy (`127.0.0.1:8111`), live telemetry cockpit (`127.0.0.1:8110`), and stdio JSON-RPC 2.0 Model Context Protocol server. It intercepts runaway agent loops and enforces hard USD ceilings and per-minute velocity limits with SQLite persistence (`budget.db`).

- **Zoth Studio v2 Route**: `http://127.0.0.1:3000/tools/agent-budget-sentinel`
- **Repository**: [https://github.com/1nc0gn30/agent-budget-sentinel](https://github.com/1nc0gn30/agent-budget-sentinel)
- **Loopback Endpoints**: Web Cockpit `http://127.0.0.1:8110` · Inline Breaker Proxy `http://127.0.0.1:8111`

| Cockpit `127.0.0.1:8110` | Proxy `127.0.0.1:8111` |
| :--- | :--- |
| Dependencies `0 (stdlib only)` | MCP tools `5 (stdio JSON-RPC 2.0)` |

## 30-Second Quickstart

```bash
# Start Web Cockpit (:8110) and Inline Breaker Proxy (:8111)
agent-budget serve --host 127.0.0.1 --web-port 8110 --proxy-port 8111 --budget 5.00 --velocity-limit 2.00

# Check live telemetry, then wrap any agent process with a ceiling
agent-budget --status
agent-budget run --max-budget 2.50 -- python3 my_agent.py
```

## What It Does

Autonomous tool-calling loops can burn API budgets rapidly during recursive retries. `agent-budget-sentinel` sits inline between agent runtimes and LLM APIs:

- **Deterministic 3-State Circuit Breaker (`CircuitBreaker`)**: Transitions across `CLOSED` (normal operation), `WARN` (80% ceiling reached), and `TRIPPED` (hard ceiling, velocity limit, or manual kill switch engaged — returning **`HTTP 429 Too Many Requests`** across both `GET` and `POST` forwarded calls).
- **Pure-Python `cl100k_base` BPE Tokenizer (`BPETokenizer`)**: Sub-millisecond embedded LZMA vocabulary with zero pip dependencies and mid-flight SSE stream guillotine.
- **2025/2026 & `$0.00` Local Sovereign Pricing (`CostCalculator`)**: Covers OpenAI (`gpt-5`, `gpt-4.1`, `gpt-4o`, `o3`, `o4-mini`, `o1`), Anthropic (`claude-opus-5.5`, `claude-sonnet-5.5`, `claude-opus-4`, `claude-sonnet-4`, `claude-3-5-*`), Google (`gemini-4-neon`, `gemini-3.8-flash`, `gemini-2.5-pro`), DeepSeek (`deepseek-r1`, `deepseek-v3`), and `$0.00` local models (`ollama/*`, `agy/*`, `hermes/*`, `azoth/*`).
- **SSRF & Strict CORS Guard (`net_guard.py`)**: Enforces `http`/`https` schemes only on `X-Target-Url`, blocks loopback/RFC1918/IMDS (`169.254.169.254`)/`file://` with `HTTP 403` (opt-in local upstreams via `AGENT_BUDGET_ALLOW_LOCAL_UPSTREAMS=127.0.0.1:11434`), and rejects spoofed loopback origins (`127.0.0.1:8110.evil.com`) with `HTTP 403`.
- **SQLite Restart Hydration (`BudgetStorage`)**: Persists transactions, ceilings, and events in `budget.db` and hydrates cumulative spend on daemon restart so header telemetry always matches the ledger.

```mermaid
flowchart LR
    Agent["Agent process<br/>(OPENAI_BASE_URL / ANTHROPIC_BASE_URL → :8111)"] --> Proxy["BudgetProxyServer (:8111)<br/>net_guard (SSRF/CORS)"]
    Proxy --> Breaker{"CircuitBreaker<br/>CLOSED / WARN / TRIPPED"}
    Breaker -->|Allowed| Upstream["Forward upstream<br/>SSE guillotine"]
    Breaker -->|Tripped| Deny["Return HTTP 429"]
    Proxy --> Storage[("BudgetStorage<br/>(SQLite budget.db)")]
    Storage <--> Web["BudgetWebServer (:8110)<br/>/api/stream + stdio MCP"]
```

## CLI Reference

| Command | Purpose |
| :--- | :--- |
| `agent-budget serve --host 127.0.0.1 --web-port 8110 --proxy-port 8111 --budget 5.00 --velocity-limit 2.00` | Launch Web Cockpit and Inline Proxy |
| `agent-budget --status` | Display live budget telemetry |
| `agent-budget --json` | Output live telemetry in JSON |
| `agent-budget-sentinel-tui --status` | Live terminal telemetry monitor |
| `agent-budget set-budget 10.00` | Update hard USD ceiling |
| `agent-budget trip --reason "Halting runaway subagent"` | Engage emergency HTTP 429 kill switch |
| `agent-budget reset` | Reset breaker to `CLOSED` |
| `agent-budget run --max-budget 2.50 -- python3 my_agent.py` | Wrap an agent process with a ceiling |
| `agent-budget mcp --host 127.0.0.1 --port 8110` | Launch stdio JSON-RPC 2.0 Model Context Protocol server |
| `python3 server.py --web-port 8110 --proxy-port 8111` | Start daemon without install (`npm start` runs the same) |

### Exposed MCP Tools (`agent-budget mcp`)

- `budget_circuit_breaker_status`: Inspect live spend/state (`CLOSED | WARN | TRIPPED`) or run `trip` / `reset` / `set-budget`.
- `budget_set_ceiling`: Update hard USD cap and optional velocity cap.
- `budget_trip`: Engage immediate HTTP 429 kill switch.
- `budget_reset`: Restore `CLOSED` state (optionally clearing ledger).
- `budget_estimate_cost`: Local BPE token & USD cost estimator (zero egress).

## REST API Reference (`127.0.0.1:8110`)

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/` | Dual-theme Web Cockpit (supports `?theme=light|dark` and `?embed=1`) |
| `GET` | `/health`, `/api/health` | Service health, `version` (`2.8.1`), ports, and `breaker_state` |
| `GET` | `/api/stats` | Hydrated spend, ceiling, velocity, tokens, model breakdown, and 24h histogram |
| `GET` | `/api/transactions?limit=50` | Recent transactions (`limit` validated `1..500`, `400` on invalid input) |
| `GET` | `/api/pricing` | Cloud & `$0.00` local sovereign model pricing directory |
| `GET` | `/api/stream`, `/api/events` | Real-time Server-Sent Events (SSE) telemetry stream |
| `POST` | `/api/budget` | Update & persist `max_budget_usd` (`> 0` finite) / `velocity_limit` (`>= 0`) |
| `POST` | `/api/trip` | Engage emergency circuit breaker (`{"reason": "..."}`) |
| `POST` | `/api/reset` | Reset breaker to `CLOSED` (`{"reset_spend": false}`) |
| `POST` | `/api/simulate`, `/api/simulate_runaway` | Simulate single call or burst loop without external API spend |

## Project Structure

<details>
<summary>Repository layout</summary>

```text
agent-budget-sentinel/
├── assets/hero-banner.svg
├── banner.png
├── bin/
│   ├── agent-budget
│   └── agent-budget-sentinel-tui
├── electron/main.cjs
├── prompts/
├── public/            # Web Cockpit (:8110): index.html, budget_engine.js, style.css
├── scripts/verify_ui.py
├── server.py          # Standalone daemon (--web-port 8110 --proxy-port 8111)
├── src/agent_budget_sentinel/
│   ├── breaker.py bpe_tokenizer.py calculator.py cli.py mcp_server.py
│   ├── net_guard.py proxy.py server.py storage.py
├── tests/             # pytest suite (PYTHONPATH=src)
├── package.json       # v2.8.1, npm start/serve/test
└── pyproject.toml
```

</details>

## Testing & Verification

```bash
PYTHONPATH=src python3 -m pytest -q tests
agent-budget --help
agent-budget --json
```

## Support & License

100% free and open-access under the MIT License (zero paywalls).

- Optional support (Stripe): [Buy Us a Coffee](https://buy.stripe.com/3cIfZg27PdKo2D64Ocfw40X)
- Optional support (Solana): `GG2eQbVh8ut1BK6j1A2tz7pSySdLpD38BgyEhGcxdXoK`
- Engineered by **Neal Frazier Tech** (`@1nc0gn30`) • **NullAI Platform** ([https://nullai.tech](https://nullai.tech))
