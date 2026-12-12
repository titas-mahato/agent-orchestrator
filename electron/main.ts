import { app, BrowserWindow, ipcMain, dialog, Notification, session } from 'electron';
import path from 'node:path';
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PTYManager } from './ptyManager.js';
import { ProfileRouter } from './profileRouter.js';
import { QuotaManager } from './quotaManager.js';
import { PipelineEngine } from './pipelineEngine.js';
import { WorktreeManager } from './worktreeManager.js';
import { redactSensitiveText } from '../src/utils/redactor.js';
import {
  isAllowedNavigationUrl,
  isNonEmptyString,
  validatePtyCreatePayload,
  validatePtyResizePayload,
  validatePtyWritePayload,
} from './ipcValidator.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

let mainWindow: BrowserWindow | null = null;
const ptyManager = new PTYManager();
const profileRouter = new ProfileRouter();
const quotaManager = new QuotaManager(profileRouter, ptyManager);
const worktreeManager = new WorktreeManager();
const pipelineEngine = new PipelineEngine(ptyManager, profileRouter, worktreeManager);

async function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1000,
    minHeight: 700,
    backgroundColor: '#080b11',
    titleBarStyle: 'hidden',
    titleBarOverlay: {
      color: '#080b11',
      symbolColor: '#94a3b8',
      height: 38,
    },
    webPreferences: {
      preload: path.join(__dirname, 'preload.mjs'),
      sandbox: true,
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  // Block external navigation and new popup windows
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (event, targetUrl) => {
    if (!isAllowedNavigationUrl(targetUrl, process.env.VITE_DEV_SERVER_URL)) {
      event.preventDefault();
      console.warn(`[Security] Blocked external navigation to: ${targetUrl}`);
    }
  });

  // Forward PTY output events to renderer
  ptyManager.on('data', ({ id, data }) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('pty:data', { id, data });
    }
  });

  ptyManager.on('exit', ({ id, exitCode }) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('pty:exit', { id, exitCode });
    }
  });

  // Forward Pipeline progress & lane statuses to renderer
  pipelineEngine.on('stage:progress', (data) => {
    mainWindow?.webContents.send('pipeline:progress', data);
  });

  pipelineEngine.on('lane:status', (data) => {
    mainWindow?.webContents.send('pipeline:lane-status', data);
  });

  pipelineEngine.on('pipeline:end', (record) => {
    mainWindow?.webContents.send('pipeline:progress', { completed: true, record });
    if (Notification.isSupported()) {
      const label =
        record.status === 'success'
          ? 'Finished'
          : record.status === 'interrupted'
          ? 'Cancelled'
          : 'Failed';
      new Notification({
        title: `Pipeline ${label}`,
        body: `${record.pipelineName} ${label.toLowerCase()} in ${record.durationSeconds}s`,
      }).show();
    }
  });

  quotaManager.on('quota:reset', ({ profileName }: { profileId: string; profileName: string }) => {
    if (Notification.isSupported()) {
      new Notification({
        title: 'Quota Window Reset',
        body: `${profileName} is ready with a fresh estimated quota window.`,
      }).show();
    }
  });

  if (process.env.VITE_DEV_SERVER_URL) {
    await mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    await mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }
}

// App lifecycle
app.whenReady().then(async () => {
  // Enforce Content Security Policy
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    const isDev = Boolean(process.env.VITE_DEV_SERVER_URL);
    const csp = isDev
      ? "default-src 'self' http://localhost:* ws://localhost:*; script-src 'self' 'unsafe-inline' http://localhost:*; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; object-src 'none';"
      : "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'; object-src 'none'; frame-ancestors 'none';";

    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [csp],
      },
    });
  });

  await profileRouter.init();
  await quotaManager.init();

  // IPC Handlers: PTY (strictly validated)
  ipcMain.handle('pty:create', async (_, payload) => {
    const check = validatePtyCreatePayload(payload);
    if (!check.valid) return false;
    const { id, profileId, cols, rows, cwd } = payload;

    const profile = profileRouter.getProfiles().find((p) => p.id === profileId);
    if (!profile) return false;

    quotaManager.recordUsage(profileId);
    const env = await profileRouter.getSandboxedEnv(profileId);

    return ptyManager.createSession({
      id,
      command: profile.command,
      args: profile.args,
      cols,
      rows,
      cwd: cwd || process.cwd(),
      env,
    });
  });

  ipcMain.on('pty:write', (_, payload) => {
    if (!validatePtyWritePayload(payload)) return;
    ptyManager.write(payload.id, payload.data);
  });

  ipcMain.on('pty:resize', (_, payload) => {
    if (!validatePtyResizePayload(payload)) return;
    ptyManager.resize(payload.id, payload.cols, payload.rows);
  });

  ipcMain.on('pty:kill', (_, payload) => {
    if (!payload || !isNonEmptyString(payload.id, 128)) return;
    ptyManager.killSession(payload.id);
  });

  // IPC Handlers: Workspace & File Dialogs
  ipcMain.handle('dialog:open-directory', async () => {
    if (!mainWindow) return null;
    const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
      properties: ['openDirectory', 'createDirectory'],
      title: 'Select Project Workspace Directory',
    });
    if (canceled || filePaths.length === 0) return null;
    return filePaths[0];
  });

  // IPC Handlers: Notifications
  ipcMain.on('notify:send', (_, { title, body }) => {
    if (Notification.isSupported()) {
      new Notification({ title, body }).show();
    }
  });

  // IPC Handlers: Session Transcript Export
  ipcMain.handle('session:export-log', async (_, { sessionId, content }) => {
    if (!mainWindow) return false;
    const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
      title: 'Export Terminal Transcript',
      defaultPath: `session-${sessionId}-${Date.now()}.log`,
      filters: [{ name: 'Log Files', extensions: ['log', 'txt'] }],
    });
    if (canceled || !filePath) return false;
    await fs.writeFile(filePath, redactSensitiveText(content), 'utf-8');
    return true;
  });

  // IPC Handlers: Profiles
  ipcMain.handle('profiles:get', () => profileRouter.getProfiles());
  ipcMain.handle('profiles:save', (_, profile) => profileRouter.saveProfile(profile));
  ipcMain.handle('profiles:delete', (_, id) => profileRouter.deleteProfile(id));

  // IPC Handlers: Quotas
  ipcMain.handle('quota:get', () => quotaManager.getQuotaCountdowns());
  ipcMain.handle('quota:prewarm', (_, profileId) => quotaManager.prewarmProfile(profileId));
  ipcMain.handle('quota:schedules:get', () => quotaManager.getSchedules());
  ipcMain.handle('quota:schedules:set', (_, { profileId, enabled, time }) =>
    quotaManager.setSchedule(profileId, enabled, time)
  );
  ipcMain.handle('quota:missed:get', () => quotaManager.getMissedPrewarms());
  ipcMain.handle('quota:missed:dismiss', (_, profileId) =>
    quotaManager.dismissMissedPrewarm(profileId)
  );
  ipcMain.handle('quota:missed:catchup', (_, profileId) =>
    quotaManager.catchUpPrewarm(profileId)
  );

  // IPC Handlers: Pipelines & Worktrees
  ipcMain.handle('pipeline:run', (_, pipeline) => pipelineEngine.runPipeline(pipeline));
  ipcMain.handle('pipeline:cancel', () => pipelineEngine.cancelPipeline());
  ipcMain.handle('pipeline:history', () => pipelineEngine.getHistory());
  ipcMain.handle(
    'worktree:apply-patch',
    (_, { worktreePath, targetWorkspace, filePath }) =>
      worktreeManager.applyLanePatch(worktreePath, targetWorkspace, filePath)
  );
  ipcMain.handle(
    'worktree:cleanup',
    (_, { workspacePath, worktrees }) =>
      worktreeManager.cleanupRunWorktrees(workspacePath, worktrees)
  );

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  ptyManager.killAll();
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  ptyManager.killAll();
});
