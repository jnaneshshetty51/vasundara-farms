/**
 * Invoice PDF generation using jspdf + jspdf-autotable
 *
 * Usage (server-side / API route only):
 *   const pdfBuffer = await generateInvoicePDF(invoiceData);
 *   // Upload to R2, return signed URL
 */

export interface InvoiceLineItem {
  description: string;
  type: string;
  qty: number;
  unitPrice: number;
  taxAmount: number;
  total: number;
}

export interface InvoiceData {
  invoiceNo: string;
  confirmationNo: string;
  issueDate: string;
  resortName: string;
  resortAddress?: string;
  resortPhone?: string;
  resortEmail?: string;
  resortGST?: string;
  guestName: string;
  guestEmail?: string;
  guestPhone?: string;
  guestAddress?: string;
  checkInDate: string;
  checkOutDate: string;
  nights: number;
  roomType: string;
  roomNumber?: string;
  items: InvoiceLineItem[];
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  payments: { method: string; amount: number; paidAt: string }[];
  balanceDue: number;
  notes?: string;
}

export async function generateInvoicePDF(data: InvoiceData): Promise<Buffer> {
  // Dynamic import to avoid server-side issues
  const { jsPDF } = await import("jspdf");
  const { default: autoTable } = await import("jspdf-autotable");

  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 15;

  // ── Header ───────────────────────────────────────────────────────────────
  doc.setFillColor(79, 70, 229); // indigo-600
  doc.rect(0, 0, pageWidth, 40, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(22);
  doc.setFont("helvetica", "bold");
  doc.text("TAX INVOICE", margin, 18);

  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.text(data.resortName, margin, 26);
  if (data.resortAddress) doc.text(data.resortAddress, margin, 31);
  if (data.resortGST) doc.text(`GSTIN: ${data.resortGST}`, margin, 36);

  // Invoice details top-right
  doc.setFontSize(9);
  doc.text(`Invoice No: ${data.invoiceNo}`, pageWidth - margin, 18, { align: "right" });
  doc.text(`Date: ${data.issueDate}`, pageWidth - margin, 24, { align: "right" });
  doc.text(`Ref: ${data.confirmationNo}`, pageWidth - margin, 30, { align: "right" });

  // ── Guest info ────────────────────────────────────────────────────────────
  doc.setTextColor(30, 41, 59);
  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.text("Bill To", margin, 52);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(data.guestName, margin, 58);
  if (data.guestEmail) doc.text(data.guestEmail, margin, 63);
  if (data.guestPhone) doc.text(data.guestPhone, margin, 68);
  if (data.guestAddress) doc.text(data.guestAddress, margin, 73);

  // Stay info top-right
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text("Stay Details", pageWidth - margin - 60, 52);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(`Check-In: ${data.checkInDate}`, pageWidth - margin - 60, 58);
  doc.text(`Check-Out: ${data.checkOutDate}`, pageWidth - margin - 60, 63);
  doc.text(`Nights: ${data.nights}`, pageWidth - margin - 60, 68);
  doc.text(`Room: ${data.roomType}${data.roomNumber ? ` (${data.roomNumber})` : ""}`, pageWidth - margin - 60, 73);

  // ── Line items table ──────────────────────────────────────────────────────
  const tableRows = data.items.map((item) => [
    item.description,
    item.type.replace(/_/g, " "),
    item.qty.toString(),
    `₹${item.unitPrice.toFixed(2)}`,
    `₹${item.taxAmount.toFixed(2)}`,
    `₹${item.total.toFixed(2)}`,
  ]);

  autoTable(doc, {
    startY: 82,
    head: [["Description", "Type", "Qty", "Rate", "Tax", "Amount"]],
    body: tableRows,
    margin: { left: margin, right: margin },
    headStyles: {
      fillColor: [79, 70, 229],
      textColor: 255,
      fontSize: 8,
      fontStyle: "bold",
    },
    bodyStyles: { fontSize: 8, textColor: [30, 41, 59] },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      0: { cellWidth: 65 },
      1: { cellWidth: 30 },
      2: { cellWidth: 12, halign: "center" },
      3: { cellWidth: 22, halign: "right" },
      4: { cellWidth: 20, halign: "right" },
      5: { cellWidth: 22, halign: "right" },
    },
  });

  const finalY = (doc as any).lastAutoTable.finalY + 8;

  // ── Totals ────────────────────────────────────────────────────────────────
  const totalsX = pageWidth - margin - 70;

  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.text("Subtotal:", totalsX, finalY);
  doc.text(`₹${data.subtotal.toFixed(2)}`, pageWidth - margin, finalY, { align: "right" });

  doc.text("Taxes & Charges:", totalsX, finalY + 6);
  doc.text(`₹${data.taxAmount.toFixed(2)}`, pageWidth - margin, finalY + 6, { align: "right" });

  // Total line
  doc.setDrawColor(79, 70, 229);
  doc.line(totalsX, finalY + 9, pageWidth - margin, finalY + 9);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(79, 70, 229);
  doc.text("Total:", totalsX, finalY + 14);
  doc.text(`₹${data.totalAmount.toFixed(2)}`, pageWidth - margin, finalY + 14, { align: "right" });

  // Payments
  doc.setTextColor(30, 41, 59);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  let payY = finalY + 20;
  for (const p of data.payments) {
    doc.text(`Payment (${p.method.replace(/_/g, " ")}):`, totalsX, payY);
    doc.text(`-₹${p.amount.toFixed(2)}`, pageWidth - margin, payY, { align: "right" });
    payY += 6;
  }

  if (data.balanceDue > 0) {
    doc.setFont("helvetica", "bold");
    doc.setTextColor(239, 68, 68);
    doc.text("Balance Due:", totalsX, payY);
    doc.text(`₹${data.balanceDue.toFixed(2)}`, pageWidth - margin, payY, { align: "right" });
  } else {
    doc.setFont("helvetica", "bold");
    doc.setTextColor(16, 185, 129);
    doc.text("PAID IN FULL", totalsX, payY);
  }

  // ── Footer ────────────────────────────────────────────────────────────────
  doc.setTextColor(148, 163, 184);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  const footerY = doc.internal.pageSize.getHeight() - 12;
  doc.text(
    `${data.resortName} | ${data.resortPhone ?? ""} | ${data.resortEmail ?? ""}`,
    pageWidth / 2,
    footerY,
    { align: "center" }
  );
  doc.text("Thank you for choosing us. We hope to see you again soon!", pageWidth / 2, footerY + 5, {
    align: "center",
  });

  // Return as Node.js Buffer
  const arrayBuffer = doc.output("arraybuffer");
  return Buffer.from(arrayBuffer);
}
