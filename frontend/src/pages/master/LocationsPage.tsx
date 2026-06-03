import { useCallback, useEffect, useState } from "react";
import { Card, Table, message } from "antd";
import { masterApi, type Location } from "./api";

export default function LocationsPage() {
  const [locations, setLocations] = useState<Location[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await masterApi.listLocations();
      setLocations(res.data);
    } catch (e) {
      message.error(String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  return (
    <Card className="panel-fill-card" title="库位列表" extra={<a onClick={load}>刷新</a>}>
      <Table
        rowKey="id"
        loading={loading}
        dataSource={locations}
        columns={[
          { title: "库位编码", dataIndex: "code" },
          { title: "排", dataIndex: "aisle" },
          { title: "列", dataIndex: "bay" },
          { title: "层", dataIndex: "level" },
        ]}
      />
    </Card>
  );
}
