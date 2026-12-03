/**
 * Chức năng: bộ định tuyến dựa trên URL hash để nhiều trang hoạt động mà
 * không cần phụ thuộc react-router-dom hoặc cấu hình fallback trên Nginx.
 * Ví dụ: #/datasets, #/wizard?dataset=<id>, #/results/<job-id>.
 * Điều hướng qua go(); chuyển trang bằng Back/Forward của trình duyệt vẫn đúng.
 */
import { useEffect, useState } from 'react';
import type { PageKey, Route } from '../types';
const pages: PageKey[] = ['dashboard','datasets','models','experiments','wizard','results','settings'];
export function parseRoute(): Route {
  const hash = window.location.hash.slice(1) || '/dashboard';
  const [pathname, search=''] = hash.split('?');
  const parts = pathname.split('/').filter(Boolean);
  const page = pages.includes(parts[0] as PageKey) ? parts[0] as PageKey : 'dashboard';
  const query = new URLSearchParams(search);
  return {page, id: parts[1], dataset: query.get('dataset') ?? undefined,
    model: query.get('model') ?? undefined, clone: query.get('clone') ?? undefined};
}
export function go(page: PageKey, options?: {id?: string; dataset?: string; model?: string; clone?: string}) {
  const query = new URLSearchParams();
  if (options?.dataset) query.set('dataset',options.dataset);
  if (options?.model) query.set('model',options.model);
  if (options?.clone) query.set('clone',options.clone);
  const suffix = query.toString();
  const next = `#/${page}${options?.id ? `/${options.id}` : ''}${suffix ? `?${suffix}` : ''}`;
  if (window.location.hash === next) window.dispatchEvent(new HashChangeEvent('hashchange'));
  else window.location.hash = next;
}
export function useRoute(): Route {
  const [route,setRoute] = useState<Route>(parseRoute);
  useEffect(() => { const onChange = () => setRoute(parseRoute()); window.addEventListener('hashchange',onChange); return () => window.removeEventListener('hashchange',onChange); },[]);
  return route;
}
