# Studio production

Jordan Zabady is the owner.

The coordinator runs production. An implementer does not approve or land their own work. Code review and real-GPU QA are separate jobs from implementation.

The creative-lab map stays in the repo-root [STUDIO.md](../STUDIO.md). Experiment register, backlog, and lessons stay in the other files in this folder. This file is how Windward production runs.

## Three rules

1. **No self-certification.** The person who made the change does not declare it successful.
2. **No regressions accepted.** A known break is not a trade for a new change. Record it in [REGRESSION_REGISTER.md](REGRESSION_REGISTER.md).
3. **Every session ends with code, verified findings, tests, or a documented blocker.**
