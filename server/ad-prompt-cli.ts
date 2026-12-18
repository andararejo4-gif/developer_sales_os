/// <reference types="node" />
import process from 'node:process';
import { planAdPrompts, AdPromptPlannerError, type AdPromptBrief } from './ad-prompt-planner';

let input = '';
for await (const chunk of process.stdin) input += chunk;
try {
  const brief = JSON.parse(input) as AdPromptBrief;
  const plan = await planAdPrompts(brief, { model: 'andararejomakmurjosjis' });
  process.stdout.write(JSON.stringify({ ok: true, plan }));
} catch (error) {
  const message = error instanceof AdPromptPlannerError ? error.message : 'Brief iklan bukan JSON valid.';
  process.stdout.write(JSON.stringify({ ok: false, error: message }));
  process.exitCode = 1;
}
