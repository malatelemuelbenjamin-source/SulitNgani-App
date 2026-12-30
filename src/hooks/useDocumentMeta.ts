import { useEffect } from 'react';
import { getAppOrigin } from '@/src/lib/supabase/client';

interface DocumentMetaOptions {
  title: string;
  description?: string;
  noIndex?: boolean;
}

/**
 * Sets per-route document title, meta description, canonical URL, and robots policy.
 * Excludes authentication and private dashboard pages from search indexing.
 */
export function useDocumentMeta({ title, description, noIndex = false }: DocumentMetaOptions) {
  useEffect(() => {
    document.title = title;

    if (description) {
      let metaDesc = document.querySelector('meta[name="description"]');
      if (!metaDesc) {
        metaDesc = document.createElement('meta');
        metaDesc.setAttribute('name', 'description');
        document.head.appendChild(metaDesc);
      }
      metaDesc.setAttribute('content', description);

      const ogDesc = document.querySelector('meta[property="og:description"]');
      if (ogDesc) ogDesc.setAttribute('content', description);
    }

    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) ogTitle.setAttribute('content', title);

    let robots = document.querySelector('meta[name="robots"]');
    if (!robots) {
      robots = document.createElement('meta');
      robots.setAttribute('name', 'robots');
      document.head.appendChild(robots);
    }
    robots.setAttribute('content', noIndex ? 'noindex, nofollow' : 'index, follow');

    const origin = getAppOrigin();
    if (!noIndex && origin) {
      let canonical = document.querySelector('link[rel="canonical"]');
      if (!canonical) {
        canonical = document.createElement('link');
        canonical.setAttribute('rel', 'canonical');
        document.head.appendChild(canonical);
      }
      canonical.setAttribute('href', `${origin}${window.location.pathname}`);
    }
  }, [title, description, noIndex]);
}
