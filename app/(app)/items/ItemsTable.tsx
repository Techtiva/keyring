"use client";

import { useMemo, useState } from "react";
import NextLink from "next/link";
import { useRouter } from "next/navigation";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import Chip from "@mui/material/Chip";
import Stack from "@mui/material/Stack";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import Typography from "@mui/material/Typography";
import AddIcon from "@mui/icons-material/Add";
import { DataGrid, type GridColDef } from "@mui/x-data-grid";
import PageHeader from "@/components/PageHeader";
import StatusChip from "@/components/StatusChip";
import TypeIcon from "@/components/TypeIcon";
import { daysLeft, expiryStatus, formatDate, relativeDays, type ExpiryStatus } from "@/lib/shared/expiry";
import { ITEM_TYPE_LABELS, type Item } from "@/lib/shared/types";

const FILTERS: { value: string; label: string; match: (s: ExpiryStatus) => boolean }[] = [
  { value: "active", label: "All active", match: (s) => s !== "retired" },
  { value: "expired", label: "Expired", match: (s) => s === "expired" },
  { value: "expiring", label: "Expiring soon", match: (s) => s === "critical" || s === "warning" },
  { value: "ok", label: "OK", match: (s) => s === "ok" || s === "none" },
  { value: "retired", label: "Retired", match: (s) => s === "retired" },
  { value: "all", label: "Everything", match: () => true },
];

type Row = Item & { _status: ExpiryStatus; _days: number | null };

export default function ItemsTable({ items, warningDays, initialFilter }: { items: Item[]; warningDays: number; initialFilter: string }) {
  const router = useRouter();
  const [filter, setFilter] = useState(FILTERS.some((f) => f.value === initialFilter) ? initialFilter : "active");

  const rows: Row[] = useMemo(
    () => items.map((i) => ({ ...i, _status: expiryStatus(i.expires_at, i.status, warningDays), _days: daysLeft(i.expires_at) })),
    [items, warningDays],
  );
  const counts = useMemo(() => Object.fromEntries(FILTERS.map((f) => [f.value, rows.filter((r) => f.match(r._status)).length])), [rows]);
  const visible = rows.filter((r) => FILTERS.find((f) => f.value === filter)!.match(r._status));

  const columns: GridColDef<Row>[] = [
    {
      field: "_status",
      headerName: "Status",
      width: 130,
      sortComparator: (_a, _b, p1, p2) => {
        const order: ExpiryStatus[] = ["expired", "critical", "warning", "ok", "none", "retired"];
        return order.indexOf(p1.value as ExpiryStatus) - order.indexOf(p2.value as ExpiryStatus);
      },
      renderCell: (p) => <StatusChip status={p.value} />,
    },
    {
      field: "name",
      headerName: "Name",
      flex: 1.4,
      minWidth: 200,
      renderCell: (p) => (
        <Stack direction="row" spacing={1} sx={{ alignItems: "center", height: "100%", minWidth: 0 }}>
          <TypeIcon type={p.row.type} fontSize="small" color="action" />
          <Typography variant="body2" noWrap sx={{ fontWeight: 600 }}>
            {p.value}
          </Typography>
        </Stack>
      ),
    },
    { field: "type", headerName: "Type", width: 150, valueFormatter: (v: Item["type"]) => ITEM_TYPE_LABELS[v] ?? v },
    { field: "system", headerName: "System / service", flex: 1, minWidth: 150 },
    { field: "environment", headerName: "Env", width: 110 },
    { field: "owner_name", headerName: "Owner", flex: 0.8, minWidth: 130 },
    { field: "responsible_team", headerName: "Team", flex: 0.7, minWidth: 110 },
    {
      field: "expires_at",
      headerName: "Expires",
      width: 190,
      type: "dateTime",
      valueGetter: (v: string | null) => (v ? new Date(v) : null),
      renderCell: (p) => (
        <Box sx={{ lineHeight: 1.3, display: "flex", flexDirection: "column", justifyContent: "center", height: "100%" }}>
          <Typography variant="body2">{formatDate(p.row.expires_at)}</Typography>
          <Typography variant="caption" color="text.secondary">
            {relativeDays(p.row._days)}
          </Typography>
        </Box>
      ),
    },
    {
      field: "tags",
      headerName: "Tags",
      flex: 0.8,
      minWidth: 120,
      sortable: false,
      valueFormatter: (v: string[]) => v.join(", "),
      renderCell: (p) => (
        <Stack direction="row" spacing={0.5} sx={{ alignItems: "center", height: "100%", overflow: "hidden" }}>
          {p.row.tags.map((t) => (
            <Chip key={t} label={t} size="small" variant="outlined" />
          ))}
        </Stack>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Keys & certificates"
        subtitle="Everything Keyring tracks, with owners and expiry dates"
        actions={
          <Button component={NextLink} href="/items/new" variant="contained" startIcon={<AddIcon />}>
            Add item
          </Button>
        }
      />
      <Card>
        <Tabs value={filter} onChange={(_, v) => setFilter(v)} variant="scrollable" scrollButtons="auto" sx={{ px: 1, borderBottom: 1, borderColor: "divider" }}>
          {FILTERS.map((f) => (
            <Tab key={f.value} value={f.value} label={`${f.label} (${counts[f.value]})`} />
          ))}
        </Tabs>
        <DataGrid
          rows={visible}
          columns={columns}
          autoHeight
          showToolbar
          disableRowSelectionOnClick
          rowHeight={56}
          onRowClick={(p) => router.push(`/items/${p.id}`)}
          initialState={{
            sorting: { sortModel: [{ field: "expires_at", sort: "asc" }] },
            pagination: { paginationModel: { pageSize: 25 } },
            columns: { columnVisibilityModel: { responsible_team: false, tags: false } },
          }}
          pageSizeOptions={[25, 50, 100]}
          localeText={{ noRowsLabel: "No items here yet" }}
          sx={{ border: 0, "& .MuiDataGrid-row": { cursor: "pointer" } }}
        />
      </Card>
    </>
  );
}
