// Include today and the preceding six calendar days.
export const REPORT_DAYS = 7;

// Linked server used for every ERP read. Keep it configurable so the app can be
// pointed at its own linked server (own credentials) instead of the shared one.
// Only A-Z, a-z, 0-9 and _ survive, so the name is safe to interpolate in [..].
export const RDS_LINK = String(process.env.RDS_LINKED_SERVER || 'RDS').replace(/[^A-Za-z0-9_]/g, '') || 'RDS';

// Escape data values at both SQL literal layers used by OPENQUERY.
export const sqlLiteral = (value) => `'${String(value).replaceAll("'", "''")}'`;
export const openQueryLiteral = (value) => sqlLiteral(value).replaceAll("'", "''");

export function moScope(mos) {
  return {
    local: mos.map(sqlLiteral).join(','),
    remote: mos.map(openQueryLiteral).join(','),
  };
}
