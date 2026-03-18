/**
 * Start Electron after detecting Vite dev server
 */
const http = require('http');
const { spawn } = require('child_process');
const path = require('path');

// Scan ports in reverse order to find the LATEST (highest) available port
// This ensures we get the most recent Vite instance
const PORTS = [5220, 5219, 5218, 5217, 5216, 5215, 5214, 5213, 5212, 5211, 5210, 5209, 5208, 5207, 5206, 5205, 5204, 5203, 5202, 5201, 5200, 5199, 5198, 5197, 5196, 5195, 5194, 5193, 5192, 5191, 5190, 5189, 5188, 5187, 5186, 5185, 5184, 5183, 5182, 5181, 5180, 5179, 5178, 5177, 5176, 5175, 5174, 5173];
const TIMEOUT = 60000; // 60 seconds
const POLL_INTERVAL = 500; // 500ms

function checkPort(port) {
  return new Promise((resolve) => {
    const req = http.get(`http://localhost:${port}`, (res) => {
      if (res.statusCode === 200) {
        resolve(port);
      } else {
        resolve(null);
      }
    });
    req.on('error', () => resolve(null));
    req.setTimeout(1000, () => {
      req.destroy();
      resolve(null);
    });
  });
}

async function findVitePort() {
  const startTime = Date.now();

  // Wait for Vite to fully start by looking for the "ready" message
  // Scan ports and return the HIGHEST (newest) port that responds
  while (Date.now() - startTime < TIMEOUT) {
    let highestPort = null;

    // Scan ALL ports and find the highest one that responds
    for (const port of PORTS) {
      const result = await checkPort(port);
      if (result) {
        highestPort = port;
        // Don't break - continue to find the highest port
      }
    }

    if (highestPort !== null) {
      // Double-check after a short delay to ensure Vite is fully started
      await new Promise(r => setTimeout(r, 800));
      const confirmed = await checkPort(highestPort);
      if (confirmed) {
        return highestPort;
      }
    }

    await new Promise(r => setTimeout(r, POLL_INTERVAL));
  }

  return null;
}

async function main() {
  console.log('Waiting for Vite dev server to start...');

  const vitePort = await findVitePort();

  if (!vitePort) {
    console.error('Timed out waiting for Vite dev server');
    process.exit(1);
  }

  console.log(`Vite dev server detected on port ${vitePort}`);
  console.log('Starting Electron...');

  // Set environment variable for Electron to use
  process.env.VITE_PORT = vitePort;

  // Run electron using the main entry point
  const electronMain = path.join(process.cwd(), 'node_modules', 'electron', 'cli.js');
  const electron = spawn(process.execPath, [electronMain, '.'], {
    stdio: 'inherit',
    env: { ...process.env, VITE_PORT: vitePort },
    cwd: process.cwd()
  });

  electron.on('close', (code) => {
    process.exit(code);
  });
}

main().catch(console.error);
