import React, { createContext, useContext, useState, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, X } from 'lucide-react';

const ConfirmContext = createContext(null);

export const ConfirmProvider = ({ children }) => {
  const [dialog, setDialog] = useState(null);
  const resolverRef = useRef(null);

  const closeWith = useCallback((result) => {
    if (resolverRef.current) {
      resolverRef.current(result);
      resolverRef.current = null;
    }
    setDialog(null);
  }, []);

  const confirm = useCallback((options) => {
    const config =
      typeof options === 'string'
        ? { message: options }
        : options || {};

    return new Promise((resolve) => {
      resolverRef.current = resolve;
      setDialog({
        title: config.title || 'Confirm Action',
        message: config.message || 'Are you sure you want to continue?',
        confirmLabel: config.confirmLabel || 'Yes, Continue',
        cancelLabel: config.cancelLabel || 'Cancel',
        variant: config.variant || 'danger'
      });
    });
  }, []);

  return (
    <ConfirmContext.Provider value={{ confirm }}>
      {children}
      {dialog &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="modal-overlay" style={{ zIndex: 99998 }} onClick={() => closeWith(false)}>
            <div
              className="modal-content"
              style={{
                maxWidth: 'min(440px, calc(100vw - 1.5rem))',
                borderTop: `4px solid ${
                  dialog.variant === 'danger' ? 'var(--danger, #D64545)' : 'var(--accent-gold, #D4AF70)'
                }`
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="modal-header">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 ${
                      dialog.variant === 'danger'
                        ? 'bg-danger/15 text-danger border border-danger/30'
                        : 'bg-gold/15 text-gold border border-gold/40'
                    }`}
                  >
                    <AlertTriangle size={18} />
                  </span>
                  <h3 className="font-serif font-bold text-base md-text-lg text-main truncate">
                    {dialog.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => closeWith(false)}
                  className="btn btn-outline btn-xs p-1 flex-shrink-0"
                  aria-label="Close confirmation dialog"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="modal-body text-sm text-secondary leading-relaxed">
                {dialog.message}
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  onClick={() => closeWith(false)}
                  className="btn btn-outline btn-sm"
                >
                  {dialog.cancelLabel}
                </button>
                <button
                  type="button"
                  onClick={() => closeWith(true)}
                  className={`btn btn-sm font-bold ${
                    dialog.variant === 'danger' ? 'btn-danger' : 'btn-gold'
                  }`}
                >
                  {dialog.confirmLabel}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </ConfirmContext.Provider>
  );
};

export const useConfirm = () => {
  const ctx = useContext(ConfirmContext);
  if (!ctx) {
    throw new Error('useConfirm must be used within a ConfirmProvider');
  }
  return ctx;
};
