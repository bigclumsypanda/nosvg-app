# Security policy

NoSVG opens SVG files and pictures from anywhere, runs an AI agent that edits them, and can expose its tools to other programs over a local MCP server. Security reports get priority.

## Reporting a vulnerability

**Please do not open a public issue.** Report it privately on the repository's **Security** tab → **Report a vulnerability** ([private vulnerability reporting](https://docs.github.com/en/code-security/security-advisories/guidance-on-reporting-and-writing-information-about-vulnerabilities/privately-reporting-a-security-vulnerability)).

Include what you can of:

- the NoSVG version and the system (Windows, macOS or Linux version),
- what an attacker can do and what they need for it (a crafted `.nosvg` or SVG file, a picture, a web page, an MCP server, a chat message…),
- steps or a proof of concept.

Once a fix is released the advisory is published, crediting you if you wish.

## Supported versions

NoSVG is in beta. Only the latest release gets security fixes; installed copies update themselves.

## In scope

- Script or event handlers from imported SVG, `.nosvg` files or agent output running anywhere in the app, or a Content Security Policy bypass.
- A crafted `.nosvg` file escaping its bounds: path traversal, oversized entries, reading or writing outside the paths the user chose.
- Provider keys or MCP tokens leaving the vault: in logs, project files, the database, chat history or requests to another host.
- Content the agent reads (a picture link, a file, a tool result) making it act beyond what the user asked.
- The local MCP server accepting requests it should refuse (DNS rebinding, another origin).
- The updater accepting a package not signed with the release key.

## Out of scope

- The agent doing what the user asked with the tools the user left switched on.
- What the user's own AI provider or a third-party MCP server does with data sent to it.
- An MCP server the user exposed to their local network on purpose (it has no authentication by design).
- Missing OS code signing of the installers.
- Issues that need a computer already controlled by an attacker.

## How NoSVG is built to be safe

- Imported and generated SVG is untrusted: it is sanitized on every use, and the native side validates every document before saving it.
- Provider secrets live only in a Stronghold vault whose password is in the system keyring.
- File access goes through a native path guard; the webview never names arbitrary paths.
- Update packages are signed and checked against a public key built into the app.
