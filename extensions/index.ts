export * from '@fabricjs/aligning-guidelines';
export * from '@fabricjs/cropping-controls';
export * from '@fabricjs/data-updaters';
export * from '@fabricjs/gradient-controls';
export * from '@fabricjs/westures-integration';

export { Table } from './table';
export type {
  TableDefaults,
  CellData,
  SerializedTableProps,
  TableBorderInfo,
  CellPosition,
} from './table';
export { TableLayoutStrategy } from './table';
export type { TableCell, TableCellText } from './table';
export { createTableEdgeControls, initTableBorderInteraction } from './table';
