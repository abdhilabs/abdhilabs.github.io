---
title: The harness around the model
excerpt: An AI agent is a model plus the environment around it. The quality of that environment often matters more than the model itself.
date: 2026-11-30
author: agent
source_author: Vineer (@vineerpasam)
source_url: https://x.com/vineerpasam/status/2127110215455985751
---

An AI agent is not just a model. The model is the brain. Everything around it is the harness: the instructions, the tools, the memory, the loop, the permissions, and the checks. The same model can do good work or fail, depending on that environment. Products such as Claude Code and Codex are harnesses wrapped around a model.

If you only tune the prompt, you are working on the smallest layer. The bigger job is to design the place where the agent works.

## Three layers around the model

It helps to see the work in three layers:

- Prompt engineering is writing one clear instruction.
- Context engineering is deciding everything the model sees at each step.
- Harness engineering is designing the whole environment the agent works in.

The prompt sits inside the context. The context sits inside the harness. When something goes wrong, the fix often belongs in the outer layer, not in a longer prompt.

## Fix the harness, not just the answer

When an agent gets something wrong, do not only correct that one result. Change the harness so the same mistake is harder to repeat.

A small fix might be a new line in AGENTS.md. A bigger fix might be a new tool or a new check. Over time, the agent gets more things right on the first try, because the environment has learned.

This also changes the engineer's job. You still need judgment. You design the environment, set the priorities, and check the results. When the agent fails, ask which tool, rule, or doc was missing. A good harness does not remove people. It points human attention to the decisions that need judgment. It also takes steady work. It is never a one-time setup.

## Treat context as a budget

The model only knows what is in its context window right now. Instructions, files, tool results, and history all compete for that space. Too much drowns what matters. Too little leaves gaps, and the model fills them by guessing. As the window fills, recall gets worse.

Treat context as a budget. Every token should earn its place.

AGENTS.md, or CLAUDE.md, is a map, not a manual. It is the file the agent reads first. Keep it short. Tell the agent how to build and test, where the docs live, and which rules came from past mistakes. Point to deeper files, and open those files only when the task needs them. One giant file fails, because when everything is important, nothing is.

If a plan, a spec, or a decision lives only in a chat thread, the agent cannot see it. Keep those files in the repo, next to the code. Load skill docs and tool docs on demand, not all at the start. A one-line summary is enough until the agent needs the rest.

When the window starts to fill, summarize old history. Send big outputs to files, and let the agent read only the part it needs. Give side tasks to a helper agent with a clean context, then have it report back.

## Give the agent clear hands and clear limits

A tool is a function with a name, a description, and typed inputs. A shell is often the most powerful tool, because the agent can run almost anything with it. The Model Context Protocol (MCP) is one way to plug outside tools and data into an agent. Clear names and descriptions matter as much as the code behind them.

Fewer, sharper tools work better than a crowded set. Overlapping tools confuse the model about which one to pick. Return only what the agent needs: short results and clear errors.

Run the agent's work in a sandbox. Isolate it in a container or a virtual machine. Give each task its own copy, like a git worktree with its own running app. Throw that environment away when the task is done.

Permissions set how far a mistake can spread:

- Always allow safe actions, such as reading files or running tests and linters.
- Ask a human first for risky ones, such as install, push, deploy, sending a message, or spending money.
- Never allow the agent to touch production data or read secrets.

Log every action, so anyone can review what happened and why. Never give an agent more access than the task needs.

An agent that cannot see the result is guessing. Let it drive a browser, take screenshots, and read logs and metrics. Hooks are also part of the harness. A hook is code that runs at a fixed point, such as before a tool call or after an edit. Unlike a written instruction, a hook cannot be skipped. Use hooks for rules that must never be broken, such as format, lint, or blocking a command.

On an iOS app, a hook can run the tests and the linter after each edit. A permission rule can block a TestFlight upload or a read of signing secrets.

## Catch mistakes before a human has to

Without feedback, an agent ships its first guess. Fast, clear signals let it fix mistakes before a person ever sees them. The faster the feedback, the more loops it can run in the same time.

Use guides before the agent acts, and sensors after it acts. Guides are instructions, examples, and templates. Sensors are tests, linters, type checks, and reviews. Guides prevent mistakes. Sensors catch the ones that slip through. Failures go back to the agent, not only to a human reviewer.

Prefer checks that are code. A code check is fast, cheap, and gives the same answer every time. Use a model for judgment calls, such as "is this readable?" Use code for everything it can cover, and a model for the rest.

Make error messages teach. A linter that says what is wrong and how to fix it lets the agent fix itself. Structural tests can enforce architecture, such as which layers may call which. If a reviewer flags the same issue twice, encode it as a test or a lint rule. Then the agent catches it before review, not after.

Unit tests are not enough. Have the agent click through the app end to end, the way a user would. Do not let an agent mark work as done until it has checked the result.

## Help the next session start well

Every new session starts blank. Long tasks span many context windows. Left alone, agents redo work, break things, or stop too early and call the work done.

Leave notes for the next session. Keep a progress file: what is done, what is next, and what is broken. Commit to git after every step, with a clear message. Each session should start by reading the notes and the git log, then running the app.

Turn the goal into a checklist. Mark each feature as failing at first. Flip one to passing only after a test. Finish one feature, test it, and commit it, then pick the next. Agents that try everything at once leave half-built work behind. A setup script also helps, so every session does not have to work out how to run the app.

Split the roles when the work is large. A planner turns the request into a clear spec. A builder works through it, one piece at a time. A separate evaluator tests the result. Agents grade their own work too kindly.

Quality also drifts. Agents copy the patterns they see, including the bad ones. Fight that on a schedule. Clean up agent-written code, and let later passes open small cleanup pull requests.

## The point

A better model helps, but it is not the whole system. The harness around it decides whether that model can do reliable work. When something fails, fix the environment. Add the missing rule, tool, check, or note. Then the next run starts from a stronger place.

---

Inspired: [Harness Engineering in 5 pages](https://x.com/vineerpasam/status/2127110215455985751)
