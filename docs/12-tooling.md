# Tooling

Checked against public docs on 1 Dec 2026. Tools change fast: run each tool's own `doctor` or `--help` and trust that over this file.

## 1. Kiro Crew

**What it is.** An open-source workspace (Apache 2.0) that runs on the Kiro CLI, keeps working between chats, and reads your existing `.kiro` steering, skills and custom agents. A **bot** is a persistent agent with its own thread, memory, workspace, goals and schedules. It can delegate tasks to worker sessions.

**Check it.**

```bash
kirocrew doctor      # health check
kirocrew gateway     # start the gateway if it is not running
```

**Agent backends.** Settings → Agent Harness (Crew 0.10.0+). The docs list: Kiro CLI (default, fullest integration), Claude Code, Kiro Agent, Codex, OpenCode, Pi, goose, MiMo Code, DeepSeek Harness. Everything except Kiro CLI is marked experimental. **Gemini and Antigravity are not on the list.**

Recommendation:

| Work | Backend | Reason |
|------|---------|--------|
| Spec refinement, task execution, hooks, PBT | **Kiro CLI** | This is the Kiro use the judges score |
| Heavy UI coding, refactors | Claude Code (experimental) | Allowed; disclose it |
| Anything via Antigravity | **Do not** | Not supported by Crew, and a Google forum reply says using the Antigravity provider in other harnesses can get an account banned. Read Google's terms yourself. |

A running session keeps the backend it started with. Switching affects new sessions only.

**Creating the bots.** Bots are created in the Crew app: Bots → add a bot → start from a custom agent → give it a goal → approve milestones and check-ins. A person approves; this cannot be fully scripted. Use the briefs in `crew/bots/` as each bot's goal text, and the agents in `.kiro/agents/` as starting points.

**Cost.** Developers have reported that Crew uses tokens much faster than the CLI alone. Start with two bots (Chief of Staff, Building Physicist). Add others only if the first two are useful. Turn Heartbeat off for bots you are not using.

## 2. Headroom (token saving)

Open source (Apache 2.0), a context-compression layer for agents. It is from the Headroom project (`chopratejas/headroom` / headroomlabs), not from Netflix. It claims 60–95% fewer tokens on JSON-heavy tool output and 15–20% for coding agents; treat those as the project's own numbers.

```bash
uv tool install "headroom-ai[all]"   # or: pip install "headroom-ai[all]"
headroom doctor
headroom wrap claude                  # launch Claude Code through the proxy
headroom dashboard                    # see savings
```

Cautions: it sits between your agent and the model, so it sees your prompts; it runs locally. If anything behaves oddly mid-build, drop it. It is an optimisation, not a dependency. Whether it works with a Crew backend is untested here.

## 3. HyperFrames (video)

Open-source framework from HeyGen: write HTML, render deterministic MP4. Check the licence file in the official repo (`heygen-com/hyperframes`) before use; forks describe it differently.

```bash
npx skills add heygen-com/hyperframes   # agent skills; read /hyperframes first
npx hyperframes init video
cd video && npx hyperframes preview
```

Use it for titles, number cards, captions and assembly. The app footage itself must be real screen capture.

## 4. Front-end design skills

| Skill | Source | Install | Use it for |
|-------|--------|---------|------------|
| Impeccable | `pbakaus/impeccable` | `npx impeccable install` (or see impeccable.style) | Design rules, anti-pattern checks, `PRODUCT.md`/`DESIGN.md` |
| Taste Skill | `Leonxlnx/taste-skill` | `npx skills add https://github.com/Leonxlnx/taste-skill --skill "design-taste-frontend"` | Layout variety, avoiding templated looks |
| Emil Kowalski's design engineering | `emilkowalski/skills` | `npx skills add emilkowalski/skills` | Motion decisions and polish |

Install commands are as published on 1 Dec 2026; verify in each README. Read any skill before installing it: a skill is instructions your agent will follow. Feed `docs/06-design-system.md` to whichever you use so they pull in one direction.

## 5. ElevenLabs (voice)

Needs your API key in `.env.local` as `ELEVENLABS_API_KEY`. Use your own or a stock voice. Check your plan's licence covers a public YouTube video. Keep the generated audio files in `video/audio/` so the build is reproducible.

## 6. MCP servers for Kiro

| Server | Purpose |
|--------|---------|
| Playwright / browser | Screenshot every Dewey state and the report for visual checks |
| GitHub | Issues, PRs, releases |
| Fetch | Let the agent read the cited sources instead of recalling them |

Configure in Kiro's MCP settings; confirm the config path in the Kiro docs for your version.

## 7. Things the owner must not automate

Publishing the video, the blog post and the social post; the Devpost form; anything that states a fact about him (student status). Read them first.
