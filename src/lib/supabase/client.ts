import { createBrowserClient } from '@supabase/ssr';

class BrowserMockBuilder {
  private tableName: string;
  constructor(tableName: string) {
    this.tableName = tableName;
  }
  select() { return this; }
  insert() { return this; }
  update() { return this; }
  delete() { return this; }
  eq() { return this; }
  neq() { return this; }
  ilike() { return this; }
  is() { return this; }
  order() { return this; }
  range() { return this; }
  single() { return this; }
  maybeSingle() { return this; }
  async then(resolve: any) {
    return resolve({ data: [], error: null });
  }
}

export const createClient = () => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key || url.includes('localhost') || url.includes('127.0.0.1')) {
    return {
      from: (tableName: string) => new BrowserMockBuilder(tableName)
    } as any;
  }

  try {
    return createBrowserClient(url, key);
  } catch (e) {
    console.error("Failed to create Browser Supabase client. Falling back to BrowserMockBuilder.", e);
    return {
      from: (tableName: string) => new BrowserMockBuilder(tableName)
    } as any;
  }
};
