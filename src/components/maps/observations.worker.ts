/**
 * Web Worker: downloads and parses observations.parquet and stations.parquet off the main
 * thread (a few MB, ~600k rows) and posts the observation series per station and parameter.
 *
 * Message in:  { locale: string }
 * Message out: { ok: true, data: ObservationData } | { ok: false, error: string }
 */
import { parquetRead, parquetReadObjects } from 'hyparquet';
import { compressors } from 'hyparquet-compressors';
import { OBSERVATION_COLUMNS } from './parameters';
import { buildObservations, transferables, type ObservationRow, type StationRow } from './observations';

const OBSERVATIONS_URL = 'https://data.meteostat.net/observations.parquet';
const STATIONS_URL = 'https://data.meteostat.net/stations.parquet';

async function download(url: string): Promise<ArrayBuffer> {
  const response = await fetch(url, { signal: AbortSignal.timeout(60_000) });
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response.arrayBuffer();
}

async function load(locale: string) {
  const [observationsFile, stationsFile] = await Promise.all([download(OBSERVATIONS_URL), download(STATIONS_URL)]);

  let rows: ObservationRow[] = [];
  await parquetRead({
    file: observationsFile,
    compressors,
    columns: ['station', 'time', 'source', ...OBSERVATION_COLUMNS],
    onComplete: (data) => {
      rows = data as ObservationRow[];
    }
  });

  const stations = (await parquetReadObjects({
    file: stationsFile,
    compressors,
    columns: ['id', 'name', 'names', 'country', 'latitude', 'longitude', 'elevation']
  })) as StationRow[];

  return buildObservations(rows, OBSERVATION_COLUMNS, stations, locale);
}

self.onmessage = async (event: MessageEvent<{ locale: string }>) => {
  try {
    const data = await load(event.data?.locale ?? 'en');
    // Hand the typed arrays over instead of copying them
    self.postMessage({ ok: true, data }, { transfer: transferables(data) });
  } catch (error) {
    self.postMessage({ ok: false, error: String(error) });
  }
};
