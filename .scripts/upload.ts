/*
 * Copyright (c) 2026 Cody Tolene
 * Part of Pip-Boy 3000 Mk V Apps (https://github.com/CodyTolene/pip-boy-3000-mk-v-apps).
 * Licensed under the PolyForm Noncommercial License 1.0.0; see LICENSE in the
 * repository root. Noncommercial use only: commercial use of this tooling is
 * reserved to Cody Tolene and Pip-Boy.com.
 * SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
 */
/**
 * Upload an app or game to a Pip-Boy 3000 Mk V over USB serial
 * (`npm run upload`).
 *
 *   1. Lists every app and game that has a `metadata.json` and asks which.
 *   2. Runs the normal production build (`.scripts/build.ts`).
 *   3. Writes each `storage` file to its `name` path on the SD card,
 *      replacing what is there, and checks it arrived intact.
 *   4. Writes the `APPINFO/<id>.info` registration file and reboots the
 *      device so the app shows under INV > APPS.
 *
 * The serial protocol is the one pip-boy.com uses for its own installs; see
 * `upload/protocol.ts` for the commands.
 *
 * Usage:
 *   npm run upload                         choose from the list
 *   npm run upload -- <Name>               skip the list
 *   npm run upload -- <Name> --port COM5   choose the serial port
 *   npm run upload -- <Name> --dry-run     show the plan, open no port
 *   npm run upload -- --help               every option
 */
import { spawn } from 'node:child_process';
import path from 'node:path';
import process from 'node:process';
import readline from 'node:readline/promises';
import { parseArgs } from 'node:util';

import { PipBoyDevice } from './upload/device.ts';
import {
  createUploadPlan,
  listApps,
  readMetadata,
  refLabel,
  type AppRef,
  type UploadFile,
  type UploadPlan,
} from './upload/plan.ts';
import { runSelfTest } from './upload/self-test.ts';
import {
  listPorts,
  openSerialLink,
  type PortCandidate,
} from './upload/serial.ts';
import { artifactName } from './build/paths.ts';

const rootDir = process.cwd();
const artifactRoot = path.join(rootDir, 'dist', artifactName);

const helpText = `Upload an app or game to a Pip-Boy 3000 Mk V over USB serial.

  npm run upload -- [Name] [options]

  Name            Folder name or metadata id. Omit to pick from a list.
  --port <path>   Serial port (COM5, /dev/ttyACM0). Auto-detected by default.
  --dry-run       Build and print every device path, source file, size, and
                  the .info content. Opens no serial port.
  --optional      Also upload the storageOptional files.
  --no-optional   Skip the storageOptional files without asking.
  --no-build      Use the existing dist/ instead of rebuilding.
  --no-reboot     Leave the device running instead of rebooting it afterwards.
  --self-test     Run the offline protocol checks and exit.
  --help          Show this text.
`;

interface Options {
  build: boolean;
  dryRun: boolean;
  help: boolean;
  name: string | undefined;
  /** `undefined` means ask (or skip them when there is no terminal). */
  optional: boolean | undefined;
  port: string | undefined;
  reboot: boolean;
  selfTest: boolean;
}

function parseOptions(): Options {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      'dry-run': { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h', default: false },
      'no-build': { type: 'boolean', default: false },
      'no-optional': { type: 'boolean', default: false },
      'no-reboot': { type: 'boolean', default: false },
      optional: { type: 'boolean', default: false },
      port: { type: 'string' },
      'self-test': { type: 'boolean', default: false },
    },
  });

  if (positionals.length > 1) {
    throw new Error(`Expected one app name, got: ${positionals.join(' ')}`);
  }
  if (values.optional && values['no-optional']) {
    throw new Error('Use either --optional or --no-optional, not both.');
  }

  return {
    build: !values['no-build'],
    dryRun: values['dry-run'],
    help: values.help,
    name: positionals[0],
    optional: values.optional
      ? true
      : values['no-optional']
        ? false
        : undefined,
    port: values.port,
    reboot: !values['no-reboot'],
    selfTest: values['self-test'],
  };
}

/** One readline interface for every question, created on first use. */
let prompt: readline.Interface | undefined;
/** Lines typed (or piped) that no question has consumed yet. */
const answers: string[] = [];
/** Wakes the question that is waiting; `null` means the input ended. */
let answerWaiting: ((line: string | null) => void) | undefined;
let inputEnded = false;

/**
 * Asks one question. Lines are queued as they arrive, so piped answers are
 * not lost between questions, and a question rejects when the input ends
 * before it is answered rather than waiting forever.
 */
async function ask(question: string): Promise<string> {
  if (!prompt) {
    prompt = readline.createInterface({ input: process.stdin });
    prompt.on('line', (line) => {
      const waiting = answerWaiting;
      answerWaiting = undefined;
      if (waiting) {
        waiting(line);
      } else {
        answers.push(line);
      }
    });
    prompt.on('close', () => {
      inputEnded = true;
      answerWaiting?.(null);
    });
  }

  process.stdout.write(question);

  const queued = answers.shift();
  const answer =
    queued ??
    (inputEnded
      ? null
      : await new Promise<string | null>((resolve) => {
          answerWaiting = resolve;
        }));
  answerWaiting = undefined;

  if (answer === null) {
    throw new Error('Input ended before the question was answered.');
  }

  return answer.trim();
}

function print(text = ''): void {
  process.stdout.write(`${text}\n`);
}

function formatBytes(size: number): string {
  return size < 1024 ? `${size} B` : `${(size / 1024).toFixed(1)} KB`;
}

/** Resolves what the user typed: a list number, a folder name, or an id. */
async function resolveApp(
  input: string,
  refs: readonly AppRef[],
): Promise<AppRef | undefined> {
  if (/^\d+$/.test(input)) {
    return refs[Number.parseInt(input, 10) - 1];
  }

  const wanted = input.toLowerCase();
  const byFolder = refs.find(
    (ref) =>
      ref.folder.toLowerCase() === wanted ||
      refLabel(ref).toLowerCase() === wanted,
  );
  if (byFolder) return byFolder;

  for (const ref of refs) {
    try {
      const metadata = await readMetadata(
        path.join(rootDir, ref.section, ref.folder),
      );
      if (metadata.id?.toLowerCase() === wanted) return ref;
    } catch {
      // An unreadable metadata.json cannot match; the build reports it.
    }
  }

  return undefined;
}

async function chooseApp(name: string | undefined): Promise<AppRef> {
  const refs = await listApps(rootDir);
  if (refs.length === 0) {
    throw new Error('No app or game has a metadata.json.');
  }

  if (name !== undefined) {
    const ref = await resolveApp(name, refs);
    if (!ref) {
      throw new Error(
        `No app or game named "${name}". Run "npm run upload" to see the list.`,
      );
    }
    return ref;
  }

  const labels = refs.map(refLabel);
  const width = String(labels.length).length;
  const rows = Math.ceil(labels.length / 3);
  const columnWidth = Math.max(...labels.map((label) => label.length)) + 2;
  print('Apps and games:');
  for (let row = 0; row < rows; row += 1) {
    let line = '';
    for (let index = row; index < labels.length; index += rows) {
      line +=
        `  ${String(index + 1).padStart(width)}) ` +
        labels[index].padEnd(columnWidth);
    }
    print(line.trimEnd());
  }

  while (true) {
    const answer = await ask('\nUpload which one? (number or name) ');
    const ref = answer ? await resolveApp(answer, refs) : undefined;
    if (ref) return ref;
    print(`"${answer}" is not in the list.`);
  }
}

function runBuild(): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['.scripts/build.ts'], {
      cwd: rootDir,
      env: process.env,
      stdio: 'inherit',
    });

    child.on('error', reject);
    child.on('close', (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`Build failed with exit code ${code ?? 1}.`));
      }
    });
  });
}

async function decideOptional(
  options: Options,
  optionalCount: number,
): Promise<boolean> {
  if (optionalCount === 0) return false;
  if (options.optional !== undefined) return options.optional;
  if (!process.stdin.isTTY) return false;

  const answer = await ask(
    `Upload the ${optionalCount} optional file${optionalCount === 1 ? '' : 's'} too? [y/N] `,
  );
  return /^y(es)?$/i.test(answer);
}

function printPlan(plan: UploadPlan): void {
  const pathWidth = Math.max(...plan.files.map((f) => f.devicePath.length));
  const total = plan.files.reduce((sum, file) => sum + file.bytes.length, 0);

  print(
    `\n${plan.name} (${plan.id}): ${plan.files.length} files, ${formatBytes(total)}`,
  );
  for (const file of plan.files) {
    print(
      `  ${file.devicePath.padEnd(pathWidth)}  ${formatBytes(file.bytes.length).padStart(9)}  <- ${file.source}`,
    );
  }

  const skipped = plan.optionalAvailable.length;
  if (skipped > 0 && !plan.files.some((file) => file.kind === 'optional')) {
    print(
      `  (${skipped} optional file${skipped === 1 ? '' : 's'} not included)`,
    );
  }
}

function describePort(port: PortCandidate): string {
  return port.description ? `${port.path} (${port.description})` : port.path;
}

/**
 * Picks the port to open: `--port` if given, else the only port with the
 * Pip-Boy's USB vendor id, else ask. With `mayAsk` false (a dry run) nothing
 * is asked and `undefined` means it would have been.
 */
async function choosePort(
  requested: string | undefined,
  mayAsk: boolean,
): Promise<string | undefined> {
  if (requested) return requested;

  const ports = await listPorts();
  const candidates = ports.filter((port) => port.isPipBoy);
  if (candidates.length === 1) return candidates[0].path;

  const choices = candidates.length > 1 ? candidates : ports;
  if (choices.length === 0) {
    throw new Error(
      'No serial port found. Connect the Pip-Boy by USB and wake it, or ' +
        'pass --port.',
    );
  }

  print(
    candidates.length > 1
      ? '\nMore than one Pip-Boy serial port found:'
      : '\nNo port has the Pip-Boy USB vendor id (0483). Serial ports:',
  );
  choices.forEach((port, index) => {
    print(`  ${index + 1}) ${describePort(port)}`);
  });

  if (!mayAsk) return undefined;
  while (true) {
    const answer = await ask('Use which port? (number or path) ');
    const picked = /^\d+$/.test(answer)
      ? choices[Number.parseInt(answer, 10) - 1]
      : choices.find(
          (port) => port.path.toLowerCase() === answer.toLowerCase(),
        );
    if (picked) return picked.path;
    print(`"${answer}" is not in the list.`);
  }
}

async function dryRun(plan: UploadPlan, options: Options): Promise<void> {
  print(`\n${plan.infoPath}:`);
  print(plan.infoJson);

  let port: string | undefined;
  try {
    port = await choosePort(options.port, false);
  } catch (error) {
    print(`\n${error instanceof Error ? error.message : String(error)}`);
  }
  if (port) print(`\nSerial port that would be used: ${port}`);

  print(
    `After the upload the device would ${options.reboot ? 'be rebooted' : 'not be rebooted'}.`,
  );
  print('\nDry run: no serial port was opened and nothing was written.');
}

/** Writes one file, checks it, and rewrites it once if the check fails. */
async function uploadFile(
  device: PipBoyDevice,
  file: UploadFile,
  label: string,
): Promise<void> {
  const size = formatBytes(file.bytes.length);
  const showProgress = process.stdout.isTTY;

  for (let attempt = 1; attempt <= 2; attempt += 1) {
    await device.writeFile(file.devicePath, file.bytes, (progress) => {
      if (!showProgress) return;
      const percent =
        progress.totalBytes === 0
          ? 100
          : Math.floor((progress.writtenBytes / progress.totalBytes) * 100);
      process.stdout.write(`\r${label} ${file.devicePath}  ${percent}%   `);
    });

    const verify = await device.verifyFile(file.devicePath, file.bytes);
    if (showProgress) process.stdout.write('\r');

    if (verify.ok) {
      const note =
        verify.crc === 'match'
          ? 'size and CRC-32 verified'
          : `size verified; ${verify.detail}`;
      print(`${label} ${file.devicePath}  ${size}  ${note}`);
      return;
    }

    print(`${label} ${file.devicePath}  FAILED verification: ${verify.detail}`);
    if (attempt === 1) print(`${label} ${file.devicePath}  retrying once`);
  }

  throw new Error(
    `${file.devicePath} did not verify after two attempts. The copy on the ` +
      'device is not trustworthy; upload again before running the app.',
  );
}

async function upload(plan: UploadPlan, options: Options): Promise<void> {
  const portPath = await choosePort(options.port, true);
  if (!portPath) throw new Error('No serial port chosen.');

  // Every question has been asked; stdin must not keep the process alive.
  prompt?.close();
  prompt = undefined;

  print(`\nOpening ${portPath}...`);
  const device = new PipBoyDevice(await openSerialLink(portPath));
  const started = Date.now();

  try {
    const board = await device.connect();
    print(`Connected${board ? ` (board ${board})` : ''}.`);

    for (const [index, file] of plan.files.entries()) {
      await uploadFile(
        device,
        file,
        `[${String(index + 1).padStart(String(plan.files.length).length)}/${plan.files.length}]`,
      );
    }

    const seconds = ((Date.now() - started) / 1000).toFixed(1);
    print(`
Uploaded ${plan.files.length} files in ${seconds}s.`);

    if (!options.reboot) {
      print(
        `${plan.name} is on the device. It appears under INV > APPS after ` +
          'the next reboot.',
      );
      return;
    }

    if (await device.reboot()) {
      print(`Rebooting the Pip-Boy. ${plan.name} will be under INV > APPS.`);
    } else {
      print(
        'The device did not acknowledge the reboot. Restart it by hand to ' +
          `see ${plan.name} under INV > APPS.`,
      );
    }
  } finally {
    try {
      await device.close();
    } catch {
      // The port is already gone once the device reboots.
    }
  }
}

async function main(): Promise<void> {
  const options = parseOptions();

  if (options.help) {
    print(helpText);
    return;
  }

  if (options.selfTest) {
    await runSelfTest();
    return;
  }

  const ref = await chooseApp(options.name);
  print(`\nSelected ${refLabel(ref)}.`);

  if (options.build) {
    print('Building...');
    await runBuild();
  }

  const sourceMetadata = await readMetadata(
    path.join(rootDir, ref.section, ref.folder),
  );
  const includeOptional = await decideOptional(
    options,
    sourceMetadata.storageOptional?.length ?? 0,
  );

  const plan = await createUploadPlan(
    rootDir,
    artifactRoot,
    ref,
    includeOptional,
  );
  printPlan(plan);

  if (options.dryRun) {
    await dryRun(plan, options);
    return;
  }

  await upload(plan, options);
}

main()
  .catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`\n${message}\n`);
    process.exitCode = 1;
  })
  .finally(() => {
    prompt?.close();
  });
