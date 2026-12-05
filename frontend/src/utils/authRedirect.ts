export function getSafeReturnPath(value: unknown, extraParams?: URLSearchParams): string | null {
  if (
    typeof value !== 'string' ||
    !value.startsWith('/') ||
    value.startsWith('//') ||
    value.includes('\\') ||
    /[\u0000-\u001f]/.test(value)
  ) {
    return null;
  }

  try {
    const url = new URL(value, window.location.origin);
    if (
      url.origin !== window.location.origin ||
      url.pathname === '/login' ||
      url.pathname === '/register'
    ) {
      return null;
    }
    extraParams?.forEach((paramValue, key) => {
      if (key !== 'redirect' && !url.searchParams.has(key)) {
        url.searchParams.append(key, paramValue);
      }
    });
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return null;
  }
}
