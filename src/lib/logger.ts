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

// Helper to capture every key/property of arbitrary DOMExceptions or Custom SDK Errors in Sandbox
function serializeErrorDetails(err: any): Record<string, any> {
  if (!err) return { info: "No active error object was raised." };
  
  const serialized: Record<string, any> = {};
  
  // Explicitly check key characteristics of DOMExceptions or standard Errors
  const standardKeys = [
    'message', 'name', 'code', 'stack', 'filename', 'lineno', 'colno',
    'status', 'statusText', 'url', 'reason', 'type', 'className'
  ];
  
  for (const key of standardKeys) {
    if (err[key] !== undefined && err[key] !== null) {
      serialized[key] = String(err[key]);
    }
  }

  // Iterate over custom properties to avoid losing Firebase specific keys (e.g. error.code or metadata)
  try {
    for (const key in err) {
      if (serialized[key] === undefined && err[key] !== undefined && err[key] !== null) {
        try {
          const val = err[key];
          serialized[key] = typeof val === 'object' ? JSON.stringify(val) : String(val);
        } catch (_) {
          serialized[key] = String(err[key]);
        }
      }
    }
  } catch (_) {}

  return serialized;
}

// Configure responsive global event-based telemetry trackers for sandboxes
if (typeof window !== 'undefined') {
  window.addEventListener('error', (event) => {
    const errMessage = event.message || 'Unknown unhandled exception';
    const errorDetails = serializeErrorDetails(event.error || event);
    
    // Supplement with event characteristics if missing
    if (!errorDetails.filename && event.filename) errorDetails.filename = event.filename;
    if (!errorDetails.lineno && event.lineno) errorDetails.lineno = String(event.lineno);
    if (!errorDetails.colno && event.colno) errorDetails.colno = String(event.colno);
    
    logger.error(`Critical App Exception: ${errMessage}`, errorDetails, 'global-unhandled-err');
  });

  window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason;
    const errMessage = reason && (reason.message || reason.name) ? (reason.message || reason.name) : String(reason);
    const errorDetails = serializeErrorDetails(reason);
    
    logger.error(`Unhandled Promise Rejection: ${errMessage}`, errorDetails, 'global-unhandled-rejection');
  });
  
  logger.info('Telemetry active: High-fidelity sandboxed error and event trace interceptors registered.');
}

