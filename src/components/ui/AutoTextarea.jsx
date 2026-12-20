import React, { forwardRef, useCallback, useLayoutEffect, useRef } from 'react';

/**
 * Mitwachsendes <textarea>. singleLine: Titel ohne Zeilenumbrüche, Enter = onEnter
 * (onEnter="submit" sendet das umgebende Formular ab).
 */
const AutoTextarea = forwardRef(function AutoTextarea(
  { value, onChange, singleLine = false, onEnter, className = '', minRows = 1, ...rest },
  forwardedRef
) {
  const innerRef = useRef(null);
  const setRef = useCallback(
    (el) => {
      innerRef.current = el;
      if (typeof forwardedRef === 'function') forwardedRef(el);
      else if (forwardedRef) forwardedRef.current = el;
    },
    [forwardedRef]
  );

  useLayoutEffect(() => {
    const el = innerRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight + 2}px`;
  }, [value]);

  return (
    <textarea
      ref={setRef}
      rows={minRows}
      value={value}
      onChange={(e) => onChange(singleLine ? e.target.value.replace(/[\r\n]+/g, ' ') : e.target.value)}
      onKeyDown={(e) => {
        if (singleLine && e.key === 'Enter' && !e.nativeEvent.isComposing) {
          e.preventDefault();
          if (onEnter === 'submit') {
            const form = e.currentTarget.form;
            if (form?.requestSubmit) form.requestSubmit();
            else form?.querySelector('[type="submit"]')?.click();
          } else {
            onEnter?.(e);
          }
        }
      }}
      enterKeyHint={singleLine ? rest.enterKeyHint || 'done' : rest.enterKeyHint}
      className={`resize-none overflow-hidden ${className}`}
      {...rest}
    />
  );
});

export default AutoTextarea;
