import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { normalizeSeoPath, resolveSEO, SEO_SITE_NAME, type SEOProps } from '../utils/seo';

export type { SEOProps } from '../utils/seo';

interface SEOEntry {
  pathname: string;
  isEn: boolean;
  priority: number;
  order: number;
  props: SEOProps;
}

const entries = new Map<symbol, SEOEntry>();
let registrationOrder = 0;
let activeRoute: { pathname: string; isEn: boolean } | undefined;

function setMeta(attribute: 'name' | 'property', value: string, content: string | undefined) {
  const tags = Array.from(document.head.querySelectorAll<HTMLMetaElement>(`meta[${attribute}="${value}"]`));
  const first = tags.shift();
  tags.forEach((tag) => tag.remove());
  if (!content) { first?.remove(); return; }
  const tag = first || document.createElement('meta');
  tag.setAttribute(attribute, value);
  tag.content = content;
  tag.dataset.seoManaged = 'true';
  if (!first) document.head.appendChild(tag);
}

function applyCurrentSEO() {
  if (!activeRoute) return;
  const owner = Array.from(entries.values())
    .filter((entry) => entry.pathname === activeRoute!.pathname && entry.isEn === activeRoute!.isEn)
    .sort((a, b) => b.priority - a.priority || b.order - a.order)[0];
  const seo = resolveSEO(activeRoute.pathname, activeRoute.isEn, owner?.props);
  document.title = seo.title;
  document.documentElement.lang = seo.language;
  setMeta('name', 'description', seo.description);
  setMeta('name', 'keywords', seo.keywords);
  setMeta('name', 'robots', seo.noIndex ? 'noindex,follow' : 'index,follow,max-image-preview:large');
  setMeta('name', 'googlebot', undefined);
  setMeta('name', 'bingbot', undefined);
  setMeta('property', 'og:site_name', SEO_SITE_NAME);
  setMeta('property', 'og:title', seo.ogTitle);
  setMeta('property', 'og:description', seo.ogDescription);
  setMeta('property', 'og:url', seo.canonical);
  setMeta('property', 'og:type', seo.ogType);
  setMeta('property', 'og:locale', seo.locale);
  setMeta('property', 'og:image', seo.ogImage);
  setMeta('property', 'og:image:alt', seo.ogImageAlt);
  setMeta('property', 'og:image:width', seo.ogImageWidth ? String(seo.ogImageWidth) : undefined);
  setMeta('property', 'og:image:height', seo.ogImageHeight ? String(seo.ogImageHeight) : undefined);
  setMeta('property', 'og:image:secure_url', seo.ogImage.startsWith('https:') ? seo.ogImage : undefined);
  setMeta('property', 'og:image:type', undefined);
  setMeta('name', 'twitter:card', seo.twitterCard);
  setMeta('name', 'twitter:title', seo.ogTitle);
  setMeta('name', 'twitter:description', seo.ogDescription);
  setMeta('name', 'twitter:url', seo.canonical);
  setMeta('name', 'twitter:image', seo.ogImage);
  setMeta('name', 'twitter:image:alt', seo.ogImageAlt);
  setMeta('name', 'twitter:image:width', undefined);
  setMeta('name', 'twitter:image:height', undefined);
  document.head.querySelectorAll('link[rel="alternate"][hreflang], meta[property="og:locale:alternate"]').forEach((element) => element.remove());

  const links = Array.from(document.head.querySelectorAll<HTMLLinkElement>('link[rel="canonical"]'));
  const canonical = links.shift() || document.createElement('link');
  links.forEach((link) => link.remove());
  canonical.rel = 'canonical';
  canonical.href = seo.canonical;
  canonical.dataset.seoManaged = 'true';
  if (!canonical.isConnected) document.head.appendChild(canonical);

  // Individual hook cleanups cannot remove structured data belonging to another mounted page.
  const scripts = Array.from(document.head.querySelectorAll<HTMLScriptElement>('script#dynamic-seo-jsonld'));
  const script = scripts.shift();
  scripts.forEach((duplicate) => duplicate.remove());
  if (seo.jsonLd) {
    const structuredData = script || document.createElement('script');
    structuredData.id = 'dynamic-seo-jsonld';
    structuredData.type = 'application/ld+json';
    structuredData.textContent = JSON.stringify(seo.jsonLd).replace(/</g, '\\u003c');
    if (!structuredData.isConnected) document.head.appendChild(structuredData);
  } else script?.remove();
}

function useSEOEntry(props: SEOProps, priority: number) {
  const { pathname } = useLocation();
  const { i18n } = useTranslation();
  const isEn = Boolean(i18n.language?.startsWith('en'));
  const owner = useRef(Symbol('seo-owner'));
  const jsonLdSignature = JSON.stringify(props.jsonLd);

  useEffect(() => {
    const id = owner.current;
    entries.set(id, {
      pathname: normalizeSeoPath(pathname), isEn, priority,
      order: entries.get(id)?.order ?? ++registrationOrder,
      props,
    });
    activeRoute = { pathname: normalizeSeoPath(pathname), isEn };
    applyCurrentSEO();
  }, [pathname, isEn, priority, props.title, props.description, props.keywords, props.canonical, props.ogTitle,
    props.ogDescription, props.ogImage, props.ogImageAlt, props.ogImageWidth, props.ogImageHeight, props.ogType,
    props.noIndex, jsonLdSignature]);

  useEffect(() => {
    const id = owner.current;
    return () => {
      entries.delete(id);
      applyCurrentSEO();
    };
  }, []);
}

/** Page metadata wins over the global route defaults, including after async loading. */
export function useSEO(props: SEOProps) { useSEOEntry(props, 1); }

/** Mounted once inside the router to cover protected, utility, loading and unknown routes. */
export function useRouteSEO() { useSEOEntry({}, 0); }
