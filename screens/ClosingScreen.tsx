import React, { useState, useEffect } from 'react';
import { shifts as shiftsApi } from '../utils/api';

interface Shift {
  id: number;
  user_id: number;
  cashier_name: string;
  opened_at: string;
  closed_at?: string;
  opening_cash: number;
  closing_cash?: number;
  expected_cash?: number;
  cash_difference?: number;
  total_sales: number;
  total_cash: number;
  total_visa: number;
  total_delivery: number;
  total_expenses: number;
  total_orders: number;
  status: 'open' | 'closed';
  notes?: string;
}

interface ShiftSummary {
  shift: Shift;
  orders: {
    total_orders: number;
    total_sales: number;
    total_cash: number;
    total_visa: number;
    total_delivery: number;
  };
  expenses: {
    total_expenses: number;
  };
}

const ClosingScreen: React.FC = () => {
  const [currentShift, setCurrentShift] = useState<Shift | null>(null);
  const [shiftSummary, setShiftSummary] = useState<ShiftSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<'current' | 'history'>('current');

  // Open Shift State
  const [openingCash, setOpeningCash] = useState('0');
  const [openNotes, setOpenNotes] = useState('');

  // Close Shift State
  const [closingCash, setClosingCash] = useState('0');
  const [closeNotes, setCloseNotes] = useState('');

  // History
  const [shiftsHistory, setShiftsHistory] = useState<Shift[]>([]);

  useEffect(() => {
    fetchCurrentShift();
    fetchShiftsHistory();
  }, []);

  useEffect(() => {
    if (currentShift && currentShift.status === 'open') {
      fetchShiftSummary(currentShift.id);
      // Auto-refresh every 30 seconds
      const interval = setInterval(() => {
        fetchShiftSummary(currentShift.id);
      }, 30000);
      return () => clearInterval(interval);
    }
  }, [currentShift]);

  const fetchCurrentShift = async () => {
    try {
      setLoading(true);
      const response = await shiftsApi.getCurrentShift();
      if (response.data.success) {
        setCurrentShift(response.data.data);
      }
    } catch (error) {
      console.error('Fetch current shift error:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchShiftSummary = async (shiftId: number) => {
    try {
      const response = await shiftsApi.getShiftSummary(shiftId);
      if (response.data.success) {
        setShiftSummary(response.data.data);
      }
    } catch (error) {
      console.error('Fetch shift summary error:', error);
    }
  };

  const fetchShiftsHistory = async () => {
    try {
      const response = await shiftsApi.getAllShifts();
      if (response.data.success) {
        setShiftsHistory(response.data.data);
      }
    } catch (error) {
      console.error('Fetch shifts history error:', error);
    }
  };

  const handleOpenShift = async () => {
    if (!openingCash || parseFloat(openingCash) < 0) {
      alert('يرجى إدخال قيمة صحيحة للنقدية الافتتاحية');
      return;
    }

    try {
      const response = await shiftsApi.openShift({
        opening_cash: parseFloat(openingCash),
        notes: openNotes,
      });

      if (response.data.success) {
        alert('✅ تم فتح الوردية بنجاح');
        setCurrentShift(response.data.data);
        setOpeningCash('0');
        setOpenNotes('');
        fetchShiftsHistory();
      }
    } catch (error: any) {
      console.error('Open shift error:', error);
      alert(error.response?.data?.error || 'فشل في فتح الوردية');
    }
  };

  const handleCloseShift = async () => {
    if (!currentShift) return;

    if (!closingCash || parseFloat(closingCash) < 0) {
      alert('يرجى إدخال قيمة النقدية الفعلية في الدرج');
      return;
    }

    if (!window.confirm('هل أنت متأكد من إغلاق الوردية؟ لا يمكن التراجع عن هذا الإجراء.')) {
      return;
    }

    try {
      const response = await shiftsApi.closeShift(currentShift.id, {
        closing_cash: parseFloat(closingCash),
        notes: closeNotes,
      });

      if (response.data.success) {
        alert('✅ تم إغلاق الوردية بنجاح');
        setCurrentShift(null);
        setShiftSummary(null);
        setClosingCash('0');
        setCloseNotes('');
        fetchShiftsHistory();
      }
    } catch (error) {
      console.error('Close shift error:', error);
      alert('فشل في إغلاق الوردية');
    }
  };

  const handlePrintReport = () => {
    if (!currentShift || !shiftSummary) return;

    const printWindow = window.open('', '', 'width=800,height=600');
    if (!printWindow) return;

    const shift = shiftSummary.shift;
    const orders = shiftSummary.orders;
    const expenses = shiftSummary.expenses;

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <title>تقرير الوردية - ${shift.id}</title>
        <style>
          body { font-family: Arial, sans-serif; direction: rtl; padding: 20px; }
          .header { text-align: center; border-bottom: 2px solid #000; padding-bottom: 10px; margin-bottom: 20px; }
          .section { margin: 20px 0; }
          .section h3 { background: #f0f0f0; padding: 10px; margin: 10px 0; }
          .row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #ddd; }
          .total { font-weight: bold; font-size: 1.2em; background: #ffeb3b; padding: 10px; margin-top: 10px; }
          .footer { margin-top: 30px; text-align: center; font-size: 0.9em; color: #666; }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>📋 تقرير إغلاق الوردية (Z-Report)</h1>
          <p>الوردية رقم: ${shift.id}</p>
          <p>الكاشير: ${shift.cashier_name}</p>
          <p>التاريخ: ${new Date(shift.opened_at).toLocaleString('ar-EG')}</p>
        </div>

        <div class="section">
          <h3>💰 النقدية</h3>
          <div class="row"><span>النقدية الافتتاحية:</span><span>${parseFloat(shift.opening_cash).toFixed(2)} ج.م</span></div>
          <div class="row"><span>إجمالي المبيعات النقدية:</span><span>${parseFloat(orders.total_cash || 0).toFixed(2)} ج.م</span></div>
          <div class="row"><span>إجمالي المصروفات:</span><span>${parseFloat(expenses.total_expenses || 0).toFixed(2)} ج.م</span></div>
          <div class="total">النقدية المتوقعة: ${(parseFloat(shift.opening_cash) + parseFloat(orders.total_cash || 0) - parseFloat(expenses.total_expenses || 0)).toFixed(2)} ج.م</div>
        </div>

        <div class="section">
          <h3>📊 ملخص المبيعات</h3>
          <div class="row"><span>عدد الطلبات:</span><span>${orders.total_orders || 0}</span></div>
          <div class="row"><span>إجمالي المبيعات:</span><span>${parseFloat(orders.total_sales || 0).toFixed(2)} ج.م</span></div>
          <div class="row"><span>مبيعات نقدية:</span><span>${parseFloat(orders.total_cash || 0).toFixed(2)} ج.م</span></div>
          <div class="row"><span>مبيعات فيزا:</span><span>${parseFloat(orders.total_visa || 0).toFixed(2)} ج.م</span></div>
          <div class="row"><span>طلبات دليفري:</span><span>${parseFloat(orders.total_delivery || 0).toFixed(2)} ج.م</span></div>
        </div>

        <div class="section">
          <h3>💸 المصروفات</h3>
          <div class="row"><span>إجمالي المصروفات:</span><span>${parseFloat(expenses.total_expenses || 0).toFixed(2)} ج.م</span></div>
        </div>

        <div class="footer">
          <p>طُبع في: ${new Date().toLocaleString('ar-EG')}</p>
          <p>SAHLAA.AI - نظام إدارة المطاعم</p>
        </div>
      </body>
      </html>
    `;

    printWindow.document.write(html);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
      printWindow.close();
    }, 250);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-amber-500"></div>
      </div>
    );
  }

  return (
    <div className="p-6">
      {/* Header */}
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
          🔐 إغلاق الوردية
        </h1>
        <div className="flex gap-2">
          <button
            onClick={() => setView('current')}
            className={`px-4 py-2 rounded-md ${
              view === 'current'
                ? 'bg-amber-500 text-white'
                : 'bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300'
            }`}
          >
            الوردية الحالية
          </button>
          <button
            onClick={() => setView('history')}
            className={`px-4 py-2 rounded-md ${
              view === 'history'
                ? 'bg-amber-500 text-white'
                : 'bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300'
            }`}
          >
            سجل الورديات
          </button>
        </div>
      </div>

      {view === 'current' && (
        <>
          {/* No Open Shift - Open New Shift */}
          {!currentShift && (
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6">
              <div className="text-center mb-6">
                <div className="text-6xl mb-4">🔓</div>
                <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
                  لا توجد وردية مفتوحة
                </h2>
                <p className="text-gray-600 dark:text-gray-400">
                  قم بفتح وردية جديدة للبدء في العمل
                </p>
              </div>

              <div className="max-w-md mx-auto space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    النقدية الافتتاحية (ج.م)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={openingCash}
                    onChange={(e) => setOpeningCash(e.target.value)}
                    className="w-full p-3 text-lg border border-gray-300 dark:border-gray-600 rounded-md dark:bg-gray-700 dark:text-white"
                    placeholder="0.00"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    ملاحظات (اختياري)
                  </label>
                  <textarea
                    value={openNotes}
                    onChange={(e) => setOpenNotes(e.target.value)}
                    rows={3}
                    className="w-full p-2 border border-gray-300 dark:border-gray-600 rounded-md dark:bg-gray-700 dark:text-white"
                    placeholder="أي ملاحظات عند بداية الوردية..."
                  />
                </div>

                <button
                  onClick={handleOpenShift}
                  className="w-full bg-green-600 text-white px-6 py-3 rounded-md hover:bg-green-700 text-lg font-bold"
                >
                  🔓 فتح وردية جديدة
                </button>
              </div>
            </div>
          )}

          {/* Open Shift - Summary & Close */}
          {currentShift && shiftSummary && (
            <div className="space-y-6">
              {/* Shift Info Card */}
              <div className="bg-gradient-to-r from-green-500 to-green-600 text-white rounded-lg shadow-md p-6">
                <div className="flex justify-between items-center">
                  <div>
                    <h2 className="text-2xl font-bold mb-2">وردية مفتوحة 🟢</h2>
                    <p className="text-green-100">
                      الكاشير: {currentShift.cashier_name}
                    </p>
                    <p className="text-green-100">
                      بدأت في: {new Date(currentShift.opened_at).toLocaleString('ar-EG')}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-green-100">النقدية الافتتاحية</p>
                    <p className="text-3xl font-bold">
                      {parseFloat(currentShift.opening_cash).toFixed(2)} ج.م
                    </p>
                  </div>
                </div>
              </div>

              {/* Summary Cards */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-4">
                  <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">
                    عدد الطلبات
                  </p>
                  <p className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                    {shiftSummary.orders.total_orders || 0}
                  </p>
                </div>

                <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-4">
                  <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">
                    إجمالي المبيعات
                  </p>
                  <p className="text-2xl font-bold text-green-600 dark:text-green-400">
                    {parseFloat(shiftSummary.orders.total_sales || 0).toFixed(2)} ج.م
                  </p>
                </div>

                <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-4">
                  <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">
                    المبيعات النقدية
                  </p>
                  <p className="text-2xl font-bold text-amber-600 dark:text-amber-400">
                    {parseFloat(shiftSummary.orders.total_cash || 0).toFixed(2)} ج.م
                  </p>
                </div>

                <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-4">
                  <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">
                    المصروفات
                  </p>
                  <p className="text-2xl font-bold text-red-600 dark:text-red-400">
                    {parseFloat(shiftSummary.expenses.total_expenses || 0).toFixed(2)} ج.م
                  </p>
                </div>
              </div>

              {/* Detailed Breakdown */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Payment Methods */}
                <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
                  <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-4">
                    💳 طرق الدفع
                  </h3>
                  <div className="space-y-3">
                    <div className="flex justify-between p-3 bg-gray-50 dark:bg-gray-700 rounded">
                      <span className="font-medium">نقدي</span>
                      <span className="font-bold text-green-600">
                        {parseFloat(shiftSummary.orders.total_cash || 0).toFixed(2)} ج.م
                      </span>
                    </div>
                    <div className="flex justify-between p-3 bg-gray-50 dark:bg-gray-700 rounded">
                      <span className="font-medium">فيزا</span>
                      <span className="font-bold text-blue-600">
                        {parseFloat(shiftSummary.orders.total_visa || 0).toFixed(2)} ج.م
                      </span>
                    </div>
                    <div className="flex justify-between p-3 bg-gray-50 dark:bg-gray-700 rounded">
                      <span className="font-medium">دليفري</span>
                      <span className="font-bold text-purple-600">
                        {parseFloat(shiftSummary.orders.total_delivery || 0).toFixed(2)} ج.م
                      </span>
                    </div>
                  </div>
                </div>

                {/* Expected Cash */}
                <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
                  <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-4">
                    💰 النقدية المتوقعة
                  </h3>
                  <div className="space-y-3">
                    <div className="flex justify-between p-3 bg-gray-50 dark:bg-gray-700 rounded">
                      <span>النقدية الافتتاحية</span>
                      <span className="font-bold">
                        {parseFloat(currentShift.opening_cash).toFixed(2)} ج.م
                      </span>
                    </div>
                    <div className="flex justify-between p-3 bg-green-50 dark:bg-green-900/20 rounded">
                      <span>+ المبيعات النقدية</span>
                      <span className="font-bold text-green-600">
                        {parseFloat(shiftSummary.orders.total_cash || 0).toFixed(2)} ج.م
                      </span>
                    </div>
                    <div className="flex justify-between p-3 bg-red-50 dark:bg-red-900/20 rounded">
                      <span>- المصروفات</span>
                      <span className="font-bold text-red-600">
                        {parseFloat(shiftSummary.expenses.total_expenses || 0).toFixed(2)} ج.م
                      </span>
                    </div>
                    <div className="flex justify-between p-4 bg-amber-100 dark:bg-amber-900/30 rounded-lg border-2 border-amber-500">
                      <span className="text-lg font-bold">النقدية المتوقعة</span>
                      <span className="text-2xl font-bold text-amber-600">
                        {(
                          parseFloat(currentShift.opening_cash) +
                          parseFloat(shiftSummary.orders.total_cash || 0) -
                          parseFloat(shiftSummary.expenses.total_expenses || 0)
                        ).toFixed(2)}{' '}
                        ج.م
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Close Shift Section */}
              <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
                <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-4">
                  🔒 إغلاق الوردية
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      النقدية الفعلية في الدرج (ج.م) *
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={closingCash}
                      onChange={(e) => setClosingCash(e.target.value)}
                      className="w-full p-3 text-lg border border-gray-300 dark:border-gray-600 rounded-md dark:bg-gray-700 dark:text-white"
                      placeholder="0.00"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      الفرق
                    </label>
                    <div className="w-full p-3 text-lg border border-gray-300 dark:border-gray-600 rounded-md bg-gray-100 dark:bg-gray-900">
                      <span
                        className={`font-bold ${
                          parseFloat(closingCash || 0) -
                            (parseFloat(currentShift.opening_cash) +
                              parseFloat(shiftSummary.orders.total_cash || 0) -
                              parseFloat(shiftSummary.expenses.total_expenses || 0)) >=
                          0
                            ? 'text-green-600'
                            : 'text-red-600'
                        }`}
                      >
                        {(
                          parseFloat(closingCash || 0) -
                          (parseFloat(currentShift.opening_cash) +
                            parseFloat(shiftSummary.orders.total_cash || 0) -
                            parseFloat(shiftSummary.expenses.total_expenses || 0))
                        ).toFixed(2)}{' '}
                        ج.م
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    ملاحظات الإغلاق (اختياري)
                  </label>
                  <textarea
                    value={closeNotes}
                    onChange={(e) => setCloseNotes(e.target.value)}
                    rows={3}
                    className="w-full p-2 border border-gray-300 dark:border-gray-600 rounded-md dark:bg-gray-700 dark:text-white"
                    placeholder="أي ملاحظات عند إغلاق الوردية..."
                  />
                </div>

                <div className="flex gap-3">
                  <button
                    onClick={handlePrintReport}
                    className="flex-1 bg-blue-600 text-white px-6 py-3 rounded-md hover:bg-blue-700 font-bold"
                  >
                    🖨️ طباعة التقرير
                  </button>
                  <button
                    onClick={handleCloseShift}
                    className="flex-1 bg-red-600 text-white px-6 py-3 rounded-md hover:bg-red-700 font-bold"
                  >
                    🔒 إغلاق الوردية
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* History View */}
      {view === 'history' && (
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow overflow-hidden">
          <table className="w-full">
            <thead className="bg-gray-100 dark:bg-gray-700">
              <tr>
                <th className="p-3 text-right">#</th>
                <th className="p-3 text-right">الكاشير</th>
                <th className="p-3 text-right">تاريخ الفتح</th>
                <th className="p-3 text-right">تاريخ الإغلاق</th>
                <th className="p-3 text-right">المبيعات</th>
                <th className="p-3 text-right">الطلبات</th>
                <th className="p-3 text-right">الفرق</th>
                <th className="p-3 text-right">الحالة</th>
              </tr>
            </thead>
            <tbody>
              {shiftsHistory.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-gray-500">
                    لا يوجد سجل ورديات
                  </td>
                </tr>
              ) : (
                shiftsHistory.map((shift) => (
                  <tr key={shift.id} className="border-t dark:border-gray-700">
                    <td className="p-3">{shift.id}</td>
                    <td className="p-3 font-medium">{shift.cashier_name}</td>
                    <td className="p-3">
                      {new Date(shift.opened_at).toLocaleString('ar-EG', {
                        dateStyle: 'short',
                        timeStyle: 'short',
                      })}
                    </td>
                    <td className="p-3">
                      {shift.closed_at
                        ? new Date(shift.closed_at).toLocaleString('ar-EG', {
                            dateStyle: 'short',
                            timeStyle: 'short',
                          })
                        : '-'}
                    </td>
                    <td className="p-3 font-bold text-green-600">
                      {parseFloat(shift.total_sales || 0).toFixed(2)} ج.م
                    </td>
                    <td className="p-3">{shift.total_orders}</td>
                    <td className="p-3">
                      {shift.cash_difference !== null &&
                      shift.cash_difference !== undefined ? (
                        <span
                          className={`font-bold ${
                            shift.cash_difference >= 0
                              ? 'text-green-600'
                              : 'text-red-600'
                          }`}
                        >
                          {parseFloat(shift.cash_difference).toFixed(2)} ج.م
                        </span>
                      ) : (
                        '-'
                      )}
                    </td>
                    <td className="p-3">
                      {shift.status === 'open' ? (
                        <span className="px-3 py-1 bg-green-100 text-green-800 rounded-full text-sm font-medium">
                          مفتوحة
                        </span>
                      ) : (
                        <span className="px-3 py-1 bg-gray-100 text-gray-800 rounded-full text-sm font-medium">
                          مغلقة
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default ClosingScreen;
