const LOCAL_PART_REGEX = /^[a-z0-9][a-z0-9-]{1,30}[a-z0-9]$/;

export function splitEmailAddress(address: string): { localPart: string; domain: string } | null {
  const normalized = address.trim().toLowerCase();
  const atIndex = normalized.lastIndexOf('@');
  if (atIndex <= 0 || atIndex === normalized.length - 1) {
    return null;
  }

  return {
    localPart: normalized.slice(0, atIndex),
    domain: normalized.slice(atIndex + 1),
  };
}

export function isValidAgentLocalPart(localPart: string): boolean {
  return LOCAL_PART_REGEX.test(localPart);
}

export function buildAgentAddress(localPart: string, domain: string): string {
  return `${localPart}@${domain}`;
}
