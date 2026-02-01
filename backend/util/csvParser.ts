import Papa from 'papaparse';

export const parseCSV = (csv) => {
  const { data, errors } = Papa.parse(csv, { header: true });
  if (errors.length) throw new Error('CSV parse error');
  return data.filter(r => Object.values(r).some(Boolean));
};
