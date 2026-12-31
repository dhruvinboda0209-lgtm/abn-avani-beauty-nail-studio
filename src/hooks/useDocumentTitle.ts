import { useEffect } from 'react';

const BASE_TITLE = 'ABN – Avani Beauty and Nail Studio';

export function useDocumentTitle(pageTitle?: string): void {
  useEffect(() => {
    document.title = pageTitle ? `${pageTitle} | ${BASE_TITLE}` : BASE_TITLE;
  }, [pageTitle]);
}
