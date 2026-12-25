'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Search, X, Phone } from 'lucide-react';
import { Pagination } from '@/components/ui/Pagination';
import { Card, CardBody, ListRow, StatusBadge } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { FILTER_INPUT_CLASS, SELECT_CLASS } from '@/components/ui/field-styles';
import type { StatusTabValue } from '@/components/ui/StatusTabs';
import { buildDetailHref, buildListHref } from '@/lib/list-query';

interface Complaint {
    _id: string;
    complaintId?: string | null;
    complaintType: string;
    name: string;
    phoneNumber: string;
    policeStation?: string;
    remarks?: string;
    status: string;
    source?: string;
    createdAt: string;
}

interface Group {
    label: string;
    color: string;
    types: string[];
}

interface Props {
    complaints: Complaint[];
    groups: Group[];
    complaintTypeLabels: Record<string, string>;
    policeStations: string[];
    flowOptions: string[];
    activeStatus: StatusTabValue;
    searchQuery: string;
    categoryFilter: string;
    flowFilter: string;
    policeStationFilter: string;
    searchingAllStatuses: boolean;
    pagination?: {
        basePath: string;
        page: number;
        totalPages: number;
        total: number;
        pageSize: number;
        status: StatusTabValue;
        query?: Record<string, string | undefined>;
    };
}

function Highlight({ text, query }: { text: string; query: string }) {
    if (!query.trim()) return <>{text}</>;
    const idx = text.toLowerCase().indexOf(query.toLowerCase());
    if (idx === -1) return <>{text}</>;
    return (
        <>
            {text.slice(0, idx)}
            <mark className="bg-yellow-200 dark:bg-yellow-700 text-inherit rounded px-0.5">
                {text.slice(idx, idx + query.length)}
            </mark>
            {text.slice(idx + query.length)}
        </>
    );
}

function ComplaintCard({
    complaint,
    complaintTypeLabels,
    searchQuery,
    detailHref,
}: {
    complaint: Complaint;
    complaintTypeLabels: Record<string, string>;
    searchQuery: string;
    detailHref: string;
}) {
    return (
        <ListRow>
            <div className="flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                        {complaint.complaintId && (
                            <span className="text-xs font-mono px-2 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded font-semibold">
                                <Highlight text={complaint.complaintId} query={searchQuery} />
                            </span>
                        )}
                        <span className="text-xs px-2 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 rounded">
                            {complaintTypeLabels[complaint.complaintType] || complaint.complaintType}
                        </span>
                        <StatusBadge status={complaint.status} />
                        <span
                            className={`text-xs px-2.5 py-0.5 rounded-full font-semibold ${
                                complaint.source === 'app'
                                    ? 'bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300'
                                    : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
                            }`}
                        >
                            {complaint.source === 'app' ? 'Saathi App' : 'WhatsApp'}
                        </span>
                    </div>
                    <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                        <Highlight text={complaint.name} query={searchQuery} />
                    </h3>
                    <p className="text-sm text-slate-500 dark:text-slate-400 flex items-center gap-1">
                        <Phone className="w-3.5 h-3.5 shrink-0" aria-hidden />
                        <Highlight text={complaint.phoneNumber} query={searchQuery} />
                        {complaint.policeStation && ` · ${complaint.policeStation}`}
                    </p>
                    {complaint.remarks && (
                        <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 line-clamp-2">
                            {complaint.remarks}
                        </p>
                    )}
                    <p className="text-xs text-slate-400 mt-1">
                        {new Date(complaint.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
                    </p>
                </div>
                <Link
                    href={detailHref}
                    className="shrink-0 text-sm text-blue-600 hover:text-blue-700 dark:text-blue-400 font-semibold"
                >
                    View →
                </Link>
            </div>
        </ListRow>
    );
}

const STATUS_LABELS: Record<StatusTabValue, string> = {
    pending: 'pending',
    in_progress: 'in progress',
    resolved: 'resolved',
    all: '',
};

export default function ComplaintsClient({
    complaints,
    groups,
    complaintTypeLabels,
    policeStations,
    flowOptions,
    activeStatus,
    searchQuery: initialQuery,
    categoryFilter,
    flowFilter,
    policeStationFilter,
    searchingAllStatuses,
    pagination,
}: Props) {
    const router = useRouter();
    const [searchQuery, setSearchQuery] = useState(initialQuery);

    useEffect(() => {
        setSearchQuery(initialQuery);
    }, [initialQuery]);

    const listParams = {
        status: activeStatus,
        q: searchQuery.trim() || undefined,
        category: categoryFilter !== 'all' ? categoryFilter : undefined,
        flow: flowFilter !== 'all' ? flowFilter : undefined,
        station: policeStationFilter !== 'all' ? policeStationFilter : undefined,
    };

    const navigate = (
        next: Partial<typeof listParams> & { page?: number }
    ) => {
        router.push(
            buildListHref('/dashboard/complaints', {
                status: next.status ?? activeStatus,
                q: 'q' in next ? next.q : listParams.q,
                category: 'category' in next ? next.category : listParams.category,
                flow: 'flow' in next ? next.flow : listParams.flow,
                station: 'station' in next ? next.station : listParams.station,
                page: next.page ?? 1,
            })
        );
    };

    useEffect(() => {
        const handle = window.setTimeout(() => {
            if (searchQuery.trim() === initialQuery.trim()) return;
            navigate({ q: searchQuery.trim() || undefined, page: 1 });
        }, 300);
        return () => window.clearTimeout(handle);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [searchQuery, initialQuery]);

    const hasActiveFilters =
        categoryFilter !== 'all' ||
        flowFilter !== 'all' ||
        policeStationFilter !== 'all' ||
        searchQuery.trim() !== '';

    const clearAll = () => {
        setSearchQuery('');
        router.push(buildListHref('/dashboard/complaints', { status: activeStatus }));
    };

    const totalShown = complaints.length;
    const statusLabel = STATUS_LABELS[activeStatus];
    const sortedFlows = [...flowOptions].sort((a, b) => {
        const la = complaintTypeLabels[a] || a;
        const lb = complaintTypeLabels[b] || b;
        return la.localeCompare(lb);
    });

    return (
        <div>
            <Card className="mb-4">
            <CardBody className="p-4 space-y-3">
                <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                    <input
                        id="complaint-search"
                        type="text"
                        value={searchQuery}
                        onChange={e => setSearchQuery(e.target.value)}
                        placeholder="Search by Complaint ID, name, or phone number…"
                        className={`${FILTER_INPUT_CLASS} pr-9`}
                    />
                    {searchQuery && (
                        <button
                            onClick={() => {
                                setSearchQuery('');
                                navigate({ q: undefined, page: 1 });
                            }}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                            aria-label="Clear search"
                        >
                            <X className="w-4 h-4" />
                        </button>
                    )}
                </div>

                {searchingAllStatuses && (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                        Search is looking through every status, including In Progress and Closed.
                    </p>
                )}

                <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center flex-wrap">
                    <div className="flex items-center gap-2">
                        <label htmlFor="category-filter" className="text-sm font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap">
                            Category:
                        </label>
                        <select
                            id="category-filter"
                            value={categoryFilter}
                            onChange={e =>
                                navigate({
                                    category: e.target.value !== 'all' ? e.target.value : undefined,
                                    page: 1,
                                })
                            }
                            className={SELECT_CLASS}
                        >
                            <option value="all">All Categories</option>
                            {groups.map(g => (
                                <option key={g.label} value={g.label}>
                                    {g.label}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="flex items-center gap-2">
                        <label htmlFor="flow-filter" className="text-sm font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap">
                            Flow:
                        </label>
                        <select
                            id="flow-filter"
                            value={flowFilter}
                            onChange={e =>
                                navigate({
                                    flow: e.target.value !== 'all' ? e.target.value : undefined,
                                    page: 1,
                                })
                            }
                            className={SELECT_CLASS}
                        >
                            <option value="all">All Flows</option>
                            {sortedFlows.map(flow => (
                                <option key={flow} value={flow}>
                                    {complaintTypeLabels[flow] || flow}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="flex items-center gap-2">
                        <label htmlFor="station-filter" className="text-sm font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap">
                            Police Station:
                        </label>
                        <select
                            id="station-filter"
                            value={policeStationFilter}
                            onChange={e =>
                                navigate({
                                    station: e.target.value !== 'all' ? e.target.value : undefined,
                                    page: 1,
                                })
                            }
                            className={SELECT_CLASS}
                        >
                            <option value="all">All Stations</option>
                            {policeStations.map(station => (
                                <option key={station} value={station}>
                                    {station}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="flex items-center gap-3 sm:ml-auto">
                        <span className="text-xs text-slate-400 dark:text-slate-500">
                            {pagination ? `${pagination.total} matching` : `${totalShown} shown`}
                            {pagination && pagination.totalPages > 1 && (
                                <> · page {pagination.page} of {pagination.totalPages}</>
                            )}
                        </span>
                        {hasActiveFilters && (
                            <button
                                onClick={clearAll}
                                className="text-xs text-blue-600 hover:text-blue-700 dark:text-blue-400 font-semibold underline"
                            >
                                Clear filters
                            </button>
                        )}
                    </div>
                </div>
            </CardBody>
            </Card>

            <Card>
                {complaints.length === 0 ? (
                    <EmptyState
                        icon={Search}
                        title="No complaints found"
                        description={
                            hasActiveFilters
                                ? 'Try adjusting your search or filters.'
                                : statusLabel
                                  ? `No ${statusLabel} complaints.`
                                  : 'No complaints found.'
                        }
                    />
                ) : (
                    <CardBody divided>
                        {complaints.map(complaint => (
                            <ComplaintCard
                                key={complaint._id}
                                complaint={complaint}
                                complaintTypeLabels={complaintTypeLabels}
                                searchQuery={initialQuery}
                                detailHref={buildDetailHref('/dashboard/complaints', complaint._id, {
                                    status: searchingAllStatuses ? 'all' : activeStatus,
                                    q: initialQuery || undefined,
                                    category: categoryFilter !== 'all' ? categoryFilter : undefined,
                                    flow: flowFilter !== 'all' ? flowFilter : undefined,
                                    station: policeStationFilter !== 'all' ? policeStationFilter : undefined,
                                })}
                            />
                        ))}
                    </CardBody>
                )}
            </Card>

            {pagination && pagination.totalPages > 1 && (
                <Pagination
                    basePath={pagination.basePath}
                    page={pagination.page}
                    totalPages={pagination.totalPages}
                    total={pagination.total}
                    pageSize={pagination.pageSize}
                    shown={totalShown}
                    query={{ status: pagination.status, ...pagination.query }}
                />
            )}
        </div>
    );
}
