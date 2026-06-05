import { useCallback, useRef, useState, type MouseEvent as ReactMouseEvent } from "react";
import type { Key } from "react";
import type { TableRowSelection } from "antd/es/table/interface";

export function isSelectionColumnClick(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return !!target.closest(
    ".ant-table-selection-column, .ant-checkbox-wrapper, .ant-checkbox, .ant-checkbox-input",
  );
}

function applyRangeSelection<T>(
  dataSource: T[],
  getRowKey: (row: T) => Key,
  startIndex: number,
  endIndex: number,
  selected: boolean,
  prev: Key[],
): Key[] {
  const start = Math.min(startIndex, endIndex);
  const end = Math.max(startIndex, endIndex);
  const rangeKeys = dataSource.slice(start, end + 1).map(getRowKey);
  const next = new Set(prev);
  for (const k of rangeKeys) {
    if (selected) next.add(k);
    else next.delete(k);
  }
  return [...next];
}

export function useTableRowSelection<T>(dataSource: T[], getRowKey: (row: T) => Key) {
  const [selectedRowKeys, setSelectedRowKeys] = useState<Key[]>([]);
  const lastIndexRef = useRef<number | null>(null);

  const clearSelection = useCallback(() => {
    setSelectedRowKeys([]);
    lastIndexRef.current = null;
  }, []);

  const selectSingle = useCallback(
    (key: Key) => {
      setSelectedRowKeys([key]);
      const idx = dataSource.findIndex((r) => getRowKey(r) === key);
      lastIndexRef.current = idx >= 0 ? idx : null;
    },
    [dataSource, getRowKey],
  );

  const updateSelection = useCallback(
    (record: T, selected: boolean, nativeEvent: MouseEvent | ReactMouseEvent) => {
      const key = getRowKey(record);
      const index = dataSource.findIndex((r) => getRowKey(r) === key);
      const { shiftKey, ctrlKey, metaKey } = nativeEvent;
      const multiModifier = ctrlKey || metaKey;

      if (shiftKey && lastIndexRef.current !== null && index >= 0) {
        setSelectedRowKeys((prev) =>
          applyRangeSelection(dataSource, getRowKey, lastIndexRef.current!, index, selected, prev),
        );
        return;
      }

      if (multiModifier) {
        setSelectedRowKeys((prev) =>
          selected
            ? prev.includes(key)
              ? prev
              : [...prev, key]
            : prev.filter((k) => k !== key),
        );
        lastIndexRef.current = index >= 0 ? index : null;
        return;
      }

      setSelectedRowKeys((prev) =>
        selected
          ? prev.includes(key)
            ? prev
            : [...prev, key]
          : prev.filter((k) => k !== key),
      );
      lastIndexRef.current = index >= 0 ? index : null;
    },
    [dataSource, getRowKey],
  );

  const handleRowClick = useCallback(
    (record: T, event: ReactMouseEvent, options?: { singleSelect?: boolean }) => {
      if (isSelectionColumnClick(event.target)) return;

      const key = getRowKey(record);
      const index = dataSource.findIndex((r) => getRowKey(r) === key);
      const { shiftKey, ctrlKey, metaKey } = event;
      const multiModifier = ctrlKey || metaKey;

      if (shiftKey && lastIndexRef.current !== null && index >= 0) {
        setSelectedRowKeys((prev) =>
          applyRangeSelection(dataSource, getRowKey, lastIndexRef.current!, index, true, prev),
        );
        return;
      }

      if (multiModifier) {
        setSelectedRowKeys((prev) =>
          prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
        );
        lastIndexRef.current = index >= 0 ? index : null;
        return;
      }

      if (options?.singleSelect === false) {
        updateSelection(record, !selectedRowKeys.includes(key), event);
        return;
      }

      setSelectedRowKeys([key]);
      lastIndexRef.current = index >= 0 ? index : null;
    },
    [dataSource, getRowKey, selectedRowKeys, updateSelection],
  );

  const rowSelection: TableRowSelection<T> = {
    type: "checkbox",
    selectedRowKeys,
    onSelect: (record, selected, _selectedRows, nativeEvent) => {
      updateSelection(record, selected, nativeEvent as MouseEvent);
    },
    onSelectAll: (selected, _selectedRows, changeRows) => {
      const changeKeys = changeRows.map(getRowKey);
      if (selected) {
        setSelectedRowKeys((prev) => [...new Set([...prev, ...changeKeys])]);
      } else {
        const remove = new Set(changeKeys);
        setSelectedRowKeys((prev) => prev.filter((k) => !remove.has(k)));
      }
    },
  };

  return {
    selectedRowKeys,
    setSelectedRowKeys,
    rowSelection,
    clearSelection,
    selectSingle,
    handleRowClick,
  };
}

/** @deprecated use useTableRowSelection */
export const useShiftRowSelection = useTableRowSelection;
