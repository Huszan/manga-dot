// Runs `ng serve` and stops it when it uses too much memory. The dev server
// once grew to 22 GB and froze the whole PC; the cause is not known.
//
// Arguments are passed on to `ng serve`. Set SERVE_MEMORY_LIMIT_MB to change
// the limit. Growth is logged to tmp/serve-memory.log.

const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const readline = require('readline');

const DEFAULT_LIMIT_MB = 4096;
const LOG_STEP_MB = 512;
const LOG_FILE = path.join(__dirname, '..', 'tmp', 'serve-memory.log');

const limitMb = Number(process.env.SERVE_MEMORY_LIMIT_MB || DEFAULT_LIMIT_MB);
if (!(limitMb > 0)) {
  console.error('SERVE_MEMORY_LIMIT_MB must be a number above 0.');
  process.exit(1);
}

let stopping = false;
let loggedStep = 0;

const server = spawn(
  process.execPath,
  [require.resolve('@angular/cli/bin/ng.js'), 'serve', ...process.argv.slice(2)],
  { stdio: 'inherit' }
);

// Ctrl+C reaches the dev server too, so wait for it to close by itself.
process.on('SIGINT', () => (stopping = true));
process.on('SIGTERM', () => {
  stopping = true;
  server.kill();
});

server.on('error', (error) => {
  console.error(`Could not start the dev server: ${error.message}`);
  process.exit(1);
});
server.on('exit', (code) => process.exit(code ?? 1));

log(`Dev server ${server.pid} started, memory limit ${limitMb} MB`);
if (process.platform === 'win32') {
  watchMemory();
} else {
  log('The memory limit only works on Windows, so it is off');
}

// The check runs in its own process because a busy dev server could not check
// itself. It reads private memory, which includes memory moved to the page file.
function watchMemory() {
  const script = `
    $server = Get-Process -Id ${server.pid} -ErrorAction Stop
    while (-not $server.HasExited) {
      $server.Refresh()
      [Console]::Out.WriteLine([math]::Round($server.PrivateMemorySize64 / 1MB))
      Start-Sleep -Seconds 1
    }`;
  const monitor = spawn(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-Command', script],
    { stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true }
  );

  readline
    .createInterface({ input: monitor.stdout })
    .on('line', (line) => checkMemory(Number(line)));

  let restarted = false;
  const restart = () => {
    if (restarted || stopping || server.exitCode !== null) return;
    restarted = true;
    log('The memory check stopped, starting it again in 5 seconds');
    setTimeout(watchMemory, 5000);
  };
  monitor.on('error', restart);
  monitor.on('exit', restart);
}

function checkMemory(usedMb) {
  if (stopping) return;

  if (usedMb >= limitMb) {
    stopping = true;
    server.kill('SIGKILL');
    log(
      `Dev server stopped: it used ${usedMb} MB, the limit is ${limitMb} MB. ` +
        'Run the command again to restart it'
    );
    return;
  }

  // Normal use stays below three steps (1.5 GB).
  const step = Math.floor(usedMb / LOG_STEP_MB);
  if (step >= 3 && step > loggedStep) {
    loggedStep = step;
    log(`Dev server memory reached ${usedMb} MB`);
  }
}

function log(message) {
  console.log(`[serve] ${message}`);
  try {
    fs.mkdirSync(path.dirname(LOG_FILE), { recursive: true });
    fs.appendFileSync(LOG_FILE, `${new Date().toISOString()} ${message}\n`);
  } catch (error) {
    console.error(`[serve] Could not write the log: ${error.message}`);
  }
}
