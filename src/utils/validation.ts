import { APPLICATION_DIGITS, APPLICATION_PREFIX } from '../config';
import { ApplicationCardState } from '../types';

const APPLICANT_REGEX = /^[A-Z]+(\s[A-Z]+)*$/;
const APPLICATION_NO_REGEX = /^CMKAMAL\d{13}$/;

export function sanitizeApplicantName(input: string): string {
  return input
    .toUpperCase()
    .replace(/[^A-Z ]/g, '')
    .replace(/^\s+/, '')
    .replace(/\s{2,}/g, ' ');
}

export function validateApplicantName(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return 'आवेदिका का नाम अनिवार्य है (Applicant Name is mandatory).';
  }
  if (!APPLICANT_REGEX.test(trimmed)) {
    return 'केवल बड़े अंग्रेजी अक्षर (A-Z) मान्य हैं (Only uppercase English alphabets A-Z allowed).';
  }
  return null;
}

export function sanitizeApplicationNo(input: string): string {
  return input
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, APPLICATION_PREFIX.length + APPLICATION_DIGITS);
}

export function validateApplicationNo(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return 'आवेदन संख्या अनिवार्य है (Application Number is mandatory).';
  }
  if (!trimmed.startsWith(APPLICATION_PREFIX)) {
    return `आवेदन संख्या "${APPLICATION_PREFIX}" से शुरू होनी चाहिए (Must start with ${APPLICATION_PREFIX}).`;
  }
  if (!APPLICATION_NO_REGEX.test(trimmed)) {
    return `"${APPLICATION_PREFIX}" के बाद ठीक 13 अंक होने चाहिए (Must have ${APPLICATION_PREFIX} + 13 digits).`;
  }
  return null;
}

export function extractSequenceNumber(appNo: string): number {
  const match = /^CMKAMAL(\d{13})$/.exec(appNo.trim().toUpperCase());
  if (!match) return 0;
  const parsed = Number(match[1]);
  return Number.isNaN(parsed) ? 0 : parsed;
}

export function formatApplicationNo(seqNumber: number): string {
  const padded = String(Math.max(1, seqNumber)).padStart(APPLICATION_DIGITS, '0');
  return `${APPLICATION_PREFIX}${padded}`;
}

export function computeNextApplicationNo(
  serverNextAppNo: string | undefined,
  cards: ApplicationCardState[]
): string {
  let maxSeq = 0;

  if (serverNextAppNo) {
    const serverSeq = extractSequenceNumber(serverNextAppNo);
    // serverNextAppNo is already max + 1, so subtract 1 to compare max used
    if (serverSeq > 0) {
      maxSeq = Math.max(maxSeq, serverSeq - 1);
    }
  }

  for (const card of cards) {
    const seq = extractSequenceNumber(card.applicationNo);
    if (seq > maxSeq) {
      maxSeq = seq;
    }
  }

  return formatApplicationNo(maxSeq + 1);
}
