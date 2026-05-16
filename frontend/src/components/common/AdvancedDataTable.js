import { useEffect, useMemo, useState } from 'react';
import {
  Box,
  Button,
  Checkbox,
  CircularProgress,
  FormControlLabel,
  Menu,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TableSortLabel,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import {
  FilterList,
  Search,
  Settings,
  SwapVert,
  Download,
  ViewColumn,
  CheckCircleOutline,
} from '@mui/icons-material';
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  useReactTable,
} from '@tanstack/react-table';

function toColumnLabel(column) {
  const metaLabel = column.columnDef?.meta?.label;
  if (metaLabel) return String(metaLabel);
  const headerDef = column.columnDef?.header;
  if (typeof headerDef === 'string') return headerDef;
  return String(column.id || '').replace(/_/g, ' ');
}

function serializeCsvCell(value) {
  if (value === null || value === undefined) return '';
  if (Array.isArray(value)) {
    return value.join(', ');
  }
  if (typeof value === 'object') {
    try {
      return JSON.stringify(value);
    } catch (_) {
      return String(value);
    }
  }
  return String(value);
}

function escapeCsv(value) {
  const normalized = serializeCsvCell(value);
  if (/[",\n]/.test(normalized)) {
    return `"${normalized.replace(/"/g, '""')}"`;
  }
  return normalized;
}

export default function AdvancedDataTable({
  columns,
  data,
  loading = false,
  loadingMessage = 'Loading data...',
  emptyMessage = 'No rows found.',
  tableAriaLabel = 'Advanced data table',
  page = 0,
  rowsPerPage = 20,
  totalCount,
  onPageChange,
  onRowsPerPageChange,
  rowsPerPageOptions = [10, 20, 50, 100],
  labelRowsPerPage = 'Rows per page:',
  labelDisplayedRows,
  enableGlobalFilter = true,
  enableColumnFilters = true,
  enableRowSelection = true,
  csvFileName = 'datatable-export.csv',
  getRowId,
  initialColumnVisibility,
  initialSorting,
  toolbarStart,
  toolbarEnd,
  onSelectionChange,
}) {
  const [globalFilter, setGlobalFilter] = useState('');
  const [columnFilters, setColumnFilters] = useState([]);
  const [sorting, setSorting] = useState(initialSorting || []);
  const [columnVisibility, setColumnVisibility] = useState(initialColumnVisibility || {});
  const [rowSelection, setRowSelection] = useState({});
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [denseRows, setDenseRows] = useState(false);
  const [columnsAnchorEl, setColumnsAnchorEl] = useState(null);

  const tableColumns = useMemo(() => {
    if (!enableRowSelection) return columns;

    return [
      {
        id: '__select',
        header: ({ table }) => (
          <Checkbox
            size="small"
            checked={table.getIsAllPageRowsSelected()}
            indeterminate={table.getIsSomePageRowsSelected()}
            onChange={table.getToggleAllPageRowsSelectedHandler()}
            inputProps={{ 'aria-label': 'Select all rows' }}
          />
        ),
        cell: ({ row }) => (
          <Checkbox
            size="small"
            checked={row.getIsSelected()}
            indeterminate={row.getIsSomeSelected()}
            onChange={row.getToggleSelectedHandler()}
            inputProps={{ 'aria-label': 'Select row' }}
          />
        ),
        enableSorting: false,
        enableHiding: false,
        enableColumnFilter: false,
        meta: {
          label: 'Select',
        },
      },
      ...columns,
    ];
  }, [columns, enableRowSelection]);

  useEffect(() => {
    setColumnVisibility(initialColumnVisibility || {});
  }, [initialColumnVisibility]);

  useEffect(() => {
    setSorting(initialSorting || []);
  }, [initialSorting]);

  const table = useReactTable({
    data,
    columns: tableColumns,
    state: {
      globalFilter,
      columnFilters,
      sorting,
      columnVisibility,
      rowSelection,
    },
    enableGlobalFilter,
    enableRowSelection,
    getRowId,
    onGlobalFilterChange: setGlobalFilter,
    onColumnFiltersChange: setColumnFilters,
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: setRowSelection,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  const displayRows = table.getRowModel().rows;
  const selectedRows = table.getSelectedRowModel().rows;

  useEffect(() => {
    if (typeof onSelectionChange === 'function') {
      onSelectionChange(selectedRows.map((row) => row.original));
    }
  }, [onSelectionChange, selectedRows]);

  const filterableColumns = enableColumnFilters
    ? table
      .getAllLeafColumns()
      .filter((column) => column.getCanFilter() && column.id !== '__select')
    : [];

  const visibleExportColumns = table
    .getVisibleLeafColumns()
    .filter((column) => column.id !== '__select');

  const downloadCsv = () => {
    const headers = visibleExportColumns.map((column) => toColumnLabel(column));
    const rows = table
      .getFilteredRowModel()
      .rows
      .map((row) => visibleExportColumns.map((column) => escapeCsv(row.getValue(column.id))));
    const csv = [headers.map(escapeCsv).join(','), ...rows.map((row) => row.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', csvFileName);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const displayedRowsLabel = labelDisplayedRows || (({ from, to, count }) => `${from}-${to} of ${count}`);
  const rowCount = Number.isFinite(Number(totalCount)) ? Number(totalCount) : displayRows.length;

  return (
    <Paper
      data-admin-widget-card
      sx={{
        borderRadius: 3,
        border: '1px solid',
        borderColor: 'divider',
        overflow: 'hidden',
        background: (theme) => `linear-gradient(180deg, ${theme.palette.background.paper} 0%, ${theme.palette.background.default} 100%)`,
      }}
    >
      <Box sx={{ px: { xs: 1.5, sm: 2 }, py: 1.5, borderBottom: '1px solid', borderColor: 'divider' }}>
        <Stack
          direction={{ xs: 'column', lg: 'row' }}
          spacing={1}
          justifyContent="space-between"
          alignItems={{ xs: 'stretch', lg: 'center' }}
        >
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ xs: 'stretch', sm: 'center' }}>
            {enableGlobalFilter && (
              <TextField
                size="small"
                value={globalFilter}
                onChange={(event) => setGlobalFilter(event.target.value)}
                placeholder="Search in table..."
                InputProps={{
                  startAdornment: <Search fontSize="small" sx={{ mr: 1, color: 'text.secondary' }} />,
                }}
                sx={{ minWidth: { xs: '100%', sm: 260 } }}
              />
            )}

            <Stack direction="row" spacing={0.6}>
              {enableColumnFilters && (
                <Button
                  size="small"
                  variant={filtersOpen ? 'contained' : 'outlined'}
                  startIcon={<FilterList fontSize="small" />}
                  onClick={() => setFiltersOpen((open) => !open)}
                >
                  Filters
                </Button>
              )}
              <Button
                size="small"
                variant="outlined"
                startIcon={<ViewColumn fontSize="small" />}
                onClick={(event) => setColumnsAnchorEl(event.currentTarget)}
              >
                Columns
              </Button>
              <Button
                size="small"
                variant={denseRows ? 'contained' : 'outlined'}
                startIcon={<SwapVert fontSize="small" />}
                onClick={() => setDenseRows((value) => !value)}
              >
                {denseRows ? 'Compact' : 'Comfort'}
              </Button>
              <Button
                size="small"
                variant="outlined"
                startIcon={<Download fontSize="small" />}
                onClick={downloadCsv}
              >
                Export
              </Button>
            </Stack>

            {selectedRows.length > 0 && (
              <ChipSelectionCounter count={selectedRows.length} />
            )}

            {toolbarStart}
          </Stack>

          {toolbarEnd}
        </Stack>

        {filtersOpen && filterableColumns.length > 0 && (
          <Box
            sx={{
              mt: 1.2,
              p: 1,
              borderRadius: 2,
              border: '1px solid',
              borderColor: 'divider',
              bgcolor: 'background.paper',
              display: 'grid',
              gap: 1,
              gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))', xl: 'repeat(4, minmax(0, 1fr))' },
            }}
          >
            {filterableColumns.map((column) => (
              <TextField
                key={column.id}
                size="small"
                label={toColumnLabel(column)}
                value={column.getFilterValue() || ''}
                onChange={(event) => column.setFilterValue(event.target.value)}
              />
            ))}
          </Box>
        )}
      </Box>

      <TableContainer sx={{ width: '100%', overflowX: 'auto' }}>
        <Table stickyHeader size={denseRows ? 'small' : 'medium'} aria-label={tableAriaLabel}>
          <TableHead>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <TableCell
                    key={header.id}
                    sortDirection={header.column.getIsSorted() || false}
                    sx={{
                      whiteSpace: 'nowrap',
                      bgcolor: 'background.default',
                      fontWeight: 700,
                      py: denseRows ? 0.9 : 1.2,
                    }}
                  >
                    {header.isPlaceholder ? null : (
                      <Box
                        sx={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: header.column.id === '__select' ? 'center' : 'flex-start',
                        }}
                      >
                        {header.column.getCanSort() ? (
                          <TableSortLabel
                            active={Boolean(header.column.getIsSorted())}
                            direction={header.column.getIsSorted() === 'desc' ? 'desc' : 'asc'}
                            onClick={header.column.getToggleSortingHandler()}
                          >
                            {flexRender(header.column.columnDef.header, header.getContext())}
                          </TableSortLabel>
                        ) : (
                          flexRender(header.column.columnDef.header, header.getContext())
                        )}
                      </Box>
                    )}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableHead>

          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={table.getVisibleLeafColumns().length} align="center" sx={{ py: 4 }}>
                  <Stack direction="row" spacing={1.2} alignItems="center" justifyContent="center">
                    <CircularProgress size={22} />
                    <Typography variant="body2" color="text.secondary">{loadingMessage}</Typography>
                  </Stack>
                </TableCell>
              </TableRow>
            ) : displayRows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={table.getVisibleLeafColumns().length} align="center" sx={{ py: 4 }}>
                  <Typography color="text.secondary">{emptyMessage}</Typography>
                </TableCell>
              </TableRow>
            ) : displayRows.map((row) => (
              <TableRow
                key={row.id}
                hover
                selected={row.getIsSelected()}
                sx={{
                  '& td': {
                    py: denseRows ? 0.75 : 1.15,
                    transition: 'background-color 0.18s ease',
                  },
                }}
              >
                {row.getVisibleCells().map((cell) => (
                  <TableCell key={cell.id}>
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      {(onPageChange || onRowsPerPageChange) && (
        <TablePagination
          component="div"
          count={rowCount}
          page={page}
          onPageChange={(_, nextPage) => onPageChange?.(nextPage)}
          rowsPerPage={rowsPerPage}
          onRowsPerPageChange={(event) => {
            const nextRowsPerPage = parseInt(event.target.value, 10);
            onRowsPerPageChange?.(nextRowsPerPage);
          }}
          rowsPerPageOptions={rowsPerPageOptions}
          labelRowsPerPage={labelRowsPerPage}
          labelDisplayedRows={displayedRowsLabel}
          sx={{
            '& .MuiTablePagination-toolbar': {
              px: { xs: 1, sm: 2 },
              flexWrap: { xs: 'wrap', sm: 'nowrap' },
              rowGap: { xs: 0.8, sm: 0 },
            },
          }}
        />
      )}

      <Menu
        anchorEl={columnsAnchorEl}
        open={Boolean(columnsAnchorEl)}
        onClose={() => setColumnsAnchorEl(null)}
      >
        <MenuItem disabled>
          <Stack direction="row" spacing={1} alignItems="center">
            <Settings fontSize="small" />
            <Typography variant="caption">Visible columns</Typography>
          </Stack>
        </MenuItem>
        {table
          .getAllLeafColumns()
          .filter((column) => column.getCanHide())
          .map((column) => (
            <MenuItem key={column.id} onClick={() => column.toggleVisibility(!column.getIsVisible())}>
              <FormControlLabel
                sx={{ m: 0, width: '100%', pointerEvents: 'none' }}
                control={<Checkbox size="small" checked={column.getIsVisible()} />}
                label={toColumnLabel(column)}
              />
            </MenuItem>
          ))}
      </Menu>
    </Paper>
  );
}

function ChipSelectionCounter({ count }) {
  return (
    <Tooltip title="Rows selected for bulk actions">
      <Stack
        direction="row"
        spacing={0.5}
        alignItems="center"
        sx={{
          px: 1,
          py: 0.45,
          borderRadius: 999,
          bgcolor: 'primary.main',
          color: 'primary.contrastText',
        }}
      >
        <CheckCircleOutline sx={{ fontSize: 14 }} />
        <Typography variant="caption" sx={{ color: 'inherit', fontWeight: 700 }}>
          {count}
        </Typography>
      </Stack>
    </Tooltip>
  );
}
