import React from "react";
import {
  Document,
  Page,
  StyleSheet,
  Text,
  View,
  renderToBuffer,
} from "@react-pdf/renderer";

const pdfStyles = StyleSheet.create({
  page: { padding: 28, fontSize: 9, fontFamily: "Helvetica", color: "#18181b" },
  title: { fontSize: 14, fontWeight: "bold", marginBottom: 4 },
  subtitle: { fontSize: 9, color: "#52525b", marginBottom: 14 },
  tableHeader: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#d4d4d8",
    backgroundColor: "#f4f4f5",
    paddingVertical: 5,
    paddingHorizontal: 4,
    fontWeight: "bold",
  },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 0.5,
    borderBottomColor: "#e4e4e7",
    paddingVertical: 4,
    paddingHorizontal: 4,
  },
  cell: { flex: 1, paddingRight: 4 },
  footer: { marginTop: 14, fontSize: 8, color: "#71717a" },
});

function formatRp(n: number) {
  return `Rp ${new Intl.NumberFormat("id-ID").format(n)}`;
}

export async function renderReportPdfBuffer(params: {
  tenantName: string;
  outletName: string;
  title: string;
  headers: string[];
  rows: Array<Array<string | number>>;
}) {
  const { tenantName, outletName, title, headers, rows } = params;

  const pdfDoc = (
    <Document>
      <Page size="A4" style={pdfStyles.page}>
        <Text style={pdfStyles.title}>
          {tenantName} — {outletName}
        </Text>
        <Text style={pdfStyles.subtitle}>{title}</Text>

        <View style={pdfStyles.tableHeader}>
          {headers.map((h, i) => (
            <Text key={i} style={pdfStyles.cell}>
              {h}
            </Text>
          ))}
        </View>

        {rows.length === 0 ? (
          <View style={pdfStyles.tableRow}>
            <Text style={pdfStyles.cell}>Tidak ada data pada periode ini.</Text>
          </View>
        ) : (
          rows.map((r, rIdx) => (
            <View key={rIdx} style={pdfStyles.tableRow}>
              {r.map((val, cIdx) => {
                const formatted =
                  typeof val === "number" &&
                  (headers[cIdx]?.includes("Omzet") ||
                    headers[cIdx]?.includes("HPP") ||
                    headers[cIdx]?.includes("Laba") ||
                    headers[cIdx]?.includes("Total") ||
                    headers[cIdx]?.includes("Nilai"))
                    ? formatRp(val)
                    : String(val);
                return (
                  <Text key={cIdx} style={pdfStyles.cell}>
                    {formatted}
                  </Text>
                );
              })}
            </View>
          ))
        )}

        <Text style={pdfStyles.footer}>
          Dicetak melalui KasirKu ERP pada {new Date().toLocaleString("id-ID")}
        </Text>
      </Page>
    </Document>
  );

  return renderToBuffer(pdfDoc);
}
