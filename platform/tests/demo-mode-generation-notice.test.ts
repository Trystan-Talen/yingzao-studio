import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';
import {
  DemoModeGenerationNotice,
  isDemoGenerationBlocked,
} from '../src/web/components/DemoModeGenerationNotice';
import { apiQueryKey } from '../src/web/lib/api';

function render(demoMode: boolean) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(apiQueryKey('/health'), { demoMode });
  try {
    return renderToStaticMarkup(
      createElement(QueryClientProvider, { client }, createElement(DemoModeGenerationNotice)),
    );
  } finally {
    client.clear();
  }
}

describe('demo generation notice', () => {
  it('explains labelled local samples only in demo mode and never blocks generation', () => {
    expect(render(true)).toContain('演示样例');
    expect(render(false)).toBe('');
    expect(isDemoGenerationBlocked('任何原因')).toBe(false);
  });
});
