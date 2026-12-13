// Regenerates data.json from the World Bank API (World Development Indicators, CC BY 4.0).
// Run: npx tsx src/puzzles/data-set/fetch.ts [accessDate]
// Only UN member states are kept (list below). Aggregates and regions never appear.
import { writeFileSync } from 'node:fs';

const UN = `AFG ALB DZA AND AGO ATG ARG ARM AUS AUT AZE BHS BHR BGD BRB BLR BEL BLZ BEN BTN BOL BIH BWA BRA BRN BGR BFA BDI CPV KHM CMR CAN CAF TCD CHL CHN COL COM COG COD CRI CIV HRV CUB CYP CZE DNK DJI DMA DOM ECU EGY SLV GNQ ERI EST SWZ ETH FJI FIN FRA GAB GMB GEO DEU GHA GRC GRD GTM GIN GNB GUY HTI HND HUN ISL IND IDN IRN IRQ IRL ISR ITA JAM JPN JOR KAZ KEN KIR PRK KOR KWT KGZ LAO LVA LBN LSO LBR LBY LIE LTU LUX MDG MWI MYS MDV MLI MLT MHL MRT MUS MEX FSM MDA MCO MNG MNE MAR MOZ MMR NAM NRU NPL NLD NZL NIC NER NGA MKD NOR OMN PAK PLW PAN PNG PRY PER PHL POL PRT QAT ROU RUS RWA KNA LCA VCT WSM SMR STP SAU SEN SRB SYC SLE SGP SVK SVN SLB SOM ZAF SSD ESP LKA SDN SUR SWE CHE SYR TJK TZA THA TLS TGO TON TTO TUN TUR TKM TUV UGA UKR ARE GBR USA URY UZB VUT VEN VNM YEM ZMB ZWE`.split(/\s+/);

const INDICATORS: Record<string, { id: string; decimals: number }> = {
  pop: { id: 'SP.POP.TOTL', decimals: 0 },
  life: { id: 'SP.DYN.LE00.IN', decimals: 2 },
  gdp: { id: 'NY.GDP.PCAP.PP.CD', decimals: 1 },
  co2: { id: 'EN.GHG.CO2.PC.CE.AR5', decimals: 3 },
  internet: { id: 'IT.NET.USER.ZS', decimals: 2 },
  urban: { id: 'SP.URB.TOTL.IN.ZS', decimals: 2 },
  forest: { id: 'AG.LND.FRST.ZS', decimals: 2 },
};
// Short spoken names for the few official names that are long or awkward to read aloud.
const SHORT: Record<string, string> = {
  EGY: 'Egypt', IRN: 'Iran', KOR: 'South Korea', PRK: 'North Korea', COD: 'DR Congo', COG: 'Republic of the Congo', VEN: 'Venezuela',
  RUS: 'Russia', SYR: 'Syria', LAO: 'Laos', KGZ: 'Kyrgyzstan', SVK: 'Slovakia', YEM: 'Yemen', GMB: 'Gambia', BHS: 'Bahamas',
  FSM: 'Micronesia', KNA: 'Saint Kitts and Nevis', LCA: 'Saint Lucia', VCT: 'Saint Vincent', TUR: 'Turkey', CIV: 'Ivory Coast',
  SWZ: 'Eswatini', CPV: 'Cape Verde', MKD: 'North Macedonia', STP: 'Sao Tome and Principe', BRN: 'Brunei', MMR: 'Myanmar', TLS: 'East Timor', VNM: 'Vietnam',
};
const START = 2000;
const END = 2023;
const get = async (url: string) => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.json() as Promise<any>;
};

const access = process.argv[2] ?? new Date().toISOString().slice(0, 10);
const countries = (await get('https://api.worldbank.org/v2/country?format=json&per_page=400'))[1] as any[];
const valid = new Map(countries.filter((c) => c.region.value !== 'Aggregates').map((c) => [c.id as string, c.name as string]));
const missing = UN.filter((c) => !valid.has(c));
if (UN.length !== 193 || new Set(UN).size !== 193 || missing.length) throw new Error(`bad UN list ${UN.length} ${missing}`);

const out: any = { source: 'World Bank, World Development Indicators', license: 'CC BY 4.0', url: 'https://datacatalog.worldbank.org/search/dataset/0037712/World-Development-Indicators', accessed: access, names: {}, indicators: {} };
for (const iso of UN) out.names[iso] = SHORT[iso] ?? valid.get(iso)!.split(',')[0];
for (const [key, { id, decimals }] of Object.entries(INDICATORS)) {
  const rows: any[] = [];
  for (let page = 1, pages = 1; page <= pages; page++) {
    const j = await get(`https://api.worldbank.org/v2/country/all/indicator/${id}?format=json&per_page=20000&date=${START}:${END}&page=${page}`);
    pages = j[0].pages;
    rows.push(...j[1]);
  }
  const meta = (await get(`https://api.worldbank.org/v2/indicator/${id}?format=json`))[1][0];
  const years = Array.from({ length: END - START + 1 }, (_, i) => START + i);
  const values: Record<string, (number | null)[]> = {};
  for (const iso of UN) values[iso] = years.map(() => null);
  const f = 10 ** decimals;
  for (const r of rows) {
    if (r.value === null || !values[r.countryiso3code]) continue;
    values[r.countryiso3code][r.date - START] = Math.round(r.value * f) / f;
  }
  // Pin the last year to the newest year in which at least 170 of the 193 countries have a value.
  let last = END;
  while (last > START && Object.values(values).filter((v) => v[last - START] !== null).length < 170) last--;
  for (const iso of UN) values[iso] = values[iso].slice(0, last - START + 1);
  out.indicators[key] = { code: id, name: meta.name, firstYear: START, lastYear: last, values };
  console.log(key, id, 'last year', last);
}
writeFileSync(new URL('./data.json', import.meta.url), JSON.stringify(out));
