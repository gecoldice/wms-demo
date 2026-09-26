import {
  assertLocationAcceptsSku,
  assertLocationUsable,
  assertTemperatureMatch,
} from './location-rules';

function run(name: string, fn: () => void) {
  try {
    fn();
    console.log(`ok  ${name}`);
  } catch (e) {
    console.error(`not ok  ${name}`);
    console.error(e);
    process.exitCode = 1;
  }
}

function assertThrows(fn: () => void, message: string) {
  try {
    fn();
  } catch (err) {
    if (err instanceof Error && err.message === message) return;
    throw err;
  }
  throw new Error(`expected throw: ${message}`);
}

run('frozen SKU cannot go to ambient compartment', () => {
  assertThrows(
    () =>
      assertTemperatureMatch(
        { temperatureControlType: '冷冻' },
        { temperatureType: '常温' },
      ),
    '温控不匹配',
  );
});

run('frozen SKU can go to frozen compartment', () => {
  assertTemperatureMatch(
    { temperatureControlType: '冷冻' },
    { temperatureType: '冷冻' },
  );
});

run('ambient SKU can go to ambient compartment', () => {
  assertTemperatureMatch(
    { temperatureControlType: '常温' },
    { temperatureType: '常温' },
  );
});

run('chilled SKU cannot go to ambient', () => {
  assertThrows(
    () =>
      assertTemperatureMatch(
        { temperatureControlType: '冷藏' },
        { temperatureType: '常温' },
      ),
    '温控不匹配',
  );
});

run('locked location is unusable', () => {
  assertThrows(() => assertLocationUsable(true, true), '库位不可用（已停用或 block）');
});

run('valuable-only location rejects non-valuable SKU', () => {
  assertThrows(
    () => assertLocationAcceptsSku('贵重品库位', { isValuable: false }),
    '该库位备注含「贵重品」，只能存放贵重品 SKU',
  );
});

if (process.exitCode) {
  console.error('location-rules tests failed');
  process.exit(1);
} else {
  console.log('location-rules tests passed');
}
