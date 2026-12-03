/* Reads credit-card Excel files in a separate worker. SheetJS runs here and not in the page,
   so even a deliberately malformed file cannot touch the app's data, and a file that takes
   too long is simply stopped (see readSheetRows in extras.js). Only plain cell values go back. */
importScripts("vendor/xlsx.full.min.js");
onmessage = e => {
  try {
    const wb = XLSX.read(e.data, { type: "array", cellDates: false });
    let rows = [];
    wb.SheetNames.forEach(n => { rows = rows.concat(XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: "" })); });
    rows = rows.map(r => Array.isArray(r) ? r.map(v => (typeof v === "number" || typeof v === "string" || typeof v === "boolean") ? v : String(v == null ? "" : v)) : []);
    postMessage({ rows });
  } catch (err) {
    postMessage({ error: String((err && err.message) || err) });
  }
};
