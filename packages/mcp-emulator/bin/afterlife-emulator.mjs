#!/usr/bin/env node
// Starts the afterlife-emulator MCP server (stdio) from any working directory. The Afterlife power
// (powers/afterlife/mcp.json) runs this file from a project that is not this repo, where
// `node --import tsx` cannot find tsx. Here tsx is resolved from this package instead.
import { register } from 'tsx/esm/api';

register();
await import('../src/main.ts');
