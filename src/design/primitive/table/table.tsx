import type { CSSProperties, HTMLAttributes, ReactNode } from 'react'
import { cn } from 'utility'

import './style.css'

type TableCellAlign = 'start' | 'center' | 'end'

export type TableColumn<TData> = {
  id       : string
  header  ?: ReactNode
  accessor?: keyof TData | ((row: TData) => ReactNode)
  render  ?: (ctx: {
    row     : TData
    column  : TableColumn<TData>
    rowIndex: number
    value   : ReactNode
  }) => ReactNode
  align          ?: TableCellAlign
  width          ?: string
  className      ?: string
  headerClassName?: string
}

type TableRowProps<TData> = HTMLAttributes<HTMLDivElement> & {
  columns : TableColumn<TData>[]
  row     : TData
  rowIndex: number
}

type TableHeaderRowProps<TData> = HTMLAttributes<HTMLDivElement> & {
  columns: TableColumn<TData>[]
}

type DataTableProps<TData> = {
  columns      : TableColumn<TData>[]
  data         : TData[]
  getRowKey   ?: (row: TData, rowIndex: number) => string
  className   ?: string
  rowClassName?: string | ((row: TData, rowIndex: number) => string)
  showHeader  ?: boolean
}

const getGridTemplate = <TData,>(columns: TableColumn<TData>[]) =>
  columns.map((column) => column.width ?? 'minmax(0, 1fr)').join(' ')

const getCellValue = <TData,>(row: TData, column: TableColumn<TData>) => {
  if (typeof column.accessor === 'function') {
    return column.accessor(row)
  }

  if (column.accessor) {
    return row[column.accessor] as ReactNode
  }

  return null
}

const getAlignClass = (align: TableCellAlign = 'start') => `table-cell-${align}`

export const TableHeaderRow = <TData,>({
  columns,
  className,
  style,
  ...props
}: TableHeaderRowProps<TData>) => {
  return (
    <div
      role={'row'}
      className={cn('table-row table-header-row', className)}
      style={{ '--table-columns': getGridTemplate(columns), ...style } as CSSProperties}
      {...props}>
      {columns.map((column) => (
        <div
          key={column.id}
          role={'columnheader'}
          className={cn('table-cell', getAlignClass(column.align), column.headerClassName)}>
          {column.header}
        </div>
      ))}
    </div>
  )
}

const TableRow = <TData,>({
  columns,
  row,
  rowIndex,
  className,
  style,
  ...props
}: TableRowProps<TData>) => {
  return (
    <div
      role={'row'}
      className={cn('table-row', className)}
      style={{ '--table-columns': getGridTemplate(columns), ...style } as CSSProperties}
      {...props}>
      {columns.map((column) => {
        const value = getCellValue(row, column)

        return (
          <div
            key={column.id}
            role={'cell'}
            className={cn('table-cell', getAlignClass(column.align), column.className)}>
            {column.render ? column.render({ row, column, rowIndex, value }) : value}
          </div>
        )
      })}
    </div>
  )
}

export const DataTable = <TData,>({
  columns,
  data,
  getRowKey,
  className,
  rowClassName,
  showHeader = columns.some((column) => column.header),
}: DataTableProps<TData>) => {
  return (
    <div role={'table'} className={cn('data-table', className)}>
      {showHeader && <TableHeaderRow columns={columns} />}
      {data.map((row, rowIndex) => (
        <TableRow
          key={getRowKey ? getRowKey(row, rowIndex) : rowIndex}
          columns={columns}
          row={row}
          rowIndex={rowIndex}
          className={typeof rowClassName === 'function' ? rowClassName(row, rowIndex) : rowClassName}
        />
      ))}
    </div>
  )
}

export default TableRow
