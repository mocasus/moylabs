#!/usr/bin/env node
import { runCli } from './cli';

const code = await runCli(process.argv.slice(2), { out: console.log, err: console.error });
process.exitCode = code;
