import { useMemo } from 'react';
import { Typography, Box } from '@mui/material';
import { useTranslation } from 'react-i18next';
import AdvancedDataTable from '../common/AdvancedDataTable';

/**
 * Admin stats grid mini-card.
 */
export function AdminStatCard({ label, value, icon, color }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
      <Box sx={{ color: color || 'primary.main', display: 'flex' }}>{icon}</Box>
      <Box>
        <Typography variant="caption" color="text.secondary">{label}</Typography>
        <Typography variant="h6" fontWeight={700}>{value}</Typography>
      </Box>
    </Box>
  );
}

/**
 * Reusable data table for admin pages.
 */
export function AdminDataTable({ columns, rows, loading, emptyMessage }) {
  const { i18n } = useTranslation();
  const isFr = i18n.language?.startsWith('fr');

  const mappedColumns = useMemo(() => (
    columns.map((column) => ({
      id: column.key,
      accessorFn: (row) => row?.[column.key],
      header: column.label,
      meta: {
        label: column.label,
      },
      enableSorting: column.sortable !== false,
      enableColumnFilter: column.filterable !== false,
      cell: ({ row }) => (column.render ? column.render(row.original) : row.original?.[column.key]),
    }))
  ), [columns]);

  return (
    <AdvancedDataTable
      columns={mappedColumns}
      data={rows}
      loading={loading}
      loadingMessage={isFr ? 'Chargement...' : 'Loading...'}
      emptyMessage={emptyMessage || (isFr ? 'Aucune donnée.' : 'No data found.')}
      csvFileName="admin-table.csv"
    />
  );
}
