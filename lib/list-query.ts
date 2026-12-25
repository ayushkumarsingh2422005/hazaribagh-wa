import type { StatusTabValue } from '@/components/ui/StatusTabs';

export const COMPLAINT_STATUSES = ['pending', 'in_progress', 'resolved', 'closed'] as const;
export type ComplaintStatus = (typeof COMPLAINT_STATUSES)[number];

export type ListQueryParams = {
    status?: string;
    q?: string;
    category?: string;
    flow?: string;
    station?: string;
    page?: string | number;
};

export function escapeRegex(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function parseSearchQuery(raw: string | undefined): string {
    return (raw || '').trim();
}

export function parseOptionalFilter(raw: string | undefined): string {
    const value = (raw || '').trim();
    return !value || value === 'all' ? '' : value;
}

export function regexContains(q: string): { $regex: string; $options: string } {
    return { $regex: escapeRegex(q), $options: 'i' };
}

export function isComplaintStatus(value: string): value is ComplaintStatus {
    return (COMPLAINT_STATUSES as readonly string[]).includes(value);
}

export function statusTabForRecord(status: string): StatusTabValue {
    if (status === 'in_progress') return 'in_progress';
    if (status === 'resolved' || status === 'closed') return 'resolved';
    return 'pending';
}

export function intersectInFilter(existing: unknown, next: string[]): { $in: string[] } {
    if (existing && typeof existing === 'object' && Array.isArray((existing as { $in?: unknown }).$in)) {
        const allowed = new Set((existing as { $in: string[] }).$in.map(String));
        return { $in: next.filter(value => allowed.has(value)) };
    }
    return { $in: next };
}

export function buildListHref(basePath: string, params: ListQueryParams = {}): string {
    const url = new URL(basePath, 'http://local');
    if (params.status) url.searchParams.set('status', String(params.status));
    if (params.q) url.searchParams.set('q', params.q);
    if (params.category) url.searchParams.set('category', params.category);
    if (params.flow) url.searchParams.set('flow', params.flow);
    if (params.station) url.searchParams.set('station', params.station);
    if (params.page && String(params.page) !== '1') url.searchParams.set('page', String(params.page));
    const search = url.searchParams.toString();
    return search ? `${url.pathname}?${search}` : url.pathname;
}

export function buildDetailHref(
    basePath: string,
    id: string,
    params: ListQueryParams = {}
): string {
    const listQuery = buildListHref(basePath, params);
    const query = listQuery.includes('?') ? listQuery.slice(listQuery.indexOf('?')) : '';
    return `${basePath}/${id}${query}`;
}
