const { app, BrowserWindow, dialog } = require('electron');
const path = require('path');
const http = require('http');
const next = require('next');
const net = require('net');

// Set environment variables for production desktop shell
process.env.DESKTOP_APP = 'true';
process.env.NODE_ENV = 'production';

// Keep a global reference of the window and server objects to prevent garbage collection
let mainWindow = null;
let httpServer = null;
let nextApp = null;

// Find a free TCP port dynamically
function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on('error', reject);
    server.listen(0, () => {
      const port = server.address().port;
      server.close(() => {
        resolve(port);
      });
    });
  });
}

function createWindow(port) {
  mainWindow = new BrowserWindow({
    width: 1366,
    height: 860,
    minWidth: 1024,
    minHeight: 700,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js') // optional, but standard
    },
    title: "하늘빛교회 ERP",
    show: false, // Don't show the window until it's ready-to-show
    autoHideMenuBar: true // Hide default menus for a cleaner look
  });

  mainWindow.loadURL(`http://localhost:${port}`);

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// Start Next.js custom server programmatically
async function startNextServer(port) {
  const appPath = app.getAppPath();
  console.log(`[Desktop] App base path: ${appPath}`);
  
  nextApp = next({
    dev: false,
    dir: appPath
  });
  
  const handle = nextApp.getRequestHandler();
  await nextApp.prepare();

  httpServer = http.createServer((req, res) => {
    handle(req, res);
  });

  return new Promise((resolve, reject) => {
    httpServer.listen(port, '127.0.0.1', (err) => {
      if (err) reject(err);
      else resolve();
    });
  });
}

// Single instance lock to prevent launching multiple instances
const additionalData = { myKey: 'skylight-erp-lock' };
const gotTheLock = app.requestSingleInstanceLock(additionalData);

if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    // If a second instance is launched, focus the main window
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  // Launch server and window when Electron is ready
  app.on('ready', async () => {
    try {
      const port = await getFreePort();
      console.log(`[Desktop] Spawning local Next.js server on port ${port}...`);
      await startNextServer(port);
      console.log(`[Desktop] Web server listening on port ${port}. Creating window...`);
      createWindow(port);
    } catch (error) {
      console.error('[Desktop] Failed to start: ', error);
      dialog.showErrorBox(
        'ERP 시작 실패',
        `프로그램 로컬 웹 서버를 실행하지 못했습니다.\n상세 정보: ${error.message || error}`
      );
      app.quit();
    }
  });
}

// Clean up server process on quit
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('will-quit', () => {
  if (httpServer) {
    httpServer.close(() => {
      console.log('[Desktop] Local server closed.');
    });
  }
});
