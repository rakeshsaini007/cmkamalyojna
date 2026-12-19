import { APPS_SCRIPT_URL } from '../config';
import {
  LookupResponse,
  MasterReportFilter,
  MasterReportResponse,
  SaveUpdateResponse,
} from '../types';

const STORAGE_KEY = 'cmkamal_apps_script_url';
const PLACEHOLDER_URL = 'YOUR_GOOGLE_APPS_SCRIPT_DEPLOY_URL_HERE';

export function getConfiguredScriptUrl(): string {
  const manualUrl = APPS_SCRIPT_URL.trim();
  if (manualUrl && manualUrl !== PLACEHOLDER_URL) {
    return manualUrl;
  }
  if (typeof window !== 'undefined') {
    const stored = window.localStorage.getItem(STORAGE_KEY)?.trim() || '';
    if (stored) return stored;
  }
  return '';
}

export function isManualConfigSet(): boolean {
  const manualUrl = APPS_SCRIPT_URL.trim();
  return Boolean(manualUrl && manualUrl !== PLACEHOLDER_URL);
}

export function saveOverrideScriptUrl(url: string): void {
  if (typeof window === 'undefined') return;
  const cleaned = url.trim();
  if (!cleaned) {
    window.localStorage.removeItem(STORAGE_KEY);
  } else {
    window.localStorage.setItem(STORAGE_KEY, cleaned);
  }
}

export function isValidScriptUrl(url: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && parsed.hostname.includes('script.google.com');
  } catch {
    return false;
  }
}

async function parseJsonResponse<T>(response: Response): Promise<T> {
  const text = await response.text();
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(
      'Invalid response from Google Apps Script. Verify the Web App is deployed with "Anyone" access.'
    );
  }
}

export async function testScriptConnection(urlOverride?: string): Promise<{ success: boolean; message?: string; error?: string }> {
  const url = (urlOverride ?? getConfiguredScriptUrl()).trim();
  if (!url) {
    return { success: false, error: 'Google Apps Script Deploy URL is not configured.' };
  }

  const endpoint = `${url}${url.includes('?') ? '&' : '?'}action=ping`;
  const response = await fetch(endpoint, { method: 'GET' });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} while contacting Google Apps Script.`);
  }
  return parseJsonResponse<{ success: boolean; message?: string; error?: string }>(response);
}

export async function lookupEmployeeAndData(ehrmsCode: string): Promise<LookupResponse> {
  const url = getConfiguredScriptUrl();
  if (!url) {
    throw new Error(
      'Google Apps Script Deploy URL is not configured. Add it in src/config.ts or click Script Settings.'
    );
  }

  const params = new URLSearchParams({
    action: 'lookup',
    ehrms: ehrmsCode.trim(),
  });
  const endpoint = `${url}${url.includes('?') ? '&' : '?'}${params.toString()}`;
  const response = await fetch(endpoint, { method: 'GET' });
  if (!response.ok) {
    throw new Error(`Server returned HTTP ${response.status}.`);
  }
  return parseJsonResponse<LookupResponse>(response);
}

export async function saveNewRecord(payload: {
  ehrmsCode: string;
  applicantName: string;
  applicationNo: string;
}): Promise<SaveUpdateResponse> {
  const url = getConfiguredScriptUrl();
  if (!url) {
    throw new Error(
      'Google Apps Script Deploy URL is not configured. Add it in src/config.ts or click Script Settings.'
    );
  }

  const response = await fetch(url, {
    method: 'POST',
    // text/plain prevents CORS preflight OPTIONS request, which Google Apps Script does not support
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify({
      action: 'save',
      ehrmsCode: payload.ehrmsCode.trim(),
      applicantName: payload.applicantName.trim().toUpperCase(),
      applicationNo: payload.applicationNo.trim().toUpperCase(),
    }),
  });

  if (!response.ok) {
    throw new Error(`Server returned HTTP ${response.status}.`);
  }
  return parseJsonResponse<SaveUpdateResponse>(response);
}

export async function updateExistingRecord(payload: {
  rowIndex?: number;
  originalApplicationNo?: string;
  ehrmsCode: string;
  applicantName: string;
  applicationNo: string;
}): Promise<SaveUpdateResponse> {
  const url = getConfiguredScriptUrl();
  if (!url) {
    throw new Error(
      'Google Apps Script Deploy URL is not configured. Add it in src/config.ts or click Script Settings.'
    );
  }

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify({
      action: 'update',
      rowIndex: payload.rowIndex,
      originalApplicationNo: payload.originalApplicationNo,
      ehrmsCode: payload.ehrmsCode.trim(),
      applicantName: payload.applicantName.trim().toUpperCase(),
      applicationNo: payload.applicationNo.trim().toUpperCase(),
    }),
  });

  if (!response.ok) {
    throw new Error(`Server returned HTTP ${response.status}.`);
  }
  return parseJsonResponse<SaveUpdateResponse>(response);
}

export async function fetchMasterReport(payload: {
  password: string;
  maxApplications: MasterReportFilter;
}): Promise<MasterReportResponse> {
  const url = getConfiguredScriptUrl();
  if (!url) {
    throw new Error(
      'Google Apps Script Deploy URL is not configured. Add it in src/config.ts.'
    );
  }

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify({
      action: 'masterReport',
      password: payload.password,
      maxApplications: payload.maxApplications,
    }),
  });

  if (!response.ok) {
    throw new Error(`Server returned HTTP ${response.status}.`);
  }
  return parseJsonResponse<MasterReportResponse>(response);
}
