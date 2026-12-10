# AI Usage
you scaffolded with the official CLIs instead of AI, to save tokens and get standard defaults

## Tools & workflow
- Claude Code in VS Code. CLAUDE.md as the project contract, plan-first per phase, fresh session per phase.
- Scaffolding done with official CLIs (Nest, Vite), not AI.
-Claude produces implementation plans (PLAN.md); I review the plans myself, challenge design decisions, and approve the approach before implementation.

-Implementation starts only after my review and approval.

## What was AI-assisted
Generating implementation plans based on project requirements, architecture, and existing ADRs.

Explaining technical trade-offs and implementation decisions.

Implementing approved plans and helping investigate issues.

## Prompts that worked well
-
Asking Claude to produce a detailed implementation plan before writing any code.

Asking for explanations of architectural decisions, trade-offs, and potential consequences so I can evaluate the proposed approach.

Requiring Claude to follow the existing project contract and ADRs.

## What I corrected or rejected
| AI output | Problem | My decision |

|Duplicate unit tests|Added unnecessary duplication|Removed the duplicate tests|

|Complex e2e setup| More complicated than necessary|Simplified the e2e setup

|Liveness-only health check|Didn't verify database availability|Replaced it with a DB-aware health check|

|Dummy password hash configuration|Didn't match real password hashing settings|Required the dummy hash to use the same settings as real hashes|

## Decisions I made differently than AI suggested
-