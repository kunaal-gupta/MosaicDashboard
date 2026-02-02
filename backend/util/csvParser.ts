import Papa from 'papaparse';

export const parseCSV = (csv: string): Record<string, any>[] => {
  const { data, errors } = Papa.parse<Record<string, any>>(csv, {
    header: true,
    skipEmptyLines: true
  });

  if (errors.length) {
    throw new Error('CSV parse error');
  }

  return data.filter(row =>
    Object.values(row).some(value => value !== null && value !== '')
  );
};
