"use client";

import NextLink from "next/link";
import Card from "@mui/material/Card";
import Link from "@mui/material/Link";
import { DataGrid, type GridColDef } from "@mui/x-data-grid";
import PageHeader from "@/components/PageHeader";
import { formatDate } from "@/lib/shared/expiry";

export interface AuditRow {
  id: string;
  at: string;
  username: string | null;
  action: string;
  entity: string | null;
  entity_id: string | null;
  details: Record<string, unknown> | null;
  item_name: string | null;
}

const columns: GridColDef<AuditRow>[] = [
  { field: "at", headerName: "When", width: 160, valueFormatter: (v: string) => formatDate(v, true) },
  { field: "username", headerName: "Who", width: 150 },
  { field: "action", headerName: "Action", width: 170 },
  {
    field: "entity_id",
    headerName: "Target",
    width: 220,
    renderCell: (p) =>
      p.row.entity === "item" && p.row.item_name ? (
        <Link component={NextLink} href={`/items/${p.row.entity_id}`}>
          {p.row.item_name}
        </Link>
      ) : (
        [p.row.entity, (p.row.details?.username as string) ?? (p.row.details?.name as string) ?? p.row.entity_id].filter(Boolean).join(": ")
      ),
  },
  { field: "details", headerName: "Details", flex: 1, minWidth: 250, valueFormatter: (v: unknown) => (v ? JSON.stringify(v) : "") },
];

export default function AuditLog({ rows }: { rows: AuditRow[] }) {
  return (
    <>
      <PageHeader title="Audit log" subtitle="Sign-ins, changes to items, users and settings (latest 1000)" />
      <Card>
        <DataGrid rows={rows} columns={columns} autoHeight showToolbar density="compact" disableRowSelectionOnClick initialState={{ pagination: { paginationModel: { pageSize: 50 } } }} pageSizeOptions={[50, 100]} sx={{ border: 0 }} />
      </Card>
    </>
  );
}
