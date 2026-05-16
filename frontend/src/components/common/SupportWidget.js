import { useEffect, useState } from 'react';
import { publicApi } from '../../utils/api';

const isBrowser = typeof window !== 'undefined';
const CACHE_KEY = 'supportWidgetConfig';
const ZENDESK_SCRIPT_ID = 'ze-snippet';
const CHATWOOT_SCRIPT_ID = 'chatwoot-sdk';

function normalizeBaseUrl(url) {
  if (!url) return '';
  try {
    const trimmed = String(url).trim();
    if (!trimmed) return '';
    const prefixed = trimmed.startsWith('http://') || trimmed.startsWith('https://')
      ? trimmed
      : `https://${trimmed}`;
    const parsed = new URL(prefixed);
    parsed.pathname = '';
    parsed.search = '';
    parsed.hash = '';
    return parsed.toString().replace(/\/+$/, '');
  } catch (_) {
    return '';
  }
}

function isSafeScriptBaseUrl(url) {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:') return true;
    if (process.env.NODE_ENV !== 'production' && parsed.protocol === 'http:') {
      return ['localhost', '127.0.0.1'].includes(parsed.hostname);
    }
  } catch (_) {
    return false;
  }
  return false;
}

function cleanupZendesk() {
  const existing = document.getElementById(ZENDESK_SCRIPT_ID);
  if (existing) existing.remove();
  if (window.zE) {
    try {
      window.zE('webWidget', 'hide');
    } catch (_) {
      // ignore runtime cleanup failures
    }
  }
  delete window.zE;
  const iframe = document.querySelector('iframe[title="Zendesk Chat"]');
  if (iframe) iframe.remove();
}

function cleanupChatwoot() {
  const existing = document.getElementById(CHATWOOT_SCRIPT_ID);
  if (existing) existing.remove();
  if (window.$chatwoot) {
    try {
      window.$chatwoot.reset();
    } catch (_) {
      // ignore runtime cleanup failures
    }
  }
  delete window.chatwootSettings;
}

function getActiveProvider(config) {
  const provider = String(config?.support?.provider || '').toLowerCase();
  if (provider === 'chatwoot' && config?.chatwoot?.enabled) return 'chatwoot';
  if (provider === 'zendesk' && config?.zendesk?.enabled) return 'zendesk';
  if (config?.zendesk?.enabled) return 'zendesk';
  if (config?.chatwoot?.enabled) return 'chatwoot';
  return 'none';
}

export default function SupportWidget() {
  const [config, setConfig] = useState(null);

  useEffect(() => {
    if (!isBrowser) return;
    let cancelled = false;
    let idleId;
    let timeoutId;

    const loadConfig = async () => {
      try {
        const cached = window.localStorage.getItem(CACHE_KEY);
        if (cached) {
          const parsed = JSON.parse(cached);
          if (parsed?.support || parsed?.zendesk || parsed?.chatwoot) {
            if (cancelled) return;
            setConfig(parsed);
          }
        }
      } catch (_) {
        // ignore cache parse failures
      }

      try {
        const response = await publicApi.getConfig();
        const remote = response.data?.data;
        if (!cancelled && remote) {
          setConfig(remote);
          window.localStorage.setItem(CACHE_KEY, JSON.stringify(remote));
        }
      } catch (_) {
        // keep widget disabled when config endpoint is unavailable
      }
    };

    if ('requestIdleCallback' in window) {
      idleId = window.requestIdleCallback(() => loadConfig(), { timeout: 1800 });
    } else {
      timeoutId = window.setTimeout(() => loadConfig(), 450);
    }

    return () => {
      cancelled = true;
      if (typeof idleId !== 'undefined' && 'cancelIdleCallback' in window) {
        window.cancelIdleCallback(idleId);
      }
      if (typeof timeoutId !== 'undefined') {
        window.clearTimeout(timeoutId);
      }
    };
  }, []);

  useEffect(() => {
    if (!isBrowser || !config) return undefined;

    const provider = getActiveProvider(config);
    const zendesk = config.zendesk || {};
    const chatwoot = config.chatwoot || {};

    cleanupZendesk();
    cleanupChatwoot();

    if (provider === 'chatwoot') {
      const baseUrl = normalizeBaseUrl(chatwoot.baseUrl);
      if (!baseUrl || !chatwoot.websiteToken || !isSafeScriptBaseUrl(baseUrl)) return undefined;

      window.chatwootSettings = {
        position: chatwoot.position || 'right',
        type: 'standard',
      };

      const script = document.createElement('script');
      script.id = CHATWOOT_SCRIPT_ID;
      script.src = `${baseUrl}/packs/js/sdk.js`;
      script.async = true;
      script.defer = true;
      script.crossOrigin = 'anonymous';
      script.onload = () => {
        if (window.chatwootSDK?.run) {
          window.chatwootSDK.run({
            websiteToken: chatwoot.websiteToken,
            baseUrl,
          });
        }
      };
      document.head.appendChild(script);

      return () => cleanupChatwoot();
    }

    if (provider === 'zendesk') {
      if (!zendesk.chatKey) return undefined;

      const script = document.createElement('script');
      script.id = ZENDESK_SCRIPT_ID;
      script.src = `https://static.zdassets.com/ekr/snippet.js?key=${zendesk.chatKey}`;
      script.async = true;
      script.crossOrigin = 'anonymous';
      document.head.appendChild(script);

      return () => cleanupZendesk();
    }

    return undefined;
  }, [config]);

  return null;
}
