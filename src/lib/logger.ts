export interface DiagnosticLog {
  timestamp: string;
  type: 'error' | 'info' | 'success' | 'warn';
  message: string;
  details?: string;
  operation?: string;
}

const diagnostics: DiagnosticLog[] = [];
let diagnosticListeners: (() => void)[] = [];

// Initialize with a boot message
const addLog = (type: 'error' | 'info' | 'success' | 'warn', message: string, details?: any, operation?: string) => {
  const log: DiagnosticLog = {
    timestamp: new Date().toLocaleTimeString(),
    type,
    message,
    details: details ? (typeof details === 'object' ? JSON.stringify(details, null, 2) : String(details)) : undefined,
    operation
  };
  diagnostics.unshift(log); // Newer first
  if (diagnostics.length > 100) diagnostics.pop(); // Caps at 100
  diagnosticListeners.forEach(listener => {
    try {
      listener();
    } catch (e) {
      console.error('Listener callback failed:', e);
    }
  });
};

export const logger = {
  info(message: string, details?: any, operation?: string) {
    console.log(`[Diagnostic Info] ${message}`, details || '');
    addLog('info', message, details, operation);
  },
  success(message: string, details?: any, operation?: string) {
    console.log(`[Diagnostic Success] ${message}`, details || '');
    addLog('success', message, details, operation);
  },
  warn(message: string, details?: any, operation?: string) {
    console.warn(`[Diagnostic Warn] ${message}`, details || '');
    addLog('warn', message, details, operation);
  },
  error(message: string, details?: any, operation?: string) {
    console.error(`[Diagnostic Error] ${message}`, details || '');
    addLog('error', message, details, operation);
  },
  getLogs() {
    return [...diagnostics];
  },
  subscribe(callback: () => void) {
    diagnosticListeners.push(callback);
    return () => {
      diagnosticListeners = diagnosticListeners.filter(l => l !== callback);
    };
  },
  clear() {
    diagnostics.length = 0;
    addLog('info', 'Sandbox activity logger reset.');
  }
};

// Log immediate workspace boot sequence
logger.info('APUSHify Core Client Engine loaded.', {
  isIframe: typeof window !== 'undefined' && (window.self !== window.top),
  userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'Unknown Node/Browser Context',
  href: typeof window !== 'undefined' ? window.location.href : 'N/A'
});
