import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

function formatPdfINR(amount) {
  const num = Math.round(Number(amount) || 0);
  return 'Rs. ' + new Intl.NumberFormat('en-IN').format(num);
}

function drawPageFrame(doc) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  doc.setDrawColor(45, 45, 50);
  doc.setLineWidth(0.45);
  doc.rect(10, 10, pageWidth - 20, pageHeight - 20);
  doc.setDrawColor(175, 175, 180);
  doc.setLineWidth(0.18);
  doc.rect(11.5, 11.5, pageWidth - 23, pageHeight - 23);
}

function drawLenderHeader(doc, lenderProfile, subtitle) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const titleText = (
    lenderProfile?.financeName && lenderProfile.financeName !== 'Bondly'
      ? lenderProfile.financeName
      : lenderProfile?.ownerName || 'BONDLY'
  ).toUpperCase();

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(20, 20, 24);
  doc.text(titleText, pageWidth / 2, 22, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(85, 85, 92);

  const addressLine = lenderProfile?.address || '';
  const contactParts = [];
  if (lenderProfile?.ownerName) contactParts.push(`Lender: ${lenderProfile.ownerName}`);
  if (lenderProfile?.phone) contactParts.push(`Ph: ${lenderProfile.phone}`);
  const contactLine = contactParts.join('  |  ');

  let ruleY = 28;
  if (addressLine && contactLine) {
    doc.text(addressLine, pageWidth / 2, 27.5, { align: 'center' });
    doc.text(contactLine, pageWidth / 2, 32, { align: 'center' });
    ruleY = 36;
  } else if (addressLine || contactLine) {
    doc.text(addressLine || contactLine, pageWidth / 2, 28, { align: 'center' });
    ruleY = 32;
  }

  doc.setDrawColor(210, 210, 215);
  doc.setLineWidth(0.3);
  doc.line(18, ruleY, pageWidth - 18, ruleY);

  // Clean shaded title banner
  const bannerY = ruleY + 4;
  doc.setFillColor(244, 244, 246);
  doc.setDrawColor(220, 220, 225);
  doc.setLineWidth(0.25);
  doc.roundedRect(18, bannerY, pageWidth - 36, 9.5, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(24, 24, 27);
  doc.text(subtitle, pageWidth / 2, bannerY + 6.3, { align: 'center' });

  return bannerY + 15;
}

function drawSignatureBoxes(doc, yPos, borrowerSign, lenderSign, borrowerName, lenderName) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const leftX = 20;
  const rightX = pageWidth - 82;
  const boxW = 62;
  const boxH = 22;

  doc.setDrawColor(195, 195, 200);
  doc.setFillColor(252, 252, 253);
  doc.setLineWidth(0.25);
  doc.roundedRect(leftX, yPos, boxW, boxH, 1.5, 1.5, 'FD');
  doc.roundedRect(rightX, yPos, boxW, boxH, 1.5, 1.5, 'FD');

  if (borrowerSign && borrowerSign.startsWith('data:image')) {
    try {
      doc.addImage(borrowerSign, 'PNG', leftX + 3, yPos + 1.5, boxW - 6, boxH - 3);
    } catch {
      // ignore invalid image
    }
  }

  if (lenderSign && lenderSign.startsWith('data:image')) {
    try {
      doc.addImage(lenderSign, 'PNG', rightX + 3, yPos + 1.5, boxW - 6, boxH - 3);
    } catch {
      // ignore invalid image
    }
  }

  doc.setDrawColor(140, 140, 145);
  doc.setLineWidth(0.25);
  doc.line(leftX + 4, yPos + boxH + 2.5, leftX + boxW - 4, yPos + boxH + 2.5);
  doc.line(rightX + 4, yPos + boxH + 2.5, rightX + boxW - 4, yPos + boxH + 2.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.8);
  doc.setTextColor(24, 24, 27);
  doc.text('Borrower Signature', leftX + boxW / 2, yPos + boxH + 7, { align: 'center' });
  doc.text('Lender / Authorized Sign', rightX + boxW / 2, yPos + boxH + 7, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(90, 90, 96);
  doc.text(`(${borrowerName || 'Borrower'})`, leftX + boxW / 2, yPos + boxH + 11.5, {
    align: 'center',
  });
  doc.text(`(${lenderName || 'Lender'})`, rightX + boxW / 2, yPos + boxH + 11.5, {
    align: 'center',
  });
}

export function generateBondPDF(borrower, lenderProfile) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  drawPageFrame(doc);
  const metaY = drawLenderHeader(doc, lenderProfile, 'PROMISSORY NOTE & LOAN BOND AGREEMENT');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(60, 60, 66);
  doc.text(`Bond Ref No: ${borrower.bondNo || '-'}`, 18, metaY);
  doc.text(`Issue Date: ${borrower.startDate || '-'}`, 192, metaY, { align: 'right' });

  const lenderDisplay = lenderProfile?.ownerName || lenderProfile?.financeName || 'Lender';
  const financeDisplay =
    lenderProfile?.financeName &&
    lenderProfile.financeName !== 'Bondly' &&
    lenderProfile.financeName !== lenderDisplay
      ? `${lenderDisplay} (${lenderProfile.financeName})`
      : lenderDisplay;

  autoTable(doc, {
    startY: metaY + 4,
    margin: { left: 18, right: 18 },
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 9.2,
      textColor: [30, 30, 34],
      lineColor: [222, 222, 226],
      lineWidth: 0.2,
      cellPadding: { top: 3.4, right: 4, bottom: 3.4, left: 4 },
    },
    headStyles: {
      fillColor: [39, 39, 42],
      textColor: 255,
      fontStyle: 'bold',
      fontSize: 9.2,
      cellPadding: { top: 3.5, right: 4, bottom: 3.5, left: 4 },
    },
    alternateRowStyles: {
      fillColor: [250, 250, 251],
    },
    columnStyles: {
      0: { fontStyle: 'bold', cellWidth: 62, textColor: [63, 63, 70] },
    },
    head: [['Bond & Loan Particulars', 'Details']],
    body: [
      ['Lender Name', financeDisplay],
      ['Borrower Full Name', borrower.name || '-'],
      ['Father / Husband Name', borrower.guardianName || '-'],
      ['Mobile Number', borrower.phone || '-'],
      ['Residential Address', borrower.address || '-'],
      ['ID Proof (Aadhaar / Voter ID)', borrower.idProof || 'Not Provided'],
      ['Principal Amount', formatPdfINR(borrower.principal)],
      [
        'Interest Rate & Basis',
        `${borrower.interestRate}% (${(borrower.interestType || 'monthly').toUpperCase()})`,
      ],
      ['Loan Start Date', borrower.startDate || '-'],
      ['Witness / Guarantor', borrower.witnessName || 'None'],
    ],
    didParseCell: (data) => {
      if (data.section === 'body' && data.row.index === 6 && data.column.index === 1) {
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.fontSize = 10;
      }
    },
  });

  const tableEndY = doc.lastAutoTable.finalY + 8;

  const declaration = `I, ${borrower.name || 'the undersigned'} (S/o, W/o ${
    borrower.guardianName || '-'
  }), residing at ${borrower.address || '-'}, hereby acknowledge receipt of the principal sum of ${formatPdfINR(
    borrower.principal
  )} in full from ${financeDisplay}. I agree to pay interest at ${borrower.interestRate}% per ${
    borrower.interestType || 'month'
  } regularly and repay the full principal and any accrued interest upon demand or mutual settlement.`;

  const splitText = doc.splitTextToSize(declaration, 166);
  const boxHeight = splitText.length * 4.8 + 13;

  doc.setFillColor(249, 249, 250);
  doc.setDrawColor(220, 220, 225);
  doc.setLineWidth(0.25);
  doc.roundedRect(18, tableEndY, 174, boxHeight, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.2);
  doc.setTextColor(24, 24, 27);
  doc.text('DECLARATION & TERMS', 22, tableEndY + 6.5);

  doc.setFont('times', 'normal');
  doc.setFontSize(9.8);
  doc.setTextColor(45, 45, 50);
  doc.text(splitText, 22, tableEndY + 12, { lineHeightFactor: 1.4 });

  const sigY = Math.max(tableEndY + boxHeight + 12, 214);
  drawSignatureBoxes(
    doc,
    sigY,
    borrower.borrowerSignBase64,
    lenderProfile?.signatureBase64,
    borrower.name,
    lenderDisplay
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(130, 130, 136);
  doc.text(
    `Generated digitally on ${new Date().toLocaleDateString('en-IN')} • Bondly`,
    105,
    281,
    { align: 'center' }
  );

  doc.save(`Bond_${borrower.bondNo || borrower.name}.pdf`);
}

export function generateSettlementPayslipPDF(borrower, metrics, settlement, lenderProfile) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  drawPageFrame(doc);
  const metaY = drawLenderHeader(doc, lenderProfile, 'LOAN SETTLEMENT & NO-DUE RECEIPT');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(60, 60, 66);
  doc.text(`Bond Ref No: ${borrower.bondNo || '-'}`, 18, metaY);
  doc.text(`Paid Date: ${settlement.settlementDate}`, 160, metaY, { align: 'right' });

  // Crisp PAID stamp badge
  doc.setFillColor(236, 253, 245);
  doc.setDrawColor(16, 185, 129);
  doc.setLineWidth(0.35);
  doc.roundedRect(166, metaY - 4.5, 26, 6.5, 1.2, 1.2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(4, 120, 87);
  doc.text('PAID IN FULL', 179, metaY, { align: 'center' });

  const lenderDisplay = lenderProfile?.ownerName || lenderProfile?.financeName || 'Sellan';

  autoTable(doc, {
    startY: metaY + 5,
    margin: { left: 18, right: 18 },
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 9.2,
      textColor: [30, 30, 34],
      lineColor: [222, 222, 226],
      lineWidth: 0.2,
      cellPadding: { top: 3.1, right: 4, bottom: 3.1, left: 4 },
    },
    headStyles: {
      fillColor: [39, 39, 42],
      textColor: 255,
      fontStyle: 'bold',
      fontSize: 9.2,
      cellPadding: { top: 3.4, right: 4, bottom: 3.4, left: 4 },
    },
    alternateRowStyles: {
      fillColor: [250, 250, 251],
    },
    columnStyles: {
      0: { fontStyle: 'bold', cellWidth: 66, textColor: [63, 63, 70] },
    },
    head: [['Settlement & Payment Summary', 'Amount / Details']],
    body: [
      ['Payment Status', 'PAID IN FULL (ACCOUNT CLOSED)'],
      ['Lender Name', lenderDisplay],
      ['Borrower Name', `${borrower.name} (${borrower.phone || '-'})`],
      ['Address', borrower.address || '-'],
      ['Loan Start Date', borrower.startDate || '-'],
      ['Total Duration', `${metrics.durationText} (${metrics.daysElapsed} Days)`],
      ['Original Principal', formatPdfINR(metrics.principal)],
      ['Total Accrued Interest', formatPdfINR(metrics.totalAccrued)],
      ['Interest Already Paid', formatPdfINR(metrics.totalInterestPaid)],
      ['Pending Interest Settled', formatPdfINR(metrics.pendingInterest)],
      ['Discount / Adjustment', formatPdfINR(settlement.discount || 0)],
      ['TOTAL AMOUNT PAID', formatPdfINR(settlement.finalPayable)],
    ],
    didParseCell: (data) => {
      if (data.section === 'body' && data.row.index === 0 && data.column.index === 1) {
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.textColor = [4, 120, 87];
      }
      if (data.section === 'body' && data.row.index === 11) {
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.fillColor = [244, 244, 246];
        data.cell.styles.fontSize = 10;
      }
    },
  });

  const tableEndY = doc.lastAutoTable.finalY + 8;

  const note = `This is to certify that ${borrower.name} has PAID the full settlement amount of ${formatPdfINR(
    settlement.finalPayable
  )} on ${settlement.settlementDate} towards Bond Ref ${
    borrower.bondNo || '-'
  } to ${lenderDisplay}. All principal and interest dues are PAID IN FULL and this loan account stands permanently closed with zero balance due.`;

  const splitNote = doc.splitTextToSize(note, 166);
  const boxHeight = splitNote.length * 4.8 + 13;

  doc.setFillColor(249, 249, 250);
  doc.setDrawColor(220, 220, 225);
  doc.setLineWidth(0.25);
  doc.roundedRect(18, tableEndY, 174, boxHeight, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.2);
  doc.setTextColor(24, 24, 27);
  doc.text('NO-DUE CONFIRMATION', 22, tableEndY + 6.5);

  doc.setFont('times', 'normal');
  doc.setFontSize(9.8);
  doc.setTextColor(45, 45, 50);
  doc.text(splitNote, 22, tableEndY + 12, { lineHeightFactor: 1.4 });

  const sigY = Math.max(tableEndY + boxHeight + 12, 218);
  drawSignatureBoxes(
    doc,
    sigY,
    borrower.borrowerSignBase64,
    lenderProfile?.signatureBase64,
    borrower.name,
    lenderDisplay
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(130, 130, 136);
  doc.text(
    `Official Digital Settlement Payslip • ${lenderDisplay}`,
    105,
    281,
    { align: 'center' }
  );

  doc.save(`NoDue_Payslip_${borrower.bondNo || borrower.name}.pdf`);
}

export function generateInterestReceiptPDF(borrower, payment, metrics, lenderProfile) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  drawPageFrame(doc);
  const metaY = drawLenderHeader(doc, lenderProfile, 'MONTHLY INTEREST PAYMENT RECEIPT');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(60, 60, 66);
  doc.text(`Bond Ref No: ${borrower.bondNo || '-'}`, 18, metaY);
  doc.text(`Payment Date: ${payment.date || '-'}`, 192, metaY, { align: 'right' });

  const lenderDisplay = lenderProfile?.ownerName || lenderProfile?.financeName || 'Sellan';

  autoTable(doc, {
    startY: metaY + 4,
    margin: { left: 18, right: 18 },
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 9.2,
      textColor: [30, 30, 34],
      lineColor: [222, 222, 226],
      lineWidth: 0.2,
      cellPadding: { top: 3.4, right: 4, bottom: 3.4, left: 4 },
    },
    headStyles: {
      fillColor: [39, 39, 42],
      textColor: 255,
      fontStyle: 'bold',
      fontSize: 9.2,
      cellPadding: { top: 3.5, right: 4, bottom: 3.5, left: 4 },
    },
    alternateRowStyles: {
      fillColor: [250, 250, 251],
    },
    columnStyles: {
      0: { fontStyle: 'bold', cellWidth: 66, textColor: [63, 63, 70] },
    },
    head: [['Monthly Interest Receipt Details', 'Amount / Particulars']],
    body: [
      ['Lender Name', lenderDisplay],
      ['Borrower Name', `${borrower.name} (${borrower.phone || '-'})`],
      ['Payment Note / Period', payment.note || 'Monthly Interest'],
      ['Active Principal (Unchanged)', formatPdfINR(metrics.principal)],
      ['Interest Rate & Basis', `${borrower.interestRate}% (${(borrower.interestType || 'monthly').toUpperCase()})`],
      ['INTEREST AMOUNT PAID NOW', formatPdfINR(payment.amount)],
      ['Total Interest Paid to Date', formatPdfINR(metrics.totalInterestPaid)],
      ['Remaining Pending Interest', formatPdfINR(metrics.pendingInterest)],
    ],
    didParseCell: (data) => {
      if (data.section === 'body' && data.row.index === 5) {
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.fillColor = [244, 244, 246];
        data.cell.styles.fontSize = 10;
      }
    },
  });

  const tableEndY = doc.lastAutoTable.finalY + 8;

  const note = `Received with thanks a sum of ${formatPdfINR(
    payment.amount
  )} from ${borrower.name} on ${payment.date} towards ${
    payment.note || 'monthly interest'
  } for Bond Ref ${borrower.bondNo || '-'}. The principal amount of ${formatPdfINR(
    metrics.principal
  )} remains active.`;

  const splitNote = doc.splitTextToSize(note, 166);
  const boxHeight = splitNote.length * 4.8 + 13;

  doc.setFillColor(249, 249, 250);
  doc.setDrawColor(220, 220, 225);
  doc.setLineWidth(0.25);
  doc.roundedRect(18, tableEndY, 174, boxHeight, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.2);
  doc.setTextColor(24, 24, 27);
  doc.text('PAYMENT ACKNOWLEDGEMENT', 22, tableEndY + 6.5);

  doc.setFont('times', 'normal');
  doc.setFontSize(9.8);
  doc.setTextColor(45, 45, 50);
  doc.text(splitNote, 22, tableEndY + 12, { lineHeightFactor: 1.4 });

  const sigY = Math.max(tableEndY + boxHeight + 12, 214);
  drawSignatureBoxes(
    doc,
    sigY,
    borrower.borrowerSignBase64,
    lenderProfile?.signatureBase64,
    borrower.name,
    lenderDisplay
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(130, 130, 136);
  doc.text(
    `Monthly Interest Receipt • ${lenderDisplay}`,
    105,
    281,
    { align: 'center' }
  );

  doc.save(`Interest_Receipt_${borrower.bondNo || borrower.name}_${payment.date}.pdf`);
}

export function shareOnWhatsApp(phone, message) {
  const cleanPhone = (phone || '').replace(/\D/g, '');
  const prefix = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
  const url = prefix
    ? `https://wa.me/${prefix}?text=${encodeURIComponent(message)}`
    : `https://wa.me/?text=${encodeURIComponent(message)}`;
  window.open(url, '_blank', 'noopener,noreferrer');
}
