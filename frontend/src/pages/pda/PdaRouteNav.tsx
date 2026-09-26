import type { ReactNode } from 'react';
import { Tag, Typography } from 'antd';
import { nextLocation, routeLocations, type PickLineView } from './pick-scan-machine';

/** 简易拣货路径：按库位码排序，提示当前/下一停靠（波次路径的 PDA 侧展示）。 */
export default function PdaRouteNav({
  lines,
  lockedLocation,
}: {
  lines: PickLineView[];
  lockedLocation: string | null;
}) {
  const route = routeLocations(lines);
  if (route.length <= 1) return null;
  const next = lockedLocation
    ? route.find((c) => c > lockedLocation) ?? nextLocation(lines)
    : nextLocation(lines);

  return (
    <div style={{ marginBottom: 8 }}>
      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
        路径
      </Typography.Text>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 4 }}>
        {route.map((code) => {
          const done = lines
            .filter((l) => l.locationCode === code)
            .every((l) => l.status === 'PICKED' || l.scannedQty >= l.qty);
          let color: string | undefined = 'default';
          if (code === lockedLocation) color = 'blue';
          else if (done) color = 'green';
          else if (code === next) color = 'gold';
          return (
            <Tag key={code} color={color}>
              {code}
              {code === lockedLocation ? ' · 当前' : code === next ? ' · 下一站' : ''}
            </Tag>
          );
        })}
      </div>
    </div>
  );
}

export function routeSummary(lines: PickLineView[], locked: string | null): ReactNode {
  return <PdaRouteNav lines={lines} lockedLocation={locked} />;
}
