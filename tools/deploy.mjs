#!/usr/bin/env node
/* Deploys one site's public/ folder to Cloudflare Pages with Wrangler (fetched by npx; not a dependency).

     node tools/deploy.mjs <full|toned|reskin> [--dry-run] [--project-name <name>] [--branch <name>] [--force]

   --dry-run        run the site's check, print the Wrangler command, deploy nothing
   --project-name   default offscript-<site>  (or env CF_PAGES_PROJECT)
   --branch         default main (the production branch of the Pages project)
   --force          passed through to Wrangler (see README, "Deploying": some Wrangler 4 versions need it)

   Needs a Cloudflare login first: "npx wrangler login", or the environment variables
   CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID. No account id or token is stored in this repository. */
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const site = args[0];
if (!['full', 'toned', 'reskin'].includes(site)) { console.error('Usage: node tools/deploy.mjs <full|toned|reskin> [--dry-run] [--project-name <name>] [--branch <name>] [--force]'); process.exit(2); }
const project = opt('--project-name') || process.env.CF_PAGES_PROJECT || 'offscript-' + site;
const branch = opt('--branch') || 'main';
if (!/^[a-z0-9-]+$/i.test(project) || !/^[\w./-]+$/.test(branch)) { console.error('Unexpected characters in the project or branch name.'); process.exit(2); }
const dir = 'sites/' + site + '/public';
if (!existsSync(join(repo, dir, 'index.html'))) { console.error(dir + '/index.html is missing.'); process.exit(1); }

const check = spawnSync(process.execPath, [join(repo, 'sites', site, 'tools', 'check.mjs')], { stdio: 'inherit' });
if (check.status !== 0) { console.error('The check failed; nothing was deployed.'); process.exit(1); }

const cmd = 'npx wrangler pages deploy ' + dir + ' --project-name ' + project + ' --branch ' + branch + (args.includes('--force') ? ' --force' : '');
if (args.includes('--dry-run')) { console.log('Dry run. Would run, from the repository root:\n  ' + cmd); process.exit(0); }
console.log('> ' + cmd);
const r = spawnSync(cmd, { cwd: repo, stdio: 'inherit', shell: true });
process.exit(r.status === null ? 1 : r.status);
