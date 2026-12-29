import PwaUpdatePrompt from '@jswork/react-pwa-promotion/native';
import '@jswork/react-pwa-promotion/style.css';

declare const __DOC_BASE__: string;

const BASE = typeof __DOC_BASE__ === 'string' ? __DOC_BASE__ : '/';
const POLL_INTERVAL = 5 * 1000;

/**
 * Rspress global UI component: register the documentation Service Worker and
 * show the waiting-update prompt. The native adapter handles registration,
 * waiting detection, polling, SKIP_WAITING, controllerchange, and reload.
 */
export default function PwaUpdate() {
  if (import.meta.env.DEV) return null;

  return (
    <PwaUpdatePrompt
      swUrl={`${BASE}sw.js`}
      scope={BASE}
      pollInterval={POLL_INTERVAL}
      theme="weiyun"
      lang="zh-CN"
      position="bottom-right"
    />
  );
}
