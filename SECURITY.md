# Security Policy

## Supported Versions

Security fixes are applied to the latest released version.

| Version | Supported          |
| ------- | ------------------ |
| 1.1.x   | :white_check_mark: |
| 1.0.x   | :x:                |
| < 1.0   | :x:                |

## Reporting a Vulnerability

Do not open a public issue for a security problem.

Report it privately through GitHub: open the **Security** tab of this repository and select **Report a vulnerability**. Include:

- a short description of the problem and its impact;
- steps to reproduce it;
- the affected version or commit;
- any proof of concept or log you can share.

You can expect an initial reply within 7 days. After I confirm the report, I will work on a fix and tell you the expected timeline. When the fix is released, I will publish an advisory and credit you unless you ask to stay anonymous.

Please do not test the hosted instance at `wiki.lordofsunshine.wiki` with real user data, and do not run destructive tests against it.

## Scope

In scope:

- the application code in this repository;
- authentication and session handling;
- bot token storage and encryption;
- sandboxing and resource limits for bot processes;
- the hosted instance at `wiki.lordofsunshine.wiki`.

Out of scope:

- vulnerabilities in Discord itself or in third-party dependencies without a clear impact on Zharforge (report these upstream);
- attacks that need a compromised Discord account or a leaked bot token;
- missing hardening headers without a demonstrated impact;
- automated scanner output without a proof of concept.
