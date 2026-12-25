import DashboardLayout from '@/components/dashboard/DashboardLayout';
import Complaint from '@/models/Complaint';
import PoliceStation from '@/models/PoliceStation';
import connectDB from '@/lib/db';
import ComplaintsClient from './ComplaintsClient';
import { requireSection, buildComplaintFilter, getStationAliasMap } from '@/lib/admin-auth';
import { ALL_COMPLAINT_TYPES, GROUPS, complaintTypeLabels } from '@/lib/complaint-services';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatusTabs, parseStatusTab, mongoFilterForStatusTab } from '@/components/ui/StatusTabs';
import { LIST_PAGE_SIZE, parsePageParam, getPaginationMeta } from '@/lib/pagination';
import {
    intersectInFilter,
    parseOptionalFilter,
    parseSearchQuery,
    regexContains,
} from '@/lib/list-query';

function serializeComplaint(c: {
    _id: { toString(): string };
    complaintId?: string | null;
    complaintType: string;
    name: string;
    phoneNumber: string;
    policeStation?: string;
    remarks?: string;
    status: string;
    source?: string;
    createdAt: Date;
    updatedAt: Date;
}) {
    return {
        _id: c._id.toString(),
        complaintId: (c.complaintId as string) || null,
        complaintType: c.complaintType as string,
        name: c.name as string,
        phoneNumber: c.phoneNumber as string,
        policeStation: (c.policeStation as string) || '',
        remarks: (c.remarks as string) || '',
        status: c.status as string,
        source: (c.source as string) || 'whatsapp',
        createdAt: c.createdAt.toISOString(),
        updatedAt: c.updatedAt.toISOString(),
    };
}

export default async function ComplaintsPage({
    searchParams,
}: {
    searchParams: Promise<{
        page?: string;
        status?: string;
        q?: string;
        category?: string;
        flow?: string;
        station?: string;
    }>;
}) {
    const user = await requireSection('complaints');
    const params = await searchParams;
    const page = parsePageParam(params.page);
    const activeStatus = parseStatusTab(params.status);
    const searchQuery = parseSearchQuery(params.q);
    const categoryFilter = parseOptionalFilter(params.category);
    const flowFilter = parseOptionalFilter(params.flow);
    const stationFilter = parseOptionalFilter(params.station);
    const baseFilter = await buildComplaintFilter(user);
    const stationAliasMap = await getStationAliasMap();

    await connectDB();

    const listFilter: Record<string, unknown> = { ...baseFilter };
    if (!searchQuery) {
        Object.assign(listFilter, mongoFilterForStatusTab(activeStatus));
    }

    if (flowFilter) {
        listFilter.complaintType = intersectInFilter(listFilter.complaintType, [flowFilter]);
    } else if (categoryFilter) {
        const group = GROUPS.find(g => g.label === categoryFilter);
        if (group) {
            listFilter.complaintType = intersectInFilter(listFilter.complaintType, group.types);
        }
    }

    if (stationFilter) {
        const distinctStations = await Complaint.distinct('policeStation', baseFilter);
        const matchingStations = distinctStations
            .map(value => String(value || '').trim())
            .filter(Boolean)
            .filter(raw => {
                const normalized = stationAliasMap[raw.toLowerCase()] || raw;
                return normalized === stationFilter;
            });
        listFilter.policeStation = intersectInFilter(
            listFilter.policeStation,
            matchingStations.length ? matchingStations : ['__none__']
        );
    }

    if (searchQuery) {
        listFilter.$or = [
            { complaintId: regexContains(searchQuery) },
            { name: regexContains(searchQuery) },
            { phoneNumber: regexContains(searchQuery) },
        ];
    }

    const allowedTypes = Array.isArray((baseFilter.complaintType as { $in?: string[] } | undefined)?.$in)
        ? ((baseFilter.complaintType as { $in: string[] }).$in)
        : ALL_COMPLAINT_TYPES;

    const [totalAll, pending, inProgress, resolved, listTotal] = await Promise.all([
        Complaint.countDocuments(baseFilter),
        Complaint.countDocuments({ ...baseFilter, status: 'pending' }),
        Complaint.countDocuments({ ...baseFilter, status: 'in_progress' }),
        Complaint.countDocuments({ ...baseFilter, status: { $in: ['resolved', 'closed'] } }),
        Complaint.countDocuments(listFilter),
    ]);

    const { safePage, skip, pageSize, totalPages } = getPaginationMeta(listTotal, page, LIST_PAGE_SIZE);

    const raw = await Complaint.find(listFilter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(pageSize)
        .lean();

    const complaints = raw.map(c => serializeComplaint(c));
    const policeStations = await PoliceStation.find({ isActive: true })
        .sort({ displayOrder: 1, name: 1 })
        .select('name')
        .lean()
        .then(stations => stations.map(s => s.name));

    const preservedQuery = {
        q: searchQuery || undefined,
        category: categoryFilter || undefined,
        flow: flowFilter || undefined,
        station: stationFilter || undefined,
    };
    const tabQuery = {
        category: categoryFilter || undefined,
        flow: flowFilter || undefined,
        station: stationFilter || undefined,
    };

    return (
        <DashboardLayout section="complaints">
            <PageHeader
                title="Complaints & Reports"
                subtitle="Operations"
                meta={
                    <span className="text-sm text-slate-500 dark:text-slate-400">
                        Structured citizen complaints from WhatsApp and Saathi app
                    </span>
                }
            />

            <StatusTabs
                basePath="/dashboard/complaints"
                active={searchQuery ? 'all' : activeStatus}
                counts={{ pending, inProgress, resolved, all: totalAll }}
                query={tabQuery}
            />

            <ComplaintsClient
                complaints={complaints}
                groups={GROUPS}
                complaintTypeLabels={complaintTypeLabels}
                policeStations={policeStations}
                flowOptions={allowedTypes}
                activeStatus={activeStatus}
                searchQuery={searchQuery}
                categoryFilter={categoryFilter || 'all'}
                flowFilter={flowFilter || 'all'}
                policeStationFilter={stationFilter || 'all'}
                searchingAllStatuses={Boolean(searchQuery)}
                pagination={{
                    basePath: '/dashboard/complaints',
                    page: safePage,
                    totalPages,
                    total: listTotal,
                    pageSize,
                    status: activeStatus,
                    query: preservedQuery,
                }}
            />
        </DashboardLayout>
    );
}
