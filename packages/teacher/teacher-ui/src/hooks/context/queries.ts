import { queryOptions, useQuery } from '@tanstack/react-query';
import { contextAPI } from '@api';
import { contextKeys } from './keys';

const contextQuery = queryOptions({
  queryKey: contextKeys.all,
  queryFn: contextAPI.fetchContext
});

// The course and versions. Not `useContext`: that name is React's.
export function useCourseContext() {
  return useQuery(contextQuery);
}
