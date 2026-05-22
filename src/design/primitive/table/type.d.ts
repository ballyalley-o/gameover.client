import type { ReactNode, HTMLAttributes } from "react"

export type TableCellAlign = 'start' | 'center' | 'end'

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

export type TableRowProps<TData> = HTMLAttributes<HTMLDivElement> & {
  columns : TableColumn<TData>[]
  row     : TData
  rowIndex: number
}

export type TableHeaderRowProps<TData> = HTMLAttributes<HTMLDivElement> & {
  columns: TableColumn<TData>[]
}

export type DataTableProps<TData> = {
  columns      : TableColumn<TData>[]
  data         : TData[]
  getRowKey   ?: (row: TData, rowIndex: number) => string
  className   ?: string
  rowClassName?: string | ((row: TData, rowIndex: number) => string)
  showHeader  ?: boolean
}
