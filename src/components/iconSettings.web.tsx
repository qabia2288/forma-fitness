import React from 'react';
import { webIconPaths } from './webIconPaths';
function WebIcon({ name, color = 'currentColor', size, direction }: { name: string; color?: string; size: number; direction?: string }) {
  return <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false"
    style={{ display: 'block', flexShrink: 0, transform: direction === 'rtl' ? 'scaleX(-1)' : undefined }}>
    <path fill={color} d={webIconPaths[name] ?? webIconPaths['help-circle-outline']} />
  </svg>;
}
export const iconSettings = { icon: WebIcon };
