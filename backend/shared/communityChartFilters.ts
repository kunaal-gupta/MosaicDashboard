export const CHART_PRICE_BANDS = [
 {label:'Under $400k',min:0,max:400000}, {label:'$400–499k',min:400000,max:500000},
 {label:'$500–599k',min:500000,max:600000}, {label:'$600–799k',min:600000,max:800000}, {label:'$800k+',min:800000,max:Infinity},
];
export const CHART_FILTER_KEYS = ['months','prices','beds','floorArea','garageType','buildingType','propertyBuilder'] as const;
export type ChartFilterKey = typeof CHART_FILTER_KEYS[number];
export type CommunityChartFilters = Record<ChartFilterKey,string[]>;
export const emptyChartFilters = ():CommunityChartFilters => ({months:[],prices:[],beds:[],floorArea:[],garageType:[],buildingType:[],propertyBuilder:[]});
export function parseChartFilters(value:unknown):CommunityChartFilters|null {
 if(value===undefined)return emptyChartFilters();
 if(typeof value!=='string'||value.length>10000)return null;
 try {
  const parsed=JSON.parse(value);if(!parsed||Array.isArray(parsed)||typeof parsed!=='object')return null;
  if(Object.keys(parsed).some(key=>!CHART_FILTER_KEYS.includes(key as ChartFilterKey)))return null;
  const filters=emptyChartFilters();
  for(const key of CHART_FILTER_KEYS) {
   const values=parsed[key]??[];
   if(!Array.isArray(values)||values.length>50||values.some(item=>typeof item!=='string'||!item.trim()||item.length>200))return null;
   filters[key]=[...new Set<string>(values)];
  }
  if(filters.months.some(month=>!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)))return null;
  if(filters.prices.some(label=>!CHART_PRICE_BANDS.some(band=>band.label===label)))return null;
  return filters;
 }catch{return null;}
}
export function toggleChartFilter(filters:CommunityChartFilters,key:ChartFilterKey,value:string):CommunityChartFilters {
 return {...filters,[key]:filters[key].includes(value)?filters[key].filter(item=>item!==value):[...filters[key],value]};
}
