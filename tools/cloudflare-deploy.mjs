#!/usr/bin/env node
import { execFileSync, execSync } from "node:child_process";
import { pathToFileURL } from "node:url";

function readCheckout() {
  const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
  return {
    head: git("rev-parse", "--verify", "HEAD"),
    main: git("rev-parse", "--verify", "refs/heads/main"),
    dirty: Boolean(git("status", "--porcelain=v1", "--untracked-files=normal")),
  };
}

function run(command) {
  execSync(command, { stdio: "inherit" });
}

// Only fixed commands reach the shell. Never forward extra flags to Wrangler.
export function deploy(args, { checkout = readCheckout, execute = run } = {}) {
  if (args.length === 1 && args[0] === "--dry-run") {
    execute("npm run quality");
    execute("wrangler deploy --dry-run");
    return;
  }

  const approved = args.length === 1 && /^--approved-commit=([0-9a-f]{40})$/u.exec(args[0])?.[1];
  if (!approved) {
    throw new Error("Deployment blocked. Use --dry-run for review. Only after explicit production approval, pass --approved-commit=FULL_APPROVED_SHA.");
  }
  function verify() {
    const { head, main, dirty } = checkout();
    if (head !== approved || main !== approved) {
      throw new Error("Deployment blocked. HEAD and main must both match the approved commit.");
    }
    if (dirty) throw new Error("Deployment blocked. The working tree must be clean.");
  }

  verify();
  execute("npm run quality");
  verify();
  execute("wrangler deploy");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    deploy(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
