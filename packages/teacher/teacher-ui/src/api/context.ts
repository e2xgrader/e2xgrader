import { config } from '@/config';
import { requests } from './client';
import { urlJoin } from './http';
import type { ContextResponse } from './types';

const contextUrl = urlJoin(config.apiUrl, 'context');

export const contextAPI = {
  fetchContext: async (): Promise<ContextResponse> =>
    requests.get<ContextResponse>(contextUrl)
};
