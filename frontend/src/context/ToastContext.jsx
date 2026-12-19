import React, { createContext, useContext, useCallback, useState, useEffect } from 'react';
import { ShieldAlert, CheckCircle2, AlertCircle, Info, Lock, X } from 'lucide-react';

const ToastContext = createContext({ notify: () => {} });

export const showAppMessage = (message, options = {}) => {
  const normalized = typeof message === 'object' && message !== null
    ? message
    : { message: String(message), type: options.type || 'info', duration: options.duration || 6500 };

  const payload = {
    title: options.title || normalized.title,
    message: normalized.message || '',
    type: normalized.type || options.type || 'info',
    duration: normalized.duration || options.duration || 6500,
    actionText: normalized.actionText || options.actionText,
    onAction: normalized.onAction || options.onAction,
  };

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('app-custom-toast', { detail: payload }));
  }
};

// Global helper to trigger toast anywhere
export const triggerToast = (payload, type = 'info', duration = 6000) => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('app-custom-toast', {
      detail: typeof payload === 'object' ? payload : { message: String(payload), type, duration }
    }));
  }
};

// Global override for window.alert to completely eliminate browser popups and show styled toasts instead.
if (typeof window !== 'undefined') {
  window.alert = (msg) => {
    if (msg === undefined || msg === null) return;
    showAppMessage(String(msg), { type: 'info' });
  };
}

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((current) => current.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback((payload, fallbackType = 'info', fallbackDuration = 6000) => {
    let toastObj = {};
    if (typeof payload === 'object' && payload !== null) {
      toastObj = { ...payload };
    } else {
      toastObj = { message: String(payload), type: fallbackType, duration: fallbackDuration };
    }

    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const newToast = {
      id,
      title: toastObj.title,
      message: toastObj.message || '',
      type: toastObj.type || 'info',
      actionText: toastObj.actionText,
      onAction: toastObj.onAction,
    };

    setToasts((current) => [newToast, ...current].slice(0, 4));

    const duration = toastObj.duration || 6500;
    window.setTimeout(() => removeToast(id), duration);
  }, [removeToast]);

  // Listen for custom toast events (e.g. from window.alert override or external triggers)
  useEffect(() => {
    const handleCustomToast = (e) => {
      if (e.detail) {
        notify(e.detail);
      }
    };
    window.addEventListener('app-custom-toast', handleCustomToast);
    return () => window.removeEventListener('app-custom-toast', handleCustomToast);
  }, [notify]);

  const renderIcon = (type) => {
    switch (type) {
      case 'security':
        return <ShieldAlert size={18} />;
      case 'success':
        return <CheckCircle2 size={18} />;
      case 'error':
        return <AlertCircle size={18} />;
      case 'warning':
        return <Lock size={18} />;
      default:
        return <Info size={18} />;
    }
  };

  return (
    <ToastContext.Provider value={{ notify }}>
      {children}
      <div className="toast-root" aria-live="polite" aria-atomic="true">
        {toasts.map((toast) => (
          <div key={toast.id} className={`toast-item toast-${toast.type}`}>
            <div className="toast-icon">{renderIcon(toast.type)}</div>
            <div className="toast-body">
              {toast.title && <h6 className="toast-title">{toast.title}</h6>}
              <p className="toast-message">{toast.message}</p>
              {toast.actionText && (
                <button
                  className="toast-action-btn"
                  onClick={() => {
                    if (typeof toast.onAction === 'function') {
                      toast.onAction();
                    }
                    removeToast(toast.id);
                  }}
                >
                  {toast.actionText}
                </button>
              )}
            </div>
            <button className="toast-close" onClick={() => removeToast(toast.id)} aria-label="Dismiss notification">
              <X size={14} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  return useContext(ToastContext);
};
