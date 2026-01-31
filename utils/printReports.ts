// Print report utility

export const printReport = (title: string, content: string) => {
  const printWindow = window.open('', '_blank');
  if (!printWindow) return;

  const printContent = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <title>${title}</title>
      <style>
        @media print {
          body { margin: 0; padding: 20px; }
        }
        body { font-family: Arial, sans-serif; }
        h1 { text-align: center; }
      </style>
    </head>
    <body>
      <h1>${title}</h1>
      ${content}
      <script>
        window.onload = () => {
          window.print();
          window.close();
        };
      </script>
    </body>
    </html>
  `;

  printWindow.document.write(printContent);
  printWindow.document.close();
};

// Kitchen Receipt Types
interface KitchenReceiptItem {
  name: string;
  quantity: number;
  notes?: string;
}

interface KitchenReceiptData {
  orderNumber: string;
  orderType: 'DineIn' | 'Takeaway' | 'Delivery';
  tableNumber?: string;
  hallName?: string;
  customerName?: string;
  customerPhone?: string;
  items: KitchenReceiptItem[];
  createdAt: Date;
  isUpdate?: boolean;
  originalOrderNumber?: string;
  version?: number;  // ✅ VERSION SUPPORT
}

export const printKitchenReceipt = (data: KitchenReceiptData) => {
  const formatTime = (date: Date): string => {
    return new Intl.DateTimeFormat('ar-EG', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(date);
  };

  const formatDate = (date: Date): string => {
    return new Intl.DateTimeFormat('ar-EG', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
  };

  const receipt = `
<!DOCTYPE html>
<html dir="rtl">
<head>
  <meta charset="UTF-8">
  <title>Kitchen Receipt - ${data.orderNumber}</title>
  <style>
    @page { size: 80mm auto; margin: 0; }
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: 'Courier New', monospace;
      width: 80mm;
      padding: 5mm;
      font-size: 13px;
      line-height: 1.4;
      background: white;
      color: #000;
      font-weight: bold;
    }
    .center { text-align: center; }
    
    /* Update Banner - Arabic Only, Bold Black */
    .update-banner {
      background: white;
      color: #000;
      padding: 10px;
      text-align: center;
      font-weight: bold;
      border: 3px dashed #000;
      margin-bottom: 8px;
    }
    .update-banner .title {
      font-size: 17px;
      margin-bottom: 5px;
      font-weight: bold;
    }
    .update-banner .version {
      font-size: 20px;
      margin: 8px 0;
      font-weight: bold;
      background: #f0f0f0;
      padding: 5px;
      border: 2px solid #000;
    }
    .update-banner .original {
      font-size: 12px;
      margin-top: 5px;
      font-weight: bold;
      background: #e0e0e0;
      padding: 5px;
      border: 1px solid #000;
    }
    
    .header {
      text-align: center;
      border-bottom: 1px dashed #000;
      padding-bottom: 5px;
      margin-bottom: 8px;
    }
    .header h1 {
      font-size: 17px;
      font-weight: bold;
      margin-bottom: 3px;
    }
    .order-number {
      text-align: center;
      font-size: 15px;
      font-weight: bold;
      margin: 8px 0;
    }
    .info-line {
      display: flex;
      justify-content: space-between;
      padding: 2px 0;
      font-size: 12px;
      font-weight: bold;
    }
    .info-section {
      border-bottom: 1px dashed #000;
      padding-bottom: 5px;
      margin-bottom: 8px;
    }
    .items {
      margin: 8px 0;
      border-bottom: 1px dashed #000;
      padding-bottom: 5px;
    }
    .item { 
      padding: 3px 0;
      font-weight: bold;
    }
    .item-header {
      display: flex;
      justify-content: space-between;
      font-weight: bold;
    }
    .item-name { 
      font-size: 14px;
      font-weight: bold;
    }
    .item-qty {
      font-size: 14px;
      font-weight: bold;
    }
    .item-notes {
      font-size: 12px;
      margin-top: 2px;
      padding-right: 10px;
      font-weight: bold;
    }
    .footer {
      text-align: center;
      font-size: 11px;
      margin-top: 8px;
      font-weight: bold;
    }
    @media print {
      body { width: 80mm; }
    }
  </style>
</head>
<body>
  ${data.isUpdate
      ? `
    <div class="update-banner">
      <div class="title">⚠️ تحديث طلب مطبخ ⚠️</div>
      <div class="version">النسخة ${data.version || 2}</div>
      <div class="original">📋 مرجع الطلب: ${data.originalOrderNumber}</div>
    </div>
  `
      : ''
    }
  
  <div class="header">
    <h1>|| طلب مطبخ ||</h1>
  </div>
  
  <div class="order-number">${data.orderNumber}</div>
  
  <div class="info-section">
    ${data.orderType === 'DineIn' && data.tableNumber
      ? `<div class="info-line"><span>الطاولة:</span> <span>${data.tableNumber}</span></div>`
      : ''
    }
    ${data.orderType === 'DineIn' && data.hallName
      ? `<div class="info-line"><span>الصالة:</span> <span>${data.hallName}</span></div>`
      : ''
    }
    ${data.orderType === 'Delivery' && data.customerName
      ? `<div class="info-line"><span>العميل:</span> <span>${data.customerName}</span></div>`
      : ''
    }
    ${data.orderType === 'Delivery' && data.customerPhone
      ? `<div class="info-line"><span>الهاتف:</span> <span>${data.customerPhone}</span></div>`
      : ''
    }
    ${data.orderType === 'Takeaway'
      ? `<div class="info-line"><span>النوع:</span> <span>سفري</span></div>`
      : ''
    }
    <div class="info-line"><span>التاريخ:</span> <span>${formatDate(data.createdAt)}</span></div>
    <div class="info-line"><span>الوقت:</span> <span>${formatTime(data.createdAt)}</span></div>
  </div>
  
  <div class="items">
    ${data.items
      .map(
        (item) => `
      <div class="item">
        <div class="item-header">
          <span class="item-name">${item.name}</span>
          <span class="item-qty">x ${item.quantity}</span>
        </div>
        ${item.notes ? `<div class="item-notes">📝 ملاحظة: ${item.notes}</div>` : ''}
      </div>
    `
      )
      .join('')}
  </div>
  
  <div class="footer">
    ${data.isUpdate
      ? `⚠️ تحديث طلب - النسخة ${data.version || 2} - تحقق من التغييرات`
      : new Date().toLocaleString('ar-EG', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      })
    }
  </div>
</body>
</html>
`;

  const printWindow = window.open('', '_blank', 'width=800,height=600');
  if (printWindow) {
    printWindow.document.write(receipt);
    printWindow.document.close();
    printWindow.onload = () => {
      setTimeout(() => {
        printWindow.print();
        printWindow.close();
      }, 250);
    };
  }
};

// Export to CSV
export const exportToCSV = (filename: string, data: any[], headers: string[]) => {
  const csvContent = [
    headers.join(','),
    ...data.map(row =>
      headers.map(header => {
        const value = row[header];
        // Escape quotes and wrap in quotes if contains comma
        if (typeof value === 'string' && (value.includes(',') || value.includes('"'))) {
          return `"${value.replace(/"/g, '""')}"`;
        }
        return value ?? '';
      }).join(',')
    )
  ].join('\n');

  const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  link.setAttribute('href', url);
  link.setAttribute('download', `${filename}_${new Date().toISOString().split('T')[0]}.csv`);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};
