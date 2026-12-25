import DashboardLayout from '@/components/dashboard/DashboardLayout';
import RawComplaint from '@/models/RawComplaint';
import PoliceStation from '@/models/PoliceStation';
import connectDB from '@/lib/db';
import RawComplaintsClient from './RawComplaintsClient';
import {
    complaintTypeLabels,
    flowStepToComplaintTypeKey,
    flowStepsForComplaintTypes,
    GROUPS,
} from '@/lib/complaint-services';
import { requireSection, buildRawComplaintFilter } from '@/lib/admin-auth';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatusTabs, parseStatusTab, mongoFilterForStatusTab } from '@/components/ui/StatusTabs';
import { LIST_PAGE_SIZE, parsePageParam, getPaginationMeta } from '@/lib/pagination';
import {
    intersectInFilter,
    parseOptionalFilter,
    parseSearchQuery,
    regexContains,
} from '@/lib/list-query';

export default async function RawComplaintsPage({
    searchParams,
}: {
    searchParams: Promise<{
        page?: string;
        status?: string;
        q?: string;
        category?: string;
        station?: string;
    }>;
}) {
    const user = await requireSection('raw_complaints');
    const params = await searchParams;
    const page = parsePageParam(params.page);
    const activeStatus = parseStatusTab(params.status);
    const searchQuery = parseSearchQuery(params.q);
    const categoryFilter = parseOptionalFilter(params.category);
    const stationFilter = parseOptionalFilter(params.station);
    const baseFilter = await buildRawComplaintFilter(user);

    const listFilter: Record<string, unknown> = { ...baseFilter };
    if (!searchQuery) {
        Object.assign(listFilter, mongoFilterForStatusTab(activeStatus));
    }

    const extraAnd: Record<string, unknown>[] = [];
    if (categoryFilter) {
        const group = GROUPS.find(g => g.label === categoryFilter);
        if (group) {
            listFilter.flowStep = intersectInFilter(
                listFilter.flowStep,
                flowStepsForComplaintTypes(group.types)
            );
        }
    }
    if (stationFilter) {
        extraAnd.push({ rawText: regexContains(stationFilter) });
    }
    if (searchQuery) {
        extraAnd.push({
            $or: [
                { rawComplaintId: regexContains(searchQuery) },
                { phoneNumber: regexContains(searchQuery) },
                { rawText: regexContains(searchQuery) },
                { flowStep: regexContains(searchQuery) },
            ],
        });
    }
    if (extraAnd.length) listFilter.$and = extraAnd;

    await connectDB();

    const [totalAll, pending, inProgress, resolved, listTotal] = await Promise.all([
        RawComplaint.countDocuments(baseFilter),
        RawComplaint.countDocuments({ ...baseFilter, status: 'pending' }),
        RawComplaint.countDocuments({ ...baseFilter, status: 'in_progress' }),
        RawComplaint.countDocuments({ ...baseFilter, status: { $in: ['resolved', 'closed'] } }),
        RawComplaint.countDocuments(listFilter),
    ]);

    const { safePage, skip, pageSize, totalPages } = getPaginationMeta(listTotal, page, LIST_PAGE_SIZE);

    const items = await RawComplaint.find(listFilter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(pageSize)
        .lean();

    const rawComplaints = items.map(r => ({
        _id: r._id.toString(),
        rawComplaintId: r.rawComplaintId || null,
        flowStep: r.flowStep,
        complaintTypeKey: flowStepToComplaintTypeKey(r.flowStep),
        phoneNumber: r.phoneNumber,
        rawText: r.rawText,
        status: r.status,
        createdAt: r.createdAt.toISOString(),
        updatedAt: r.updatedAt.toISOString(),
    }));

    const policeStations = await PoliceStation.find({ isActive: true })
        .sort({ displayOrder: 1, name: 1 })
        .select('name')
        .lean()
        .then(stations => stations.map(s => s.name));

    const preservedQuery = {
        q: searchQuery || undefined,
        category: categoryFilter || undefined,
        station: stationFilter || undefined,
    };
    const tabQuery = {
        category: categoryFilter || undefined,
        station: stationFilter || undefined,
    };

    return (
        <DashboardLayout section="raw_complaints">
            <PageHeader title="Raw / invalid-format submissions" subtitle="Operations" />

            <StatusTabs
                basePath="/dashboard/raw-complaints"
                active={searchQuery ? 'all' : activeStatus}
                counts={{ pending, inProgress, resolved, all: totalAll }}
                query={tabQuery}
            />

            <RawComplaintsClient
                rawComplaints={rawComplaints}
                groups={GROUPS}
                complaintTypeLabels={complaintTypeLabels}
                policeStations={policeStations}
                activeStatus={activeStatus}
                searchQuery={searchQuery}
                categoryFilter={categoryFilter || 'all'}
                policeStationFilter={stationFilter || 'all'}
                searchingAllStatuses={Boolean(searchQuery)}
                pagination={{
                    basePath: '/dashboard/raw-complaints',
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
