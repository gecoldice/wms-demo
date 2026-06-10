import { Select, type SelectProps } from "antd";
import { useMemo } from "react";
import {
  buildRelatedSelectOptions,
  createRelatedFilter,
  type RelatedDataConfig,
} from "../utils/related-data-select";

type RelatedDataSelectProps<T extends object> = Omit<
  SelectProps,
  "options" | "filterOption"
> & {
  items: T[];
  config: RelatedDataConfig<T>;
};

/** 关联数据下拉：选中仅显示名称，输入编码或名称均可模糊检索 */
export default function RelatedDataSelect<T extends object>({
  items,
  config,
  showSearch = true,
  ...rest
}: RelatedDataSelectProps<T>) {
  const options = useMemo(() => buildRelatedSelectOptions(items, config), [items, config]);
  const filterOption = useMemo(() => createRelatedFilter(items, config), [items, config]);
  return <Select showSearch={showSearch} filterOption={filterOption} options={options} {...rest} />;
}

export { ENTITY_SELECT } from "../utils/related-data-select";
