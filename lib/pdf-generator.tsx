"use client"

import jsPDF from "jspdf"

interface RepReport {
  name: string
  username: string
  target: number
  deducted: number
  remaining: number
  status: string
}

export async function generateMonthlyReport(reps: RepReport[], year: number, logoUrl?: string): Promise<void> {
  if (typeof document === "undefined") {
    throw new Error("PDF generation not available in server environment")
  }
  
  // Create an iframe to isolate from main document styles (avoids oklch parsing issues)
  const iframe = document.createElement("iframe")
  iframe.style.cssText = "position: fixed; left: -9999px; top: 0; width: 850px; height: 1200px; border: none;"
  document.body.appendChild(iframe)

  const iframeDoc = iframe.contentDocument || iframe.contentWindow?.document
  if (!iframeDoc) {
    document.body.removeChild(iframe)
    throw new Error("Could not access iframe document")
  }

  const today = new Date().toLocaleDateString("ar-SA", {
    year: "numeric",
    month: "long",
    day: "numeric",
  })

  const totalTarget = reps.reduce((sum, r) => sum + r.target, 0)
  const totalDeducted = reps.reduce((sum, r) => sum + r.deducted, 0)
  const totalRemaining = reps.reduce((sum, r) => sum + r.remaining, 0)
  const activeCount = reps.filter((r) => r.status === "Active" || r.status === "نشط").length

  // Build table rows with explicit hex colors only
  const tableRows = reps
    .map((rep, index) => {
      const isNegative = rep.remaining < 0
      const isActive = rep.status === "Active" || rep.status === "نشط"
      const statusArabic = isActive ? "نشط" : "معطل"
      const rowBg = index % 2 === 0 ? "#ffffff" : "#f8f9fa"

      return `
      <tr style="background-color: ${rowBg};">
        <td style="padding: 12px 16px; border-bottom: 1px solid #e5e7eb; text-align: right; font-size: 14px; color: #111827;">${rep.name}</td>
        <td style="padding: 12px 16px; border-bottom: 1px solid #e5e7eb; text-align: center; font-size: 14px; direction: ltr; color: #111827;">$${rep.target.toLocaleString("en-US", { minimumFractionDigits: 2 })}</td>
        <td style="padding: 12px 16px; border-bottom: 1px solid #e5e7eb; text-align: center; font-size: 14px; direction: ltr; color: #111827;">$${rep.deducted.toLocaleString("en-US", { minimumFractionDigits: 2 })}</td>
        <td style="padding: 12px 16px; border-bottom: 1px solid #e5e7eb; text-align: center; font-size: 14px; direction: ltr; color: ${isNegative ? "#dc2626" : "#111827"};">$${rep.remaining.toLocaleString("en-US", { minimumFractionDigits: 2 })}</td>
        <td style="padding: 12px 16px; border-bottom: 1px solid #e5e7eb; text-align: center;">
          <span style="
            display: inline-block;
            padding: 4px 12px;
            border-radius: 9999px;
            font-size: 12px;
            font-weight: 600;
            background-color: ${isActive ? "#dcfce7" : "#fee2e2"};
            color: ${isActive ? "#166534" : "#dc2626"};
          ">${statusArabic}</span>
        </td>
      </tr>
    `
    })
    .join("")

  // Write complete HTML to iframe with no external CSS
  iframeDoc.open()
  iframeDoc.write(`
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { 
          background-color: #ffffff; 
          font-family: 'Segoe UI', Tahoma, Arial, sans-serif;
          color: #111827;
        }
      </style>
    </head>
    <body>
      <div id="report" style="
        width: 794px;
        background-color: #ffffff;
        direction: rtl;
        padding: 40px;
        color: #111827;
      ">
        <div style="text-align: center; margin-bottom: 30px;">
          ${logoUrl ? `<img src="${logoUrl}" alt="Logo" style="width: 100px; height: auto; margin-bottom: 10px;" crossorigin="anonymous" />` : ""}
          <h1 style="margin: 0; font-size: 24px; color: #006666; font-weight: bold;">تريـــاق جديد</h1>
          <p style="margin: 5px 0 0 0; font-size: 12px; color: #6b7280;">مستلزمات طبية وصيدلانية</p>
        </div>
        
        <div style="text-align: center; margin-bottom: 25px;">
          <h2 style="margin: 0; font-size: 18px; color: #374151;">التقرير الشهري للمبيعات - ${year}</h2>
          <p style="margin: 8px 0 0 0; font-size: 12px; color: #9ca3af;">تاريخ الإصدار: ${today}</p>
        </div>
        
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 25px; border: 1px solid #e5e7eb;">
          <thead>
            <tr style="background-color: #006666;">
              <th style="padding: 14px 16px; text-align: right; color: #ffffff; font-weight: 600; font-size: 14px;">اسم المندوب</th>
              <th style="padding: 14px 16px; text-align: center; color: #ffffff; font-weight: 600; font-size: 14px;">التارقت</th>
              <th style="padding: 14px 16px; text-align: center; color: #ffffff; font-weight: 600; font-size: 14px;">المحسوم</th>
              <th style="padding: 14px 16px; text-align: center; color: #ffffff; font-weight: 600; font-size: 14px;">المتبقي</th>
              <th style="padding: 14px 16px; text-align: center; color: #ffffff; font-weight: 600; font-size: 14px;">الحالة</th>
            </tr>
          </thead>
          <tbody>
            ${tableRows}
          </tbody>
        </table>
        
        <div style="background-color: #f8f9fa; padding: 20px; border-radius: 8px; border: 1px solid #e5e7eb;">
          <h3 style="margin: 0 0 15px 0; font-size: 16px; color: #374151; border-bottom: 2px solid #006666; padding-bottom: 8px; display: inline-block;">ملخص التقرير</h3>
          <div style="display: flex; flex-wrap: wrap; gap: 12px;">
            <div style="font-size: 13px; color: #4b5563; width: 48%;">
              <span style="color: #9ca3af;">إجمالي المندوبين:</span> ${reps.length}
            </div>
            <div style="font-size: 13px; color: #4b5563; width: 48%;">
              <span style="color: #9ca3af;">نشط:</span> ${activeCount} | <span style="color: #9ca3af;">معطل:</span> ${reps.length - activeCount}
            </div>
            <div style="font-size: 13px; color: #4b5563; width: 48%; direction: ltr; text-align: right;">
              <span style="color: #9ca3af; direction: rtl;">إجمالي التارقت:</span> $${totalTarget.toLocaleString("en-US", { minimumFractionDigits: 2 })}
            </div>
            <div style="font-size: 13px; color: #4b5563; width: 48%; direction: ltr; text-align: right;">
              <span style="color: #9ca3af; direction: rtl;">إجمالي المحسوم:</span> $${totalDeducted.toLocaleString("en-US", { minimumFractionDigits: 2 })}
            </div>
            <div style="font-size: 13px; width: 48%; direction: ltr; text-align: right; color: ${totalRemaining < 0 ? "#dc2626" : "#4b5563"};">
              <span style="color: #9ca3af; direction: rtl;">إجمالي المتبقي:</span> $${totalRemaining.toLocaleString("en-US", { minimumFractionDigits: 2 })}
            </div>
          </div>
        </div>
        
        <div style="text-align: center; margin-top: 30px; padding-top: 20px; border-top: 1px solid #e5e7eb;">
          <p style="margin: 0; font-size: 10px; color: #9ca3af;">تم إنشاء هذا التقرير بواسطة نظام إدارة المبيعات - تريـاق جديد</p>
        </div>
      </div>
    </body>
    </html>
  `)
  iframeDoc.close()

  // Wait for content and images to load
  await new Promise((resolve) => setTimeout(resolve, 800))

  try {
    const reportElement = iframeDoc.getElementById("report")
    if (!reportElement) {
      throw new Error("Report element not found")
    }

    // Use html2canvas with iframe's window to avoid main document styles
    const html2canvas = (await import("html2canvas")).default
    const canvas = await html2canvas(reportElement, {
      scale: 2,
      useCORS: true,
      allowTaint: true,
      backgroundColor: "#ffffff",
      logging: false,
      // @ts-ignore - use iframe window
      windowWidth: 850,
      windowHeight: 1200,
    })

    const imgData = canvas.toDataURL("image/png")
    const pdf = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4",
    })

    const pdfWidth = pdf.internal.pageSize.getWidth()
    const pdfHeight = pdf.internal.pageSize.getHeight()
    const imgWidth = canvas.width
    const imgHeight = canvas.height
    const ratio = Math.min(pdfWidth / imgWidth, pdfHeight / imgHeight)
    const imgX = (pdfWidth - imgWidth * ratio) / 2
    const imgY = 0

    pdf.addImage(imgData, "PNG", imgX, imgY, imgWidth * ratio, imgHeight * ratio)
    pdf.save(`triaq-jadid-report-${year}.pdf`)
  } finally {
    if (typeof document !== "undefined" && document.body.contains(iframe)) {
      document.body.removeChild(iframe)
    }
  }
}
