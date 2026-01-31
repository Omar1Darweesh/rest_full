import React, { useState, useEffect } from 'react';
import { reports as reportsApi } from '../utils/api';
import { printReport, exportToCSV } from '../utils/printReports';


type ReportType = 'summary' | 'items' | 'hourly' | 'drivers' | 'daily';

interface SummaryData {
  total_orders: number;
  total_sales: number;
  subtotal: number;
  total_tax: number;
  total_service: number;
  total_delivery: number;
  total_discount: number;
  avg_order_value: number;
}

const ReportsScreen: React.FC = () => {
  const [activeReport, setActiveReport] = useState<ReportType>('summary');
  const [loading, setLoading] = useState(false);
  const [startDate, setStartDate] = useState(() => {
    const today = new Date();
    return today.toISOString().split('T')[0];
  });
  const [endDate, setEndDate] = useState(() => {
    const today = new Date();
    return today.toISOString().split('T')[0];
  });

  // Data states
  const [summaryData, setSummaryData] = useState<any>(null);
  const [itemsData, setItemsData] = useState<any[]>([]);
  const [hourlyData, setHourlyData] = useState<any[]>([]);
  const [driversData, setDriversData] = useState<any[]>([]);
  const [driverSearch, setDriverSearch] = useState('');
  const [dailyData, setDailyData] = useState<any[]>([]);

  // Filter drivers based on search
  const filteredDrivers = driversData.filter(driver =>
    driver.name?.toLowerCase().includes(driverSearch.toLowerCase()) ||
    driver.phone?.includes(driverSearch)
  );

  useEffect(() => {
    fetchReportData();
  }, [activeReport, startDate, endDate]);

  const fetchReportData = async () => {
    setLoading(true);
    try {
      const params = { startDate, endDate };

      switch (activeReport) {
        case 'summary':
          const summaryRes = await reportsApi.getSummary(params);
          if (summaryRes.data.success) {
            setSummaryData(summaryRes.data.data);
          }
          break;
        case 'items':
          const itemsRes = await reportsApi.getItems(params);
          if (itemsRes.data.success) {
            setItemsData(itemsRes.data.data);
          }
          break;
        case 'hourly':
          const hourlyRes = await reportsApi.getHourly(params);
          if (hourlyRes.data.success) {
            setHourlyData(hourlyRes.data.data);
          }
          break;
        case 'drivers':
          const driversRes = await reportsApi.getDrivers(params);
          if (driversRes.data.success) {
            setDriversData(driversRes.data.data);
          }
          break;
        case 'daily':
          const dailyRes = await reportsApi.getDaily(params);
          if (dailyRes.data.success) {
            setDailyData(dailyRes.data.data);
          }
          break;
      }
    } catch (error) {
      console.error('Fetch report error:', error);
    } finally {
      setLoading(false);
    }
  };

  const StatCard: React.FC<{
    title: string;
    value: string | number;
    icon: string;
    color?: string;
  }> = ({ title, value, icon, color = 'bg-blue-500' }) => (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-gray-600 dark:text-gray-400 text-sm mb-1">{title}</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-white">{value}</p>
        </div>
        <div className={`${color} w-12 h-12 rounded-full flex items-center justify-center text-2xl`}>
          {icon}
        </div>
      </div>
    </div>
  );

  const renderSummaryReport = () => {
    if (!summaryData) return null;

    const { summary, byCenter, byPayment } = summaryData;

    return (
      <div>
        {/* Main Stats */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <StatCard
            title="إجمالي المبيعات"
            value={`${parseFloat(summary.total_sales).toFixed(2)} ج.م`}
            icon="💰"
            color="bg-green-500"
          />
          <StatCard
            title="عدد الطلبات"
            value={summary.total_orders}
            icon="📦"
            color="bg-blue-500"
          />
          <StatCard
            title="متوسط قيمة الطلب"
            value={`${parseFloat(summary.avg_order_value).toFixed(2)} ج.م`}
            icon="📊"
            color="bg-purple-500"
          />
          <StatCard
            title="إجمالي الضرائب"
            value={`${parseFloat(summary.total_tax).toFixed(2)} ج.م`}
            icon="🧾"
            color="bg-amber-500"
          />
        </div>

        {/* Additional Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <StatCard
            title="المجموع الفرعي"
            value={`${parseFloat(summary.subtotal).toFixed(2)} ج.م`}
            icon="➕"
            color="bg-indigo-500"
          />
          <StatCard
            title="رسوم الخدمة"
            value={`${parseFloat(summary.total_service).toFixed(2)} ج.م`}
            icon="🔔"
            color="bg-pink-500"
          />
          <StatCard
            title="رسوم التوصيل"
            value={`${parseFloat(summary.total_delivery).toFixed(2)} ج.م`}
            icon="🚚"
            color="bg-cyan-500"
          />
          <StatCard
            title="الخصومات"
            value={`${parseFloat(summary.total_discount).toFixed(2)} ج.م`}
            icon="🎁"
            color="bg-red-500"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* By Sales Center */}
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6">
            <h3 className="text-lg font-bold mb-4 text-gray-900 dark:text-white">
              المبيعات حسب النوع
            </h3>
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  <th className="p-3 text-right text-sm">النوع</th>
                  <th className="p-3 text-right text-sm">العدد</th>
                  <th className="p-3 text-right text-sm">المبلغ</th>
                </tr>
              </thead>
              <tbody>
                {byCenter.map((item: any) => (
                  <tr key={item.sales_center} className="border-t dark:border-gray-700">
                    <td className="p-3">
                      {item.sales_center === 'DineIn' && '🍽️ صالة'}
                      {item.sales_center === 'Delivery' && '🛵 توصيل'}
                      {item.sales_center === 'Takeaway' && '🥡 سفري'}
                    </td>
                    <td className="p-3">{item.count}</td>
                    <td className="p-3 font-bold">{parseFloat(item.total).toFixed(2)} ج.م</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* By Payment Method */}
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6">
            <h3 className="text-lg font-bold mb-4 text-gray-900 dark:text-white">
              المبيعات حسب طريقة الدفع
            </h3>
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  <th className="p-3 text-right text-sm">الطريقة</th>
                  <th className="p-3 text-right text-sm">العدد</th>
                  <th className="p-3 text-right text-sm">المبلغ</th>
                </tr>
              </thead>
              <tbody>
                {byPayment.length > 0 ? (
                  byPayment.map((item: any) => (
                    <tr key={item.payment_method} className="border-t dark:border-gray-700">
                      <td className="p-3">{item.payment_method || 'غير محدد'}</td>
                      <td className="p-3">{item.count}</td>
                      <td className="p-3 font-bold">{parseFloat(item.total).toFixed(2)} ج.م</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={3} className="p-4 text-center text-gray-500">
                      لا توجد بيانات
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  const renderItemsReport = () => (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md overflow-hidden">
      <div className="p-4 bg-gray-50 dark:bg-gray-700">
        <h3 className="text-lg font-bold text-gray-900 dark:text-white">
          تقرير مبيعات الأصناف
        </h3>
      </div>
      <table className="w-full">
        <thead className="bg-gray-100 dark:bg-gray-700">
          <tr>
            <th className="p-3 text-right">اسم الصنف</th>
            <th className="p-3 text-right">الكمية المباعة</th>
            <th className="p-3 text-right">إجمالي المبيعات</th>
            <th className="p-3 text-right">عدد الطلبات</th>
            <th className="p-3 text-right">متوسط السعر</th>
          </tr>
        </thead>
        <tbody>
          {itemsData.length > 0 ? (
            itemsData.map((item, index) => (
              <tr key={index} className="border-t dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700">
                <td className="p-3">{item.item_name}</td>
                <td className="p-3">{parseFloat(item.total_quantity).toFixed(0)}</td>
                <td className="p-3 font-bold text-green-600">{parseFloat(item.total_sales).toFixed(2)} ج.م</td>
                <td className="p-3">{item.order_count}</td>
                <td className="p-3">{parseFloat(item.avg_price).toFixed(2)} ج.م</td>
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={5} className="p-8 text-center text-gray-500">
                لا توجد بيانات للفترة المحددة
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );

  const renderHourlyReport = () => (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md overflow-hidden">
      <div className="p-4 bg-gray-50 dark:bg-gray-700">
        <h3 className="text-lg font-bold text-gray-900 dark:text-white">
          تقرير المبيعات بالساعة
        </h3>
      </div>
      <table className="w-full">
        <thead className="bg-gray-100 dark:bg-gray-700">
          <tr>
            <th className="p-3 text-right">الساعة</th>
            <th className="p-3 text-right">عدد الطلبات</th>
            <th className="p-3 text-right">إجمالي المبيعات</th>
          </tr>
        </thead>
        <tbody>
          {hourlyData.length > 0 ? (
            hourlyData.map((item) => (
              <tr key={item.hour} className="border-t dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700">
                <td className="p-3">{`${item.hour}:00 - ${item.hour}:59`}</td>
                <td className="p-3">{item.order_count}</td>
                <td className="p-3 font-bold text-green-600">{parseFloat(item.total_sales).toFixed(2)} ج.م</td>
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={3} className="p-8 text-center text-gray-500">
                لا توجد بيانات للفترة المحددة
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
  // Print Functions
  const printSummaryReport = () => {
    if (!summaryData) return;

    const { summary, byCenter, byPayment } = summaryData;

    const content = `
      <div class="report-meta">
        <p><strong>الفترة:</strong> من ${new Date(startDate).toLocaleDateString('ar-EG')} إلى ${new Date(endDate).toLocaleDateString('ar-EG')}</p>
        <p><strong>نوع التقرير:</strong> ملخص المبيعات</p>
      </div>

      <div class="stats-grid">
        <div class="stat-card">
          <h3>إجمالي المبيعات</h3>
          <p>${parseFloat(summary.total_sales).toFixed(2)} ج.م</p>
        </div>
        <div class="stat-card">
          <h3>عدد الطلبات</h3>
          <p>${summary.total_orders}</p>
        </div>
        <div class="stat-card">
          <h3>متوسط قيمة الطلب</h3>
          <p>${parseFloat(summary.avg_order_value).toFixed(2)} ج.م</p>
        </div>
        <div class="stat-card">
          <h3>إجمالي الضرائب</h3>
          <p>${parseFloat(summary.total_tax).toFixed(2)} ج.م</p>
        </div>
        <div class="stat-card">
          <h3>رسوم الخدمة</h3>
          <p>${parseFloat(summary.total_service).toFixed(2)} ج.م</p>
        </div>
        <div class="stat-card">
          <h3>رسوم التوصيل</h3>
          <p>${parseFloat(summary.total_delivery).toFixed(2)} ج.م</p>
        </div>
      </div>

      <h2 style="margin-top: 30px;">المبيعات حسب النوع</h2>
      <table>
        <thead>
          <tr>
            <th>النوع</th>
            <th>العدد</th>
            <th>المبلغ</th>
          </tr>
        </thead>
        <tbody>
          ${byCenter.map((item: any) => `
            <tr>
              <td>${item.sales_center === 'DineIn' ? '🍽️ صالة' :
        item.sales_center === 'Delivery' ? '🛵 توصيل' : '🥡 سفري'
      }</td>
              <td>${item.count}</td>
              <td>${parseFloat(item.total).toFixed(2)} ج.م</td>
            </tr>
          `).join('')}
        </tbody>
      </table>

      <h2 style="margin-top: 30px;">المبيعات حسب طريقة الدفع</h2>
      <table>
        <thead>
          <tr>
            <th>طريقة الدفع</th>
            <th>العدد</th>
            <th>المبلغ</th>
          </tr>
        </thead>
        <tbody>
          ${byPayment.map((item: any) => `
            <tr>
              <td>${item.payment_method || 'غير محدد'}</td>
              <td>${item.count}</td>
              <td>${parseFloat(item.total).toFixed(2)} ج.م</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;

    printReport('تقرير ملخص المبيعات', content);
  };

  const printItemsReport = () => {
    const content = `
      <div class="report-meta">
        <p><strong>الفترة:</strong> من ${new Date(startDate).toLocaleDateString('ar-EG')} إلى ${new Date(endDate).toLocaleDateString('ar-EG')}</p>
        <p><strong>نوع التقرير:</strong> تقرير مبيعات الأصناف</p>
        <p><strong>عدد الأصناف:</strong> ${itemsData.length}</p>
      </div>

      <table>
        <thead>
          <tr>
            <th>اسم الصنف</th>
            <th>الكمية المباعة</th>
            <th>إجمالي المبيعات</th>
            <th>عدد الطلبات</th>
            <th>متوسط السعر</th>
          </tr>
        </thead>
        <tbody>
          ${itemsData.map(item => `
            <tr>
              <td>${item.item_name}</td>
              <td>${parseFloat(item.total_quantity).toFixed(0)}</td>
              <td>${parseFloat(item.total_sales).toFixed(2)} ج.م</td>
              <td>${item.order_count}</td>
              <td>${parseFloat(item.avg_price).toFixed(2)} ج.م</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;

    printReport('تقرير مبيعات الأصناف', content);
  };

  const printDriversReport = () => {
    const content = `
      <div class="report-meta">
        <p><strong>الفترة:</strong> من ${new Date(startDate).toLocaleDateString('ar-EG')} إلى ${new Date(endDate).toLocaleDateString('ar-EG')}</p>
        <p><strong>نوع التقرير:</strong> تقرير أداء السائقين</p>
        <p><strong>عدد السائقين:</strong> ${filteredDrivers.length}</p>
      </div>

      <table>
        <thead>
          <tr>
            <th>اسم السائق</th>
            <th>الهاتف</th>
            <th>عدد الطلبات</th>
            <th>إجمالي المبيعات</th>
            <th>رسوم التوصيل</th>
          </tr>
        </thead>
        <tbody>
          ${filteredDrivers.map(driver => `
            <tr>
              <td>${driver.name}</td>
              <td>${driver.phone || '-'}</td>
              <td>${driver.total_orders}</td>
              <td>${parseFloat(driver.total_sales).toFixed(2)} ج.م</td>
              <td>${parseFloat(driver.total_delivery_fees).toFixed(2)} ج.م</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;

    printReport('تقرير أداء السائقين', content);
  };

  // Export Functions
  const exportItemsToCSV = () => {
    const headers = ['item_name', 'total_quantity', 'total_sales', 'order_count', 'avg_price'];
    exportToCSV('items_report', itemsData, headers);
  };

  const exportDriversToCSV = () => {
    const headers = ['name', 'phone', 'total_orders', 'total_sales', 'total_delivery_fees'];
    exportToCSV('drivers_report', driversData, headers);
  };


  const renderDriversReport = () => (
    <div>
      {/* Search Box */}
      <div className="mb-4 bg-white dark:bg-gray-800 p-4 rounded-lg shadow-md">
        <div className="flex items-center gap-3">
          <span className="text-2xl">🔍</span>
          <input
            type="text"
            placeholder="ابحث عن سائق بالاسم أو رقم الهاتف..."
            value={driverSearch}
            onChange={(e) => setDriverSearch(e.target.value)}
            className="flex-1 px-4 py-3 border-2 border-orange-300 rounded-lg 
                   focus:outline-none focus:border-orange-500 dark:bg-gray-700 
                   dark:border-gray-600 dark:text-white text-right text-lg"
          />
          {driverSearch && (
            <button
              onClick={() => setDriverSearch('')}
              className="px-4 py-3 bg-gray-200 hover:bg-gray-300 dark:bg-gray-700 
                     dark:hover:bg-gray-600 rounded-lg font-bold transition"
            >
              ✖ مسح
            </button>
          )}
        </div>
        {driverSearch && (
          <div className="mt-2 text-sm text-gray-600 dark:text-gray-400">
            عدد النتائج: <span className="font-bold text-orange-600">{filteredDrivers.length}</span> سائق
          </div>
        )}
      </div>
      {/* Summary Cards */}
      {filteredDrivers.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <div className="bg-white dark:bg-gray-800 p-5 rounded-xl shadow-md border-2 border-blue-500">
            <div className="text-sm text-gray-600 dark:text-gray-400 mb-2">عدد السائقين النشطين</div>
            <div className="text-3xl font-bold text-blue-600 dark:text-blue-400">
              {filteredDrivers.length}
            </div>
          </div>

          <div className="bg-white dark:bg-gray-800 p-5 rounded-xl shadow-md border-2 border-green-600">
            <div className="text-sm text-gray-600 dark:text-gray-400 mb-2">إجمالي الطلبات المكتملة</div>
            <div className="text-3xl font-bold text-green-600 dark:text-green-400">
              {filteredDrivers.reduce((sum, d) => sum + parseInt(d.completed_orders || 0), 0)}
            </div>
          </div>

          <div className="bg-white dark:bg-gray-800 p-5 rounded-xl shadow-md border-2 border-amber-500">
            <div className="text-sm text-gray-600 dark:text-gray-400 mb-2">إجمالي نسب السائقين</div>
            <div className="text-3xl font-bold text-amber-600 dark:text-amber-400">
              {filteredDrivers.reduce((sum, d) => sum + parseFloat(d.driver_commission || 0), 0).toFixed(2)} ج.م
            </div>
          </div>

          <div className="bg-white dark:bg-gray-800 p-5 rounded-xl shadow-md border-2 border-purple-600">
            <div className="text-sm text-gray-600 dark:text-gray-400 mb-2">إجمالي الكاش المحصل</div>
            <div className="text-3xl font-bold text-purple-600 dark:text-purple-400">
              {filteredDrivers.reduce((sum, d) => sum + parseFloat(d.cash_collected || 0), 0).toFixed(2)} ج.م
            </div>
          </div>
        </div>
      )}

      {/* Driver Report Table */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md overflow-hidden">
        <div className="p-4 bg-orange-500 text-white">
          <h3 className="text-lg font-bold">تقرير أداء السائقين الشامل</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full" style={{ minWidth: '1400px' }}>
            <thead className="bg-orange-500 text-white">
              <tr>
                <th className="p-4 text-right font-bold text-sm">اسم السائق</th>
                <th className="p-4 text-center font-bold text-sm">الهاتف</th>
                <th className="p-4 text-center font-bold text-sm">الحالة</th>
                <th className="p-4 text-center font-bold text-sm">مكتملة ✅</th>
                <th className="p-4 text-center font-bold text-sm">نشطة 🔄</th>
                <th className="p-4 text-center font-bold text-sm">ملغية ❌</th>
                <th className="p-4 text-center font-bold text-sm">معدل الإتمام</th>
                <th className="p-4 text-center font-bold text-sm">إجمالي المبيعات</th>
                <th className="p-4 text-center font-bold text-sm">رسوم التوصيل</th>
                <th className="p-4 text-center font-bold text-sm">نسبة السائق (70%)</th>
                <th className="p-4 text-center font-bold text-sm">كاش محصل 💵</th>
                <th className="p-4 text-center font-bold text-sm bg-green-600">صافي المستحق 💰</th>
              </tr>
            </thead>
            <tbody>
              {filteredDrivers.length > 0 ? (
                filteredDrivers.map((driver: any, index: number) => {

                  const netEarnings = parseFloat(driver.net_earnings || 0);
                  const owesRestaurant = driver.owes_restaurant;

                  return (
                    <tr
                      key={driver.id}
                      className={`border-b dark:border-gray-700 hover:bg-amber-50 dark:hover:bg-gray-700 transition ${index % 2 === 0 ? 'bg-gray-50 dark:bg-gray-800' : 'bg-white dark:bg-gray-900'
                        }`}
                    >
                      <td className="p-4">
                        <div className="font-bold text-gray-900 dark:text-white">{driver.name}</div>
                        {driver.vehicle_type && (
                          <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                            {driver.vehicle_type === 'motorcycle' ? '🏍️ دراجة' : '🚗 سيارة'}
                          </div>
                        )}
                      </td>

                      <td className="p-4 text-center text-gray-600 dark:text-gray-300 text-sm">
                        {driver.phone || '-'}
                      </td>

                      <td className="p-4 text-center">
                        <span className={`px-3 py-1 rounded-full text-xs font-bold ${driver.status === 'available'
                          ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                          : 'bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200'
                          }`}>
                          {driver.status === 'available' ? 'متاح' :
                            driver.status === 'busy' ? 'مشغول' : 'غير نشط'}
                        </span>
                      </td>

                      <td className="p-4 text-center font-bold text-green-600 dark:text-green-400 text-base">
                        {driver.completed_orders || 0}
                      </td>

                      <td className="p-4 text-center font-bold text-amber-600 dark:text-amber-400 text-base">
                        {driver.active_orders || 0}
                      </td>

                      <td className="p-4 text-center font-bold text-red-600 dark:text-red-400 text-base">
                        {driver.cancelled_orders || 0}
                      </td>

                      <td className="p-4 text-center">
                        <span className={`inline-block px-3 py-1 rounded-full font-bold text-sm ${parseFloat(driver.completion_rate || 0) >= 90
                          ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                          : parseFloat(driver.completion_rate || 0) >= 70
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200'
                            : 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
                          }`}>
                          {driver.completion_rate || 0}%
                        </span>
                      </td>

                      <td className="p-4 text-center font-bold text-gray-900 dark:text-white">
                        {parseFloat(driver.total_sales || 0).toFixed(2)} ج.م
                      </td>

                      <td className="p-4 text-center font-bold text-blue-600 dark:text-blue-400">
                        {parseFloat(driver.total_delivery_fees || 0).toFixed(2)} ج.م
                      </td>

                      <td className="p-4 text-center font-bold text-green-600 dark:text-green-400">
                        {parseFloat(driver.driver_commission || 0).toFixed(2)} ج.م
                      </td>

                      <td className="p-4 text-center font-bold text-purple-600 dark:text-purple-400">
                        <div>{parseFloat(driver.cash_collected || 0).toFixed(2)} ج.م</div>
                        {(driver.cash_orders || 0) > 0 && (
                          <div className="text-xs text-gray-500 dark:text-gray-400 mt-1 font-normal">
                            ({driver.cash_orders} طلب نقدي)
                          </div>
                        )}
                      </td>

                      <td className={`p-4 text-center font-bold text-base ${owesRestaurant
                        ? 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
                        : 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                        }`}>
                        <div>{owesRestaurant ? '-' : '+'}{Math.abs(netEarnings).toFixed(2)} ج.م</div>
                        <div className="text-xs mt-1 font-normal opacity-90">
                          {owesRestaurant ? '(يدفع للمطعم)' : '(يستلم من المطعم)'}
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={12} className="p-16 text-center text-gray-500 dark:text-gray-400">
                    <div className="text-5xl mb-4">📋</div>
                    <div className="text-base">لا توجد بيانات للسائقين في الفترة المحددة</div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );


  const renderDailyReport = () => (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md overflow-hidden">
      <div className="p-4 bg-gray-50 dark:bg-gray-700">
        <h3 className="text-lg font-bold text-gray-900 dark:text-white">
          تقرير المبيعات اليومية
        </h3>
      </div>
      <table className="w-full">
        <thead className="bg-gray-100 dark:bg-gray-700">
          <tr>
            <th className="p-3 text-right">التاريخ</th>
            <th className="p-3 text-right">عدد الطلبات</th>
            <th className="p-3 text-right">إجمالي المبيعات</th>
            <th className="p-3 text-right">متوسط قيمة الطلب</th>
          </tr>
        </thead>
        <tbody>
          {dailyData.length > 0 ? (
            dailyData.map((day) => (
              <tr key={day.date} className="border-t dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700">
                <td className="p-3">{new Date(day.date).toLocaleDateString('ar-EG')}</td>
                <td className="p-3">{day.order_count}</td>
                <td className="p-3 font-bold text-green-600">{parseFloat(day.total_sales).toFixed(2)} ج.م</td>
                <td className="p-3">{parseFloat(day.avg_order_value).toFixed(2)} ج.م</td>
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={4} className="p-8 text-center text-gray-500">
                لا توجد بيانات للفترة المحددة
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );

  return (
    <div className="p-6">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">
          📊 التقارير
        </h1>

        {/* Date Range Filter */}
        {/* Date Range Filter with Actions */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-4 mb-4">
          <div className="flex flex-wrap gap-4 items-end justify-between">
            <div className="flex flex-wrap gap-4 items-end flex-1">
              <div className="flex-1 min-w-[200px]">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  من تاريخ
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full p-2 border border-gray-300 dark:border-gray-600 rounded-md dark:bg-gray-700 dark:text-white"
                />
              </div>
              <div className="flex-1 min-w-[200px]">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  إلى تاريخ
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full p-2 border border-gray-300 dark:border-gray-600 rounded-md dark:bg-gray-700 dark:text-white"
                />
              </div>
              <button
                onClick={fetchReportData}
                className="px-6 py-2 bg-amber-500 text-white rounded-md hover:bg-amber-600 flex items-center gap-2"
              >
                <span>🔄</span> تحديث
              </button>
            </div>

            {/* Action Buttons */}
            <div className="flex gap-2">
              <button
                onClick={() => {
                  if (activeReport === 'summary') printSummaryReport();
                  else if (activeReport === 'items') printItemsReport();
                  else if (activeReport === 'drivers') printDriversReport();
                  else alert('طباعة هذا التقرير غير متاحة حالياً');
                }}
                disabled={loading}
                className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2"
              >
                <span>🖨️</span> طباعة
              </button>

              <button
                onClick={() => {
                  if (activeReport === 'items') exportItemsToCSV();
                  else if (activeReport === 'drivers') exportDriversToCSV();
                  else alert('تصدير هذا التقرير غير متاح حالياً');
                }}
                disabled={loading}
                className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 disabled:opacity-50 flex items-center gap-2"
              >
                <span>📥</span> تصدير Excel
              </button>
            </div>
          </div>
        </div>





        {/* Report Type Tabs */}
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setActiveReport('summary')}
            className={`px-4 py-2 rounded-md font-medium transition-colors ${activeReport === 'summary'
              ? 'bg-amber-500 text-white'
              : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'
              }`}
          >
            📈 ملخص المبيعات
          </button>
          <button
            onClick={() => setActiveReport('items')}
            className={`px-4 py-2 rounded-md font-medium transition-colors ${activeReport === 'items'
              ? 'bg-amber-500 text-white'
              : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'
              }`}
          >
            🍽️ تقرير الأصناف
          </button>
          <button
            onClick={() => setActiveReport('hourly')}
            className={`px-4 py-2 rounded-md font-medium transition-colors ${activeReport === 'hourly'
              ? 'bg-amber-500 text-white'
              : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'
              }`}
          >
            🕐 تقرير بالساعة
          </button>
          <button
            onClick={() => setActiveReport('drivers')}
            className={`px-4 py-2 rounded-md font-medium transition-colors ${activeReport === 'drivers'
              ? 'bg-amber-500 text-white'
              : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'
              }`}
          >
            🚗 تقرير السائقين
          </button>
          <button
            onClick={() => setActiveReport('daily')}
            className={`px-4 py-2 rounded-md font-medium transition-colors ${activeReport === 'daily'
              ? 'bg-amber-500 text-white'
              : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'
              }`}
          >
            📅 تقرير يومي
          </button>
        </div>
      </div>

      {/* Report Content */}
      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-amber-500 mx-auto mb-4"></div>
            <p className="text-gray-600 dark:text-gray-400">جاري تحميل التقرير...</p>
          </div>
        </div>
      ) : (
        <div>
          {activeReport === 'summary' && renderSummaryReport()}
          {activeReport === 'items' && renderItemsReport()}
          {activeReport === 'hourly' && renderHourlyReport()}
          {activeReport === 'drivers' && renderDriversReport()}
          {activeReport === 'daily' && renderDailyReport()}
        </div>
      )}
    </div>
  );
};

export default ReportsScreen;
