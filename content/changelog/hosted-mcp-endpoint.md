---
title: Hosted MCP server at api.screenshotline.com/mcp
description: Agents can now connect by URL with no install. Two tools, screenshot and read_page, served over streamable HTTP and listed in the official MCP Registry.
date: 2026-09-11T15:00:00Z
---

```
claude mcp add --transport http screenshotline \
  https://api.screenshotline.com/mcp --header "X-Access-Key: YOUR_KEY"
```

Two tools: `screenshot` returns an image, `read_page` returns the same render
as clean Markdown. The endpoint is stateless and answers JSON rather than
holding a stream open.

Tool calls re-enter this process's own `/take` and `/extract` over loopback
with the caller's key, so keys, quota, free-tier limits, metering and rate
limits are exactly the HTTP API's. There is no second implementation of
billing to drift.

Listing the tools needs no key, so clients and directories can discover them.
The server is listed in the official MCP Registry as
`io.github.MAMubeenKhan/screenshotline`.
